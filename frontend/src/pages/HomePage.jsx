import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Bell,
  Calendar,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Wifi,
  Zap,
  Layers,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setMatches } from "../context/matchSlice";
import {
  useGetLeaderboardQuery,
  useGetMatchesQuery,
  useGetMyPredictionsQuery,
  useGetRealtimeStatsQuery,
} from "../context/apiSlice";
import { api } from "../controller/apiController";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../component/Card";
import { Badge } from "../component/Badge";
import { Button } from "../component/Button";
import { Skeleton } from "../component/Primitives";

export function HomePage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { matches: storeMatches } = useAppSelector((s) => s.match);
  const { data: matchesData, isLoading } = useGetMatchesQuery(undefined, { pollingInterval: 10000 });
  const { data: hubStats } = useGetRealtimeStatsQuery();
  const { data: lbData } = useGetLeaderboardQuery("demo", { pollingInterval: 12000 });
  const { data: predData } = useGetMyPredictionsQuery("demo", { pollingInterval: 12000 });

  const [filter, setFilter] = useState("ALL");
  const [recentChat, setRecentChat] = useState([]);
  const [quickQuestion, setQuickQuestion] = useState("");
  const [quickAnswer, setQuickAnswer] = useState("");
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (matchesData?.matches) {
      dispatch(setMatches(matchesData.matches));
    }
  }, [matchesData, dispatch]);

  useEffect(() => {
    api
      .getChat("demo", 4)
      .then((res) => setRecentChat(res.messages || []))
      .catch(() => {});
  }, []);

  const allMatches = matchesData?.matches || storeMatches;
  const filteredMatches = allMatches.filter((m) =>
    filter === "ALL" ? true : String(m.status).toUpperCase() === filter
  );
  const liveDemo = allMatches.find((m) => m.id === "demo") || allMatches[0];
  const liveSb = liveDemo?.scoreboard;
  const upcomingMatches = allMatches.filter((m) => m.status === "UPCOMING" || m.id !== "demo").slice(0, 3);
  const topBoard = (lbData?.leaderboard || []).slice(0, 5);
  const openOver = predData?.openWindow?.nextOpenOver || liveSb?.currentOver || 15;

  const handleQuickAsk = async (q) => {
    const query = (q ?? quickQuestion).trim();
    if (!query) return;
    setQuickQuestion(query);
    setAsking(true);
    try {
      const res = await api.askMatch(liveDemo?.id || "demo", query);
      setQuickAnswer(res.answer || "No data available.");
    } catch {
      navigate("/ask");
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Hero Banner — Blue-to-Emerald Stadium Gradient with Cricket Ball & Floodlights */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-3xl border border-emeraldBrand-200/70 bg-gradient-to-br from-royal-900 via-royal-800 to-emeraldBrand-600 p-6 text-white shadow-hero sm:p-9"
      >
        {/* Decorative Stadium Floodlights + Turf + Red Cricket Ball (Right Side) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 520 260"
          className="pointer-events-none absolute -bottom-2 right-0 hidden h-full w-[48%] opacity-95 md:block"
          preserveAspectRatio="xMaxYMax slice"
        >
          <defs>
            <linearGradient id="turfGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#15803D" stopOpacity="0.85" />
            </linearGradient>
            <radialGradient id="ballGrad" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="55%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#450A0A" />
            </radialGradient>
            <radialGradient id="floodGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Stadium floodlight glow & tower */}
          <circle cx="425" cy="48" r="78" fill="url(#floodGlow)" />
          <rect x="419" y="54" width="4" height="115" fill="#93C5FD" opacity="0.35" />
          <rect x="403" y="34" width="36" height="20" rx="4" fill="#E0F2FE" opacity="0.85" />
          {/* Curved stadium tiers */}
          <path d="M180 215 Q350 155 520 190 L520 260 L160 260 Z" fill="url(#turfGrad)" />
          <path d="M210 175 Q370 130 520 158" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="2" fill="none" />
          {/* Cricket Ball */}
          <ellipse cx="365" cy="222" rx="44" ry="10" fill="#052E16" opacity="0.45" />
          <circle cx="365" cy="182" r="42" fill="url(#ballGrad)" />
          <path
            d="M337 152 Q365 182 393 212"
            stroke="#FEF2F2"
            strokeWidth="2.5"
            strokeDasharray="4 4"
            fill="none"
          />
          <path
            d="M342 147 Q370 177 398 207"
            stroke="#FECACA"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            fill="none"
          />
        </svg>

        <div className="relative max-w-xl">
          <Badge className="border-white/20 bg-white/15 text-white backdrop-blur-xs">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse-dot" />
            {String(liveDemo?.status || "LIVE").toUpperCase()} · {liveDemo?.shortTitle || "IND vs AUS"}
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.6rem] lg:leading-[1.12]">
            Every ball, live — powered by AI.
          </h1>
          <p className="mt-2.5 text-sm text-blue-100/95 sm:text-base">
            {liveDemo?.title || "India vs Australia"} · Real-time scores, predictions &amp; AI Q&amp;A.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to={`/match/${liveDemo?.id || "demo"}`}>
              <Button size="lg" className="bg-white text-royal-900 hover:bg-emeraldBrand-50">
                <Activity className="h-5 w-5 text-emeraldBrand-600" />
                Open Live Match Centre
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/ask">
              <Button
                size="lg"
                variant="outline"
                className="border-white/30 bg-white/10 text-white backdrop-blur-xs hover:bg-white/20"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                Ask the Match AI
              </Button>
            </Link>
          </div>
        </div>
      </motion.section>

      {/* 2. Live Match Scoreboard Strip */}
      {liveDemo && (
        <Link
          to={`/match/${liveDemo.id}`}
          className="block rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card transition hover:border-emeraldBrand-400 hover:shadow-md sm:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="emerald" className="bg-emeraldBrand-600 text-white border-emeraldBrand-600">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                {liveDemo.status}
              </Badge>
              <span className="font-display text-sm font-bold text-royal-900 sm:text-base">
                {liveDemo.title}
              </span>
              {liveSb && (
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {liveSb.overs} Overs
                </span>
              )}
            </div>

            {liveSb && (
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">{liveSb.battingTeam?.flag}</span>
                  <span className="font-bold text-slate-800">{liveSb.battingTeam?.code}</span>
                  <span className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">
                    {liveSb.runs}/{liveSb.wickets}
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-300">VS</span>
                <div className="flex items-center gap-2">
                  <span className="text-xl">{liveSb.bowlingTeam?.flag}</span>
                  <span className="font-semibold text-slate-700">
                    {liveSb.bowlingTeam?.code}{" "}
                    {liveSb.firstInnings ? `${liveSb.firstInnings.runs}/${liveSb.firstInnings.wickets}` : ""}
                  </span>
                </div>
                <div className="rounded-xl border border-emeraldBrand-200 bg-emeraldBrand-50 px-3 py-1.5 text-xs font-semibold text-emeraldBrand-800">
                  <TrendingUp className="mr-1 inline h-3.5 w-3.5 text-emeraldBrand-600" />
                  {liveSb.statusText || `CRR ${Number(liveSb.runRate || 0).toFixed(2)}`}
                </div>
              </div>
            )}
          </div>
        </Link>
      )}

      {/* 3. Feature Quick Cards + Match Centre Hub */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-royal-900 sm:text-2xl">Match Centre Hub</h2>
            <p className="text-xs text-slate-500 sm:text-sm">
              Live, upcoming, and completed fixtures updated in real time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hubStats && (
              <Badge variant="emerald" className="hidden sm:inline-flex">
                <Wifi className="h-3 w-3" />
                {hubStats.activeConnections} fans on {hubStats.instanceId}
              </Badge>
            )}
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {["ALL", "LIVE", "UPCOMING", "RESULT"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                    filter === tab
                      ? "bg-royal-800 text-white"
                      : "text-slate-600 hover:text-royal-800"
                  }`}
                >
                  {tab === "ALL" ? "All" : tab === "RESULT" ? "Results" : tab[0] + tab.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              to: "/predictions",
              icon: Target,
              color: "text-royal-700 bg-royal-50",
              title: "Over Predictions",
              desc: "Call 0-5, 6-10, or 11+ before each over locks. +10 exact, +3 adjacent.",
            },
            {
              to: "/leaderboard",
              icon: Trophy,
              color: "text-emeraldBrand-700 bg-emeraldBrand-50",
              title: "Live Leaderboard",
              desc: "Real-time podium & standings updated atomically after every over.",
            },
            {
              to: "/chat",
              icon: MessageSquare,
              color: "text-emeraldBrand-700 bg-emeraldBrand-50",
              title: "Moderated Fan Chat",
              desc: "Realtime stadium room with 5/10s rate limits & AI toxicity blocking.",
            },
            {
              to: "/ask",
              icon: Sparkles,
              color: "text-amber-600 bg-amber-50",
              title: "Grounded AI Q&A",
              desc: "Voice-enabled match assistant grounded in live ball-by-ball stats.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <Link key={feat.to} to={feat.to}>
                <Card className="h-full p-4 transition-all hover:border-emeraldBrand-400 hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${feat.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>
                  <h3 className="mt-3 font-display text-sm font-bold text-royal-900">{feat.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{feat.desc}</p>
                </Card>
              </Link>
            );
          })}
        </div>

        {/* Fixture Cards */}
        {isLoading && allMatches.length === 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : filteredMatches.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">
            No matches in this category right now.
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filteredMatches.map((m) => {
              const sb = m.scoreboard;
              const isLive = m.status === "LIVE";
              return (
                <Card
                  key={m.id}
                  className="group overflow-hidden transition-all hover:border-emeraldBrand-400 hover:shadow-lg"
                >
                  <div className="h-1 w-full bg-gradient-to-r from-royal-700 to-emeraldBrand-500" />
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={isLive ? "emerald" : m.status === "UPCOMING" ? "orange" : "royal"}>
                        {isLive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-emeraldBrand-600 animate-pulse-dot" />
                        )}
                        {m.status} · {m.format}
                      </Badge>
                      <span className="text-[11px] font-semibold text-slate-400">{m.series}</span>
                    </div>
                    <CardTitle className="mt-1 text-royal-900">{m.title}</CardTitle>
                    <CardDescription>{m.venue}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {sb && m.lastSeq > 0 ? (
                      <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-ivory p-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{sb.battingTeam?.flag}</span>
                            <span className="font-bold text-slate-900">{sb.battingTeam?.code}</span>
                            <span className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">
                              {sb.runs}/{sb.wickets}
                            </span>
                            <span className="text-xs font-semibold text-slate-500 tabular-nums">
                              ({sb.overs})
                            </span>
                          </div>
                          {sb.firstInnings && sb.innings === 2 && (
                            <p className="text-xs text-slate-500 tabular-nums">
                              {sb.bowlingTeam?.flag} {sb.bowlingTeam?.code} {sb.firstInnings.runs}/
                              {sb.firstInnings.wickets} ({sb.firstInnings.overs})
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CRR</p>
                          <p className="font-display text-lg font-extrabold text-emeraldBrand-700 tabular-nums">
                            {Number(sb.runRate || 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-ivory p-4 text-sm font-semibold text-slate-700">
                        <span>
                          {m.teamA?.flag} {m.teamA?.name} vs {m.teamB?.flag} {m.teamB?.name}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-600">
                        {m.lastSeq > 0 ? sb?.statusText : m.toss}
                      </span>
                      <Link to={`/match/${m.id}`}>
                        <Button size="sm">
                          {isLive ? "Watch Live" : "Open Centre"}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. 2-Column Live Overview Grid: Fixtures & Leaderboard | Predictions & Chat */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* Fixtures Summary */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-royal-900">
              <Calendar className="h-4 w-4 text-royal-700" />
              Other Fixtures
            </h3>
            <Link to="/match/demo" className="text-xs font-semibold text-emeraldBrand-700 hover:underline">
              View All →
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {upcomingMatches.map((m) => (
              <Link
                key={m.id}
                to={`/match/${m.id}`}
                className="flex items-center justify-between py-3 transition hover:bg-slate-50/80 rounded-lg px-2"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{m.title}</p>
                  <p className="text-xs text-slate-500">{m.venue} · {m.status}</p>
                </div>
                <Bell className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </Card>

        {/* Next Over Predictions Preview */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-royal-900">
              <Target className="h-4 w-4 text-emeraldBrand-600" />
              Next-Over Prediction (Over {openOver})
            </h3>
            <Link to="/predictions" className="text-xs font-semibold text-emeraldBrand-700 hover:underline">
              Predict Now →
            </Link>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Lock your bucket before ball 1 of Over {openOver} is bowled.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              { id: "0-5", label: "0–5 runs", hint: "Tight / Wicket" },
              { id: "6-10", label: "6–10 runs", hint: "Balanced" },
              { id: "11+", label: "11+ runs", hint: "Boundary blitz" },
            ].map((b) => (
              <Link
                key={b.id}
                to="/predictions"
                className="rounded-2xl border border-slate-200 bg-ivory p-3.5 text-center transition hover:border-emeraldBrand-500 hover:bg-emeraldBrand-50/60"
              >
                <p className="font-display text-sm font-extrabold text-royal-900">{b.label}</p>
                <p className="mt-1 text-[11px] font-medium text-slate-500">{b.hint}</p>
              </Link>
            ))}
          </div>
        </Card>

        {/* Live Leaderboard Preview */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-royal-900">
              <Trophy className="h-4 w-4 text-amber-500" />
              Live Leaderboard
            </h3>
            <Link to="/leaderboard" className="text-xs font-semibold text-emeraldBrand-700 hover:underline">
              View Full →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {topBoard.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Make predictions to appear on the live podium.
              </p>
            ) : (
              topBoard.map((row, idx) => (
                <div
                  key={row.userId || row.name}
                  className="flex items-center justify-between rounded-xl bg-ivory px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full font-bold ${
                        idx === 0
                          ? "bg-amber-100 text-amber-700"
                          : idx === 1
                          ? "bg-slate-200 text-slate-700"
                          : idx === 2
                          ? "bg-orange-100 text-orange-700"
                          : "bg-white text-slate-600"
                      }`}
                    >
                      {row.rank || idx + 1}
                    </span>
                    <span className="font-bold text-slate-800">{row.name}</span>
                  </div>
                  <span className="font-display font-extrabold text-royal-900 tabular-nums">
                    {row.points} pts
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Live Fan Chat Preview */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-royal-900">
              <MessageSquare className="h-4 w-4 text-emeraldBrand-600" />
              Live Fan Chat
            </h3>
            <Link to="/chat" className="text-xs font-semibold text-emeraldBrand-700 hover:underline">
              Join Room →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {recentChat.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                No messages yet — start the stadium banter!
              </p>
            ) : (
              recentChat.map((msg) => (
                <div key={msg.id} className="flex items-start gap-2.5 rounded-xl bg-ivory px-3 py-2 text-xs">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emeraldBrand-600 text-[10px] font-bold text-white">
                    {(msg.userName || "F")[0].toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-royal-900">{msg.userName}</span>{" "}
                    <span className="text-slate-700">{msg.text}</span>
                  </div>
                </div>
              ))
            )}
          </div>
          <Link
            to="/chat"
            className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-400 hover:border-emeraldBrand-400"
          >
            <span>Type a message in Fan Chat (AI moderated)...</span>
            <Send className="h-3.5 w-3.5 text-emeraldBrand-600" />
          </Link>
        </Card>
      </section>

      {/* 5. Ask the Match AI Inline Banner */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-royal-900 via-royal-800 to-emeraldBrand-600 p-6 text-white shadow-card sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 font-display text-xl font-extrabold">
              <Sparkles className="h-5 w-5 text-amber-300" />
              Ask the Match AI
            </h3>
            <p className="text-xs text-blue-100 sm:text-sm">
              Instant answers grounded strictly in live match data — zero guesswork.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["Who is the top scorer?", "What is the target?", "Current run rate?"].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleQuickAsk(q)}
                className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleQuickAsk();
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={quickQuestion}
            onChange={(e) => setQuickQuestion(e.target.value)}
            placeholder="Ask anything about the match..."
            aria-label="Ask anything about the match"
            className="w-full rounded-xl bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emeraldBrand-400"
          />
          <Button type="submit" disabled={asking} className="shrink-0 bg-royal-950 hover:bg-royal-900">
            {asking ? "..." : <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>
        {quickAnswer && (
          <div className="mt-3 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs leading-relaxed text-white">
            {quickAnswer}
          </div>
        )}
      </section>

      {/* 6. Fan Experience Highlights */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card className="flex items-start gap-3 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-royal-900">Sub-Second Live Updates</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Every delivery reaches every fan in under a second.
            </p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emeraldBrand-50 text-emeraldBrand-600">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-royal-900">Never Miss a Ball</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Automatic catch-up when your mobile network reconnects.
            </p>
          </div>
        </Card>
        <Card className="flex items-start gap-3 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emeraldBrand-50 text-emeraldBrand-600">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-royal-900">Verified AI Insights</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Every answer and stat is checked against live match data.
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
