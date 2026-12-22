package com.krikbuzz.common.model;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record RealtimeEnvelope(
        String type,
        String matchId,
        Long seq,
        Boolean replayed,
        Long serverTs,
        String instanceId,
        BallEvent ball,
        ScoreboardSnapshot scoreboard,
        String commentary,
        String commentarySource,
        ChatMessageDto chat,
        InningsAiSummary summary,
        List<Map<String, Object>> leaderboard,
        Map<String, Object> alert,
        Map<String, Object> payload
) {
    public static RealtimeEnvelope ofBall(BallEvent ball, ScoreboardSnapshot scoreboard, boolean replayed, String instanceId) {
        return new RealtimeEnvelope(
                "ball", ball.matchId(), ball.seq(), replayed,
                System.currentTimeMillis(), instanceId, ball, scoreboard,
                null, null, null, null, null, null, null
        );
    }

    public static RealtimeEnvelope ofCommentary(String matchId, long seq, String commentary, String source, String instanceId) {
        return new RealtimeEnvelope(
                "commentary", matchId, seq, null,
                System.currentTimeMillis(), instanceId, null, null,
                commentary, source, null, null, null, null, null
        );
    }

    public static RealtimeEnvelope ofChat(ChatMessageDto chat, String instanceId) {
        return new RealtimeEnvelope(
                "chat", chat.matchId(), null, null,
                System.currentTimeMillis(), instanceId, null, null,
                null, null, chat, null, null, null, null
        );
    }

    public static RealtimeEnvelope ofSummary(InningsAiSummary summary, String instanceId) {
        return new RealtimeEnvelope(
                "innings_summary", summary.matchId(), null, null,
                System.currentTimeMillis(), instanceId, null, null,
                null, null, null, summary, null, null, null
        );
    }

    public static RealtimeEnvelope ofLeaderboard(String matchId, List<Map<String, Object>> leaderboard, String instanceId) {
        return new RealtimeEnvelope(
                "leaderboard", matchId, null, null,
                System.currentTimeMillis(), instanceId, null, null,
                null, null, null, null, leaderboard, null, null
        );
    }

    public static RealtimeEnvelope ofWicketAlert(String matchId, long seq, Map<String, Object> alert, String instanceId) {
        return new RealtimeEnvelope(
                "wicket_alert", matchId, seq, null,
                System.currentTimeMillis(), instanceId, null, null,
                null, null, null, null, null, alert, null
        );
    }

    public static RealtimeEnvelope ofReplayComplete(String matchId, long lastSeq, int replayedCount, String instanceId) {
        return new RealtimeEnvelope(
                "replay_complete", matchId, lastSeq, null,
                System.currentTimeMillis(), instanceId, null, null,
                null, null, null, null, null, null,
                Map.of("lastSeq", lastSeq, "replayedCount", replayedCount)
        );
    }

    public static RealtimeEnvelope ofSnapshot(String matchId, long lastSeq, ScoreboardSnapshot scoreboard,
                                              List<BallEvent> recentBalls, String instanceId) {
        return new RealtimeEnvelope(
                "snapshot", matchId, lastSeq, null,
                System.currentTimeMillis(), instanceId, null, scoreboard,
                null, null, null, null, null, null,
                Map.of("lastSeq", lastSeq, "recentBalls", recentBalls)
        );
    }

    public static RealtimeEnvelope ofMatchEvent(String type, String matchId, Map<String, Object> payload, String instanceId) {
        return new RealtimeEnvelope(
                type, matchId, null, null,
                System.currentTimeMillis(), instanceId, null, null,
                null, null, null, null, null, null, payload
        );
    }

    public RealtimeEnvelope withInstanceId(String newInstanceId) {
        return new RealtimeEnvelope(
                type, matchId, seq, replayed, serverTs, newInstanceId,
                ball, scoreboard, commentary, commentarySource, chat, summary, leaderboard, alert, payload
        );
    }

    public RealtimeEnvelope withReplayed(boolean newReplayed) {
        return new RealtimeEnvelope(
                type, matchId, seq, newReplayed, serverTs, instanceId,
                ball, scoreboard, commentary, commentarySource, chat, summary, leaderboard, alert, payload
        );
    }
}
