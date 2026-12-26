package com.krikbuzz.gateway.controller;

import com.krikbuzz.gateway.loadbalancer.LoadBalancerRegistry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Health check & Load Balancer diagnostics endpoints for the API Gateway and downstream microservices.
 */
@RestController
public class HealthController {

    private final WebClient webClient = WebClient.builder().build();
    private final Map<String, String> serviceUrls = new LinkedHashMap<>();
    private final LoadBalancerRegistry loadBalancerRegistry;

    public HealthController(
            LoadBalancerRegistry loadBalancerRegistry,
            @Value("${krikbuzz.services.auth:http://localhost:8081}") String authUrl,
            @Value("${krikbuzz.services.match:http://localhost:8082}") String matchUrl,
            @Value("${krikbuzz.services.engagement:http://localhost:8083}") String engagementUrl,
            @Value("${krikbuzz.services.ai:http://localhost:8084}") String aiUrl,
            @Value("${krikbuzz.services.realtime-http:http://localhost:8085}") String realtimeUrl
    ) {
        this.loadBalancerRegistry = loadBalancerRegistry;
        serviceUrls.put("auth-service", authUrl + "/api/auth/health");
        serviceUrls.put("match-service", matchUrl + "/api/matches/health");
        serviceUrls.put("engagement-service", engagementUrl + "/api/engagement/health");
        serviceUrls.put("ai-service", aiUrl + "/api/ai/health");
        serviceUrls.put("realtime-hub", realtimeUrl + "/api/realtime/health");
    }

    // Simple contract health endpoint: GET /api/health -> { "status": "ok" }
    @GetMapping("/api/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "ok",
                "service", "api-gateway",
                "timestamp", System.currentTimeMillis()
        ));
    }

    // Aggregated health check for debugging all microservices at once
    @GetMapping("/api/health/services")
    public Mono<Map<String, Object>> serviceHealth() {
        return Flux.fromIterable(serviceUrls.entrySet())
                .flatMap(entry -> webClient.get()
                        .uri(entry.getValue())
                        .retrieve()
                        .bodyToMono(Map.class)
                        .timeout(Duration.ofSeconds(2))
                        .map(body -> Map.entry(entry.getKey(), (Object) body))
                        .onErrorResume(err -> Mono.just(Map.entry(
                                entry.getKey(),
                                (Object) Map.of("status", "down", "error", err.getMessage())
                        ))))
                .collectMap(Map.Entry::getKey, Map.Entry::getValue)
                .map(map -> Map.of(
                        "status", "ok",
                        "services", map,
                        "loadBalancer", loadBalancerRegistry.getStats(),
                        "timestamp", System.currentTimeMillis()
                ));
    }

    @GetMapping("/api/health/lb")
    public ResponseEntity<Map<String, Object>> loadBalancerStats() {
        return ResponseEntity.ok(Map.of(
                "status", "ok",
                "pools", loadBalancerRegistry.getStats(),
                "timestamp", System.currentTimeMillis()
        ));
    }
}
