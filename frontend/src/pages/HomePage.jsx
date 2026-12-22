import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Target,
  MessageSquare,
  Sparkles,
  Trophy,
  Zap,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setMatches } from "../context/matchSlice";
import { useGetMatchesQuery, useGetRealtimeStatsQuery } from "../context/apiSlice";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../component/Card";
import { Badge } from "../component/Badge";
import { Button } from "../component/Button";
import { Skeleton } from "../component/Primitives";

export function HomePage() {
  const dispatch = useAppDispatch();
  const { matches: storeMatches } = useAppSelector((s) => s.match);
  const { data: matchesData, isLoading } = useGetMatchesQuery(undefined, { pollingInterval: 10000 });
  const { data: hubStats } = useGetRealtimeStatsQuery();
  const [filter, setFilter] = useState("ALL"); // ALL | LIVE | UPCOMING | RESULT

  useEffect(() => {
    if (matchesData?.matches) {
      dispatch(setMatches(matchesData.matches));
    }
  }, [matchesData, dispatch]);

  const allMatches = matchesData?.matches || storeMatches;
  const filteredMatches = allMatches.filter((m) =>
    filter === "ALL" ? true : String(m.status).toUpperCase() === filter
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-3xl border border-emeraldBrand-200/70 bg-gradient-to-br from-royal-900 via-royal-800 to-emeraldBrand-700 p-6 text-white shadow-hero sm:p-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emeraldBrand-500/25 blur-3xl"
        />
        <div className="relative max-w-2xl">
          <Badge className="border-white/20 bg-white/15 text-white backdrop-blur-xs">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse-dot" />
            Always-Live Match Centre · Sub-Second Fan-Out
          </Badge>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            Every ball, live to every fan — powered by grounded AI.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-blue-100 sm:text-base">
            Watch India vs Australia ball-by-ball with sequenced WebSocket replay, next-over predictions,
            moderated fan chat, voice Q&A, offline scorecards, and instant wicket alerts.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/match/demo">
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
                className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                Ask the Match AI
              </Button>
            </Link>
          </div>
        </div>
      </motion.section>

      {/* Matches Hub with Live / Upcoming / Results Filter */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-royal-900">Match Centre Hub</h2>
            <p className="text-sm text-slate-500">Live, upcoming, and completed fixtures synced from MongoDB.</p>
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
                      ? "bg-emeraldBrand-600 text-white"
                      : "text-slate-600 hover:text-royal-800"
                  }`}
                >
                  {tab === "ALL" ? "All" : tab === "RESULT" ? "Results" : tab[0] + tab.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading && allMatches.length === 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            <Skeleton className="h-52" />
            <Skeleton className="h-52" />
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
                  className="group overflow-hidden hover:border-emeraldBrand-400 hover:shadow-lg transition-all"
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
                      <div className="flex items-center justify-between rounded-2xl bg-ivory p-4 border border-slate-100">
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
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            CRR
                          </p>
                          <p className="font-display text-lg font-extrabold text-emeraldBrand-700 tabular-nums">
                            {Number(sb.runRate || 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between rounded-2xl bg-ivory p-4 border border-slate-100 text-sm font-semibold text-slate-700">
                        <span>{m.teamA?.flag} {m.teamA?.name} vs {m.teamB?.flag} {m.teamB?.name}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-600 truncate">
                        {m.lastSeq > 0 ? sb?.statusText : m.toss}
                      </span>
                      <Link to={`/match/${m.id}`}>
                        <Button size="sm">
                          {isLive ? "Watch Live" : "Open Match"} <ArrowRight className="h-3.5 w-3.5" />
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

      {/* Feature Pillars */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            to: "/predictions",
            icon: Target,
            title: "Over Predictions",
            desc: "Call 0–5, 6–10, or 11+ before each over locks. +10 exact, +3 adjacent.",
            color: "bg-emeraldBrand-50 text-emeraldBrand-700",
          },
          {
            to: "/leaderboard",
            icon: Trophy,
            title: "Live Leaderboard",
            desc: "Real-time podium & standings updated atomically after every over.",
            color: "bg-amber-50 text-amber-700",
          },
          {
            to: "/chat",
            icon: MessageSquare,
            title: "Moderated Fan Chat",
            desc: "Realtime stadium room with 5/10s rate limits & AI toxicity blocking.",
            color: "bg-royal-50 text-royal-700",
          },
          {
            to: "/ask",
            icon: Sparkles,
            title: "Grounded AI Q&A",
            desc: "Voice-enabled match assistant verified against MongoDB ball state.",
            color: "bg-aiBanner-100 text-aiBanner-800",
          },
        ].map((f) => {
          const Icon = f.icon;
          return (
            <Link key={f.to} to={f.to}>
              <Card className="h-full p-5 hover:border-emeraldBrand-400 transition-colors">
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${f.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-900">{f.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{f.desc}</p>
              </Card>
            </Link>
          );
        })}
      </section>

      {/* Architecture Strip */}
      <Card className="bg-slate-50/70 p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
            <div>
              <p className="text-sm font-bold text-slate-900">Redis Pub/Sub Hub</p>
              <p className="text-xs text-slate-500">Multi-instance WebSocket fan-out under 1 second.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emeraldBrand-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">Zero-Gap Seq Replay</p>
              <p className="text-xs text-slate-500">3-phase buffer/replay barrier catches up missed balls.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-royal-700" />
            <div>
              <p className="text-sm font-bold text-slate-900">Numeric Fact Verifier</p>
              <p className="text-xs text-slate-500">Every AI response is validated before it reaches fans.</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
