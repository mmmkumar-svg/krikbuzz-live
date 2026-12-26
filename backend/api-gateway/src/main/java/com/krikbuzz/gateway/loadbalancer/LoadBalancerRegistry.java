package com.krikbuzz.gateway.loadbalancer;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;

import java.net.URI;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Health-aware Round-Robin Load Balancer registry for API Gateway routes.
 * Supports multiple comma-separated backend instances per service group
 * (e.g. REALTIME_HUB_WS_URLS=ws://hub-1:8085,ws://hub-2:8086) with active
 * health probing and passive failure circuit-breaking.
 */
@Component
public class LoadBalancerRegistry {
    private static final Logger log = LoggerFactory.getLogger(LoadBalancerRegistry.class);

    private final WebClient webClient = WebClient.builder().build();
    private final Map<String, ServicePool> pools = new ConcurrentHashMap<>();

    public LoadBalancerRegistry(
            @Value("${krikbuzz.lb.auth-urls:${AUTH_SERVICE_URL:http://localhost:8081}}") String authUrls,
            @Value("${krikbuzz.lb.match-urls:${MATCH_SERVICE_URL:http://localhost:8082}}") String matchUrls,
            @Value("${krikbuzz.lb.engagement-urls:${ENGAGEMENT_SERVICE_URL:http://localhost:8083}}") String engagementUrls,
            @Value("${krikbuzz.lb.ai-urls:${AI_SERVICE_URL:http://localhost:8084}}") String aiUrls,
            @Value("${krikbuzz.lb.realtime-http-urls:${REALTIME_HUB_HTTP_URL:http://localhost:8085}}") String realtimeHttpUrls,
            @Value("${krikbuzz.lb.realtime-ws-urls:${REALTIME_HUB_WS_URL:ws://localhost:8085}}") String realtimeWsUrls
    ) {
        registerPool("auth-service", authUrls, "/api/auth/health");
        registerPool("match-service", matchUrls, "/api/matches/health");
        registerPool("engagement-service", engagementUrls, "/api/engagement/health");
        registerPool("ai-ask", aiUrls, "/api/ai/health");
        registerPool("realtime-stats", realtimeHttpUrls, "/api/realtime/health");
        registerPool("realtime-ws", realtimeWsUrls, "/api/realtime/health");
    }

    private void registerPool(String routeId, String commaSeparatedUrls, String healthPath) {
        List<BackendNode> nodes = Arrays.stream(commaSeparatedUrls.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .map(u -> new BackendNode(URI.create(u), healthPath))
                .toList();
        if (!nodes.isEmpty()) {
            pools.put(routeId, new ServicePool(routeId, nodes));
            log.info("LoadBalancer pool '{}' initialized with {} node(s): {}", routeId, nodes.size(),
                    nodes.stream().map(n -> n.uri().toString()).toList());
        }
    }

    /**
     * Selects the next healthy node for the given route using Round-Robin.
     * Falls back to round-robin across all nodes if every node is currently marked unhealthy (fail-open).
     */
    public Optional<BackendNode> nextNode(String routeId) {
        ServicePool pool = pools.get(routeId);
        if (pool == null || pool.nodes().isEmpty()) {
            return Optional.empty();
        }
        List<BackendNode> nodes = pool.nodes();
        int size = nodes.size();
        if (size == 1) {
            return Optional.of(nodes.get(0));
        }
        int start = Math.floorMod(pool.cursor().getAndIncrement(), size);
        for (int i = 0; i < size; i++) {
            BackendNode candidate = nodes.get((start + i) % size);
            if (candidate.isHealthy()) {
                return Optional.of(candidate);
            }
        }
        // Fail-open if all nodes are transiently marked down
        return Optional.of(nodes.get(start));
    }

    public void recordSuccess(BackendNode node, long latencyMs) {
        if (node == null) return;
        node.recordSuccess(latencyMs);
    }

    public void recordFailure(BackendNode node) {
        if (node == null) return;
        node.recordFailure();
    }

    @Scheduled(fixedDelayString = "${krikbuzz.lb.health-interval-ms:5000}", initialDelay = 3000)
    public void probeHealth() {
        for (ServicePool pool : pools.values()) {
            for (BackendNode node : pool.nodes()) {
                String probeUrl = node.httpHealthUrl();
                long start = System.currentTimeMillis();
                webClient.get()
                        .uri(probeUrl)
                        .retrieve()
                        .toBodilessEntity()
                        .timeout(Duration.ofSeconds(2))
                        .subscribe(
                                ok -> node.markProbeHealthy(System.currentTimeMillis() - start),
                                err -> node.markProbeFailed()
                        );
            }
        }
    }

    public Map<String, Object> getStats() {
        Map<String, Object> result = new LinkedHashMap<>();
        pools.forEach((routeId, pool) -> {
            List<Map<String, Object>> nodeList = new ArrayList<>();
            for (BackendNode n : pool.nodes()) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("uri", n.uri().toString());
                m.put("healthy", n.isHealthy());
                m.put("requests", n.totalRequests().get());
                m.put("failures", n.consecutiveFailures().get());
                m.put("lastLatencyMs", n.lastLatencyMs().get());
                nodeList.add(m);
            }
            result.put(routeId, Map.of(
                    "strategy", "HEALTH_AWARE_ROUND_ROBIN",
                    "nodeCount", pool.nodes().size(),
                    "nodes", nodeList
            ));
        });
        return result;
    }

    public record ServicePool(String routeId, List<BackendNode> nodes, AtomicInteger cursor) {
        public ServicePool(String routeId, List<BackendNode> nodes) {
            this(routeId, nodes, new AtomicInteger(0));
        }
    }

    public static final class BackendNode {
        private final URI uri;
        private final String healthPath;
        private volatile boolean healthy = true;
        private final AtomicInteger consecutiveFailures = new AtomicInteger(0);
        private final AtomicLong totalRequests = new AtomicLong(0);
        private final AtomicLong lastLatencyMs = new AtomicLong(0);

        public BackendNode(URI uri, String healthPath) {
            this.uri = uri;
            this.healthPath = healthPath;
        }

        public URI uri() {
            return uri;
        }

        public boolean isHealthy() {
            return healthy;
        }

        public AtomicInteger consecutiveFailures() {
            return consecutiveFailures;
        }

        public AtomicLong totalRequests() {
            return totalRequests;
        }

        public AtomicLong lastLatencyMs() {
            return lastLatencyMs;
        }

        public void incrementRequests() {
            totalRequests.incrementAndGet();
        }

        public void recordSuccess(long latencyMs) {
            consecutiveFailures.set(0);
            lastLatencyMs.set(Math.max(0, latencyMs));
            healthy = true;
        }

        public void recordFailure() {
            if (consecutiveFailures.incrementAndGet() >= 2) {
                healthy = false;
            }
        }

        public void markProbeHealthy(long latencyMs) {
            consecutiveFailures.set(0);
            lastLatencyMs.set(Math.max(0, latencyMs));
            healthy = true;
        }

        public void markProbeFailed() {
            if (consecutiveFailures.incrementAndGet() >= 2) {
                healthy = false;
            }
        }

        public String httpHealthUrl() {
            String scheme = "wss".equalsIgnoreCase(uri.getScheme()) ? "https"
                    : "ws".equalsIgnoreCase(uri.getScheme()) ? "http"
                    : uri.getScheme();
            int port = uri.getPort();
            return scheme + "://" + uri.getHost() + (port > 0 ? ":" + port : "") + healthPath;
        }
    }
}
