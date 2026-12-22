import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Smartphone,
  Volume2,
  Award,
  ShieldCheck,
  UserCircle,
  Target,
  Trophy,
  Percent,
  Star,
  Flame,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { openAuthModal } from "../context/authSlice";
import { setPushEnabled, setSoundEnabled, showToast } from "../context/uiSlice";
import { setMyPredictionData } from "../context/predictionsSlice";
import { api } from "../controller/apiController";
import { enableWicketPushNotifications } from "../controller/pwaController";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
import { Card, CardHeader, CardTitle, CardContent } from "../component/Card";
import { Avatar } from "../component/Primitives";
import { Badge } from "../component/Badge";
import { Button } from "../component/Button";

export function ProfilePage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeMatchId } = useAppSelector((s) => s.match);
  const { myStats, myPredictions } = useAppSelector((s) => s.predictions);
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
      <div className="space-y-5">
        <PageHeaderBanner
          icon={UserCircle}
          title="My Profile"
          subtitle="Track your predictions, stats, rank, achievements and account settings."
        />
        <Card className="mx-auto max-w-lg p-8 text-center">
          <Avatar name="KB" className="mx-auto h-16 w-16 text-xl" />
          <h2 className="mt-4 font-display text-2xl font-extrabold text-royal-900">Sign in to Your Profile</h2>
          <p className="mt-2 text-sm text-slate-500">
            Track prediction stats, global rank, achievements, and wicket alerts.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button onClick={() => dispatch(openAuthModal("login"))}>Log In</Button>
            <Button variant="outline" onClick={() => dispatch(openAuthModal("signup"))}>Sign Up</Button>
          </div>
        </Card>
      </div>
    );
  }

  const pts = myStats?.points || 0;
  const level = Math.floor(pts / 20) + 1;
  const xpIntoLevel = (pts % 20) * 5;
  const accuracy =
    myStats?.totalPredictions > 0
      ? `${(((myStats.exactHits || 0) / myStats.totalPredictions) * 100).toFixed(1)}%`
      : "0.0%";

  const achievements = [
    { icon: "🏏", label: "First Pick", sub: "Make your first prediction", unlocked: (myStats.totalPredictions || 0) >= 1, color: "bg-amber-50 border-amber-200" },
    { icon: "🎯", label: "Sharp Predictor", sub: "Hit an exact over bucket", unlocked: (myStats.exactHits || 0) >= 1, color: "bg-blue-50 border-blue-200" },
    { icon: "🔥", label: "Streak Master", sub: "2+ winning picks in a row", unlocked: (myStats.streak || 0) >= 2, color: "bg-purple-50 border-purple-200" },
    { icon: "🔔", label: "Wicket Watcher", sub: "Enable live wicket alerts", unlocked: pushEnabled, color: "bg-emeraldBrand-50 border-emeraldBrand-200" },
  ];

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={UserCircle}
        title="My Profile"
        subtitle="Track your predictions, stats, rank, achievements and account settings."
      />

      {/* Profile Hero Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Avatar
              name={user.name}
              className="h-20 w-20 text-2xl ring-4 ring-emeraldBrand-100"
              colorClass="bg-emeraldBrand-600 text-white"
            />
            <div>
              <h2 className="font-display text-2xl font-extrabold text-royal-900">{user.name}</h2>
              <p className="text-xs text-slate-500">{user.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant="emerald">
                  <ShieldCheck className="h-3 w-3" /> {user.role === "admin" ? "Match Admin" : "Cricket Fan"}
                </Badge>
                <Badge variant="orange">Rising Predictor</Badge>
              </div>
            </div>
          </div>

          <div className="min-w-[220px] flex-1 max-w-xs space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-royal-900">
              <span>Level {level}</span>
              <span className="text-slate-500 tabular-nums">{xpIntoLevel} / 100 XP</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emeraldBrand-600 transition-all" style={{ width: `${Math.max(8, xpIntoLevel)}%` }} />
            </div>
          </div>
        </div>
      </Card>

      {/* 4 Pastel KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="flex items-center gap-3.5 border-blue-200/80 bg-blue-50/50 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-royal-700">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Total Predictions</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">{myStats.totalPredictions || 0}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 border-emeraldBrand-200/80 bg-emeraldBrand-50/50 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emeraldBrand-100 text-emeraldBrand-700">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Correct Calls</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">{myStats.exactHits || 0}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 border-amber-200/80 bg-amber-50/50 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
            <Percent className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Accuracy</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">{accuracy}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 border-purple-200/80 bg-purple-50/50 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
            <Star className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">Total Points</p>
            <p className="font-display text-2xl font-extrabold text-royal-900 tabular-nums">{pts}</p>
          </div>
        </Card>
      </div>

      {/* Rank + Achievements */}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
        <Card className="flex flex-col items-center justify-center p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-royal-800">Your Match Rank</p>
          <div className="my-3 flex items-center gap-2">
            <span className="text-3xl text-emeraldBrand-600">🌿</span>
            <span className="font-display text-4xl font-extrabold text-royal-900 tabular-nums">
              {myStats.rank ? `#${myStats.rank}` : "—"}
            </span>
            <span className="text-3xl text-emeraldBrand-600">🌿</span>
          </div>
          <Badge variant="emerald">
            <Flame className="h-3 w-3" /> Streak: {myStats.streak || 0} overs
          </Badge>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base text-royal-900">
              <Award className="h-4 w-4 text-emeraldBrand-600" /> Achievements
            </CardTitle>
            <Link to="/leaderboard" className="text-xs font-bold text-emeraldBrand-700 hover:underline">
              Leaderboard →
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {achievements.map((a) => (
              <div
                key={a.label}
                className={`rounded-2xl border p-3.5 text-center transition-all ${
                  a.unlocked ? a.color : "border-slate-200 bg-slate-50 opacity-55"
                }`}
              >
                <span className="text-2xl">{a.icon}</span>
                <p className="mt-1.5 text-xs font-bold text-royal-900">{a.label}</p>
                <p className="mt-0.5 text-[10px] text-slate-500">{a.sub}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Recent Predictions + Account & Settings */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base text-royal-900">Recent Predictions</CardTitle>
            <Link to="/predictions" className="text-xs font-bold text-emeraldBrand-700 hover:underline">
              View All →
            </Link>
          </CardHeader>
          <CardContent>
            {myPredictions.length === 0 ? (
              <p className="text-xs text-slate-400">No predictions yet for this match.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {myPredictions.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                    <span className="font-bold text-royal-900">Inn {p.innings} · Ov {p.over}</span>
                    <Badge variant="emerald">{p.bucket}</Badge>
                    <span className="font-semibold text-slate-600">{p.status === "SCORED" ? p.outcome : "Pending"}</span>
                    <span className="font-extrabold text-emeraldBrand-700 tabular-nums">
                      {p.status === "SCORED" ? `+${p.pointsAwarded}` : "…"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-royal-900">Account & Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Bell className="h-4 w-4 text-emeraldBrand-600" />
                <div>
                  <p className="text-xs font-bold text-royal-900">Wicket Push Notifications</p>
                  <p className="text-[11px] text-slate-500">Instant alert when a wicket falls</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pushEnabled}
                onClick={handleTogglePush}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  pushEnabled ? "bg-emeraldBrand-600" : "bg-slate-300"
                }`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${pushEnabled ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Volume2 className="h-4 w-4 text-royal-700" />
                <div>
                  <p className="text-xs font-bold text-royal-900">Stadium Wicket Chime</p>
                  <p className="text-[11px] text-slate-500">Audio chime on live wicket events</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                onClick={() => dispatch(setSoundEnabled(!soundEnabled))}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  soundEnabled ? "bg-emeraldBrand-600" : "bg-slate-300"
                }`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${soundEnabled ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-emeraldBrand-50/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-4 w-4 text-emeraldBrand-600" />
                <div>
                  <p className="text-xs font-bold text-royal-900">Offline Scorecard PWA</p>
                  <p className="text-[11px] text-slate-600">Service Worker: {swReady ? "Active" : "Initializing…"}</p>
                </div>
              </div>
              <Badge variant={swReady ? "emerald" : "default"}>{swReady ? "READY" : "INIT"}</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
