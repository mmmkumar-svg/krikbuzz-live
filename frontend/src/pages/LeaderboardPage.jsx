import React, { useEffect } from "react";
import { Trophy, Crown, Medal, Flame } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setLeaderboard } from "../context/predictionsSlice";
import { api } from "../controller/apiController";
import { Card, CardHeader, CardTitle, CardContent } from "../component/Card";
import { Avatar } from "../component/Primitives";
import { Badge } from "../component/Badge";

export function LeaderboardPage() {
  const dispatch = useAppDispatch();
  const { activeMatchId } = useAppSelector((s) => s.match);
  const { user } = useAppSelector((s) => s.auth);
  const { leaderboard } = useAppSelector((s) => s.predictions);

  useEffect(() => {
    api
      .getLeaderboard(activeMatchId)
      .then((res) => dispatch(setLeaderboard(res)))
      .catch(() => {});
  }, [activeMatchId, dispatch]);

  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);

  // Order podium: 2nd | 1st | 3rd for classic stadium podium look
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-royal-900 sm:text-3xl">
            Live Leaderboard
          </h1>
          <p className="text-sm text-slate-500">
            Updated live over WebSocket the instant each over is scored.
          </p>
        </div>
        <Badge variant="emerald">
          <Trophy className="h-3 w-3" /> {leaderboard.length} predictors ranked
        </Badge>
      </div>

      {/* Stylized Podium */}
      {top3.length > 0 ? (
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3">
          {podiumOrder.map((entry) => {
            const isFirst = entry.rank === 1;
            const isSecond = entry.rank === 2;
            const ring = isFirst
              ? "border-amber-400 bg-gradient-to-b from-amber-50 via-white to-amber-50/40 sm:pb-10"
              : isSecond
                ? "border-slate-300 bg-gradient-to-b from-slate-50 via-white to-slate-50/40"
                : "border-orange-300 bg-gradient-to-b from-orange-50 via-white to-orange-50/40";
            const avatarCls = isFirst
              ? "bg-amber-500 text-white h-16 w-16 text-lg ring-4 ring-amber-200"
              : isSecond
                ? "bg-slate-500 text-white h-14 w-14 text-base ring-4 ring-slate-200"
                : "bg-orange-600 text-white h-14 w-14 text-base ring-4 ring-orange-200";

            return (
              <Card
                key={entry.userId}
                className={`flex flex-col items-center border-2 p-6 text-center transition-transform ${ring} ${
                  isFirst ? "order-first sm:order-none sm:scale-[1.03] shadow-lg" : ""
                }`}
              >
                <div className="mb-2">
                  {isFirst ? (
                    <Crown className="h-7 w-7 text-amber-500" />
                  ) : (
                    <Medal className={`h-6 w-6 ${isSecond ? "text-slate-500" : "text-orange-600"}`} />
                  )}
                </div>
                <Avatar name={entry.name} className={avatarCls} />
                <p className="mt-3 text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  #{entry.rank}
                </p>
                <h2 className="mt-0.5 font-display text-lg font-extrabold text-royal-900">
                  {entry.name}
                </h2>
                <p className="mt-1 font-display text-3xl font-extrabold text-emeraldBrand-700 tabular-nums">
                  {entry.points}
                  <span className="ml-1 text-sm font-semibold text-slate-400">pts</span>
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {entry.exactHits} exact · {entry.adjacentHits} adj
                </p>
                {entry.streak >= 2 && (
                  <Badge variant="orange" className="mt-2">
                    <Flame className="h-3 w-3" /> {entry.streak} streak
                  </Badge>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="p-8 text-center text-sm text-slate-500">
          No leaderboard entries yet. Lock a prediction to claim #1!
        </Card>
      )}

      {/* Ranks 4+ Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-royal-900">Full Standings</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="w-16 px-5 py-3">Rank</th>
                  <th className="px-4 py-3">Fan</th>
                  <th className="px-4 py-3 text-right">Points</th>
                  <th className="px-4 py-3 text-right">Exact Wins</th>
                  <th className="px-5 py-3 text-right">Streak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rest.length > 0 ? rest : leaderboard).map((row) => {
                  const isMe = user && row.userId === user.id;
                  return (
                    <tr
                      key={row.userId}
                      className={isMe ? "bg-emeraldBrand-50 font-semibold" : "bg-white hover:bg-ivory/60"}
                    >
                      <td className="px-5 py-3 font-bold text-slate-600 tabular-nums">#{row.rank}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            name={row.name}
                            className="h-8 w-8 text-[11px]"
                            colorClass={isMe ? "bg-emeraldBrand-600 text-white" : "bg-royal-700 text-white"}
                          />
                          <span className={isMe ? "text-emeraldBrand-800" : "text-slate-900"}>
                            {row.name} {isMe && "(You)"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-royal-900 tabular-nums">
                        {row.points}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                        {row.exactHits}
                      </td>
                      <td className="px-5 py-3 text-right text-orange-600 tabular-nums">
                        {row.streak > 0 ? `🔥 ${row.streak}` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
