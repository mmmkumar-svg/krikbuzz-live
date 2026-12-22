import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Table2,
  WifiOff,
  Trophy,
  BarChart3,
  Clock,
  TrendingUp,
  Sparkles,
  Mic,
  ArrowRight,
} from "lucide-react";
import { useAppSelector } from "../context/AppContext";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
import { Card, CardHeader, CardTitle, CardContent } from "../component/Card";
import { Badge } from "../component/Badge";
import { InningsSummaryCard } from "../component/InningsSummaryCard";
import { BallFeed } from "../component/BallFeed";
import { MatchCharts } from "../component/MatchCharts";
import { formatTime } from "../controller/helpers";

const SUB_TABS = [
  { id: "scorecard", label: "Scorecard", icon: Table2 },
  { id: "commentary", label: "Commentary", icon: Mic },
  { id: "graphs", label: "Graphs", icon: TrendingUp },
  { id: "insights", label: "AI Insights", icon: Sparkles },
];

export function ScorecardPage() {
  const { activeMatch, scoreboard, summaries, ballsBySeq, ballSeqs, isOfflineSnapshot, offlineCachedAt } =
    useAppSelector((s) => s.match);
  const [selectedInnings, setSelectedInnings] = useState(scoreboard?.secondInnings ? 2 : 1);
  const [subTab, setSubTab] = useState("scorecard");

  if (!scoreboard) {
    return (
      <Card className="p-8 text-center text-sm text-slate-500">
        Loading full scorecard…
      </Card>
    );
  }

  const inn1 = scoreboard.firstInnings;
  const inn2 = scoreboard.secondInnings;
  const activeInn = selectedInnings === 2 && inn2 ? inn2 : inn1 || inn2;
  const orderedBalls = ballSeqs.map((s) => ballsBySeq[s]).filter(Boolean);

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={Table2}
        title="Scorecard"
        subtitle={`${activeMatch?.title || "India vs Australia"} · ${activeMatch?.venue || ""}`}
      />

      {isOfflineSnapshot && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          <WifiOff className="h-4 w-4 shrink-0" />
          Offline Mode — displaying cached scorecard from {formatTime(offlineCachedAt)} via PWA Service Worker.
        </div>
      )}

      {/* Compact Match Summary Strip (Matching Image 2) */}
      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[1fr_auto]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Team Batting */}
            <div className="flex items-center gap-3">
              <span className="text-4xl leading-none">{scoreboard.battingTeam?.flag || "🇮🇳"}</span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-royal-800">
                  {scoreboard.battingTeam?.code}
                </p>
                <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums sm:text-3xl">
                  {scoreboard.runs}/{scoreboard.wickets}
                </p>
                <p className="text-xs font-semibold text-slate-500 tabular-nums">
                  ({scoreboard.overs} Overs)
                </p>
              </div>
            </div>

            {/* Center Match Pill */}
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-3 py-0.5 text-[11px] font-bold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                {scoreboard.matchComplete ? "RESULT" : "LIVE"}
              </span>
              <p className="mt-1 font-display text-sm font-extrabold text-royal-900 sm:text-base">
                {activeMatch?.title || "India vs Australia"}
              </p>
              <p className="text-xs text-slate-500">{activeMatch?.series}</p>
            </div>

            {/* Team Bowling / Target */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs font-bold uppercase tracking-wider text-royal-800">
                  {scoreboard.bowlingTeam?.code}
                </p>
                {scoreboard.target ? (
                  <span className="mt-1 inline-block rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800 tabular-nums">
                    Target: {scoreboard.target}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">Bowling</span>
                )}
              </div>
              <span className="text-4xl leading-none">{scoreboard.bowlingTeam?.flag || "🇦🇺"}</span>
            </div>
          </div>

          {/* Toss + CRR/RRR */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
            <div className="flex items-center gap-2 rounded-xl bg-emeraldBrand-50 px-3 py-2 text-xs font-semibold text-emeraldBrand-800">
              <Trophy className="h-4 w-4 text-emeraldBrand-600 shrink-0" />
              <span className="max-w-[160px] leading-snug">{activeMatch?.toss || "Live match"}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-emeraldBrand-50 px-3 py-2 text-xs font-bold text-royal-900 tabular-nums">
              <BarChart3 className="h-4 w-4 text-emeraldBrand-600" />
              <div>
                <p>CRR: {Number(scoreboard.runRate || 0).toFixed(2)}</p>
                {scoreboard.requiredRunRate !== null && scoreboard.requiredRunRate !== undefined && (
                  <p>RRR: {Number(scoreboard.requiredRunRate).toFixed(2)}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                active
                  ? "bg-emeraldBrand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-emeraldBrand-500"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
        <Link to="/match/demo" className="ml-auto text-xs font-bold text-emeraldBrand-700 hover:underline inline-flex items-center gap-1">
          Back to Match Centre <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {subTab === "scorecard" && activeInn && (
        <div className="grid gap-5 lg:grid-cols-[1.85fr_1fr]">
          {/* Left Main Batting & Bowling Card */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                {inn2 && (
                  <button
                    type="button"
                    onClick={() => setSelectedInnings(2)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                      selectedInnings === 2
                        ? "bg-emeraldBrand-600 text-white"
                        : "border border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {inn2.battingTeam?.name} Innings {scoreboard.innings === 2 ? "(Live)" : ""}
                  </button>
                )}
                {inn1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedInnings(1)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                      selectedInnings === 1 || !inn2
                        ? "bg-emeraldBrand-600 text-white"
                        : "border border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {inn1.battingTeam?.name} Innings {scoreboard.innings === 1 ? "(Live)" : ""}
                  </button>
                )}
              </div>
              <Badge variant="emerald" className="text-xs font-bold tabular-nums">
                {activeInn.battingTeam?.code}: {activeInn.runs}/{activeInn.wickets} ({activeInn.overs} Ov)
              </Badge>
            </div>

            {/* Batting Table */}
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500">
                    <th className="px-5 py-2.5">Batting</th>
                    <th className="px-3 py-2.5">Dismissal</th>
                    <th className="w-12 px-2 py-2.5 text-right">R</th>
                    <th className="w-12 px-2 py-2.5 text-right">B</th>
                    <th className="w-10 px-2 py-2.5 text-right">4s</th>
                    <th className="w-10 px-2 py-2.5 text-right">6s</th>
                    <th className="w-16 px-5 py-2.5 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeInn.battingTable.map((row) => (
                    <tr
                      key={row.name}
                      className={row.batting ? "bg-emeraldBrand-50/75" : "bg-white"}
                    >
                      <td className="px-5 py-2.5 font-bold text-royal-900">
                        {row.name} {row.onStrike && <span className="text-emeraldBrand-600">*</span>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">{row.dismissal}</td>
                      <td className="px-2 py-2.5 text-right font-extrabold text-slate-900 tabular-nums">{row.runs}</td>
                      <td className="px-2 py-2.5 text-right text-slate-600 tabular-nums">{row.balls}</td>
                      <td className="px-2 py-2.5 text-right text-slate-600 tabular-nums">{row.fours}</td>
                      <td className="px-2 py-2.5 text-right text-slate-600 tabular-nums">{row.sixes}</td>
                      <td className="px-5 py-2.5 text-right font-semibold text-slate-700 tabular-nums">
                        {Number(row.strikeRate || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Extras & Total */}
            <div className="border-t border-slate-100 px-5 py-2 text-xs text-slate-600">
              <strong className="text-royal-900 mr-4">Extras</strong>
              {activeInn.extrasTotal} (b {activeInn.byes}, lb {activeInn.legByes}, w {activeInn.wides}, nb {activeInn.noBalls})
            </div>
            <div className="flex items-center justify-between border-y border-emeraldBrand-100 bg-emeraldBrand-50/60 px-5 py-2.5 text-xs font-extrabold text-royal-900">
              <span>
                Total <span className="ml-3">{activeInn.runs}/{activeInn.wickets} ({activeInn.overs} Overs)</span>
              </span>
              <span className="tabular-nums">CRR: {Number(activeInn.runRate || 0).toFixed(2)}</span>
            </div>

            {/* Bowling Table */}
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500">
                    <th className="px-5 py-2.5">Bowling ({activeInn.bowlingTeam?.code})</th>
                    <th className="w-12 px-2 py-2.5 text-right">O</th>
                    <th className="w-10 px-2 py-2.5 text-right">M</th>
                    <th className="w-12 px-2 py-2.5 text-right">R</th>
                    <th className="w-12 px-2 py-2.5 text-right">W</th>
                    <th className="w-16 px-5 py-2.5 text-right">ECON</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeInn.bowlingTable.map((bw) => (
                    <tr key={bw.name} className={bw.bowling ? "bg-blue-50/40" : "bg-white"}>
                      <td className="px-5 py-2.5 font-bold text-royal-900">
                        {bw.name} {bw.bowling && <span className="text-emeraldBrand-600">•</span>}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-700 tabular-nums">{bw.overs}</td>
                      <td className="px-2 py-2.5 text-right text-slate-500 tabular-nums">{bw.maidens}</td>
                      <td className="px-2 py-2.5 text-right text-slate-700 tabular-nums">{bw.runs}</td>
                      <td className="px-2 py-2.5 text-right font-extrabold text-royal-900 tabular-nums">{bw.wickets}</td>
                      <td className="px-5 py-2.5 text-right font-semibold text-slate-700 tabular-nums">
                        {Number(bw.economy || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Right Companion Rail (Match Summary, FOW, Partnership) */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-royal-900">
                  <BarChart3 className="h-4 w-4 text-emeraldBrand-600" /> Match Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {inn2 && (
                  <div className="flex justify-between rounded-xl bg-emeraldBrand-50 px-3 py-2 font-bold text-royal-900 tabular-nums">
                    <span>{inn2.battingTeam?.code}</span>
                    <span>{inn2.runs}/{inn2.wickets} ({inn2.overs} Ov)</span>
                  </div>
                )}
                {inn1 && (
                  <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 font-bold text-slate-700 tabular-nums">
                    <span>{inn1.battingTeam?.code}</span>
                    <span>{inn1.runs}/{inn1.wickets} ({inn1.overs} Ov)</span>
                  </div>
                )}
                {scoreboard.target && (
                  <div className="space-y-1.5 pt-2 text-slate-600 tabular-nums">
                    <div className="flex justify-between"><span>Target</span><strong className="text-royal-900">{scoreboard.target}</strong></div>
                    <div className="flex justify-between"><span>Need</span><strong className="text-royal-900">{scoreboard.runsNeeded} runs in {scoreboard.ballsRemaining} balls</strong></div>
                    <div className="flex justify-between"><span>Required RR</span><strong className="text-royal-900">{Number(scoreboard.requiredRunRate || 0).toFixed(2)}</strong></div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-royal-900">
                  <Clock className="h-4 w-4 text-emeraldBrand-600" /> Fall of Wickets
                </CardTitle>
              </CardHeader>
              <CardContent>
                {activeInn.fallOfWickets?.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                    {activeInn.fallOfWickets.map((f) => (
                      <div key={f.seq} className="rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-2 text-center tabular-nums">
                        <p className="text-xs font-extrabold text-royal-900">{f.wicketNumber}-{f.score}</p>
                        <p className="text-[10px] text-slate-500">({f.overs}) · {f.batter.split(" ").pop()}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No wickets fallen in this innings yet.</p>
                )}
              </CardContent>
            </Card>

            {scoreboard.partnership && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-royal-900">Current Partnership</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-800">
                    <span>{scoreboard.partnership.batterA} – {scoreboard.partnership.batterB}</span>
                    <span className="font-extrabold text-royal-900 tabular-nums">
                      {scoreboard.partnership.runs} ({scoreboard.partnership.balls})
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emeraldBrand-600"
                      style={{ width: `${Math.min(100, Math.max(12, scoreboard.partnership.runs * 1.5))}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {subTab === "commentary" && <BallFeed balls={orderedBalls} maxItems={40} />}
      {subTab === "graphs" && <MatchCharts balls={orderedBalls} />}
      {subTab === "insights" && <InningsSummaryCard summaries={summaries} />}
    </div>
  );
}
