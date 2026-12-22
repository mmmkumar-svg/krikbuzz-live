package com.krikbuzz.match.controller;

import com.krikbuzz.common.error.ApiException;
import com.krikbuzz.match.model.PushSubscriptionDocument;
import com.krikbuzz.match.service.BallEngineService;
import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.MatchInfo;
import com.krikbuzz.common.model.Role;
import com.krikbuzz.common.model.UserProfile;
import com.krikbuzz.common.security.JwtUtil;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class MatchController {

    private final BallEngineService ballEngineService;
    private final JwtUtil jwtUtil;
    private final MongoTemplate mongoTemplate;

    public MatchController(BallEngineService ballEngineService, JwtUtil jwtUtil, MongoTemplate mongoTemplate) {
        this.ballEngineService = ballEngineService;
        this.jwtUtil = jwtUtil;
        this.mongoTemplate = mongoTemplate;
    }

    @GetMapping("/matches/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "service", "match-service", "timestamp", System.currentTimeMillis());
    }

    @GetMapping("/matches")
    public Map<String, Object> listMatches() {
        List<MatchInfo> matches = ballEngineService.listMatches();
        return Map.of("matches", matches);
    }

    @GetMapping("/matches/{id}")
    public MatchInfo getMatch(@PathVariable String id) {
        return ballEngineService.getMatch(id);
    }

    @GetMapping("/matches/{id}/scorecard")
    public Map<String, Object> getScorecard(@PathVariable String id) {
        MatchInfo match = ballEngineService.getMatch(id);
        return Map.of(
                "matchId", match.id(),
                "title", match.title(),
                "venue", match.venue(),
                "roundNumber", match.roundNumber(),
                "lastSeq", match.lastSeq(),
                "scoreboard", match.scoreboard(),
                "summaries", ballEngineService.getInningsSummaries(id)
        );
    }

    @GetMapping("/matches/{id}/balls")
    public Map<String, Object> getBalls(
            @PathVariable String id,
            @RequestParam(name = "since", defaultValue = "0") long since,
            @RequestParam(name = "limit", defaultValue = "2000") int limit
    ) {
        long safeSince = Math.max(0, since);
        List<BallEvent> balls = ballEngineService.getBallsSince(id, safeSince, limit);
        return Map.of("balls", balls, "since", safeSince, "count", balls.size());
    }

    @GetMapping("/matches/{id}/summaries")
    public Map<String, Object> getSummaries(@PathVariable String id) {
        return Map.of("matchId", id, "summaries", ballEngineService.getInningsSummaries(id));
    }

    /**
     * ADMIN-ONLY endpoint — strictly verifies Bearer JWT and Role.ADMIN inside match-service!
     */
    @PostMapping("/matches/{id}/simulate")
    public ResponseEntity<Map<String, Object>> simulateBall(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody(required = false) SimulateRequest body
    ) {
        String token = JwtUtil.extractBearer(authHeader);
        UserProfile user = jwtUtil.verify(token)
                .orElseThrow(() -> new ApiException(401, "UNAUTHORIZED", "Valid Bearer token required"));
        if (user.role() != Role.ADMIN) {
            throw new ApiException(403, "FORBIDDEN", "Admin role is required to simulate deliveries");
        }
        String outcome = body != null ? body.outcome() : null;
        BallEngineService.DeliveryResult result = ballEngineService.deliverNextBall(id, outcome, true);

        // Record admin action in audit_logs collection
        Map<String, Object> audit = new java.util.LinkedHashMap<>();
        audit.put("action", "SIMULATE_BALL");
        audit.put("matchId", id);
        audit.put("adminId", user.id());
        audit.put("adminEmail", user.email());
        audit.put("outcome", outcome != null ? outcome : "RANDOM");
        audit.put("seq", result.ball() != null ? result.ball().seq() : null);
        audit.put("ts", System.currentTimeMillis());
        mongoTemplate.insert(audit, "audit_logs");

        if (result.ball() == null) {
            return ResponseEntity.ok(Map.of("status", "match_complete", "scoreboard", result.scoreboard()));
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "type", "ball",
                "seq", result.ball().seq(),
                "ball", result.ball(),
                "scoreboard", result.scoreboard()
        ));
    }

    @GetMapping("/matches/admin/audit")
    public Map<String, Object> getAuditLogs(
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        String token = JwtUtil.extractBearer(authHeader);
        UserProfile user = jwtUtil.verify(token)
                .orElseThrow(() -> new ApiException(401, "UNAUTHORIZED", "Valid Bearer token required"));
        if (user.role() != Role.ADMIN) {
            throw new ApiException(403, "FORBIDDEN", "Admin role required");
        }
        var q = new org.springframework.data.mongodb.core.query.Query()
                .with(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "ts"))
                .limit(30);
        var logs = mongoTemplate.find(q, Map.class, "audit_logs");
        var modLogs = mongoTemplate.find(q, Map.class, "moderation_audit");
        return Map.of("auditLogs", logs, "moderationLogs", modLogs);
    }

    @GetMapping("/push/vapid-public-key")
    public Map<String, Object> vapidPublicKey() {
        return Map.of(
                "configured", true,
                "mode", "browser-notification-and-sw",
                "publicKey", "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"
        );
    }

    @PostMapping("/matches/{id}/push/subscribe")
    public Map<String, Object> subscribePush(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody Map<String, Object> body
    ) {
        String userId = jwtUtil.verify(JwtUtil.extractBearer(authHeader)).map(UserProfile::id).orElse("guest");
        String endpoint = String.valueOf(body.getOrDefault("endpoint", "local-browser://" + userId));
        @SuppressWarnings("unchecked")
        Map<String, String> keys = body.get("keys") instanceof Map<?, ?> m
                ? (Map<String, String>) m : Map.of();
        String hash = sha256(id + ":" + endpoint);
        PushSubscriptionDocument sub = new PushSubscriptionDocument(hash, id, userId, endpoint, keys);
        mongoTemplate.save(sub);
        return Map.of("subscribed", true, "matchId", id, "subscriptionId", hash);
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> handleApi(ApiException ex) {
        return ResponseEntity.status(ex.getStatus()).body(Map.of(
                "error", ex.getCode(),
                "message", ex.getMessage(),
                "details", ex.getDetails()
        ));
    }

    private String sha256(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(s.getBytes(StandardCharsets.UTF_8))).substring(0, 24);
        } catch (Exception e) {
            return Integer.toHexString(s.hashCode());
        }
    }

    public record SimulateRequest(String outcome) {}
}
