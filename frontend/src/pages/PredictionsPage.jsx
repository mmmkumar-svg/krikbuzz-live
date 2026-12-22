import React, { useEffect, useState } from "react";
import { Target, Lock, CheckCircle2, AlertCircle, Sparkles } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { openAuthModal } from "../context/authSlice";
import {
  setMyPredictionData,
  addPrediction,
  setSubmitting,
  setPredictionError,
} from "../context/predictionsSlice";
import { api } from "../controller/apiController";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../component/Card";
import { Badge } from "../component/Badge";
import { Button } from "../component/Button";

const BUCKETS = [
  { id: "0-5", label: "0–5 Runs", sub: "Tight over or wicket" },
  { id: "6-10", label: "6–10 Runs", sub: "Balanced scoring" },
  { id: "11+", label: "11+ Runs", sub: "Boundary blitz!" },
];

export function PredictionsPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeMatchId, scoreboard } = useAppSelector((s) => s.match);
  const { openWindow, myPredictions, submitting, error, successMessage } = useAppSelector(
    (s) => s.predictions
  );
  const [selectedBucket, setSelectedBucket] = useState(null);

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
    if (!user) {
      dispatch(openAuthModal("login"));
      return;
    }
    setSelectedBucket(bucketId);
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-royal-900 sm:text-3xl">
          Over Predictions
        </h1>
        <p className="text-sm text-slate-500">
          Predict the exact runs bucket before the next over starts. Locked server-side on ball 1!
        </p>
      </div>

      {/* Main Predictor Card */}
      <Card className="overflow-hidden border-emeraldBrand-200">
        <div className="h-1.5 w-full bg-gradient-to-r from-emeraldBrand-600 to-royal-700" />
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-emeraldBrand-600" />
              <CardTitle className="text-xl text-royal-900">
                {matchEnded || overTooHigh
                  ? "Round Complete — Next Round Starting"
                  : `Innings ${targetInnings} · OVER ${targetOver} — ${existingForOpen ? "LOCKED" : "OPEN"}`}
              </CardTitle>
            </div>
            <CardDescription className="mt-1">
              {existingForOpen
                ? `Your prediction of ${existingForOpen.bucket} runs for Over ${targetOver} is locked.`
                : "One prediction per fan per over. Choose your bucket below:"}
            </CardDescription>
          </div>
          <Badge variant={existingForOpen || matchEnded || overTooHigh ? "orange" : "emerald"} className="px-3 py-1 text-xs">
            {existingForOpen ? (
              <>
                <Lock className="h-3.5 w-3.5" /> LOCKED
              </>
            ) : matchEnded || overTooHigh ? (
              "WAITING"
            ) : (
              "OPEN FOR PICKS"
            )}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            {BUCKETS.map((b) => {
              const isMine = existingForOpen?.bucket === b.id;
              const isDisabled = Boolean(existingForOpen) || matchEnded || overTooHigh || submitting;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleSubmit(b.id)}
                  aria-label={`Predict ${b.label} for Over ${targetOver}`}
                  className={`group flex flex-col items-center justify-center rounded-2xl border-2 px-5 py-7 text-center transition-all ${
                    isMine
                      ? "border-emeraldBrand-600 bg-emeraldBrand-600 text-white shadow-md"
                      : isDisabled
                        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                        : "border-slate-700 bg-white text-slate-900 hover:border-emeraldBrand-600 hover:bg-emeraldBrand-600 hover:text-white hover:shadow-md active:scale-[0.98]"
                  }`}
                >
                  <span className="font-display text-2xl font-extrabold tabular-nums">
                    {b.label}
                  </span>
                  <span
                    className={`mt-1 text-xs font-medium ${
                      isMine
                        ? "text-emeraldBrand-50"
                        : isDisabled
                          ? "text-slate-400"
                          : "text-slate-500 group-hover:text-emeraldBrand-50"
                    }`}
                  >
                    {isMine ? "Locked ✓" : b.sub}
                  </span>
                </button>
              );
            })}
          </div>

          {!user && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-royal-100 bg-royal-50/70 px-4 py-3 text-sm text-royal-900">
              <span>Sign in to lock predictions and appear on the live podium.</span>
              <Button size="sm" onClick={() => dispatch(openAuthModal("login"))}>
                Log in to Predict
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
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Scoring Rules */}
          <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-ivory p-4 sm:grid-cols-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emeraldBrand-600 text-xs font-extrabold text-white">
                +10
              </span>
              <div className="text-xs">
                <p className="font-bold text-slate-900">Exact Bucket</p>
                <p className="text-slate-500">Right bucket hit</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-xs font-extrabold text-white">
                +3
              </span>
              <div className="text-xs">
                <p className="font-bold text-slate-900">Adjacent Bucket</p>
                <p className="text-slate-500">One bucket away</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-200 text-xs font-extrabold text-slate-600">
                0
              </span>
              <div className="text-xs">
                <p className="font-bold text-slate-900">Miss</p>
                <p className="text-slate-500">Two buckets away</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Prediction History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-emeraldBrand-600" />
            Your Prediction History
          </CardTitle>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>
    </div>
  );
}
