package com.krikbuzz.ai.model;

import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.ScoreboardSnapshot;
import com.krikbuzz.common.model.ScoreboardSnapshot.BatterRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.BowlerRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.InningsScoreSummary;

import java.util.*;

/**
 * Immutable grounded FactSheet built directly from MongoDB ball history + ScorecardCalculator.
 * Acts as the single source of truth for both LLM prompting and post-generation NumericFactVerifier.
 */
public record MatchFactSheet(
        String matchId,
        String title,
        String venue,
        String series,
        String toss,
        int roundNumber,
        ScoreboardSnapshot scoreboard,
        List<BallEvent> roundBalls,
        Set<String> allowedNumbers,
        String compactSummary
) {
    public static MatchFactSheet build(
            String matchId, String title, String venue, String series, String toss,
            int roundNumber, ScoreboardSnapshot sb, List<BallEvent> roundBalls
    ) {
        Set<String> nums = new HashSet<>();
        addNum(nums, roundNumber);
        addNum(nums, sb.innings());
        addNum(nums, sb.maxOvers());
        addNum(nums, sb.runs());
        addNum(nums, sb.wickets());
        addNum(nums, sb.legalBalls());
        nums.add(sb.overs());
        addNum(nums, sb.runRate());
        addNum(nums, sb.currentOver());
        if (sb.target() != null) addNum(nums, sb.target());
        if (sb.runsNeeded() != null) addNum(nums, sb.runsNeeded());
        if (sb.ballsRemaining() != null) addNum(nums, sb.ballsRemaining());
        if (sb.requiredRunRate() != null) addNum(nums, sb.requiredRunRate());
        addNum(nums, sb.chasePercent());
        addNum(nums, sb.extrasTotal());
        addNum(nums, sb.wides());
        addNum(nums, sb.noBalls());
        addNum(nums, sb.byes());
        addNum(nums, sb.legByes());
        if (sb.partnership() != null) {
            addNum(nums, sb.partnership().runs());
            addNum(nums, sb.partnership().balls());
        }

        StringBuilder ctx = new StringBuilder();
        ctx.append("Match: ").append(title).append(" | Venue: ").append(venue)
                .append(" | Toss: ").append(toss).append(" | Round: ").append(roundNumber).append("\n");
        ctx.append("Current Status: ").append(sb.statusText()).append("\n");
        ctx.append("Active Innings ").append(sb.innings()).append(": ")
                .append(sb.battingTeam().name()).append(" ").append(sb.runs()).append("/").append(sb.wickets())
                .append(" (").append(sb.overs()).append(" ov), CRR ").append(sb.runRate());
        if (sb.target() != null) {
            ctx.append(", Target ").append(sb.target()).append(", Need ").append(sb.runsNeeded())
                    .append(" off ").append(sb.ballsRemaining()).append(" balls, RRR ").append(sb.requiredRunRate());
        }
        ctx.append("\n");

        registerInningsNumbers(sb.firstInnings(), nums, ctx);
        registerInningsNumbers(sb.secondInnings(), nums, ctx);

        // Derived match-wide aggregates
        long fours = roundBalls.stream().filter(b -> b.runs() == 4).count();
        long sixes = roundBalls.stream().filter(b -> b.runs() == 6).count();
        long dots = roundBalls.stream().filter(b -> b.legal() && b.totalRuns() == 0 && !b.wicket()).count();
        long totalWickets = roundBalls.stream().filter(BallEvent::wicket).count();
        long totalRuns = roundBalls.stream().mapToInt(BallEvent::totalRuns).sum();
        addNum(nums, fours);
        addNum(nums, sixes);
        addNum(nums, dots);
        addNum(nums, totalWickets);
        addNum(nums, totalRuns);
        addNum(nums, roundBalls.size());
        addNum(nums, fours + sixes);

        // Over-by-over run totals
        Map<String, Integer> overTotals = new LinkedHashMap<>();
        for (BallEvent b : roundBalls) {
            addNum(nums, b.seq());
            addNum(nums, b.over());
            addNum(nums, b.runs());
            addNum(nums, b.totalRuns());
            addNum(nums, b.scoreAfter());
            addNum(nums, b.wicketsAfter());
            nums.add(b.oversAfter());
            String key = b.innings() + ":" + b.over();
            overTotals.merge(key, b.totalRuns(), Integer::sum);
        }
        overTotals.values().forEach(v -> addNum(nums, v));

        // Add integer floor/ceiling portions of overs (e.g. 16.2 -> 16 and 2)
        for (String o : new ArrayList<>(nums)) {
            if (o.contains(".")) {
                String[] parts = o.split("\\.");
                nums.add(parts[0]);
                if (parts.length > 1) nums.add(parts[1]);
            }
        }

        return new MatchFactSheet(matchId, title, venue, series, toss, roundNumber, sb, roundBalls, nums, ctx.toString());
    }

    private static void registerInningsNumbers(InningsScoreSummary inn, Set<String> nums, StringBuilder ctx) {
        if (inn == null) return;
        addNum(nums, inn.innings());
        addNum(nums, inn.runs());
        addNum(nums, inn.wickets());
        addNum(nums, inn.legalBalls());
        nums.add(inn.overs());
        addNum(nums, inn.runRate());
        addNum(nums, inn.extrasTotal());
        addNum(nums, inn.wides());
        addNum(nums, inn.noBalls());
        addNum(nums, inn.byes());
        addNum(nums, inn.legByes());
        addNum(nums, inn.topScorerRuns());
        addNum(nums, inn.bestBowlerWickets());
        addNum(nums, inn.bestBowlerRuns());
        ctx.append("Innings ").append(inn.innings()).append(" (").append(inn.battingTeam().name()).append("): ")
                .append(inn.runs()).append("/").append(inn.wickets()).append(" (").append(inn.overs()).append(")\n");
        ctx.append("  Batters: ");
        for (BatterRow b : inn.battingTable()) {
            addNum(nums, b.runs());
            addNum(nums, b.balls());
            addNum(nums, b.fours());
            addNum(nums, b.sixes());
            addNum(nums, b.strikeRate());
            ctx.append(b.name()).append(" ").append(b.runs()).append("(").append(b.balls()).append(") ")
                    .append(b.fours()).append("x4 ").append(b.sixes()).append("x6 SR ").append(b.strikeRate())
                    .append(b.out() ? " [out: " + b.dismissal() + "]" : " [not out]").append("; ");
        }
        ctx.append("\n  Bowlers: ");
        for (BowlerRow bw : inn.bowlingTable()) {
            addNum(nums, bw.runs());
            addNum(nums, bw.wickets());
            addNum(nums, bw.maidens());
            addNum(nums, bw.economy());
            addNum(nums, bw.wides());
            addNum(nums, bw.noBalls());
            nums.add(bw.overs());
            ctx.append(bw.name()).append(" ").append(bw.wickets()).append("/").append(bw.runs())
                    .append(" (").append(bw.overs()).append(", Econ ").append(bw.economy()).append("); ");
        }
        ctx.append("\n");
    }

    private static void addNum(Set<String> set, long n) { set.add(String.valueOf(n)); }
    private static void addNum(Set<String> set, int n) { set.add(String.valueOf(n)); }
    private static void addNum(Set<String> set, double d) {
        String s = String.valueOf(d);
        set.add(s);
        if (s.endsWith(".0")) set.add(s.substring(0, s.length() - 2));
        set.add(String.format(Locale.ROOT, "%.2f", d));
        set.add(String.format(Locale.ROOT, "%.1f", d));
    }
}
