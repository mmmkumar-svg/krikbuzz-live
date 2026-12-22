import React from "react";
import dayjs from "dayjs";
import { ShieldAlert, Server, Activity, Sparkles, RefreshCw, Play, Lock } from "lucide-react";
import { useAppSelector, useAppDispatch } from "../context/AppContext";
import { openAuthModal } from "../context/authSlice";
import { showToast } from "../context/uiSlice";
import {
  useGetServicesHealthQuery,
  useGetRealtimeStatsQuery,
  useGetAiStatusQuery,
  useGetAdminAuditQuery,
  useSimulateMatchBallMutation,
} from "../context/apiSlice";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../component/Card";
import { Badge } from "../component/Badge";
import { Button } from "../component/Button";

const OUTCOMES = ["DOT", "ONE", "TWO", "FOUR", "SIX", "WIDE", "NO_BALL", "WICKET"];

export function AdminPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeMatchId } = useAppSelector((s) => s.match);

  const isAdmin = user?.role === "admin";
  const { data: healthData, refetch: refetchHealth } = useGetServicesHealthQuery(undefined, { skip: !isAdmin });
  const { data: rtStats, refetch: refetchRt } = useGetRealtimeStatsQuery(undefined, { skip: !isAdmin });
  const { data: aiStatus } = useGetAiStatusQuery(undefined, { skip: !isAdmin });
  const { data: auditData, refetch: refetchAudit } = useGetAdminAuditQuery(undefined, { skip: !isAdmin });
  const [simulateBall, { isLoading: simulating }] = useSimulateMatchBallMutation();

  if (!isAdmin) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Lock className="mx-auto h-10 w-10 text-orange-500" />
        <h1 className="mt-3 font-display text-2xl font-extrabold text-royal-900">Admin Access Required</h1>
        <p className="mt-2 text-sm text-slate-500">
          This control centre is strictly protected on the server for users with the ADMIN role.
        </p>
        {!user && (
          <Button className="mt-4" onClick={() => dispatch(openAuthModal("login"))}>
            Sign In as Admin
          </Button>
        )}
      </Card>
    );
  }

  const handleSimulate = async (outcome) => {
    try {
      const res = await simulateBall({ id: activeMatchId, outcome }).unwrap();
      dispatch(
        showToast({
          variant: "emerald",
          title: `Simulated ${outcome || "RANDOM"} (seq #${res.seq || "?"})`,
          description: "Persisted to MongoDB, audit-logged, and broadcast over WebSocket.",
        })
      );
      refetchAudit();
      refetchRt();
    } catch (err) {
      dispatch(
        showToast({
          variant: "error",
          title: "Simulation failed",
          description: err?.data?.message || "Admin request rejected.",
        })
      );
    }
  };

  const services = healthData?.services || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-royal-900 sm:text-3xl">
            Admin Control Centre
          </h1>
          <p className="text-sm text-slate-500">
            Microservices health, live ball simulation, WebSocket telemetry, AI provider status & audit logs.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            refetchHealth();
            refetchRt();
            refetchAudit();
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Telemetry
        </Button>
      </div>

      {/* Match Simulation Control */}
      <Card className="border-orange-200 bg-orange-50/50">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base text-orange-900">
            <ShieldAlert className="h-4 w-4 text-orange-600" />
            Live Ball Simulator Control (match: {activeMatchId})
          </CardTitle>
          <CardDescription>
            Calls POST /api/matches/{activeMatchId}/simulate with server-side ADMIN JWT verification.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {OUTCOMES.map((o) => (
            <Button
              key={o}
              size="sm"
              variant={o === "WICKET" ? "danger" : o === "SIX" || o === "FOUR" ? "orange" : "outline"}
              disabled={simulating}
              onClick={() => handleSimulate(o)}
            >
              {o}
            </Button>
          ))}
          <Button size="sm" disabled={simulating} onClick={() => handleSimulate(null)}>
            <Play className="h-3.5 w-3.5" /> Trigger Random Ball
          </Button>
        </CardContent>
      </Card>

      {/* Microservices Health + Realtime Hub + AI Provider */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="h-4 w-4 text-emeraldBrand-600" />
              Microservices Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {Object.entries(services).map(([name, info]) => (
              <div
                key={name}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-ivory px-3 py-2"
              >
                <span className="font-semibold text-slate-800">{name}</span>
                <Badge variant={info?.status === "ok" ? "emerald" : "red"}>
                  {info?.status || "unknown"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-royal-700" />
              WebSocket Hub Telemetry
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs tabular-nums">
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="text-slate-600">Instance ID</span>
              <span className="font-bold text-slate-900">{rtStats?.instanceId || "hub-1"}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="text-slate-600">Active Connections</span>
              <span className="font-bold text-emeraldBrand-700">{rtStats?.activeConnections ?? 0}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="text-slate-600">Messages Sent</span>
              <span className="font-bold text-slate-900">{rtStats?.messagesSent ?? 0}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="text-slate-600">Replays / p99 Latency</span>
              <span className="font-bold text-royal-800">
                {rtStats?.replaysCompleted ?? 0} / {rtStats?.p99FanoutMs ?? 0}ms
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-aiBanner-800" />
              AI Provider & Guardrails
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between rounded-xl bg-aiBanner-100 px-3 py-2">
              <span className="font-semibold text-aiBanner-800">Active Provider</span>
              <span className="font-bold text-slate-900">{aiStatus?.provider || "deterministic"}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="text-slate-600">Numeric Fact Verifier</span>
              <Badge variant="emerald">ACTIVE</Badge>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="text-slate-600">Prompt Injection Guard</span>
              <Badge variant="emerald">ACTIVE</Badge>
            </div>
            <div className="flex justify-between rounded-xl bg-ivory px-3 py-2">
              <span className="text-slate-600">3-Layer Chat Moderation</span>
              <Badge variant="emerald">HTTP 422</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Audit & Moderation Logs */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Admin Simulation Audit Logs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(auditData?.auditLogs || []).slice(0, 8).map((log, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2">
                <div>
                  <span className="font-bold text-slate-800">{log.outcome}</span>
                  <span className="ml-2 text-slate-500">seq #{log.seq ?? "-"} · {log.adminEmail}</span>
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {log.ts ? dayjs(log.ts).format("HH:mm:ss") : ""}
                </span>
              </div>
            ))}
            {(auditData?.auditLogs || []).length === 0 && (
              <p className="text-slate-400">No manual simulations logged yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Moderation Block Audit (HTTP 422)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(auditData?.moderationLogs || []).slice(0, 8).map((m, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl border border-red-100 bg-red-50/40 px-3 py-2">
                <div>
                  <Badge variant="red">{m.category}</Badge>
                  <span className="ml-2 text-slate-600">{m.reason}</span>
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {m.ts ? dayjs(m.ts).format("HH:mm:ss") : ""}
                </span>
              </div>
            ))}
            {(auditData?.moderationLogs || []).length === 0 && (
              <p className="text-slate-400">No blocked messages recorded yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
