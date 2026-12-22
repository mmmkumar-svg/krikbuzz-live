package com.krikbuzz.common.redis;

public final class RedisChannels {
    private RedisChannels() {}

    public static final String MATCH_EVENTS_PATTERN = "krikbuzz:match:*:events";
    public static final String MATCH_EVENTS_PREFIX = "krikbuzz:match:";
    public static final String MATCH_EVENTS_SUFFIX = ":events";

    public static String matchEventsChannel(String matchId) {
        return MATCH_EVENTS_PREFIX + matchId + MATCH_EVENTS_SUFFIX;
    }

    public static String chatRateLimitKey(String matchId, String userId) {
        return "krikbuzz:rl:chat:" + matchId + ":" + userId;
    }

    public static String extractMatchIdFromChannel(String channel) {
        if (channel == null || !channel.startsWith(MATCH_EVENTS_PREFIX) || !channel.endsWith(MATCH_EVENTS_SUFFIX)) {
            return null;
        }
        return channel.substring(MATCH_EVENTS_PREFIX.length(), channel.length() - MATCH_EVENTS_SUFFIX.length());
    }
}
