package com.krikbuzz.common.security;

public final class SecurityHeaders {
    private SecurityHeaders() {}

    public static final String USER_ID = "X-User-Id";
    public static final String USER_EMAIL = "X-User-Email";
    public static final String USER_NAME = "X-User-Name";
    public static final String USER_ROLE = "X-User-Role";
    public static final String REQUEST_ID = "X-Request-Id";
    public static final String INTERNAL_KEY = "X-Internal-Service-Key";
}
