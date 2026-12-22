import React, { useState } from "react";
import { ShieldAlert, Play } from "lucide-react";
import { Card } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { api } from "../controller/apiController";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { showToast } from "../context/uiSlice";

const OUTCOMES = ["DOT", "ONE", "FOUR", "SIX", "WIDE", "NO_BALL", "WICKET"];

export function AdminSimulatorBar({ matchId }) {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const [busy, setBusy] = useState(false);

  if (!user || user.role !== "admin") return null;

  const trigger = async (outcome) => {
    setBusy(true);
    try {
      const res = await api.simulateBall(matchId, outcome);
      dispatch(
        showToast({
          variant: "emerald",
          title: `Admin simulated ${outcome || "RANDOM"} (seq #${res.seq || "?"})`,
          description: "Persisted to MongoDB and fanned out via Redis Pub/Sub.",
        })
      );
    } catch (err) {
      dispatch(
        showToast({
          variant: "error",
          title: "Simulation failed",
          description: err?.response?.data?.message || err.message,
        })
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="border-orange-200 bg-orange-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-orange-600" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-orange-800">
            Admin Ball Simulator Control
          </span>
          <Badge variant="orange">POST /api/matches/{matchId}/simulate</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {OUTCOMES.map((o) => (
            <Button
              key={o}
              size="sm"
              variant={o === "WICKET" ? "danger" : o === "SIX" || o === "FOUR" ? "orange" : "outline"}
              disabled={busy}
              onClick={() => trigger(o)}
              className="h-7 px-2.5 text-[11px]"
            >
              {o}
            </Button>
          ))}
          <Button size="sm" disabled={busy} onClick={() => trigger(null)} className="h-7 px-3 text-[11px]">
            <Play className="h-3 w-3" /> Next Random
          </Button>
        </div>
      </div>
    </Card>
  );
}
