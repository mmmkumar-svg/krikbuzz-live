package com.krikbuzz.engagement.controller;

import com.krikbuzz.common.cricket.PredictionScorer;
import com.krikbuzz.engagement.model.ChatMessageDocument;
import com.krikbuzz.engagement.model.PredictionDocument;
import com.krikbuzz.engagement.service.ChatRateLimiter;
import com.krikbuzz.engagement.service.PredictionScoringService;
import com.krikbuzz.common.error.ApiException;
import com.krikbuzz.common.model.ChatMessageDto;
import com.krikbuzz.common.model.UserProfile;
import com.krikbuzz.common.security.JwtUtil;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.bson.Document;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

import java.util.*;

@RestController
@RequestMapping("/api")
public class EngagementController {

    private final MongoTemplate mongoTemplate;
    private final JwtUtil jwtUtil;
    private final PredictionScoringService scoringService;
    private final ChatRateLimiter chatRateLimiter;
    private final RestClient aiRestClient;

    public EngagementController(
            MongoTemplate mongoTemplate,
            JwtUtil jwtUtil,
            PredictionScoringService scoringService,
            ChatRateLimiter chatRateLimiter,
            RestClient aiRestClient
    ) {
        this.mongoTemplate = mongoTemplate;
        this.jwtUtil = jwtUtil;
        this.scoringService = scoringService;
        this.chatRateLimiter = chatRateLimiter;
        this.aiRestClient = aiRestClient;
    }

    @GetMapping("/engagement/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "service", "engagement-service", "timestamp", System.currentTimeMillis());
    }

