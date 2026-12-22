package com.krikbuzz.ai.service;

import com.krikbuzz.ai.model.MatchFactSheet;
import com.krikbuzz.common.ai.NumericFactVerifier;
import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.InningsAiSummary;
import com.krikbuzz.common.model.ScoreboardSnapshot.BatterRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.BowlerRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.InningsScoreSummary;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * G2: Generates a grounded AI innings summary with EXACTLY 3 highlights when an innings ends.
 * Persists to MongoDB `innings_summaries` and verifies all numbers via NumericFactVerifier.
 */
@Service
public class InningsSummaryService {

    private final AskMatchService askMatchService;
    private final LlmAdapterService llmAdapter;
    private final MongoTemplate mongoTemplate;

    public InningsSummaryService(AskMatchService askMatchService, LlmAdapterService llmAdapter, MongoTemplate mongoTemplate) {
        this.askMatchService = askMatchService;
        this.llmAdapter = llmAdapter;
        this.mongoTemplate = mongoTemplate;
    }

    public InningsAiSummary generateAndSave(String matchId, int roundNumber, int innings) {
        MatchFactSheet facts = askMatchService.loadFactSheet(matchId);
        InningsScoreSummary inn = innings == 1 ? facts.scoreboard().firstInnings() : facts.scoreboard().secondInnings();
        if (inn == null) {
            return null;
        }

        // Compute highest-scoring over in this innings strictly from ball data
        Map<Integer, Integer> runsByOver = new LinkedHashMap<>();
        for (BallEvent b : facts.roundBalls()) {
            if (b.innings() == innings) {
                runsByOver.merge(b.over(), b.totalRuns(), Integer::sum);
            }
        }
        Map.Entry<Integer, Integer> bigOver = runsByOver.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .orElse(Map.entry(1, 0));

        BatterRow topBat = inn.battingTable().stream()
                .max(Comparator.comparingInt(BatterRow::runs))
                .orElse(null);
        BowlerRow bestBowl = inn.bowlingTable().stream()
                .max(Comparator.comparingInt(BowlerRow::wickets).thenComparing(Comparator.comparingInt(BowlerRow::runs).reversed()))
                .orElse(null);

        String h1 = topBat != null
                ? "Top knock: " + topBat.name() + " scored " + topBat.runs() + " (" + topBat.balls() + "b, "
                + topBat.fours() + "x4, " + topBat.sixes() + "x6, SR " + topBat.strikeRate() + ")."
                : inn.battingTeam().name() + " reached " + inn.runs() + "/" + inn.wickets() + " in " + inn.overs() + " overs.";

        String h2 = bestBowl != null
                ? "Standout spell: " + bestBowl.name() + " finished with " + bestBowl.wickets() + "/" + bestBowl.runs()
                + " in " + bestBowl.overs() + " overs (Econ " + bestBowl.economy() + ")."
                : inn.bowlingTeam().name() + " claimed " + inn.wickets() + " wickets.";

        String h3 = "Momentum over: Over " + bigOver.getKey() + " was the biggest over with " + bigOver.getValue()
                + " runs, helping " + inn.battingTeam().name() + " close on " + inn.runs() + "/" + inn.wickets()
                + " (RR " + inn.runRate() + ").";

        List<String> highlights = List.of(h1, h2, h3);
        String headline = inn.battingTeam().name() + " finished Innings " + innings + " at "
                + inn.runs() + "/" + inn.wickets() + " (" + inn.overs() + " ov).";
        String provider = "grounded-engine";

        // Optional LLM polish strictly verified against allowedNumbers
        if (!"deterministic".equals(llmAdapter.getActiveProvider())) {
            String system = "Write 3 concise bullet highlights (separated by |) for a cricket innings using ONLY numbers in the facts.";
            String user = String.join(" ", highlights) + " Headline: " + headline;
            Optional<String> polished = llmAdapter.complete(system, user, 140);
            if (polished.isPresent()) {
                String[] parts = polished.get().split("\\|");
                if (parts.length == 3) {
                    List<String> candidate = Arrays.stream(parts).map(String::trim).toList();
                    if (NumericFactVerifier.verify(String.join(" ", candidate), facts.allowedNumbers(), true).verified()) {
                        highlights = candidate;
                        provider = llmAdapter.getActiveProvider() + "+verified";
                    }
                }
            }
        }

        String id = matchId + ":r" + roundNumber + ":i" + innings;
        InningsAiSummary summary = new InningsAiSummary(
                id, matchId, roundNumber, innings, inn.battingTeam().code(),
                inn.runs(), inn.wickets(), inn.overs(), headline, highlights,
                provider, true, System.currentTimeMillis()
        );

        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("_id", id);
        doc.put("id", id);
        doc.put("matchId", matchId);
        doc.put("roundNumber", roundNumber);
        doc.put("innings", innings);
        doc.put("battingTeam", summary.battingTeam());
        doc.put("runs", summary.runs());
        doc.put("wickets", summary.wickets());
        doc.put("overs", summary.overs());
        doc.put("headline", summary.headline());
        doc.put("highlights", summary.highlights());
        doc.put("provider", summary.provider());
        doc.put("verified", true);
        doc.put("ts", summary.ts());
        mongoTemplate.save(doc, "innings_summaries");

        return summary;
    }
}
