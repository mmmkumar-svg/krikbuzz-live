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
  Radio,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setMatches } from "../context/matchSlice";
import { useGetMatchesQuery, useGetRealtimeStatsQuery } from "../context/apiSlice";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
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
  const featured = allMatches.find((m) => m.id === "demo") || allMatches[0];
  const filteredMatches = allMatches.filter((m) =>
    filter === "ALL" ? true : String(m.status).toUpperCase() === filter
  );

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={Activity}
        title="Krikbuzz Live"
        subtitle="Real-time AI cricket match centre — sub-second updates, predictions, chat & grounded Q&A."
        right={
          hubStats && (
            <Badge variant="emerald" className="bg-white px-3 py-1.5 text-xs font-bold shadow-xs">
              <Wifi className="h-3.5 w-3.5 text-emeraldBrand-600" />
              {hubStats.activeConnections} fans on {hubStats.instanceId}
            </Badge>
          )
        }
      />

      {/* Light Stadium Featured Match Spotlight */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <Card className="relative overflow-hidden border-emeraldBrand-200/80 bg-white p-5 sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-emeraldBrand-50/70 via-blue-50/30 to-transparent"
          />
          <div className="relative grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="emerald" className="bg-emeraldBrand-600 text-white border-emeraldBrand-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  FEATURED LIVE MATCH
                </Badge>
                <Badge variant="royal">{featured?.series || "Border-Gavaskar T20 Series"}</Badge>
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-royal-900 sm:text-3xl">
                {featured?.title || "India vs Australia · 3rd T20I"}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                {featured?.scoreboard?.statusText ||
                  "Every ball synced in under a second with live predictions, fan chat, and grounded AI commentary."}
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link to="/match/demo">
                  <Button size="lg" className="rounded-full px-6">
                    <Radio className="h-4 w-4" />
                    Open Live Match Centre
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/ask">
                  <Button size="lg" variant="outline" className="rounded-full px-5 border-blue-200 text-royal-900 hover:bg-blue-50">
                    <Sparkles className="h-4 w-4 text-emeraldBrand-600" />
                    Ask the Match AI
                  </Button>
                </Link>
              </div>
            </div>

            {featured?.scoreboard && (
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-3xl">{featured.scoreboard.battingTeam?.flag || "🇮🇳"}</span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-royal-800">
                        {featured.scoreboard.battingTeam?.name}
                      </p>
                      <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">
                        {featured.scoreboard.runs}/{featured.scoreboard.wickets}
                        <span className="ml-1.5 text-sm font-semibold text-slate-500">
                          ({featured.scoreboard.overs} ov)
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CRR</p>
                    <p className="font-display text-xl font-extrabold text-emeraldBrand-700">
                      {Number(featured.scoreboard.runRate || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
                {featured.scoreboard.firstInnings && featured.scoreboard.innings === 2 && (
                  <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-600 border border-slate-100 tabular-nums">
                    <span>
                      {featured.scoreboard.bowlingTeam?.flag} {featured.scoreboard.bowlingTeam?.code}:{" "}
                      {featured.scoreboard.firstInnings.runs}/{featured.scoreboard.firstInnings.wickets} (
                      {featured.scoreboard.firstInnings.overs})
                    </span>
                    <span className="font-bold text-orange-600">Target {featured.scoreboard.target}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Matches Hub with Live / Upcoming / Results Filter */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-royal-900">Match Centre Hub</h2>
            <p className="text-xs text-slate-500">Live, upcoming, and completed fixtures synced from MongoDB.</p>
          </div>

          <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-xs">
            {["ALL", "LIVE", "UPCOMING", "RESULT"].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  filter === tab
                    ? "bg-emeraldBrand-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-royal-800"
                }`}
              >
                {tab === "ALL" ? "All" : tab === "RESULT" ? "Results" : tab[0] + tab.slice(1).toLowerCase()}
              </button>
            ))}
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
                      <div className="flex items-center justify-between rounded-2xl bg-slate-50/80 p-4 border border-slate-100">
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
                      <div className="flex items-center justify-between rounded-2xl bg-slate-50/80 p-4 border border-slate-100 text-sm font-semibold text-slate-700">
                        <span>{m.teamA?.flag} {m.teamA?.name} vs {m.teamB?.flag} {m.teamB?.name}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-600 truncate">
                        {m.lastSeq > 0 ? sb?.statusText : m.toss}
                      </span>
                      <Link to={`/match/${m.id}`}>
                        <Button size="sm" className="rounded-full px-4">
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

      {/* 4 Pastel Feature Pillar Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            to: "/predictions",
            icon: Target,
            title: "Over Predictions",
            desc: "Call 0–5, 6–10, or 11+ before each over locks. +10 exact, +3 adjacent.",
            cardCls: "border-emeraldBrand-200/80 bg-emeraldBrand-50/50",
            iconCls: "bg-emeraldBrand-100 text-emeraldBrand-700",
          },
          {
            to: "/leaderboard",
            icon: Trophy,
            title: "Live Leaderboard",
            desc: "Real-time standings updated atomically after every over.",
            cardCls: "border-amber-200/80 bg-amber-50/50",
            iconCls: "bg-amber-100 text-amber-600",
          },
          {
            to: "/chat",
            icon: MessageSquare,
            title: "Moderated Fan Chat",
            desc: "Realtime stadium room with 5/10s rate limits & AI toxicity blocking.",
            cardCls: "border-blue-200/80 bg-blue-50/50",
            iconCls: "bg-blue-100 text-royal-700",
          },
          {
            to: "/ask",
            icon: Sparkles,
            title: "Grounded AI Q&A",
            desc: "Voice-enabled match assistant verified against MongoDB ball state.",
            cardCls: "border-purple-200/80 bg-purple-50/50",
            iconCls: "bg-purple-100 text-purple-700",
          },
        ].map((f) => {
          const Icon = f.icon;
          return (
            <Link key={f.to} to={f.to}>
              <Card className={`h-full p-5 hover:shadow-md transition-all ${f.cardCls}`}>
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${f.iconCls}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 font-display text-base font-extrabold text-royal-900">{f.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{f.desc}</p>
              </Card>
            </Link>
          );
        })}
      </section>

      {/* Architecture Credibility Strip */}
      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
            <div>
              <p className="text-sm font-bold text-royal-900">Redis Pub/Sub Hub</p>
              <p className="text-xs text-slate-500">Multi-instance WebSocket fan-out under 1 second.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emeraldBrand-600" />
            <div>
              <p className="text-sm font-bold text-royal-900">Zero-Gap Seq Replay</p>
              <p className="text-xs text-slate-500">3-phase buffer/replay barrier catches up missed balls.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-royal-700" />
            <div>
              <p className="text-sm font-bold text-royal-900">Numeric Fact Verifier</p>
              <p className="text-xs text-slate-500">Every AI response is validated before it reaches fans.</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