    @PostMapping("/matches/{id}/predictions")
    public ResponseEntity<Map<String, Object>> submitPrediction(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody PredictionRequest req
    ) {
        UserProfile user = requireUser(authHeader);
        String bucket = PredictionScorer.normalizeBucket(req.bucket());
        if (!PredictionScorer.isValidBucket(bucket)) {
            throw new ApiException(400, "INVALID_BUCKET", "Bucket must be one of: 0-5, 6-10, 11+");
        }
        if (req.innings() < 1 || req.innings() > 2) {
            throw new ApiException(400, "INVALID_INNINGS", "Innings must be 1 or 2");
        }
        PredictionScoringService.MatchState state = scoringService.readMatchState(id);
        if (state == null) {
            throw new ApiException(404, "MATCH_NOT_FOUND", "Match not found: " + id);
        }
        if (req.over() < 1 || req.over() > state.maxOvers()) {
            throw new ApiException(400, "INVALID_OVER", "Over must be between 1 and " + state.maxOvers());
        }

        // Strict server-side over-locking check
        if (state.matchEnded()) {
            throw new ApiException(409, "MATCH_COMPLETE", "This match round has ended. Wait for the next round.");
        }
        if (req.innings() < state.activeInnings()) {
            throw new ApiException(409, "OVER_LOCKED", "Innings " + req.innings() + " is already complete and locked.");
        }
        if (req.innings() == state.activeInnings() && req.over() <= state.lockedThroughOver()) {
            throw new ApiException(409, "OVER_LOCKED",
                    "Over " + req.over() + " has already started and is locked for predictions. Predict over " + state.nextOpenOver() + " or later.");
        }

        PredictionDocument doc = new PredictionDocument();
        doc.setId(id + ":r" + state.roundNumber() + ":i" + req.innings() + ":o" + req.over() + ":" + user.id());
        doc.setMatchId(id);
        doc.setRoundNumber(state.roundNumber());
        doc.setInnings(req.innings());
        doc.setOver(req.over());
        doc.setUserId(user.id());
        doc.setUserName(user.name());
        doc.setBucket(bucket);
        doc.setStatus("PENDING");
        doc.setCreatedAt(System.currentTimeMillis());

        try {
            mongoTemplate.insert(doc);
        } catch (DuplicateKeyException ex) {
            throw new ApiException(409, "ALREADY_PREDICTED",
                    "You already submitted a prediction for innings " + req.innings() + " over " + req.over());
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "prediction", Map.of(
                        "id", doc.getId(),
                        "matchId", doc.getMatchId(),
                        "roundNumber", doc.getRoundNumber(),
                        "innings", doc.getInnings(),
                        "over", doc.getOver(),
                        "bucket", doc.getBucket(),
                        "status", doc.getStatus(),
                        "createdAt", doc.getCreatedAt()
                )
        ));
    }

    @GetMapping("/matches/{id}/predictions/me")
    public Map<String, Object> myPredictions(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        scoringService.scoreCompletedOvers(id);
        PredictionScoringService.MatchState state = scoringService.readMatchState(id);
        UserProfile user = jwtUtil.verify(JwtUtil.extractBearer(authHeader)).orElse(null);

        List<PredictionDocument> mine = List.of();
        Map<String, Object> stats = Map.of("points", 0, "exactHits", 0, "adjacentHits", 0, "totalPredictions", 0, "streak", 0, "rank", 0);
        if (user != null) {
            Query q = new Query(Criteria.where("matchId").is(id).and("userId").is(user.id()))
                    .with(Sort.by(Sort.Direction.DESC, "createdAt"))
                    .limit(30);
            mine = mongoTemplate.find(q, PredictionDocument.class);
            List<Map<String, Object>> board = scoringService.getLeaderboard(id);
            for (Map<String, Object> row : board) {
                if (user.id().equals(row.get("userId"))) {
                    stats = row;
                    break;
                }
            }
        }
        return Map.of(
                "matchId", id,
                "openWindow", state == null ? Map.of() : Map.of(
                        "roundNumber", state.roundNumber(),
                        "innings", state.activeInnings(),
                        "lockedThroughOver", state.lockedThroughOver(),
                        "nextOpenOver", state.nextOpenOver(),
                        "maxOvers", state.maxOvers(),
                        "matchEnded", state.matchEnded()
                ),
                "predictions", mine,
                "stats", stats,
                "rules", Map.of("exact", 10, "adjacent", 3, "buckets", List.of("0-5", "6-10", "11+"))
        );
    }

    @GetMapping("/matches/{id}/leaderboard")
    public Map<String, Object> leaderboard(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        // Self-heal scoring if any completed over still has pending predictions
        scoringService.scoreCompletedOvers(id);
        List<Map<String, Object>> entries = scoringService.getLeaderboard(id);
        UserProfile user = jwtUtil.verify(JwtUtil.extractBearer(authHeader)).orElse(null);
        Integer myRank = null;
        if (user != null) {
            for (Map<String, Object> row : entries) {
                if (user.id().equals(row.get("userId"))) {
                    myRank = (Integer) row.get("rank");
                    break;
                }
            }
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("matchId", id);
        res.put("leaderboard", entries);
        res.put("entries", entries);
        res.put("currentUserRank", myRank);
        return res;
    }

    @GetMapping("/matches/{id}/chat")
    public Map<String, Object> getChat(
            @PathVariable String id,
            @RequestParam(name = "limit", defaultValue = "60") int limit
    ) {
        Query q = new Query(Criteria.where("matchId").is(id))
                .with(Sort.by(Sort.Direction.DESC, "chatSeq"))
                .limit(Math.min(Math.max(limit, 1), 200));
        List<ChatMessageDocument> docs = mongoTemplate.find(q, ChatMessageDocument.class);
        Collections.reverse(docs);
        return Map.of(
                "matchId", id,
                "messages", docs.stream().map(ChatMessageDocument::toDto).toList()
        );
    }

    @PostMapping("/matches/{id}/chat")
    public ResponseEntity<Map<String, Object>> postChat(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody ChatRequest req
    ) {
        UserProfile user = requireUser(authHeader);
        String text = req.text().trim();
        if (text.isEmpty()) {
            throw new ApiException(400, "EMPTY_MESSAGE", "Chat message cannot be empty");
        }

        // 1. Sliding-window rate limit: 5 messages per 10 seconds per user per match
        ChatRateLimiter.RateLimitResult rl = chatRateLimiter.tryAcquire(id, user.id());
        if (!rl.allowed()) {
            long retrySec = Math.max(1, (long) Math.ceil(rl.retryAfterMs() / 1000.0));
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", String.valueOf(retrySec))
                    .body(Map.of(
                            "error", "RATE_LIMITED",
                            "message", "Rate limit exceeded: max 5 messages per 10 seconds. Try again in " + retrySec + "s.",
                            "retryAfterMs", rl.retryAfterMs(),
                            "limit", rl.limit(),
                            "backend", rl.backend()
                    ));
        }

        // 2. AI Moderation check (returns HTTP 422 on abusive/toxic content, never saved or broadcast!)
        ModerationOutcome mod = runModeration(id, user, text);
        if (!mod.allowed()) {
            // Audit blocked message for safety review (never published publicly)
            Map<String, Object> audit = new LinkedHashMap<>();
            audit.put("matchId", id);
            audit.put("userId", user.id());
            audit.put("category", mod.category());
            audit.put("reason", mod.reason());
            audit.put("provider", mod.provider());
            audit.put("ts", System.currentTimeMillis());
            mongoTemplate.insert(audit, "moderation_audit");

            return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(Map.of(
                    "error", "MESSAGE_BLOCKED",
                    "code", "MODERATION_REJECTED",
                    "category", mod.category(),
                    "reason", mod.reason(),
                    "provider", mod.provider(),
                    "message", "Message blocked by AI moderation: " + mod.reason()
            ));
        }

        // 3. Atomic chat sequence + persist + realtime fan-out
        long chatSeq = nextChatSeq(id);
        ChatMessageDocument doc = new ChatMessageDocument();
        doc.setId(id + ":chat:" + chatSeq);
        doc.setChatSeq(chatSeq);
        doc.setMatchId(id);
        doc.setUserId(user.id());
        doc.setUserName(user.name());
        doc.setUserRole(user.role().getValue());
        doc.setText(text);
        doc.setModerationProvider(mod.provider());
        doc.setTs(System.currentTimeMillis());
        mongoTemplate.insert(doc);

        ChatMessageDto dto = doc.toDto();
        scoringService.publishChatEvent(id, dto);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", dto,
                "rateLimit", Map.of("used", rl.used(), "limit", rl.limit(), "backend", rl.backend())
        ));
    }

    private ModerationOutcome runModeration(String matchId, UserProfile user, String text) {
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> res = aiRestClient.post()
                    .uri("/internal/ai/moderate")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("matchId", matchId, "userId", user.id(), "text", text))
                    .retrieve()
                    .body(Map.class);
            if (res != null && res.containsKey("allowed")) {
                boolean allowed = Boolean.TRUE.equals(res.get("allowed"));
                return new ModerationOutcome(
                        allowed,
                        String.valueOf(res.getOrDefault("category", allowed ? "SAFE" : "TOXIC")),
                        String.valueOf(res.getOrDefault("reason", allowed ? "ok" : "Abusive language detected")),
                        String.valueOf(res.getOrDefault("provider", "ai-service"))
                );
            }
        } catch (Exception ignored) {
            // Deterministic local safety guard fallback if ai-service is momentarily down
        }
        String norm = text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9\\s]", "");
        for (String term : List.of("idiot", "stupid", "moron", "bastard", "bitch", "fuck", "shit", "asshole",
                "kill yourself", "kys", "die ", "chutiya", "madarchod", "bhenchod", "gandu", "bsdk", "harami", "kamina")) {
            if (norm.contains(term)) {
                return new ModerationOutcome(false, "ABUSE_FALLBACK", "Disrespectful or abusive language is not allowed in fan chat", "local-guard");
            }
        }
        return new ModerationOutcome(true, "SAFE", "ok", "local-guard");
    }

    private long nextChatSeq(String matchId) {
        Query q = new Query(Criteria.where("_id").is("chat:" + matchId));
        Update u = new Update().inc("lastSeq", 1L);
        Document doc = mongoTemplate.findAndModify(
                q, u, FindAndModifyOptions.options().returnNew(true).upsert(true),
                Document.class, "match_counters"
        );
        return doc != null ? doc.getLong("lastSeq") : 1L;
    }

    private UserProfile requireUser(String authHeader) {
        String token = JwtUtil.extractBearer(authHeader);
        return jwtUtil.verify(token)
                .orElseThrow(() -> new ApiException(401, "UNAUTHORIZED", "Valid Bearer token required"));
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> handleApi(ApiException ex) {
        return ResponseEntity.status(ex.getStatus()).body(Map.of(
                "error", ex.getCode(),
                "message", ex.getMessage(),
                "details", ex.getDetails()
        ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String msg = ex.getBindingResult().getFieldErrors().stream()
                .map(fe -> fe.getField() + ": " + fe.getDefaultMessage())
                .findFirst().orElse("Invalid request");
        return ResponseEntity.badRequest().body(Map.of("error", "VALIDATION_ERROR", "message", msg));
    }

    public record PredictionRequest(@Min(1) int innings, @Min(1) int over, @NotBlank String bucket) {}
    public record ChatRequest(@NotBlank @Size(max = 400) String text) {}
    private record ModerationOutcome(boolean allowed, String category, String reason, String provider) {}
}
