package com.krikbuzz.realtime.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.realtime.service.RealtimeRoomManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.Map;

@Component
public class MatchWebSocketHandler extends TextWebSocketHandler {
    private static final Logger log = LoggerFactory.getLogger(MatchWebSocketHandler.class);

    private final RealtimeRoomManager roomManager;
    private final ObjectMapper objectMapper;

    public MatchWebSocketHandler(RealtimeRoomManager roomManager, ObjectMapper objectMapper) {
        this.roomManager = roomManager;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        URI uri = session.getUri();
        Map<String, String> params = uri != null
                ? UriComponentsBuilder.fromUri(uri).build().getQueryParams().toSingleValueMap()
                : Map.of();
        String matchId = params.getOrDefault("matchId", "demo");
        Long since = null;
        if (params.containsKey("since") && !params.get("since").isBlank()) {
            try {
                since = Math.max(0L, Long.parseLong(params.get("since")));
            } catch (NumberFormatException ignored) {
                since = 0L;
            }
        }
        roomManager.register(session, matchId, since);
        log.debug("WS connected session={} matchId={} since={}", session.getId(), matchId, since);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        String payload = message.getPayload();
        if (payload != null && payload.contains("ping")) {
            try {
                session.sendMessage(new TextMessage(objectMapper.writeValueAsString(Map.of(
                        "type", "pong",
                        "serverTs", System.currentTimeMillis(),
                        "instanceId", roomManager.getInstanceId()
                ))));
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        roomManager.unregister(session);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        roomManager.unregister(session);
    }
}
