import React, { useEffect, useState } from "react";
import { Target, Lock, CheckCircle2, AlertCircle, Star, Clock, ArrowRight, TrendingUp } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { openAuthModal } from "../context/authSlice";
import {
  setMyPredictionData,
  addPrediction,
  setSubmitting,
  setPredictionError,
} from "../context/predictionsSlice";
import { api } from "../controller/apiController";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
import { Card, CardContent } from "../component/Card";
import { Badge } from "../component/Badge";
import { Button } from "../component/Button";

const BUCKETS = [
  { id: "0-5", label: "0 – 5 Runs", sub: "Tight over or wicket", glyph: "🏏" },
  { id: "6-10", label: "6 – 10 Runs", sub: "Balanced scoring", glyph: "⚾" },
  { id: "11+", label: "11+ Runs", sub: "Boundary blitz!", glyph: "🔥" },
];

export function PredictionsPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeMatchId, scoreboard } = useAppSelector((s) => s.match);
  const { openWindow, myPredictions, myStats, submitting, error, successMessage } = useAppSelector(
    (s) => s.predictions
  );
  const [selectedChoice, setSelectedChoice] = useState("0-5");

  const refresh = () => {
    api
      .getMyPredictions(activeMatchId)
      .then((res) => dispatch(setMyPredictionData(res)))
      .catch(() => {});
  };

  useEffect(() => {
    refresh();
  }, [activeMatchId, user?.id, scoreboard?.currentOver, scoreboard?.innings]);

  const targetInnings = openWindow?.innings || scoreboard?.innings || 1;
  const targetOver = openWindow?.nextOpenOver || (scoreboard?.currentOver || 1);
  const roundNumber = openWindow?.roundNumber || scoreboard?.roundNumber || 1;
  const matchEnded = openWindow?.matchEnded || scoreboard?.matchComplete;
  const overTooHigh = openWindow?.maxOvers && targetOver > openWindow.maxOvers;

  const existingForOpen = myPredictions.find(
    (p) => p.roundNumber === roundNumber && p.innings === targetInnings && p.over === targetOver
  );

  const handleSubmit = async (bucketId) => {
    setSelectedChoice(bucketId);
    if (!user) {
      dispatch(openAuthModal("login"));
      return;
    }
    dispatch(setSubmitting(true));
    try {
      const res = await api.submitPrediction(activeMatchId, {
        innings: targetInnings,
        over: targetOver,
        bucket: bucketId,
      });
      dispatch(addPrediction(res.prediction));
    } catch (err) {
      dispatch(
        setPredictionError(err?.response?.data?.message || "Could not lock prediction for this over.")
      );
    }
  };

  const activeBucket = existingForOpen?.bucket || selectedChoice;
  const accuracy =
    myStats?.totalPredictions > 0
      ? `${Math.round(((myStats.exactHits || 0) / myStats.totalPredictions) * 100)}%`
      : "—";

  // Live chase momentum derived strictly from real scoreboard numbers
  const batCode = scoreboard?.battingTeam?.code || "IND";
  const bowlCode = scoreboard?.bowlingTeam?.code || "AUS";
  const crr = Number(scoreboard?.runRate || 0);
  const rrr = Number(scoreboard?.requiredRunRate || 0);
  const wkts = Number(scoreboard?.wickets || 0);
  const batProb = scoreboard?.innings === 2 && rrr > 0
    ? Math.min(92, Math.max(8, Math.round(55 + (crr - rrr) * 8 - wkts * 2.5)))
    : Math.min(85, Math.max(15, Math.round(52 + (crr - 7.5) * 4 - wkts * 3)));
  const bowlProb = 100 - batProb;
  const projectedTotal = crr > 0 ? Math.round(crr * (openWindow?.maxOvers || 20)) : 0;
  const momentumData = [
    { name: batCode, value: batProb, color: "#15803D" },
    { name: bowlCode, value: bowlProb, color: "#1E40AF" },
  ];

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={Target}
        title="Over Predictions"
        subtitle="Predict the exact runs bucket before the next over starts. Locked server-side on ball 1!"
      />

      {/* Live Match Outcome & Momentum Donut (computed from live scoreboard) */}
      {scoreboard && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Live Win Momentum</p>
              <div className="mt-2 flex items-baseline gap-4">
                <div>
                  <span className="text-xs font-semibold text-slate-500">{batCode}</span>
                  <p className="font-display text-2xl font-extrabold text-emeraldBrand-700 tabular-nums">{batProb}%</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500">{bowlCode}</span>
                  <p className="font-display text-2xl font-extrabold text-royal-800 tabular-nums">{bowlProb}%</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Computed live from CRR, RRR &amp; wickets in hand.
              </p>
            </div>
            <div className="h-28 w-28 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={momentumData} dataKey="value" innerRadius={30} outerRadius={48} paddingAngle={3}>
                    {momentumData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => `${val}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Match Outlook</p>
              <TrendingUp className="h-4 w-4 text-emeraldBrand-600" />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-ivory p-2.5">
                <p className="text-[11px] font-semibold text-slate-500">Current RR</p>
                <p className="font-display text-lg font-extrabold text-royal-900 tabular-nums">{crr.toFixed(2)}</p>
              </div>
              <div className="rounded-xl bg-ivory p-2.5">
                <p className="text-[11px] font-semibold text-slate-500">Required RR</p>
                <p className="font-display text-lg font-extrabold text-amber-600 tabular-nums">
                  {rrr > 0 ? rrr.toFixed(2) : "—"}
                </p>
              </div>
              <div className="rounded-xl bg-ivory p-2.5">
                <p className="text-[11px] font-semibold text-slate-500">Projected</p>
                <p className="font-display text-lg font-extrabold text-emeraldBrand-700 tabular-nums">
                  {projectedTotal > 0 ? projectedTotal : "—"}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Main Predictor Card */}
      <Card className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="emerald" className="bg-emeraldBrand-600 text-white border-emeraldBrand-600">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                LIVE
              </Badge>
              <h2 className="font-display text-lg font-extrabold text-royal-900 sm:text-xl">
                {matchEnded || overTooHigh
                  ? "Round Complete — Next Round Starting"
                  : `Innings ${targetInnings} · OVER ${targetOver} — ${existingForOpen ? "LOCKED" : "OPEN"}`}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {existingForOpen
                ? `Your prediction of ${existingForOpen.bucket} runs for Over ${targetOver} is locked.`
                : "One prediction per fan per over. Choose your runs bucket below:"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={existingForOpen || matchEnded || overTooHigh ? "orange" : "emerald"} className="px-3 py-1">
              {existingForOpen ? (
                <><Lock className="h-3 w-3" /> LOCKED</>
              ) : (
                <><Clock className="h-3 w-3" /> OPEN FOR PICKS</>
              )}
            </Badge>
          </div>
        </div>

        {/* 3 Radio-Style Bucket Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          {BUCKETS.map((b) => {
            const isSelected = activeBucket === b.id;
            const isDisabled = Boolean(existingForOpen) || matchEnded || overTooHigh || submitting;
            return (
              <button
                key={b.id}
                type="button"
                disabled={isDisabled}
                onClick={() => handleSubmit(b.id)}
                className={`relative flex items-center justify-between rounded-2xl border-2 p-5 text-left transition-all ${
                  isSelected
                    ? "border-emeraldBrand-600 bg-gradient-to-br from-emeraldBrand-600 to-emeraldBrand-500 text-white shadow-md"
                    : isDisabled
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                      : "border-slate-200 bg-white text-royal-900 hover:border-emeraldBrand-500 hover:shadow-sm"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      isSelected ? "border-white bg-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-emeraldBrand-600" />}
                  </span>
                  <div>
                    <p className="font-display text-xl font-extrabold tabular-nums">{b.label}</p>
                    <p className={`text-xs ${isSelected ? "text-emeraldBrand-50" : "text-slate-500"}`}>
                      {existingForOpen?.bucket === b.id ? "Locked ✓" : b.sub}
                    </p>
                  </div>
                </div>
                <span className="text-2xl opacity-85" aria-hidden="true">{b.glyph}</span>
              </button>
            );
          })}
        </div>

        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm text-royal-900">
            <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <Lock className="h-4 w-4 text-slate-400" />
              Sign in to lock predictions and appear on the live podium.
            </span>
            <Button size="sm" onClick={() => dispatch(openAuthModal("login"))}>
              Log in to Predict <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-emeraldBrand-200 bg-emeraldBrand-50 px-4 py-3 text-sm font-semibold text-emeraldBrand-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 4-Column Scoring Rules Strip */}
        <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 sm:grid-cols-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emeraldBrand-600 text-xs font-extrabold text-white">+10</span>
            <div className="text-xs"><p className="font-bold text-royal-900">Exact Bucket</p><p className="text-slate-500">Right bucket hit</p></div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-extrabold text-white">+3</span>
            <div className="text-xs"><p className="font-bold text-royal-900">Adjacent Bucket</p><p className="text-slate-500">One bucket away</p></div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-extrabold text-slate-600">0</span>
            <div className="text-xs"><p className="font-bold text-royal-900">Miss</p><p className="text-slate-500">Two buckets away</p></div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600"><Star className="h-4 w-4" /></span>
            <div className="text-xs"><p className="font-bold text-royal-900">Over Points</p><p className="text-slate-500">Earn for every over</p></div>
          </div>
        </div>
      </Card>

      {/* Prediction History Summary + Table */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-extrabold text-royal-900">Your Prediction History</h2>
          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <span>Correct: <strong className="text-royal-900">{myStats?.exactHits || 0}/{myStats?.totalPredictions || 0}</strong></span>
            <span>Accuracy: <strong className="text-emeraldBrand-700">{accuracy}</strong></span>
            <span>Total Points: <strong className="text-amber-600">{myStats?.points || 0}</strong></span>
          </div>
        </div>

        {myPredictions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
            {user
              ? "No predictions locked yet. Pick a bucket for the upcoming over above!"
              : "Sign in to view your prediction history and points."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-3">Innings / Over</th>
                  <th className="py-2 px-3">Your Pick</th>
                  <th className="py-2 px-3">Actual</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 pl-3 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myPredictions.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800 tabular-nums">
                      R{p.roundNumber} · Inn {p.innings} · Ov {p.over}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-royal-800 tabular-nums">{p.bucket}</td>
                    <td className="py-2.5 px-3 text-slate-600 tabular-nums">
                      {p.status === "SCORED" ? `${p.actualRuns} (${p.actualBucket})` : "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge
                        variant={
                          p.status === "PENDING"
                            ? "royal"
                            : p.outcome === "EXACT"
                              ? "emerald"
                              : p.outcome === "ADJACENT"
                                ? "gold"
                                : "default"
                        }
                      >
                        {p.status === "PENDING" ? "PENDING" : p.outcome}
                      </Badge>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-extrabold text-emeraldBrand-700 tabular-nums">
                      {p.status === "SCORED" ? `+${p.pointsAwarded}` : "…"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
