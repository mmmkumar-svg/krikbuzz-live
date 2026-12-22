package com.krikbuzz.common.security;

import com.krikbuzz.common.model.Role;
import com.krikbuzz.common.model.UserProfile;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;

public final class JwtUtil {
    public static final String ISSUER = "krikbuzz-live";

    private final SecretKey key;
    private final long expiryMinutes;

    public JwtUtil(String secret, long expiryMinutes) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("JWT secret must be at least 32 bytes for HS256");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expiryMinutes = expiryMinutes <= 0 ? 1440 : expiryMinutes;
    }

    public String generateToken(UserProfile user) {
        Instant now = Instant.now();
        Instant exp = now.plusSeconds(expiryMinutes * 60);
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(ISSUER)
                .subject(user.id())
                .claim("email", user.email())
                .claim("name", user.name())
                .claim("role", user.role().getValue())
                .issuedAt(Date.from(now))
                .expiration(Date.from(exp))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    public Optional<UserProfile> verify(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .requireIssuer(ISSUER)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            String id = claims.getSubject();
            String email = claims.get("email", String.class);
            String name = claims.get("name", String.class);
            String roleRaw = claims.get("role", String.class);
            if (id == null || email == null) {
                return Optional.empty();
            }
            return Optional.of(new UserProfile(id, email, name == null ? email : name, Role.fromValue(roleRaw)));
        } catch (JwtException | IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    public static String extractBearer(String authorizationHeader) {
        if (authorizationHeader == null) return null;
        String trimmed = authorizationHeader.trim();
        if (trimmed.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return trimmed.substring(7).trim();
        }
        return null;
    }
}
