import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowRight,
  Target,
  Table2,
  Sparkles,
  AlertCircle,
  BarChart3,
  MessageSquare,
  LayoutGrid,
  Radio,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setActiveMatchId } from "../context/matchSlice";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
import { ScoreboardHero } from "../component/ScoreboardHero";
import { ChaseProgressCard } from "../component/ChaseProgressCard";
import { BallFeed } from "../component/BallFeed";
import { InningsSummaryCard } from "../component/InningsSummaryCard";
import { AdminSimulatorBar } from "../component/AdminSimulatorBar";
import { MatchCharts } from "../component/MatchCharts";
import { ScorecardPage } from "./ScorecardPage";
import { PredictionsPage } from "./PredictionsPage";
import { ChatPage } from "./ChatPage";
import { AskMatchPage } from "./AskMatchPage";
import { Card, CardContent, CardHeader, CardTitle } from "../component/Card";
import { Button } from "../component/Button";
import { Skeleton } from "../component/Primitives";
import { Badge } from "../component/Badge";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "commentary", label: "Commentary", icon: Radio },
  { id: "scorecard", label: "Scorecard", icon: Table2 },
  { id: "stats", label: "Statistics", icon: BarChart3 },
  { id: "predictions", label: "Predictions", icon: Target },
  { id: "chat", label: "Fan Chat", icon: MessageSquare },
  { id: "ai", label: "AI Insights", icon: Sparkles },
];

export function LiveMatchPage({ onReconnect }) {
  const { id = "demo" } = useParams();
  const dispatch = useAppDispatch();
  const { activeMatch, scoreboard, ballsBySeq, ballSeqs, summaries, loading, error } =
    useAppSelector((s) => s.match);
  const { leaderboard } = useAppSelector((s) => s.predictions);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    dispatch(setActiveMatchId(id));
  }, [id, dispatch]);

  const orderedBalls = ballSeqs.map((s) => ballsBySeq[s]).filter(Boolean);

  if (loading && !scoreboard) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error && !scoreboard) {
    return (
      <Card className="p-8 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <h2 className="mt-3 font-display text-lg font-bold text-slate-900">Unable to load match</h2>
        <p className="mt-1 text-sm text-slate-500">{error}</p>
        <Button className="mt-4" onClick={onReconnect}>
          Retry Connection
        </Button>
      </Card>
    );
  }

  const batters = (scoreboard?.battingTable || []).filter((b) => b.batting);
  const bowler = (scoreboard?.bowlingTable || []).find((bw) => bw.bowling);

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={Radio}
        title={activeMatch?.title || "Live Match Centre"}
        subtitle={`${activeMatch?.series || "Live Coverage"} · ${activeMatch?.venue || ""}`}
      />

      <AdminSimulatorBar matchId={id} />

      <ScoreboardHero match={activeMatch} scoreboard={scoreboard} onReconnect={onReconnect} />

      {/* Live Match Centre Navigation Pills */}
      <div
        role="tablist"
        aria-label="Live Match Centre sections"
        className="flex flex-wrap items-center gap-2"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                active
                  ? "bg-emeraldBrand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-emeraldBrand-500 hover:text-royal-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && (
        <>
          <ChaseProgressCard scoreboard={scoreboard} />

          <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
            <div className="space-y-5">
              <InningsSummaryCard summaries={summaries} />
              <BallFeed balls={orderedBalls} maxItems={12} />
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base text-royal-900">At the Crease</CardTitle>
                    <button
                      type="button"
                      onClick={() => setActiveTab("scorecard")}
                      className="text-xs font-semibold text-emeraldBrand-700 hover:underline"
                    >
                      Full card
                    </button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {batters.map((b) => (
                    <div
                      key={b.name}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-ivory px-3 py-2.5"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {b.name} {b.onStrike && <span className="text-emeraldBrand-600">*</span>}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {b.fours}×4 · {b.sixes}×6 · SR {Number(b.strikeRate || 0).toFixed(1)}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="font-display text-lg font-extrabold text-royal-900">{b.runs}</span>
                        <span className="ml-1 text-slate-500">({b.balls})</span>
                      </div>
                    </div>
                  ))}
                  {bowler && (
                    <div className="rounded-xl border border-emeraldBrand-200/70 bg-emeraldBrand-50/50 px-3 py-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-emeraldBrand-700">
                            Current Bowler
                          </p>
                          <p className="font-bold text-slate-900">{bowler.name}</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-display text-base font-extrabold text-emeraldBrand-800">
                            {bowler.wickets}/{bowler.runs}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            {bowler.overs} ov · Econ {Number(bowler.economy || 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-emeraldBrand-200 bg-gradient-to-br from-emeraldBrand-50 via-white to-orange-50/40 p-5">
                <div className="flex items-center justify-between">
                  <Badge variant="emerald">
                    OVER {scoreboard?.currentOver || 1} {scoreboard?.overInProgress ? "LIVE" : "OPEN"}
                  </Badge>
                  <Target className="h-5 w-5 text-emeraldBrand-600" />
                </div>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                  Predict the Next Over!
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Pick 0–5, 6–10, or 11+ runs. Exact +10 pts, Adjacent +3 pts.
                </p>
                <Button size="sm" className="mt-3 w-full" onClick={() => setActiveTab("predictions")}>
                  Lock Prediction <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base text-royal-900">Top Predictors</CardTitle>
                    <Link to="/leaderboard" className="text-xs font-semibold text-emeraldBrand-700 hover:underline">
                      View all
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {leaderboard.slice(0, 4).map((entry) => (
                    <div
                      key={entry.userId}
                      className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700">
                          {entry.rank}
                        </span>
                        <span className="font-semibold text-slate-800">{entry.name}</span>
                      </div>
                      <span className="font-bold text-emeraldBrand-700 tabular-nums">
                        {entry.points} pts
                      </span>
                    </div>
                  ))}
                  {leaderboard.length === 0 && (
                    <p className="text-xs text-slate-400">Standings populate as overs finish.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}

      {activeTab === "commentary" && <BallFeed balls={orderedBalls} maxItems={50} />}
      {activeTab === "scorecard" && <ScorecardPage />}
      {activeTab === "stats" && <MatchCharts balls={orderedBalls} />}
      {activeTab === "predictions" && <PredictionsPage />}
      {activeTab === "chat" && <ChatPage />}
      {activeTab === "ai" && (
        <div className="space-y-5">
          <InningsSummaryCard summaries={summaries} />
          <AskMatchPage />
        </div>
      )}
    </div>
  );
}
