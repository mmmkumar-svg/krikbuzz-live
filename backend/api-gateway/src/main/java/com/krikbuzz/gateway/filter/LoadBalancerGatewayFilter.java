package com.krikbuzz.gateway.filter;

import com.krikbuzz.gateway.loadbalancer.LoadBalancerRegistry;
import com.krikbuzz.gateway.loadbalancer.LoadBalancerRegistry.BackendNode;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.cloud.gateway.route.Route;
import org.springframework.cloud.gateway.support.ServerWebExchangeUtils;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.util.UriComponentsBuilder;
import reactor.core.publisher.Mono;

import java.net.URI;
import java.util.Optional;

/**
 * Health-aware Round-Robin Load Balancer filter for Spring Cloud Gateway.
 * Runs after RouteToRequestUrlFilter (order 10000) and before Netty/WebSocket routing filters,
 * rewriting the target host/port to the selected healthy backend instance.
 */
@Component
public class LoadBalancerGatewayFilter implements GlobalFilter, Ordered {

    private final LoadBalancerRegistry registry;

    public LoadBalancerGatewayFilter(LoadBalancerRegistry registry) {
        this.registry = registry;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        Route route = exchange.getAttribute(ServerWebExchangeUtils.GATEWAY_ROUTE_ATTR);
        URI currentUrl = exchange.getAttribute(ServerWebExchangeUtils.GATEWAY_REQUEST_URL_ATTR);
        if (route == null || currentUrl == null) {
            return chain.filter(exchange);
        }

        Optional<BackendNode> nodeOpt = registry.nextNode(route.getId());
        if (nodeOpt.isEmpty()) {
            return chain.filter(exchange);
        }

        BackendNode node = nodeOpt.get();
        node.incrementRequests();
        URI targetBase = node.uri();

        URI rewritten = UriComponentsBuilder.fromUri(currentUrl)
                .scheme(targetBase.getScheme())
                .host(targetBase.getHost())
                .port(targetBase.getPort())
                .build(true)
                .toUri();

        exchange.getAttributes().put(ServerWebExchangeUtils.GATEWAY_REQUEST_URL_ATTR, rewritten);

        if (!"ws".equalsIgnoreCase(targetBase.getScheme()) && !"wss".equalsIgnoreCase(targetBase.getScheme())) {
            String nodeLabel = targetBase.getHost() + (targetBase.getPort() > 0 ? ":" + targetBase.getPort() : "");
            exchange.getResponse().getHeaders().set("X-LoadBalancer-Node", nodeLabel);
        }

        long started = System.currentTimeMillis();
        return chain.filter(exchange)
                .doOnSuccess(v -> registry.recordSuccess(node, System.currentTimeMillis() - started))
                .doOnError(err -> registry.recordFailure(node));
    }

    @Override
    public int getOrder() {
        return 10050;
    }
}
