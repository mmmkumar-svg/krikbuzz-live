package com.krikbuzz.common.model;

import java.util.List;

public record ScoreboardSnapshot(
        String matchId,
        int roundNumber,
        int innings,
        int maxOvers,
        TeamInfo battingTeam,
        TeamInfo bowlingTeam,
        int runs,
        int wickets,
        int legalBalls,
        String overs,
        double runRate,
        Integer target,
        Integer runsNeeded,
        Integer ballsRemaining,
        Double requiredRunRate,
        double chasePercent,
        int currentOver,
        boolean overInProgress,
        String striker,
        String nonStriker,
        String currentBowler,
        int extrasTotal,
        int wides,
        int noBalls,
        int byes,
        int legByes,
        PartnershipStat partnership,
        List<BatterRow> battingTable,
        List<BowlerRow> bowlingTable,
        List<FallOfWicket> fallOfWickets,
        List<BallBadge> currentOverBalls,
        InningsScoreSummary firstInnings,
        InningsScoreSummary secondInnings,
        boolean inningsComplete,
        boolean matchComplete,
        String statusText,
        String resultText,
        long lastSeq,
        long updatedAt
) {
    public record BatterRow(
            String name,
            int runs,
            int balls,
            int fours,
            int sixes,
            double strikeRate,
            boolean out,
            String dismissal,
            boolean onStrike,
            boolean batting
    ) {}

    public record BowlerRow(
            String name,
            int legalBalls,
            String overs,
            int maidens,
            int runs,
            int wickets,
            double economy,
            int wides,
            int noBalls,
            boolean bowling
    ) {}

    public record FallOfWicket(
            int wicketNumber,
            String batter,
            int score,
            String overs,
            long seq
    ) {}

    public record PartnershipStat(
            String batterA,
            String batterB,
            int runs,
            int balls
    ) {}

    public record BallBadge(
            long seq,
            String label,
            int totalRuns,
            boolean wicket,
            boolean legal,
            String extraType
    ) {}

    public record InningsScoreSummary(
            int innings,
            TeamInfo battingTeam,
            TeamInfo bowlingTeam,
            int runs,
            int wickets,
            int legalBalls,
            String overs,
            double runRate,
            int extrasTotal,
            int wides,
            int noBalls,
            int byes,
            int legByes,
            List<BatterRow> battingTable,
            List<BowlerRow> bowlingTable,
            List<FallOfWicket> fallOfWickets,
            String topScorerName,
            int topScorerRuns,
            String bestBowlerName,
            int bestBowlerWickets,
            int bestBowlerRuns,
            boolean complete
    ) {}
}
