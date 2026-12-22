package com.krikbuzz.common.model;

public record MatchInfo(
        String id,
        String title,
        String shortTitle,
        String series,
        String venue,
        String format,
        int maxOvers,
        String status,
        String toss,
        int roundNumber,
        TeamInfo teamA,
        TeamInfo teamB,
        long lastSeq,
        ScoreboardSnapshot scoreboard,
        long updatedAt
) {}
