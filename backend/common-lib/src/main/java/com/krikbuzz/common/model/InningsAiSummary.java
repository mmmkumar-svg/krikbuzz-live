package com.krikbuzz.common.model;

import java.util.List;

public record InningsAiSummary(
        String id,
        String matchId,
        int roundNumber,
        int innings,
        String battingTeam,
        int runs,
        int wickets,
        String overs,
        String headline,
        List<String> highlights,
        String provider,
        boolean verified,
        long ts
) {}
