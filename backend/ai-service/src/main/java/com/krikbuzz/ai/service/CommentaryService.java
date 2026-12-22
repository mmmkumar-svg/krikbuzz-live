package com.krikbuzz.ai.service;

import com.krikbuzz.common.ai.NumericFactVerifier;
import com.krikbuzz.common.model.BallEvent;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

/**
 * M6a: One concise line of grounded commentary generated strictly from ball data only.
 * Passes every LLM draft through NumericFactVerifier before returning.
 */
@Service
public class CommentaryService {

    private final LlmAdapterService llmAdapter;

    public CommentaryService(LlmAdapterService llmAdapter) {
        this.llmAdapter = llmAdapter;
    }

    public CommentaryResult generate(BallEvent ball) {
        String deterministic = buildDeterministicLine(ball);
        if ("deterministic".equals(llmAdapter.getActiveProvider())) {
            return new CommentaryResult(deterministic, "grounded-engine", true);
        }

        Set<String> allowed = new HashSet<>();
        allowed.add(String.valueOf(ball.runs()));
        allowed.add(String.valueOf(ball.extraRuns()));
        allowed.add(String.valueOf(ball.totalRuns()));
        allowed.add(String.valueOf(ball.over()));
        allowed.add(String.valueOf(ball.ballInOver()));
        allowed.add(ball.overLabel());
        allowed.add(String.valueOf(ball.scoreAfter()));
        allowed.add(String.valueOf(ball.wicketsAfter()));
        allowed.add(ball.oversAfter());
        allowed.add(String.valueOf(ball.runRateAfter()));
        if (ball.target() != null) allowed.add(String.valueOf(ball.target()));
        if (ball.runsNeeded() != null) allowed.add(String.valueOf(ball.runsNeeded()));
        if (ball.ballsRemaining() != null) allowed.add(String.valueOf(ball.ballsRemaining()));

        String system = """
                You are Krikbuzz Live's crisp TV cricket commentator.
                Write EXACTLY ONE energetic sentence (max 24 words) describing ONLY the delivery facts provided.
                STRICT RULE: Do NOT invent any players, speeds, distances, stadium facts, or numbers not in the JSON facts.
                """;
        String user = String.format(
                "Ball facts: over=%s, batter=%s, bowler=%s, battingTeam=%s, runs=%d, extraType=%s, extraRuns=%d, wicket=%s, wicketType=%s, scoreAfter=%d/%d, oversAfter=%s, freeHit=%s, runsNeeded=%s, ballsRemaining=%s",
                ball.overLabel(), ball.batter(), ball.bowler(), ball.battingTeam(),
                ball.runs(), ball.extraType(), ball.extraRuns(), ball.wicket(),
                ball.wicketType(), ball.scoreAfter(), ball.wicketsAfter(), ball.oversAfter(),
                ball.freeHit(), ball.runsNeeded(), ball.ballsRemaining()
        );
        Optional<String> draftOpt = llmAdapter.complete(system, user, 60);
        if (draftOpt.isPresent()) {
            String draft = draftOpt.get().replaceAll("\\s+", " ").replaceAll("^\"|\"$", "").trim();
            NumericFactVerifier.VerificationResult vr = NumericFactVerifier.verify(draft, allowed, false);
            if (vr.verified() && draft.length() <= 220) {
                return new CommentaryResult(draft, llmAdapter.getActiveProvider() + "+verified", true);
            }
        }
        return new CommentaryResult(deterministic, "grounded-fallback", true);
    }

    private String buildDeterministicLine(BallEvent b) {
        String scoreTag = b.battingTeam() + " " + b.scoreAfter() + "/" + b.wicketsAfter() + " (" + b.oversAfter() + ")";
        String chaseTag = (b.runsNeeded() != null && b.ballsRemaining() != null && !b.matchEnded())
                ? " — need " + b.runsNeeded() + " off " + b.ballsRemaining() + "."
                : ".";

        if (b.wicket()) {
            String wt = b.wicketType() == null ? "out" : b.wicketType().toLowerCase();
            return "WICKET! " + b.bowler() + " strikes — " + b.batter() + " is " + wt
                    + (b.fielder() != null ? " (" + b.fielder() + ")" : "") + "! " + scoreTag + chaseTag;
        }
        if ("WIDE".equals(b.extraType())) {
            return "Wide ball! " + b.bowler() + " drifts off line, conceding " + b.extraRuns()
                    + " extra. " + scoreTag + chaseTag;
        }
        if ("NO_BALL".equals(b.extraType())) {
            return "No-ball by " + b.bowler() + "! " + (b.runs() > 0 ? b.batter() + " takes " + b.runs() + " plus the extra. " : "")
                    + "Free hit next! " + scoreTag + chaseTag;
        }
        if ("LEG_BYE".equals(b.extraType())) {
            return "Clips the pad of " + b.batter() + " off " + b.bowler() + " for " + b.extraRuns()
                    + " leg bye. " + scoreTag + chaseTag;
        }
        if ("BYE".equals(b.extraType())) {
            return "Beats everyone — " + b.extraRuns() + " bye taken. " + scoreTag + chaseTag;
        }
        return switch (b.runs()) {
            case 6 -> "SIX! " + b.batter() + " launches " + b.bowler() + " high over the rope for 6! " + scoreTag + chaseTag;
            case 4 -> "FOUR! " + b.batter() + " times " + b.bowler() + " beautifully to the boundary! " + scoreTag + chaseTag;
            case 3 -> b.batter() + " threads the gap off " + b.bowler() + " and races back for 3. " + scoreTag + chaseTag;
            case 2 -> "Good running — " + b.batter() + " works " + b.bowler() + " into the deep for 2. " + scoreTag + chaseTag;
            case 1 -> "Smart strike rotation as " + b.batter() + " nudges " + b.bowler() + " for 1. " + scoreTag + chaseTag;
            default -> "Dot ball! " + b.bowler() + " hits a disciplined line to " + b.batter() + ". " + scoreTag + chaseTag;
        };
    }

    public record CommentaryResult(String commentary, String source, boolean verified) {}
}
