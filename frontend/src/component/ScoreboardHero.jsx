import React from "react";
import { RefreshCw, MapPin, Shield } from "lucide-react";
import { Card } from "./Card";
import { Badge } from "./Badge";
import { BallDot } from "./BallDot";
import { useAppSelector } from "../context/AppContext";

export function ScoreboardHero({ match, scoreboard, onReconnect }) {
  const { wsStatus, replayedCount, lastSeq, isOfflineSnapshot } = useAppSelector((s) => s.match);
  if (!scoreboard) return null;

  const batting = scoreboard.battingTeam;
  const bowling = scoreboard.bowlingTeam;
  const inn1 = scoreboard.firstInnings;
  const secondInnings = scoreboard.innings === 2;

  return (
    <Card className="relative overflow-hidden border-slate-200/90 bg-white shadow-hero">
      {/* Subtle stadium light gradient band */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-royal-700 via-emeraldBrand-500 to-orange-500"
      />

      <div className="p-5 sm:p-7">
        {/* Top metadata row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={scoreboard.matchComplete ? "royal" : "emerald"}>
              <span
                className={`h-2 w-2 rounded-full ${
                  scoreboard.matchComplete ? "bg-royal-600" : "bg-emeraldBrand-600 animate-pulse-dot"
                }`}
              />
              {scoreboard.matchComplete ? "RESULT" : `LIVE · INN ${scoreboard.innings}`}
            </Badge>
            <Badge variant="orange">Round #{scoreboard.roundNumber}</Badge>
            {match?.series && (
              <span className="text-xs font-semibold text-royal-800">{match.series}</span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            {match?.venue && (
              <span className="hidden items-center gap-1 sm:inline-flex">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {match.venue}
              </span>
            )}
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
              seq #{lastSeq}
            </span>
            {onReconnect && (
              <button
                type="button"
                onClick={onReconnect}
                title="Test WebSocket reconnect & replay from last seq"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:border-emeraldBrand-600 hover:text-emeraldBrand-700"
              >
                <RefreshCw className={`h-3 w-3 ${wsStatus === "reconnecting" ? "animate-spin" : ""}`} />
                Replay
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Scoreboard */}
        <div className="mt-6 grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
          {/* Batting Team */}
          <div className="flex flex-col items-start gap-2 md:items-start">
            <div className="flex items-center gap-2.5">
              <span className="text-3xl leading-none" role="img" aria-label={batting?.name}>
                {batting?.flag || "🏏"}
              </span>
              <div>
                <p className="font-display text-lg font-extrabold text-royal-900 sm:text-xl">
                  {batting?.name}
                </p>
                <p className="text-xs font-semibold uppercase tracking-wider text-emeraldBrand-600">
                  Batting · {batting?.code}
                </p>
              </div>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-5xl">
                {scoreboard.runs}/{scoreboard.wickets}
              </span>
              <span className="text-lg font-bold text-slate-500 tabular-nums">
                ({scoreboard.overs} ov)
              </span>
            </div>
          </div>

          {/* Center VS & Innings pill */}
          <div className="flex flex-row items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-ivory px-4 py-3 md:flex-col md:justify-center md:px-6 md:py-4">
            <span className="rounded-full bg-royal-700 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-white">
              VS
            </span>
            <div className="text-right md:text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                CRR
              </p>
              <p className="font-display text-2xl font-extrabold text-emeraldBrand-700 tabular-nums">
                {Number(scoreboard.runRate || 0).toFixed(2)}
              </p>
            </div>
            {scoreboard.requiredRunRate !== null && scoreboard.requiredRunRate !== undefined && !scoreboard.matchComplete && (
              <div className="text-right md:text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  RRR
                </p>
                <p className="font-display text-lg font-extrabold text-orange-600 tabular-nums">
                  {Number(scoreboard.requiredRunRate).toFixed(2)}
                </p>
              </div>
            )}
          </div>

          {/* Bowling Team */}
          <div className="flex flex-col items-start gap-2 md:items-end md:text-right">
            <div className="flex flex-row items-center gap-2.5 md:flex-row-reverse">
              <span className="text-3xl leading-none" role="img" aria-label={bowling?.name}>
                {bowling?.flag || "🏏"}
              </span>
              <div>
                <p className="font-display text-lg font-extrabold text-royal-900 sm:text-xl">
                  {bowling?.name}
                </p>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {secondInnings ? `Posted · ${bowling?.code}` : `Bowling · ${bowling?.code}`}
                </p>
              </div>
            </div>
            {secondInnings && inn1 ? (
              <div className="flex items-baseline gap-2 md:justify-end">
                <span className="font-display text-3xl font-extrabold text-slate-700 tabular-nums sm:text-4xl">
                  {inn1.runs}/{inn1.wickets}
                </span>
                <span className="text-base font-bold text-slate-400 tabular-nums">
                  ({inn1.overs})
                </span>
              </div>
            ) : (
              <div className="text-sm font-semibold text-slate-500">
                Yet to bat · Target after Over {scoreboard.maxOvers}
              </div>
            )}
          </div>
        </div>

        {/* Status ribbon & current over strip */}
        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-royal-800">{scoreboard.statusText}</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Striker: <strong className="text-slate-900">{scoreboard.striker}*</strong> · Non-striker:{" "}
              <span className="font-medium text-slate-700">{scoreboard.nonStriker}</span> · Bowler:{" "}
              <strong className="text-emeraldBrand-700">{scoreboard.currentBowler}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              This Over
            </span>
            {(scoreboard.currentOverBalls || []).length === 0 ? (
              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-400 border border-dashed border-slate-300">
                Over {scoreboard.currentOver} starting…
              </span>
            ) : (
              scoreboard.currentOverBalls.map((b) => (
                <BallDot key={b.seq} ball={b} size="sm" className="animate-ball-pop" />
              ))
            )}
          </div>
        </div>

        {(isOfflineSnapshot || replayedCount > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            {isOfflineSnapshot && (
              <Badge variant="gold">
                <Shield className="h-3 w-3" />
                Viewing offline cached scorecard — will auto-sync when online
              </Badge>
            )}
            {replayedCount > 0 && (
              <Badge variant="emerald">
                Caught up {replayedCount} missed ball{replayedCount === 1 ? "" : "s"} in order via replay
              </Badge>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
