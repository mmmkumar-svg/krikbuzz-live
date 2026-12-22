package com.krikbuzz.common.model;

public record ChatMessageDto(
        String id,
        long chatSeq,
        String matchId,
        String userId,
        String userName,
        String userRole,
        String text,
        String moderationProvider,
        long ts
) {}
