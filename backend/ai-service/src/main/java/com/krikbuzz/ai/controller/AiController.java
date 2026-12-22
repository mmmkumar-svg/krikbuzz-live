package com.krikbuzz.ai.controller;

import com.krikbuzz.ai.service.AskMatchService;
import com.krikbuzz.ai.service.CommentaryService;
import com.krikbuzz.ai.service.InningsSummaryService;
import com.krikbuzz.ai.service.LlmAdapterService;
import com.krikbuzz.ai.service.ModerationService;
import com.krikbuzz.common.error.ApiException;
import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.InningsAiSummary;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
public class AiController {

    private final AskMatchService askMatchService;
    private final CommentaryService commentaryService;
    private final ModerationService moderationService;
    private final InningsSummaryService inningsSummaryService;
    private final LlmAdapterService llmAdapter;

    public AiController(
            AskMatchService askMatchService,
            CommentaryService commentaryService,
            ModerationService moderationService,
            InningsSummaryService inningsSummaryService,
            LlmAdapterService llmAdapter
    ) {
        this.askMatchService = askMatchService;
        this.commentaryService = commentaryService;
        this.moderationService = moderationService;
        this.inningsSummaryService = inningsSummaryService;
        this.llmAdapter = llmAdapter;
    }

    @GetMapping("/api/ai/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "service", "ai-service",
                "llmProvider", llmAdapter.getActiveProvider(),
                "timestamp", System.currentTimeMillis()
        );
    }

    @GetMapping("/api/ai/status")
    public Map<String, Object> status() {
        return Map.of(
                "provider", llmAdapter.getActiveProvider(),
                "guardrails", Map.of(
                        "numericFactVerifier", true,
                        "promptInjectionGuard", true,
                        "outOfScopeRefusal", true,
                        "chatModerationLayers", 3
                )
        );
    }

    @PostMapping("/api/matches/{id}/ask")
    public AskMatchService.AskResponse askMatch(
            @PathVariable String id,
            @Valid @RequestBody AskRequest req
    ) {
        return askMatchService.ask(id, req.question());
    }

    @PostMapping("/internal/ai/commentary")
    public CommentaryService.CommentaryResult commentary(@RequestBody BallEvent ball) {
        return commentaryService.generate(ball);
    }

    @PostMapping("/internal/ai/moderate")
    public ModerationService.ModerationResult moderate(@RequestBody Map<String, String> body) {
        return moderationService.moderate(body.getOrDefault("text", ""));
    }

    @PostMapping("/internal/ai/innings-summary")
    public ResponseEntity<InningsAiSummary> inningsSummary(@RequestBody Map<String, Object> body) {
        String matchId = String.valueOf(body.getOrDefault("matchId", "demo"));
        int roundNumber = body.get("roundNumber") instanceof Number n ? n.intValue() : 1;
        int innings = body.get("innings") instanceof Number n ? n.intValue() : 1;
        InningsAiSummary summary = inningsSummaryService.generateAndSave(matchId, roundNumber, innings);
        return summary != null ? ResponseEntity.ok(summary) : ResponseEntity.noContent().build();
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> handleApi(ApiException ex) {
        return ResponseEntity.status(ex.getStatus()).body(Map.of(
                "error", ex.getCode(),
                "message", ex.getMessage()
        ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        return ResponseEntity.badRequest().body(Map.of(
                "error", "VALIDATION_ERROR",
                "message", "Question must be between 1 and 400 characters"
        ));
    }

    public record AskRequest(@NotBlank @Size(max = 400) String question) {}
}
