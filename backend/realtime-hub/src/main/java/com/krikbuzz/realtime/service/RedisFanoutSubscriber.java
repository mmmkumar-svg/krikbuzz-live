package com.krikbuzz.realtime.service;

import com.krikbuzz.common.redis.RedisChannels;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;

@Component
public class RedisFanoutSubscriber implements MessageListener {
    private static final Logger log = LoggerFactory.getLogger(RedisFanoutSubscriber.class);

    private final RealtimeRoomManager roomManager;

    public RedisFanoutSubscriber(RealtimeRoomManager roomManager) {
        this.roomManager = roomManager;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            String channel = new String(message.getChannel(), StandardCharsets.UTF_8);
            String matchId = RedisChannels.extractMatchIdFromChannel(channel);
            if (matchId == null) return;
            String body = new String(message.getBody(), StandardCharsets.UTF_8);
            roomManager.broadcastFromRedis(matchId, body);
        } catch (Exception ex) {
            log.warn("Error handling Redis Pub/Sub event: {}", ex.getMessage());
        }
    }
}
