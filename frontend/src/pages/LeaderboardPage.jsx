import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy, Users, Star, Target, Gift, UserCheck } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setLeaderboard } from "../context/predictionsSlice";
import { api } from "../controller/apiController";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
import { Card } from "../component/Card";
import { Avatar } from "../component/Primitives";
import { Badge } from "../component/Badge";

const AVATAR_COLORS = [
  "bg-blue-100 text-royal-800",
  "bg-purple-100 text-purple-800",
  "bg-orange-100 text-orange-800",
  "bg-emerald-100 text-emeraldBrand-800",
  "bg-sky-100 text-sky-800",
];

export function LeaderboardPage() {
  const dispatch = useAppDispatch();
  const { activeMatchId, scoreboard } = useAppSelector((s) => s.match);
  const { user } = useAppSelector((s) => s.auth);
  const { leaderboard } = useAppSelector((s) => s.predictions);
  const [viewMode, setViewMode] = useState("all"); // all | me

  useEffect(() => {
    api
      .getLeaderboard(activeMatchId)
      .then((res) => dispatch(setLeaderboard(res)))
      .catch(() => {});
  }, [activeMatchId, dispatch]);

  const myRow = user ? leaderboard.find((r) => r.userId === user.id) : null;
  const rowsToShow = viewMode === "me" && myRow ? [myRow] : leaderboard;

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={Trophy}
        iconColor="text-amber-500"
        title="Live Leaderboard"
        subtitle="Updated live the instant each over is completed."
        right={
          <Badge variant="default" className="bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-xs">
            <Users className="h-3.5 w-3.5 text-royal-700" /> {leaderboard.length} predictors ranked
          </Badge>
        }
      />

      {/* Active Over Banner */}
      <Card className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="emerald" className="bg-emeraldBrand-600 text-white border-emeraldBrand-600 px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            LIVE
          </Badge>
          <div>
            <p className="font-display text-base font-extrabold text-royal-900">
              Innings {scoreboard?.innings || 1} · OVER {scoreboard?.currentOver || 1} —{" "}
              {scoreboard?.overInProgress ? "IN PROGRESS" : "OPEN"}
            </p>
            <p className="text-xs text-slate-500">
              Predict the exact runs bucket before the next over starts.
            </p>
          </div>
        </div>

        <Link
          to="/predictions"
          className="flex items-center gap-2.5 rounded-2xl border border-emeraldBrand-100 bg-emeraldBrand-50/70 px-4 py-2.5 hover:bg-emeraldBrand-100/70 transition-colors"
        >
          <Gift className="h-5 w-5 text-emeraldBrand-600" />
          <div className="text-left">
            <p className="text-xs font-extrabold text-royal-900">Top Predictors</p>
            <p className="text-[11px] text-slate-600">Win points & climb the leaderboard!</p>
          </div>
        </Link>
      </Card>

      {/* 4 Pastel KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="flex items-center gap-3.5 border-blue-200/80 bg-blue-50/60 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-royal-700">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Total Predictors</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">{leaderboard.length}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 border-emeraldBrand-200/80 bg-emeraldBrand-50/60 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emeraldBrand-100 text-emeraldBrand-700">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Your Rank</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">
              {myRow ? `#${myRow.rank}` : "—"}
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 border-amber-200/80 bg-amber-50/60 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
            <Star className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Your Points</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">
              {myRow?.points ?? 0}
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 border-purple-200/80 bg-purple-50/60 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Exact Wins</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">
              {myRow?.exactHits ?? 0}
            </p>
          </div>
        </Card>
      </div>

      {/* Top 3 Podium (Gold / Silver / Bronze) */}
      {leaderboard.length > 0 && (
        <div className="grid gap-3.5 sm:grid-cols-3">
          {[leaderboard[1], leaderboard[0], leaderboard[2]].map((entry, idx) => {
            if (!entry) return <div key={`empty-${idx}`} className="hidden sm:block" />;
            const isFirst = entry.rank === 1;
            const isSecond = entry.rank === 2;
            return (
              <Card
                key={entry.userId || entry.name}
                className={`p-4 text-center transition-all ${
                  isFirst
                    ? "border-amber-300 bg-gradient-to-b from-amber-50/90 to-white shadow-md sm:-mt-2"
                    : isSecond
                    ? "border-blue-200 bg-gradient-to-b from-blue-50/60 to-white"
                    : "border-orange-200 bg-gradient-to-b from-orange-50/60 to-white"
                }`}
              >
                <div className="flex justify-center">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold ${
                      isFirst
                        ? "bg-amber-400 text-white"
                        : isSecond
                        ? "bg-royal-700 text-white"
                        : "bg-orange-500 text-white"
                    }`}
                  >
                    {isFirst ? "👑" : `#${entry.rank}`}
                  </span>
                </div>
                <p className="mt-2 truncate font-display text-sm font-extrabold text-royal-900">
                  {entry.name}
                </p>
                <p className="mt-1 font-display text-xl font-extrabold text-emeraldBrand-700 tabular-nums">
                  {entry.points} pts
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                  {entry.exactHits || 0} exact · streak {entry.streak || 0}
                </p>
              </Card>
            );
          })}
        </div>
      )}

      {/* Standings Table Card */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                viewMode === "all"
                  ? "bg-emeraldBrand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              <Trophy className="h-3.5 w-3.5" /> Full Standings
            </button>
            <button
              type="button"
              onClick={() => setViewMode("me")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                viewMode === "me"
                  ? "bg-emeraldBrand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" /> My Position
            </button>
          </div>

          <Badge variant="royal" className="px-3 py-1">This Match</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="w-20 px-5 py-3">Rank</th>
                <th className="px-4 py-3">Fan</th>
                <th className="px-4 py-3 text-center">Points</th>
                <th className="px-4 py-3 text-center">Exact Wins</th>
                <th className="px-5 py-3 text-right">Streak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rowsToShow.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-400">
                    {viewMode === "me"
                      ? "Sign in and lock a prediction to see your rank."
                      : "No leaderboard entries yet."}
                  </td>
                </tr>
              ) : (
                rowsToShow.map((row, idx) => {
                  const isMe = user && row.userId === user.id;
                  const rankMedal =
                    row.rank === 1 ? "🥇" : row.rank === 2 ? "🥈" : row.rank === 3 ? "🥉" : null;
                  return (
                    <tr
                      key={row.userId}
                      className={
                        isMe
                          ? "bg-emeraldBrand-50/90 font-semibold"
                          : row.rank === 1
                            ? "bg-emeraldBrand-50/40"
                            : "bg-white hover:bg-slate-50/60"
                      }
                    >
                      <td className="px-5 py-3.5 font-extrabold text-slate-800 tabular-nums">
                        {rankMedal ? <span className="text-xl">{rankMedal}</span> : `#${row.rank}`}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={row.name}
                            className="h-9 w-9 text-xs font-extrabold"
                            colorClass={AVATAR_COLORS[idx % AVATAR_COLORS.length]}
                          />
                          <span className="font-bold text-slate-900">
                            {row.name} {isMe && <span className="text-emeraldBrand-700">(You)</span>}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-block rounded-full bg-emeraldBrand-100 px-3 py-0.5 text-xs font-extrabold text-emeraldBrand-800 tabular-nums">
                          {row.points}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-bold text-slate-800 tabular-nums">
                        {row.exactHits}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {row.streak > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-xs font-bold text-orange-700 tabular-nums">
                            🔥 {row.streak} Wins
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
