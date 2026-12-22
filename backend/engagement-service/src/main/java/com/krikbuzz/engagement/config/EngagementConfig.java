package com.krikbuzz.engagement.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.engagement.service.PredictionScoringListener;
import com.krikbuzz.common.redis.RedisChannels;
import com.krikbuzz.common.security.JwtUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.PatternTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.web.client.RestClient;

@Configuration
public class EngagementConfig {

    @Bean
    public JwtUtil jwtUtil(
            @Value("${krikbuzz.jwt.secret:krikbuzz-live-super-secret-hs256-key-change-me-in-production-2026}") String secret,
            @Value("${krikbuzz.jwt.expiry-minutes:1440}") long expiryMinutes
    ) {
        return new JwtUtil(secret, expiryMinutes);
    }

    @Bean
    public ObjectMapper objectMapper() {
        return new ObjectMapper();
    }

    @Bean
    public StringRedisTemplate stringRedisTemplate(RedisConnectionFactory factory) {
        return new StringRedisTemplate(factory);
    }

    @Bean
    public RestClient aiRestClient(@Value("${krikbuzz.services.ai:http://localhost:8084}") String aiBaseUrl) {
        return RestClient.builder().baseUrl(aiBaseUrl).build();
    }

    @Bean
    @ConditionalOnProperty(name = "krikbuzz.redis.enabled", havingValue = "true", matchIfMissing = true)
    public RedisMessageListenerContainer redisListenerContainer(
            RedisConnectionFactory factory,
            PredictionScoringListener listener
    ) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(factory);
        container.addMessageListener(listener, new PatternTopic(RedisChannels.MATCH_EVENTS_PATTERN));
        return container;
    }
}
