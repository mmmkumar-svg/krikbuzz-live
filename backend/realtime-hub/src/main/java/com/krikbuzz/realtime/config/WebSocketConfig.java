package com.krikbuzz.realtime.config;

import com.krikbuzz.common.redis.RedisChannels;
import com.krikbuzz.realtime.service.RedisFanoutSubscriber;
import com.krikbuzz.realtime.websocket.MatchWebSocketHandler;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.PatternTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final MatchWebSocketHandler handler;

    public WebSocketConfig(MatchWebSocketHandler handler) {
        this.handler = handler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws")
                .setAllowedOriginPatterns("*");
    }

    @Bean
    @ConditionalOnProperty(name = "krikbuzz.redis.enabled", havingValue = "true", matchIfMissing = true)
    public RedisMessageListenerContainer redisListenerContainer(
            RedisConnectionFactory factory,
            RedisFanoutSubscriber subscriber
    ) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(factory);
        container.addMessageListener(subscriber, new PatternTopic(RedisChannels.MATCH_EVENTS_PATTERN));
        return container;
    }
}
