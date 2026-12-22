package com.krikbuzz.gateway.filter;

import com.krikbuzz.common.model.UserProfile;
import com.krikbuzz.common.security.JwtUtil;
import com.krikbuzz.common.security.SecurityHeaders;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.Optional;
import java.util.UUID;

/**
 * Global gateway filter that runs on every incoming request:
 * 1. Adds a unique X-Request-Id header for tracking logs across services.
 * 2. Strips any fake X-User-* headers sent by clients (prevents spoofing admin).
 * 3. Verifies the Bearer JWT token and attaches trusted X-User-* headers.
 */
@Component
public class IdentityPropagationFilter implements GlobalFilter, Ordered {

    private final JwtUtil jwtUtil;

    public IdentityPropagationFilter(
            @Value("${krikbuzz.jwt.secret:krikbuzz-live-super-secret-hs256-key-change-me-in-production-2026}") String secret,
            @Value("${krikbuzz.jwt.expiry-minutes:1440}") long expiryMinutes
    ) {
        this.jwtUtil = new JwtUtil(secret, expiryMinutes);
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest incoming = exchange.getRequest();
        String existingReqId = incoming.getHeaders().getFirst(SecurityHeaders.REQUEST_ID);
        String requestId = (existingReqId == null || existingReqId.isBlank())
                ? UUID.randomUUID().toString()
                : existingReqId;

        ServerHttpRequest.Builder mutated = incoming.mutate()
                .headers(headers -> {
                    headers.remove(SecurityHeaders.USER_ID);
                    headers.remove(SecurityHeaders.USER_EMAIL);
                    headers.remove(SecurityHeaders.USER_NAME);
                    headers.remove(SecurityHeaders.USER_ROLE);
                    headers.set(SecurityHeaders.REQUEST_ID, requestId);
                });

        String token = JwtUtil.extractBearer(incoming.getHeaders().getFirst("Authorization"));
        if (token != null) {
            Optional<UserProfile> userOpt = jwtUtil.verify(token);
            if (userOpt.isPresent()) {
                UserProfile user = userOpt.get();
                mutated.header(SecurityHeaders.USER_ID, user.id());
                mutated.header(SecurityHeaders.USER_EMAIL, user.email());
                mutated.header(SecurityHeaders.USER_NAME, user.name());
                mutated.header(SecurityHeaders.USER_ROLE, user.role().getValue());
            }
        }

        exchange.getResponse().getHeaders().set(SecurityHeaders.REQUEST_ID, requestId);
        return chain.filter(exchange.mutate().request(mutated.build()).build());
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
