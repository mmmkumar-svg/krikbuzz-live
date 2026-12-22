import React from "react";
import { Sparkles, CheckCircle2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "./Card";
import { Badge } from "./Badge";

export function InningsSummaryCard({ summaries = [] }) {
  if (!summaries || summaries.length === 0) return null;
  const latest = summaries[0];

  return (
    <Card className="border-aiBanner-300 bg-gradient-to-br from-aiBanner-50 via-white to-emeraldBrand-50/40">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-aiBanner-800" />
            <CardTitle className="text-base text-royal-900">
              AI Innings Summary · Inn {latest.innings} ({latest.battingTeam})
            </CardTitle>
          </div>
          <Badge variant="yellow">
            <CheckCircle2 className="h-3 w-3" />
            3 Grounded Highlights
          </Badge>
        </div>
        <p className="text-sm font-semibold text-slate-800">{latest.headline}</p>
      </CardHeader>
      <CardContent className="pt-1">
        <ul className="space-y-2">
          {(latest.highlights || []).map((h, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 rounded-xl border border-aiBanner-200 bg-white/90 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700"
            >
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emeraldBrand-600 text-[10px] font-bold text-white">
                {i + 1}
              </span>
              <span>{h}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
