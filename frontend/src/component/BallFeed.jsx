import React from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./Card";
import { Badge } from "./Badge";
import { BallDot } from "./BallDot";
import { formatShortTime } from "../controller/helpers";

export function BallFeed({ balls, maxItems = 18 }) {
  const visible = balls.slice(0, maxItems);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle>Ball-by-Ball Feed & AI Commentary</CardTitle>
          <CardDescription>
            Live delivery dots update instantly; grounded AI commentary attaches asynchronously.
          </CardDescription>
        </div>
        <Badge variant="royal">{balls.length} tracked</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
            Waiting for the next live delivery…
          </div>
        ) : (
          visible.map((b, idx) => (
            <div
              key={b.seq}
              className={`rounded-2xl border p-3.5 sm:p-4 transition-all ${
                idx === 0
                  ? "border-emeraldBrand-300 bg-emeraldBrand-50/35 shadow-sm animate-ball-pop"
                  : "border-slate-200/80 bg-white"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center gap-1 pt-0.5">
                  <BallDot ball={b} size="md" />
                  <span className="font-mono text-[10px] font-bold text-slate-500 tabular-nums">
                    {b.overLabel}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="text-sm font-bold text-slate-900">
                      {b.bowler} <span className="font-normal text-slate-400">to</span> {b.batter}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                      <span className="font-bold text-royal-800">
                        {b.battingTeam} {b.scoreAfter}/{b.wicketsAfter}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">
                        #{b.seq}
                      </span>
                      <span className="hidden sm:inline">{formatShortTime(b.ts)}</span>
                    </div>
                  </div>

                  {/* Light-yellow AI Commentary banner per spec */}
                  <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-aiBanner-300 bg-aiBanner-100 px-3 py-2">
                    <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-aiBanner-800 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                      <Sparkles className="h-2.5 w-2.5" />
                      AI Commentary
                    </span>
                    {b.commentary ? (
                      <p className="text-xs leading-relaxed text-slate-800 sm:text-[13px]">
                        {b.commentary}
                      </p>
                    ) : (
                      <p className="inline-flex items-center gap-1.5 text-xs italic text-aiBanner-800/80">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Generating grounded line…
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
