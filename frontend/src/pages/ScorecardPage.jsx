import React, { useState } from "react";
import { WifiOff, Table2 } from "lucide-react";
import { useAppSelector } from "../context/AppContext";
import { Card, CardHeader, CardTitle, CardContent } from "../component/Card";
import { Badge } from "../component/Badge";
import { formatTime } from "../controller/helpers";
import { InningsSummaryCard } from "../component/InningsSummaryCard";

export function ScorecardPage() {
  const { activeMatch, scoreboard, summaries, isOfflineSnapshot, offlineCachedAt } =
    useAppSelector((s) => s.match);
  const [selectedInnings, setSelectedInnings] = useState(
    scoreboard?.secondInnings ? 2 : 1
  );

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-royal-900 sm:text-3xl">
            Full Scorecard
          </h1>
          <p className="text-sm text-slate-500">
            {activeMatch?.title || "India vs Australia"} · {activeMatch?.venue || ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {inn1 && (
            <button
              type="button"
              onClick={() => setSelectedInnings(1)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                selectedInnings === 1 || !inn2
                  ? "bg-emeraldBrand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              1st Inn · {inn1.battingTeam?.code} {inn1.runs}/{inn1.wickets}
            </button>
          )}
          {inn2 && (
            <button
              type="button"
              onClick={() => setSelectedInnings(2)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                selectedInnings === 2
                  ? "bg-emeraldBrand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              2nd Inn · {inn2.battingTeam?.code} {inn2.runs}/{inn2.wickets}
            </button>
          )}
        </div>
      </div>

      {isOfflineSnapshot && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          <WifiOff className="h-4 w-4 shrink-0" />
          Offline Mode — displaying cached scorecard from {formatTime(offlineCachedAt)} via PWA Service Worker.
        </div>
      )}

      {activeInn && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Batting Card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl">{activeInn.battingTeam?.flag}</span>
                  <CardTitle className="text-royal-900">
                    {activeInn.battingTeam?.name} Batting
                  </CardTitle>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Extras: {activeInn.extrasTotal} ({activeInn.wides}wd, {activeInn.noBalls}nb,{" "}
                  {activeInn.byes}b, {activeInn.legByes}lb)
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-display text-2xl font-extrabold text-slate-900">
                  {activeInn.runs}/{activeInn.wickets}
                </p>
                <p className="text-xs font-semibold text-slate-500">({activeInn.overs} ov)</p>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[440px] text-left text-[11px] sm:text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5">Batter</th>
                      <th className="w-12 px-2 py-2.5 text-right">R</th>
                      <th className="w-12 px-2 py-2.5 text-right">B</th>
                      <th className="w-10 px-2 py-2.5 text-right">4s</th>
                      <th className="w-10 px-2 py-2.5 text-right">6s</th>
                      <th className="w-16 px-4 py-2.5 text-right">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeInn.battingTable.map((row, idx) => (
                      <tr
                        key={row.name}
                        className={idx % 2 === 1 ? "bg-ivory/60" : "bg-white"}
                      >
                        <td className="px-4 py-2.5">
                          <p className={`font-semibold ${row.batting ? "text-emeraldBrand-700" : "text-slate-900"}`}>
                            {row.name} {row.onStrike && "*"}
                          </p>
                          <p className="text-[10px] text-slate-400">{row.dismissal}</p>
                        </td>
                        <td className="px-2 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                          {row.runs}
                        </td>
                        <td className="px-2 py-2.5 text-right text-slate-600 tabular-nums">{row.balls}</td>
                        <td className="px-2 py-2.5 text-right text-slate-600 tabular-nums">{row.fours}</td>
                        <td className="px-2 py-2.5 text-right text-slate-600 tabular-nums">{row.sixes}</td>
                        <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums">
                          {Number(row.strikeRate || 0).toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-bold text-slate-800">
                <span>Total ({activeInn.overs} overs, RR {Number(activeInn.runRate || 0).toFixed(2)})</span>
                <span className="tabular-nums text-royal-900">
                  {activeInn.runs}/{activeInn.wickets}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Bowling Card */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl">{activeInn.bowlingTeam?.flag}</span>
                  <CardTitle className="text-royal-900">
                    {activeInn.bowlingTeam?.name} Bowling
                  </CardTitle>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Legal balls only count toward overs (WD / NB excluded).
                </p>
              </div>
              <Badge variant="emerald">
                <Table2 className="h-3 w-3" /> Live Figures
              </Badge>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[400px] text-left text-[11px] sm:text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5">Bowler</th>
                      <th className="w-14 px-2 py-2.5 text-right">O</th>
                      <th className="w-12 px-2 py-2.5 text-right">M</th>
                      <th className="w-12 px-2 py-2.5 text-right">R</th>
                      <th className="w-12 px-2 py-2.5 text-right">W</th>
                      <th className="w-16 px-4 py-2.5 text-right">Econ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeInn.bowlingTable.map((bw, idx) => (
                      <tr
                        key={bw.name}
                        className={idx % 2 === 1 ? "bg-ivory/60" : "bg-white"}
                      >
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          <span className={bw.bowling ? "text-emeraldBrand-700" : ""}>
                            {bw.name} {bw.bowling && "•"}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-right text-slate-700 tabular-nums">{bw.overs}</td>
                        <td className="px-2 py-2.5 text-right text-slate-500 tabular-nums">{bw.maidens}</td>
                        <td className="px-2 py-2.5 text-right text-slate-700 tabular-nums">{bw.runs}</td>
                        <td className="px-2 py-2.5 text-right font-bold text-royal-800 tabular-nums">
                          {bw.wickets}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums">
                          {Number(bw.economy || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Fall of Wickets */}
              {activeInn.fallOfWickets?.length > 0 && (
                <div className="border-t border-slate-100 p-4">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Fall of Wickets
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeInn.fallOfWickets.map((f) => (
                      <span
                        key={f.seq}
                        className="rounded-lg border border-red-100 bg-red-50/70 px-2 py-1 text-[11px] font-semibold text-slate-700 tabular-nums"
                      >
                        <strong className="text-red-700">{f.score}-{f.wicketNumber}</strong> ({f.batter},{" "}
                        {f.overs})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <InningsSummaryCard summaries={summaries} />
    </div>
  );
}
