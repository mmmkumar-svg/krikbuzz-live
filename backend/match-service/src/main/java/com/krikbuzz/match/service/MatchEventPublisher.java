package com.krikbuzz.match.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.common.model.RealtimeEnvelope;
import com.krikbuzz.common.redis.RedisChannels;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Publishes domain events to Redis Pub/Sub after MongoDB commit (commit-before-publish).
 * When redisEnabled=false (bare single-machine dev without Redis), bridges directly
 * to realtime-hub's /internal/realtime/publish endpoint so WebSockets still fan out in <50ms.
 */
@Service
public class MatchEventPublisher {
    private static final Logger log = LoggerFactory.getLogger(MatchEventPublisher.class);

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final boolean redisEnabled;
    private final RestClient hubRestClient;

    public MatchEventPublisher(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Value("${krikbuzz.redis.enabled:true}") boolean redisEnabled,
            @Value("${krikbuzz.services.realtime-http:http://localhost:8085}") String hubUrl
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.redisEnabled = redisEnabled;
        this.hubRestClient = RestClient.builder().baseUrl(hubUrl).build();
    }

    public void publish(RealtimeEnvelope envelope) {
        if (envelope == null || envelope.matchId() == null) {
            return;
        }
        String json;
        try {
            json = objectMapper.writeValueAsString(envelope);
        } catch (Exception ex) {
            log.warn("Serialization failed for match={} type={}: {}", envelope.matchId(), envelope.type(), ex.getMessage());
            return;
        }
        if (redisEnabled) {
            try {
                String channel = RedisChannels.matchEventsChannel(envelope.matchId());
                redisTemplate.convertAndSend(channel, json);
                return;
            } catch (Exception ex) {
                log.warn("Redis publish failed for match={} type={} seq={}: {} — trying HTTP bridge",
                        envelope.matchId(), envelope.type(), envelope.seq(), ex.getMessage());
            }
        }
        try {
            hubRestClient.post()
                    .uri("/internal/realtime/publish")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(json)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.debug("Direct realtime-hub bridge unavailable: {}", ex.getMessage());
        }
    }
}
