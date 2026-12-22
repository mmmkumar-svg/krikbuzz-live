package com.krikbuzz.match.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.krikbuzz.common.security.JwtUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.client.RestClient;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Configuration
public class MatchConfig {

    @Bean
    public JwtUtil jwtUtil(
            @Value("${krikbuzz.jwt.secret:krikbuzz-live-super-secret-hs256-key-change-me-in-production-2026}") String secret,
            @Value("${krikbuzz.jwt.expiry-minutes:1440}") long expiryMinutes
    ) {
        return new JwtUtil(secret, expiryMinutes);
    }

    @Bean
    public ObjectMapper objectMapper() {
        return new ObjectMapper().registerModule(new JavaTimeModule());
    }

    @Bean
    public StringRedisTemplate stringRedisTemplate(RedisConnectionFactory factory) {
        return new StringRedisTemplate(factory);
    }

    @Bean
    public RestClient aiRestClient(@Value("${krikbuzz.services.ai:http://localhost:8084}") String aiBaseUrl) {
        return RestClient.builder().baseUrl(aiBaseUrl).build();
    }

    @Bean(destroyMethod = "shutdown")
    public ExecutorService aiAsyncExecutor() {
        return Executors.newFixedThreadPool(4);
    }
}
