package com.krikbuzz.common.model;

public record BallEvent(
        long seq,
        String matchId,
        int roundNumber,
        int innings,
        int over,
        int ballInOver,
        String overLabel,
        int runs,
        int extraRuns,
        int totalRuns,
        String extraType,
        boolean legal,
        boolean wicket,
        String wicketType,
        String dismissedBatter,
        String fielder,
        String batter,
        String nonStriker,
        String bowler,
        String battingTeam,
        String bowlingTeam,
        String badge,
        String commentary,
        String commentarySource,
        int scoreAfter,
        int wicketsAfter,
        int legalBallsAfter,
        String oversAfter,
        double runRateAfter,
        Integer target,
        Integer runsNeeded,
        Integer ballsRemaining,
        Double requiredRunRate,
        boolean freeHit,
        boolean inningsEnded,
        boolean matchEnded,
        long ts
) {
    public BallEvent withCommentary(String newCommentary, String source) {
        return new BallEvent(
                seq, matchId, roundNumber, innings, over, ballInOver, overLabel,
                runs, extraRuns, totalRuns, extraType, legal, wicket, wicketType,
                dismissedBatter, fielder, batter, nonStriker, bowler, battingTeam,
                bowlingTeam, badge, newCommentary, source, scoreAfter, wicketsAfter,
                legalBallsAfter, oversAfter, runRateAfter, target, runsNeeded,
                ballsRemaining, requiredRunRate, freeHit, inningsEnded, matchEnded, ts
        );
    }
}
