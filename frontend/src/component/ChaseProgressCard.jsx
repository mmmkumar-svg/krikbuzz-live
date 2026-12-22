import React from "react";
import { Card, CardContent } from "./Card";
import { Progress } from "./Primitives";
import { TrendingUp, Target, Zap, Shield } from "lucide-react";

export function ChaseProgressCard({ scoreboard }) {
  if (!scoreboard) return null;
  const isChase = scoreboard.target !== null && scoreboard.target !== undefined;

  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-emeraldBrand-600" />
            <span className="text-sm font-extrabold text-royal-900">
              {isChase ? `Chase Progress · Target ${scoreboard.target}` : "Innings Progress"}
            </span>
          </div>
          <span className="text-sm font-extrabold text-emeraldBrand-700 tabular-nums">
            {Number(scoreboard.chasePercent || 0).toFixed(1)}%
          </span>
        </div>

        <Progress value={scoreboard.chasePercent || 0} />

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/55 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-royal-700">
              {isChase ? "Runs Needed" : "Partnership"}
            </p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-royal-900 tabular-nums">
              {isChase ? scoreboard.runsNeeded : `${scoreboard.partnership?.runs || 0}`}
            </p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              {isChase
                ? `${scoreboard.ballsRemaining} balls left`
                : `off ${scoreboard.partnership?.balls || 0} balls`}
            </p>
          </div>

          <div className="rounded-2xl border border-emeraldBrand-200/80 bg-emeraldBrand-50/55 p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emeraldBrand-700">
              <TrendingUp className="h-3 w-3" />
              Current RR
            </div>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-emeraldBrand-800 tabular-nums">
              {Number(scoreboard.runRate || 0).toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-600">runs / over</p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/55 p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-700">
              <Zap className="h-3 w-3" />
              {isChase ? "Required RR" : "Projected"}
            </div>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-orange-600 tabular-nums">
              {isChase
                ? Number(scoreboard.requiredRunRate || 0).toFixed(2)
                : Math.round((scoreboard.runRate || 0) * (scoreboard.maxOvers || 20))}
            </p>
            <p className="text-[11px] text-slate-600">{isChase ? "to win" : "at current pace"}</p>
          </div>

          <div className="rounded-2xl border border-purple-200/80 bg-purple-50/55 p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-purple-700">
              <Shield className="h-3 w-3" />
              Extras
            </div>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-royal-900 tabular-nums">
              {scoreboard.extrasTotal || 0}
            </p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              {scoreboard.wides || 0}wd · {scoreboard.noBalls || 0}nb
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
