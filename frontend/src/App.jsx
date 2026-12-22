import React, { useEffect, useRef } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "./context/AppContext";
import { logout } from "./context/authSlice";
import {
  hydrateMatch,
  applySnapshotEnvelope,
  applyBallEvent,
  patchCommentary,
  addInningsSummary,
  setWsStatus,
  setReplayedCount,
  setMatchError,
} from "./context/matchSlice";
import { setLeaderboard } from "./context/predictionsSlice";
import { appendChatMessage } from "./context/chatSlice";
import { showWicketBanner } from "./context/uiSlice";
import { api } from "./controller/apiController";
import { createLiveSocket } from "./controller/socketController";
import { loadOfflineScorecard, fireWicketNotification } from "./controller/pwaController";
import { playWicketChime } from "./controller/helpers";
import { AppShell } from "./component/AppShell";
import { HomePage } from "./pages/HomePage";
import { LiveMatchPage } from "./pages/LiveMatchPage";
import { ScorecardPage } from "./pages/ScorecardPage";
import { PredictionsPage } from "./pages/PredictionsPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { ChatPage } from "./pages/ChatPage";
import { AskMatchPage } from "./pages/AskMatchPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AdminPage } from "./pages/AdminPage";

export default function App() {
  const dispatch = useAppDispatch();
  const { activeMatchId, lastSeq } = useAppSelector((s) => s.match);
  const { soundEnabled } = useAppSelector((s) => s.ui);
  const lastSeqRef = useRef(lastSeq);
  const soundRef = useRef(soundEnabled);
  const socketRef = useRef(null);

  useEffect(() => {
    lastSeqRef.current = lastSeq;
  }, [lastSeq]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const onUnauthorized = () => dispatch(logout());
    window.addEventListener("krikbuzz:unauthorized", onUnauthorized);
    return () => window.removeEventListener("krikbuzz:unauthorized", onUnauthorized);
  }, [dispatch]);

  // Hydrate match, balls, summaries, and leaderboard with offline PWA fallback
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [match, summariesRes, lbRes] = await Promise.all([
          api.getMatch(activeMatchId),
          api.getSummaries(activeMatchId).catch(() => ({ summaries: [] })),
          api.getLeaderboard(activeMatchId).catch(() => ({ leaderboard: [] })),
        ]);
        const sinceHint = Math.max(0, (match.lastSeq || 0) - 24);
        const ballsRes = await api.getBallsSince(activeMatchId, sinceHint, 100);
        if (!cancelled) {
          dispatch(
            hydrateMatch({
              match,
              balls: ballsRes.balls || [],
              summaries: summariesRes.summaries || [],
            })
          );
          dispatch(setLeaderboard(lbRes));
        }
      } catch (err) {
        const cached = loadOfflineScorecard(activeMatchId);
        if (cached && !cancelled) {
          dispatch(
            hydrateMatch({
              match: cached.match || { id: activeMatchId, scoreboard: cached.scoreboard, lastSeq: cached.lastSeq },
              balls: cached.balls || [],
              summaries: cached.summaries || [],
              offline: true,
              cachedAt: cached.cachedAt,
            })
          );
        } else if (!cancelled) {
          dispatch(setMatchError(err?.response?.data?.message || "Could not reach Krikbuzz Live API."));
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [activeMatchId, dispatch]);

  // Resilient WebSocket hub connection with automatic ?since=<lastSeq> replay
  useEffect(() => {
    const client = createLiveSocket({
      matchId: activeMatchId,
      getLastSeq: () => lastSeqRef.current,
      onStatusChange: (status) => {
        dispatch(setWsStatus(status));
      },
      onEvent: (msg, latencyMs) => {
        if (!msg || !msg.type) return;
        switch (msg.type) {
          case "snapshot":
            dispatch(applySnapshotEnvelope(msg));
            break;
          case "ball":
            dispatch(applyBallEvent({ ...msg, latencyMs }));
            break;
          case "replay_complete":
            if (msg.payload?.replayedCount > 0) {
              dispatch(setReplayedCount(msg.payload.replayedCount));
            }
            break;
          case "commentary":
            dispatch(
              patchCommentary({
                seq: msg.seq,
                commentary: msg.commentary,
                commentarySource: msg.commentarySource,
              })
            );
            break;
          case "chat":
            if (msg.chat) dispatch(appendChatMessage(msg.chat));
            break;
          case "leaderboard":
            if (msg.leaderboard) dispatch(setLeaderboard(msg.leaderboard));
            break;
          case "innings_summary":
            if (msg.summary) dispatch(addInningsSummary(msg.summary));
            break;
          case "wicket_alert":
            if (msg.alert) {
              dispatch(showWicketBanner(msg.alert));
              fireWicketNotification({ ...msg.alert, matchId: activeMatchId });
              if (soundRef.current) playWicketChime();
            }
            break;
          default:
            break;
        }
      },
    });
    socketRef.current = client;
    return () => {
      client.close();
      socketRef.current = null;
    };
  }, [activeMatchId, dispatch]);

  const handleReconnect = () => {
    socketRef.current?.forceReconnect();
  };

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/match/:id" element={<LiveMatchPage onReconnect={handleReconnect} />} />
        <Route path="/live" element={<Navigate to="/match/demo" replace />} />
        <Route path="/scorecard" element={<ScorecardPage />} />
        <Route path="/predictions" element={<PredictionsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/ask" element={<AskMatchPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
