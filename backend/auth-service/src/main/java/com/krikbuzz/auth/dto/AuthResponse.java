package com.krikbuzz.auth.dto;

import com.krikbuzz.common.model.UserProfile;

/**
 * Standard response body returned by signup and login endpoints.
 */
public record AuthResponse(String token, UserProfile user) {}
