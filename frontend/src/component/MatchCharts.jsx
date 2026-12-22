import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { BarChart3, TrendingUp } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./Card";

/**
 * Recharts statistical visualizations computed purely from live backend ball events.
 */
export function MatchCharts({ balls = [] }) {
  const { overData, totals } = useMemo(() => {
    const ordered = [...balls].sort((a, b) => a.seq - b.seq);
    const byOver = new Map();
    let cumRuns = 0;
    let fours = 0;
    let sixes = 0;
    let dots = 0;
    let wickets = 0;

    for (const b of ordered) {
      if (b.runs === 4) fours += 1;
      if (b.runs === 6) sixes += 1;
      if (b.legal && b.totalRuns === 0 && !b.wicket) dots += 1;
      if (b.wicket) wickets += 1;

      const key = `I${b.innings}·O${b.over}`;
      if (!byOver.has(key)) {
        byOver.set(key, { label: key, over: b.over, innings: b.innings, runs: 0, cumulative: 0 });
      }
      const entry = byOver.get(key);
      entry.runs += b.totalRuns || 0;
      cumRuns += b.totalRuns || 0;
      entry.cumulative = b.scoreAfter || cumRuns;
    }

    return {
      overData: Array.from(byOver.values()).slice(-16),
      totals: { fours, sixes, dots, wickets, totalBalls: ordered.length },
    };
  }, [balls]);

  if (overData.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-slate-500">
        Charts will appear as deliveries are recorded.
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Quick Breakdown KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Fours (4s)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-amber-600 tabular-nums">
            {totals.fours}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sixes (6s)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-orange-600 tabular-nums">
            {totals.sixes}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Dot Balls</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-royal-800 tabular-nums">
            {totals.dots}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Wickets</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-red-600 tabular-nums">
            {totals.wickets}
          </p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Runs per Over Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-royal-900">
              <BarChart3 className="h-4 w-4 text-emeraldBrand-600" />
              Runs Per Over (Manhattan)
            </CardTitle>
            <CardDescription>Computed live from sequenced MongoDB deliveries</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 10, fill: "#64748B" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="runs" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Cumulative Score Worm */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-royal-900">
              <TrendingUp className="h-4 w-4 text-royal-700" />
              Innings Scoring Worm
            </CardTitle>
            <CardDescription>Cumulative score progression by over</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 10, fill: "#64748B" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cumulative"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#1D4ED8" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
