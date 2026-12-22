import React, { useEffect, useState } from "react";
import { Bell, BellOff, Smartphone, Volume2, VolumeX, Award, ShieldCheck } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { openAuthModal } from "../context/authSlice";
import { setPushEnabled, setSoundEnabled, showToast } from "../context/uiSlice";
import { setMyPredictionData } from "../context/predictionsSlice";
import { api } from "../controller/apiController";
import { enableWicketPushNotifications } from "../controller/pwaController";
import { Card, CardHeader, CardTitle, CardContent } from "../component/Card";
import { Avatar } from "../component/Primitives";
import { Badge } from "../component/Badge";
import { Button } from "../component/Button";

export function ProfilePage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeMatchId } = useAppSelector((s) => s.match);
  const { myStats } = useAppSelector((s) => s.predictions);
  const { pushEnabled, soundEnabled } = useAppSelector((s) => s.ui);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    if (user) {
      api
        .getMyPredictions(activeMatchId)
        .then((res) => dispatch(setMyPredictionData(res)))
        .catch(() => {});
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(() => setSwReady(true)).catch(() => {});
    }
  }, [user, activeMatchId, dispatch]);

  const handleTogglePush = async () => {
    if (pushEnabled) {
      try {
        localStorage.setItem("krikbuzz_wicket_push", "false");
      } catch {
        // Ignore
      }
      dispatch(setPushEnabled(false));
      return;
    }
    const res = await enableWicketPushNotifications(activeMatchId);
    if (res.ok) {
      dispatch(setPushEnabled(true));
      dispatch(
        showToast({
          variant: "emerald",
          title: "Wicket Push Alerts Enabled!",
          description: "You'll be notified instantly whenever a wicket falls.",
        })
      );
    } else {
      dispatch(showToast({ variant: "error", title: "Alerts unavailable", description: res.reason }));
    }
  };

  if (!user) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Avatar name="KB" className="mx-auto h-16 w-16 text-xl" />
        <h1 className="mt-4 font-display text-2xl font-extrabold text-royal-900">Your Fan Profile</h1>
        <p className="mt-2 text-sm text-slate-500">
          Sign in to track prediction stats, global rank, achievements, and wicket alerts.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Button onClick={() => dispatch(openAuthModal("login"))}>Log In</Button>
          <Button variant="outline" onClick={() => dispatch(openAuthModal("signup"))}>
            Sign Up
          </Button>
        </div>
      </Card>
    );
  }

  const achievements = [
    { icon: "🏏", label: "First Prediction", unlocked: (myStats.totalPredictions || 0) >= 1 },
    { icon: "🔥", label: "Hot Streak (2+)", unlocked: (myStats.streak || 0) >= 2 },
    { icon: "⭐", label: "Exact Sniper", unlocked: (myStats.exactHits || 0) >= 1 },
    { icon: "🔔", label: "Wicket Watcher", unlocked: pushEnabled },
  ];

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <Card className="overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-royal-700 via-emeraldBrand-500 to-orange-500" />
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <Avatar
              name={user.name}
              className="h-16 w-16 text-xl ring-4 ring-emeraldBrand-100"
              colorClass="bg-emeraldBrand-600 text-white"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-royal-900">{user.name}</h1>
                <Badge variant="orange">Rising Predictor</Badge>
                {user.role === "admin" && <Badge variant="royal">ADMIN</Badge>}
              </div>
              <p className="text-sm text-slate-500">{user.email}</p>
            </div>
          </div>
          <Badge variant="emerald">
            <ShieldCheck className="h-3.5 w-3.5" /> Server-Verified Role: {user.role}
          </Badge>
        </div>
      </Card>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Points</p>
          <p className="mt-1 font-display text-4xl font-extrabold text-emeraldBrand-700 tabular-nums">
            {myStats.points || 0}
          </p>
          <p className="mt-1 text-xs text-slate-400">From live over predictions</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Correct Calls</p>
          <p className="mt-1 font-display text-4xl font-extrabold text-royal-900 tabular-nums">
            {myStats.exactHits || 0}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {myStats.adjacentHits || 0} adjacent hits · {myStats.totalPredictions || 0} total
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Match Rank</p>
          <p className="mt-1 font-display text-4xl font-extrabold text-orange-600 tabular-nums">
            {myStats.rank ? `#${myStats.rank}` : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-400">Streak: {myStats.streak || 0} overs</p>
        </Card>
      </div>

      {/* Bonus Features Controls */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-orange-500" />
              Wicket Alerts & PWA Offline Mode
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-ivory p-3.5">
              <div>
                <p className="text-sm font-bold text-slate-900">Push Notifications for Wickets</p>
                <p className="text-xs text-slate-500">Instant alert when a wicket falls</p>
              </div>
              <Button
                size="sm"
                variant={pushEnabled ? "default" : "outline"}
                onClick={handleTogglePush}
              >
                {pushEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                {pushEnabled ? "Enabled" : "Enable"}
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-ivory p-3.5">
              <div>
                <p className="text-sm font-bold text-slate-900">Stadium Wicket Chime</p>
                <p className="text-xs text-slate-500">Audio alert on live wicket events</p>
              </div>
              <Button
                size="sm"
                variant={soundEnabled ? "default" : "outline"}
                onClick={() => dispatch(setSoundEnabled(!soundEnabled))}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {soundEnabled ? "On" : "Off"}
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-emeraldBrand-200 bg-emeraldBrand-50/50 p-3.5">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-emeraldBrand-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">Offline Scorecard PWA</p>
                  <p className="text-xs text-slate-600">
                    Service Worker: {swReady ? "Active & caching scorecards" : "Registering…"}
                  </p>
                </div>
              </div>
              <Badge variant={swReady ? "emerald" : "default"}>
                {swReady ? "READY" : "INIT"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4 text-amber-500" />
              Achievements
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {achievements.map((a) => (
              <div
                key={a.label}
                className={`rounded-2xl border p-4 text-center transition-all ${
                  a.unlocked
                    ? "border-emeraldBrand-200 bg-emeraldBrand-50/60"
                    : "border-slate-200 bg-slate-50 opacity-55"
                }`}
              >
                <span className="text-2xl">{a.icon}</span>
                <p className="mt-1.5 text-xs font-bold text-slate-900">{a.label}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {a.unlocked ? "Unlocked" : "Locked"}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
