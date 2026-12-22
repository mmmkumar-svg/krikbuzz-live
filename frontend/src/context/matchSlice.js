import { createSlice } from "@reduxjs/toolkit";
import { saveOfflineScorecard } from "../controller/pwaController";

const matchSlice = createSlice({
  name: "match",
  initialState: {
    matches: [],
    matchesLoading: false,
    activeMatchId: "demo",
    activeMatch: null,
    scoreboard: null,
    ballsBySeq: {},
    ballSeqs: [],
    lastSeq: 0,
    summaries: [],
    wsStatus: "connecting",
    wsInstanceId: null,
    lastLatencyMs: null,
    replayedCount: 0,
    isOfflineSnapshot: false,
    offlineCachedAt: null,
    loading: true,
    error: null,
  },
  reducers: {
    setMatches(state, action) {
      state.matches = action.payload || [];
      state.matchesLoading = false;
    },
    setActiveMatchId(state, action) {
      if (state.activeMatchId !== action.payload) {
        state.activeMatchId = action.payload;
        state.ballsBySeq = {};
        state.ballSeqs = [];
        state.lastSeq = 0;
        state.scoreboard = null;
        state.loading = true;
      }
    },
    hydrateMatch(state, action) {
      const { match, balls = [], summaries = [], offline = false, cachedAt = null } = action.payload;
      if (match) {
        state.activeMatch = match;
        state.scoreboard = match.scoreboard || state.scoreboard;
        if (typeof match.lastSeq === "number" && match.lastSeq > state.lastSeq) {
          state.lastSeq = match.lastSeq;
        }
      }
      if (Array.isArray(summaries)) {
        state.summaries = summaries;
      }
      for (const b of balls) {
        if (!b || typeof b.seq !== "number") continue;
        state.ballsBySeq[b.seq] = { ...(state.ballsBySeq[b.seq] || {}), ...b };
        if (b.seq > state.lastSeq) state.lastSeq = b.seq;
      }
      state.ballSeqs = Object.keys(state.ballsBySeq)
        .map(Number)
        .sort((a, b) => b - a)
        .slice(0, 120);
      state.isOfflineSnapshot = offline;
      state.offlineCachedAt = cachedAt;
      state.loading = false;
      state.error = null;
      if (!offline && match && state.scoreboard) {
        saveOfflineScorecard(match.id || state.activeMatchId, {
          match,
          scoreboard: state.scoreboard,
          balls: state.ballSeqs.slice(0, 30).map((s) => state.ballsBySeq[s]),
          summaries: state.summaries,
          lastSeq: state.lastSeq,
        });
      }
    },
    applySnapshotEnvelope(state, action) {
      const { scoreboard, payload, instanceId, seq } = action.payload;
      if (scoreboard) state.scoreboard = scoreboard;
      if (instanceId) state.wsInstanceId = instanceId;
      if (typeof seq === "number" && seq > state.lastSeq) state.lastSeq = seq;
      const recent = payload?.recentBalls || [];
      for (const b of recent) {
        if (b && typeof b.seq === "number") {
          state.ballsBySeq[b.seq] = b;
          if (b.seq > state.lastSeq) state.lastSeq = b.seq;
        }
      }
      state.ballSeqs = Object.keys(state.ballsBySeq)
        .map(Number)
        .sort((a, b) => b - a)
        .slice(0, 120);
      state.isOfflineSnapshot = false;
      state.loading = false;
    },
    applyBallEvent(state, action) {
      const { ball, scoreboard, replayed, instanceId, latencyMs } = action.payload;
      if (instanceId) state.wsInstanceId = instanceId;
      if (latencyMs !== null && latencyMs !== undefined && !replayed) {
        state.lastLatencyMs = latencyMs;
      }
      if (ball && typeof ball.seq === "number") {
        const existing = state.ballsBySeq[ball.seq];
        const commentary = ball.commentary || existing?.commentary || null;
        const commentarySource =
          ball.commentarySource && ball.commentarySource !== "pending"
            ? ball.commentarySource
            : existing?.commentarySource || ball.commentarySource;
        state.ballsBySeq[ball.seq] = { ...existing, ...ball, commentary, commentarySource };
        if (ball.seq > state.lastSeq) state.lastSeq = ball.seq;
        if (!state.ballSeqs.includes(ball.seq)) {
          state.ballSeqs = [ball.seq, ...state.ballSeqs]
            .sort((a, b) => b - a)
            .slice(0, 120);
        }
      }
      if (scoreboard) {
        state.scoreboard = scoreboard;
        state.isOfflineSnapshot = false;
        saveOfflineScorecard(state.activeMatchId, {
          match: state.activeMatch ? { ...state.activeMatch, scoreboard, lastSeq: state.lastSeq } : null,
          scoreboard,
          balls: state.ballSeqs.slice(0, 30).map((s) => state.ballsBySeq[s]),
          summaries: state.summaries,
          lastSeq: state.lastSeq,
        });
      }
      state.loading = false;
    },
    patchCommentary(state, action) {
      const { seq, commentary, commentarySource } = action.payload;
      if (typeof seq === "number" && state.ballsBySeq[seq]) {
        state.ballsBySeq[seq] = {
          ...state.ballsBySeq[seq],
          commentary,
          commentarySource,
        };
      }
    },
    addInningsSummary(state, action) {
      const summary = action.payload;
      if (!summary) return;
      const idx = state.summaries.findIndex((s) => s.id === summary.id);
      if (idx >= 0) state.summaries[idx] = summary;
      else state.summaries.unshift(summary);
    },
    setWsStatus(state, action) {
      state.wsStatus = action.payload;
    },
    setReplayedCount(state, action) {
      state.replayedCount = action.payload || 0;
    },
    setMatchError(state, action) {
      state.error = action.payload;
      state.loading = false;
    },
  },
});

export const {
  setMatches,
  setActiveMatchId,
  hydrateMatch,
  applySnapshotEnvelope,
  applyBallEvent,
  patchCommentary,
  addInningsSummary,
  setWsStatus,
  setReplayedCount,
  setMatchError,
} = matchSlice.actions;
export default matchSlice.reducer;
