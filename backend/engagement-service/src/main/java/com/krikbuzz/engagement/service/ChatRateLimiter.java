package com.krikbuzz.engagement.service;

import com.krikbuzz.common.redis.RedisChannels;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Distributed sliding-window rate limiter (5 messages per 10 seconds per user per match).
 * Primary: Atomic Redis Lua script operating on a Sorted Set (ZREMRANGEBYSCORE + ZCARD + ZADD + PEXPIRE)
 *          so rate limits stay strictly enforced across ALL engagement-service replicas.
 * Fallback: Thread-safe local sliding window deque if Redis is temporarily unreachable.
 */
@Service
public class ChatRateLimiter {
    private static final Logger log = LoggerFactory.getLogger(ChatRateLimiter.class);

    public static final int MAX_MESSAGES = 5;
    public static final long WINDOW_MS = 10_000L;

    private static final String LUA_SCRIPT = """
            local key = KEYS[1]
            local now = tonumber(ARGV[1])
            local window = tonumber(ARGV[2])
            local limit = tonumber(ARGV[3])
            local member = ARGV[4]
            redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
            local count = redis.call('ZCARD', key)
            if count >= limit then
                local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
                local retry = window
                if #oldest >= 2 then
                    retry = math.max(100, window - (now - tonumber(oldest[2])))
                end
                return {0, count, retry}
            end
            redis.call('ZADD', key, now, member)
            redis.call('PEXPIRE', key, window + 1000)
            return {1, count + 1, 0}
            """;

    private final StringRedisTemplate redisTemplate;
    private final boolean redisEnabled;
    private final DefaultRedisScript<List> redisScript;
    private final ConcurrentHashMap<String, Deque<Long>> localWindows = new ConcurrentHashMap<>();

    public ChatRateLimiter(
            StringRedisTemplate redisTemplate,
            @Value("${krikbuzz.redis.enabled:true}") boolean redisEnabled
    ) {
        this.redisTemplate = redisTemplate;
        this.redisEnabled = redisEnabled;
        this.redisScript = new DefaultRedisScript<>();
        this.redisScript.setScriptText(LUA_SCRIPT);
        this.redisScript.setResultType(List.class);
    }

    public RateLimitResult tryAcquire(String matchId, String userId) {
        String key = RedisChannels.chatRateLimitKey(matchId, userId);
        long now = System.currentTimeMillis();
        if (redisEnabled) {
            try {
                @SuppressWarnings("unchecked")
                List<Long> res = redisTemplate.execute(
                        redisScript,
                        List.of(key),
                        String.valueOf(now),
                        String.valueOf(WINDOW_MS),
                        String.valueOf(MAX_MESSAGES),
                        now + "-" + UUID.randomUUID()
                );
                if (res != null && res.size() >= 3) {
                    boolean allowed = res.get(0) == 1L;
                    long count = res.get(1);
                    long retryMs = res.get(2);
                    return new RateLimitResult(allowed, (int) count, MAX_MESSAGES, retryMs, "redis-lua");
                }
            } catch (Exception ex) {
                log.debug("Redis rate-limiter fallback to local window: {}", ex.getMessage());
            }
        }
        return tryAcquireLocal(key, now);
    }

    private RateLimitResult tryAcquireLocal(String key, long now) {
        Deque<Long> deque = localWindows.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (deque) {
            long cutoff = now - WINDOW_MS;
            while (!deque.isEmpty() && deque.peekFirst() <= cutoff) {
                deque.pollFirst();
            }
            if (deque.size() >= MAX_MESSAGES) {
                long oldest = deque.peekFirst();
                long retryMs = Math.max(100L, WINDOW_MS - (now - oldest));
                return new RateLimitResult(false, deque.size(), MAX_MESSAGES, retryMs, "local-memory");
            }
            deque.addLast(now);
            return new RateLimitResult(true, deque.size(), MAX_MESSAGES, 0L, "local-memory");
        }
    }

    public record RateLimitResult(boolean allowed, int used, int limit, long retryAfterMs, String backend) {}
}
