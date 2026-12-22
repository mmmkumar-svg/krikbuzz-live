package com.krikbuzz.realtime.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.realtime.service.RealtimeRoomManager;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping
public class RealtimeStatsController {

    private final RealtimeRoomManager roomManager;
    private final ObjectMapper objectMapper;

    public RealtimeStatsController(RealtimeRoomManager roomManager, ObjectMapper objectMapper) {
        this.roomManager = roomManager;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/api/realtime/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "service", "realtime-hub",
                "instanceId", roomManager.getInstanceId(),
                "timestamp", System.currentTimeMillis()
        );
    }

    @GetMapping("/api/realtime/stats")
    public Map<String, Object> stats() {
        Map<String, Object> res = new LinkedHashMap<>(roomManager.stats());
        res.put("timestamp", System.currentTimeMillis());
        return res;
    }

    /**
     * Direct local-dev bridge used ONLY when krikbuzz.redis.enabled=false.
     * In production/Docker, Redis Pub/Sub drives all hub instances simultaneously.
     */
    @PostMapping("/internal/realtime/publish")
    public Map<String, Object> internalPublish(@RequestBody String rawJson) {
        try {
            JsonNode node = objectMapper.readTree(rawJson);
            String matchId = node.path("matchId").asText("");
            if (!matchId.isBlank()) {
                roomManager.broadcastFromRedis(matchId, rawJson);
                return Map.of("published", true, "matchId", matchId, "instanceId", roomManager.getInstanceId());
            }
        } catch (Exception ignored) {}
        return Map.of("published", false);
    }
}
