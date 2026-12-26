import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
  MessageSquare,
  Smile,
  BarChart3,
  Trophy,
  ThumbsUp,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { openAuthModal } from "../context/authSlice";
import {
  setChatMessages,
  appendChatMessage,
  recordSendTimestamp,
  setChatSending,
  setChatError,
  setBlockedNotice,
  clearChatAlerts,
} from "../context/chatSlice";
import { api } from "../controller/apiController";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
import { Card, CardHeader, CardTitle, CardContent } from "../component/Card";
import { Button } from "../component/Button";
import { Avatar } from "../component/Primitives";
import { Badge } from "../component/Badge";
import { formatShortTime } from "../controller/helpers";

const QUICK_EMOJIS = ["🔥", "🏏", "🇮🇳", "👏", "💥", "🎉"];
const AVATAR_STYLES = [
  "bg-blue-100 text-royal-800",
  "bg-emerald-100 text-emeraldBrand-800",
  "bg-purple-100 text-purple-800",
  "bg-amber-100 text-amber-800",
];

export function ChatPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeMatchId, activeMatch, scoreboard } = useAppSelector((s) => s.match);
  const { leaderboard } = useAppSelector((s) => s.predictions);
  const { messages, sending, error, blockedNotice, recentSendTimestamps } = useAppSelector(
    (s) => s.chat
  );
  const [text, setText] = useState("");
  const [pollChoice, setPollChoice] = useState(null);
  const [likes, setLikes] = useState({});
  const endRef = useRef(null);

  useEffect(() => {
    api
      .getChat(activeMatchId, 80)
      .then((res) => dispatch(setChatMessages(res.messages || [])))
      .catch(() => {});
  }, [activeMatchId, dispatch]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const now = Date.now();
  const usedInWindow = recentSendTimestamps.filter((t) => now - t < 10000).length;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(openAuthModal("login"));
      return;
    }
    const clean = text.trim();
    if (!clean) return;

    dispatch(setChatSending(true));
    try {
      const res = await api.postChat(activeMatchId, clean);
      dispatch(recordSendTimestamp(Date.now()));
      if (res.message) dispatch(appendChatMessage(res.message));
      setText("");
      dispatch(setChatSending(false));
    } catch (err) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || "Failed to send message.";
      if (status === 422) {
        dispatch(setBlockedNotice(msg));
      } else {
        dispatch(setChatError(msg));
      }
    }
  };

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={MessageSquare}
        title="Fan Community Chat"
        subtitle="Live stadium banter with AI safety moderation and spam protection."
      />

      {/* Compact Live Score + Moderation Strip */}
      {scoreboard && (
        <Card className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{scoreboard.battingTeam?.flag || "🇮🇳"}</span>
              <div className="tabular-nums">
                <p className="text-xs font-bold text-royal-800">{scoreboard.battingTeam?.code}</p>
                <p className="font-display text-lg font-extrabold text-royal-900">
                  {scoreboard.runs}/{scoreboard.wickets} <span className="text-xs font-normal text-slate-500">({scoreboard.overs})</span>
                </p>
              </div>
            </div>

            <div className="hidden sm:block text-center border-x border-slate-100 px-4">
              <Badge variant="red" className="bg-red-500 text-white border-red-500 text-[10px]">LIVE</Badge>
              <p className="mt-0.5 text-xs font-bold text-royal-900">{activeMatch?.shortTitle || "IND vs AUS"}</p>
            </div>

            {scoreboard.target && (
              <div className="flex items-center gap-2">
                <div className="text-right tabular-nums">
                  <p className="text-xs font-bold text-royal-800">{scoreboard.bowlingTeam?.code}</p>
                  <p className="text-xs font-semibold text-slate-500">Target: {scoreboard.target}</p>
                </div>
                <span className="text-2xl">{scoreboard.bowlingTeam?.flag || "🇦🇺"}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="emerald">
              <ShieldCheck className="h-3 w-3" /> AI Moderated
            </Badge>
            <Badge variant={usedInWindow >= 4 ? "orange" : "royal"}>
              {usedInWindow}/5 msgs · 10s
            </Badge>
          </div>
        </Card>
      )}

      {/* 2-Column Chat + Sidebar Poll & Top Fans */}
      <div className="grid gap-5 lg:grid-cols-[1.85fr_1fr]">
        <Card className="flex h-[520px] flex-col overflow-hidden">
          {/* Feed */}
          <div
            role="log"
            aria-live="polite"
            aria-label="Fan community messages"
            className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5 scrollbar-thin"
          >
            {messages.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No messages yet. Kick off the match conversation!
              </div>
            ) : (
              messages.map((m, idx) => {
                const isMe = user && m.userId === user.id;
                const key = m.id || m.chatSeq;
                return (
                  <div key={key} className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <Avatar
                        name={m.userName}
                        className="h-9 w-9 text-xs font-extrabold"
                        colorClass={
                          m.userRole === "admin"
                            ? "bg-amber-100 text-amber-800"
                            : AVATAR_STYLES[idx % AVATAR_STYLES.length]
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-royal-900">{m.userName}</span>
                          {m.userRole === "admin" && (
                            <Badge variant="orange" className="px-1.5 py-0 text-[9px]">ADMIN</Badge>
                          )}
                          {isMe && <Badge variant="emerald" className="px-1.5 py-0 text-[9px]">YOU</Badge>}
                          <span className="text-[11px] text-slate-400 tabular-nums">{formatShortTime(m.ts)}</span>
                        </div>
                        <div
                          className={`inline-block rounded-2xl rounded-tl-sm px-3.5 py-2 text-sm leading-relaxed ${
                            isMe
                              ? "bg-emeraldBrand-50 border border-emeraldBrand-200 text-slate-900"
                              : "bg-slate-100/90 text-slate-800"
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setLikes((l) => ({ ...l, [key]: (l[key] || 0) + 1 }))}
                      className="mt-5 inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-amber-300 hover:bg-amber-50"
                    >
                      <ThumbsUp className="h-3 w-3 text-amber-500" />
                      <span className="tabular-nums">{likes[key] || 0}</span>
                    </button>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Alerts */}
          {(blockedNotice || error) && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 border-t border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800"
            >
              <div className="flex items-center gap-2">
                {blockedNotice ? (
                  <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-orange-600" />
                )}
                <span>{blockedNotice || error}</span>
              </div>
              <button type="button" onClick={() => dispatch(clearChatAlerts())} className="text-red-700 underline">
                Dismiss
              </button>
            </div>
          )}

          {/* Emoji Strip + Input Composer */}
          <div className="border-t border-slate-100 bg-white p-3 space-y-2">
            <div className="flex items-center gap-1.5">
              <Smile className="h-4 w-4 text-slate-400 mr-1" />
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setText((prev) => prev + em)}
                  className="rounded-lg px-2 py-0.5 text-sm hover:bg-slate-100"
                >
                  {em}
                </button>
              ))}
            </div>
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={400}
                aria-label="Join the conversation"
                placeholder={user ? "Join the conversation…" : "Log in to join the live fan chat…"}
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={sending}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emeraldBrand-600 focus:bg-white focus:outline-none"
              />
              <Button type="submit" disabled={sending || (user && !text.trim())} className="h-10 px-4">
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </Card>

        {/* Right Companion Column: Live Poll + Top Fans */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-royal-900">
                <BarChart3 className="h-4 w-4 text-emeraldBrand-600" /> Fan Sentiment Poll
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="font-bold text-slate-800">
                Will {scoreboard?.battingTeam?.name || "India"} win from here?
              </p>
              {[
                { id: "yes", label: "Yes — chasing cleanly!", pct: pollChoice === "yes" ? 76 : 72 },
                { id: "no", label: "No — bowling comeback", pct: pollChoice === "no" ? 32 : 28 },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPollChoice(opt.id)}
                  className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                    pollChoice === opt.id
                      ? "border-emeraldBrand-600 bg-emeraldBrand-50"
                      : "border-slate-200 hover:border-emeraldBrand-300"
                  }`}
                >
                  <div className="flex justify-between font-semibold text-slate-800 mb-1">
                    <span>{opt.label}</span>
                    <span className="tabular-nums">{opt.pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-emeraldBrand-600" style={{ width: `${opt.pct}%` }} />
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-royal-900">
                <Trophy className="h-4 w-4 text-amber-500" /> Top Fans (This Match)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {leaderboard.slice(0, 4).map((entry) => (
                <div key={entry.userId} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-800">
                      {entry.rank}
                    </span>
                    <span className="font-bold text-slate-800">{entry.name}</span>
                  </div>
                  <span className="font-extrabold text-emeraldBrand-700 tabular-nums">{entry.points} pts</span>
                </div>
              ))}
              {leaderboard.length === 0 && <p className="text-slate-400">Standings populate as overs finish.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-royal-900">
                <ShieldCheck className="h-4 w-4 text-emeraldBrand-600" /> Chat Rules
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-slate-600">
              <p className="flex items-center gap-2"><span className="text-emeraldBrand-600 font-bold">✓</span> Keep the conversation respectful &amp; friendly.</p>
              <p className="flex items-center gap-2"><span className="text-emeraldBrand-600 font-bold">✓</span> AI moderation keeps chat respectful and abuse-free.</p>
              <p className="flex items-center gap-2"><span className="text-emeraldBrand-600 font-bold">✓</span> Rate limit: max 5 messages per 10 seconds.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
