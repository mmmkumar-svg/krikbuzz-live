import React from "react";
import { NavLink, Link } from "react-router-dom";
import {
  Activity,
  Home,
  Trophy,
  Sparkles,
  Target,
  Menu,
  X,
  User,
  LogOut,
  Wifi,
  WifiOff,
  Radio,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { openAuthModal, logout } from "../context/authSlice";
import { toggleMobileDrawer } from "../context/uiSlice";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { cn } from "../controller/helpers";

const TOP_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/match/demo", label: "Live", icon: Activity },
  { to: "/predictions", label: "Predictions", icon: Target },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/ask", label: "AI Assistant", icon: Sparkles },
];

export function TopNavbar() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { wsStatus, lastLatencyMs, wsInstanceId, isOfflineSnapshot } = useAppSelector((s) => s.match);
  const { mobileDrawerOpen } = useAppSelector((s) => s.ui);

  const statusMeta = isOfflineSnapshot
    ? { label: "Offline Cache", icon: WifiOff, cls: "bg-amber-50 text-amber-800 border-amber-300" }
    : wsStatus === "live"
      ? {
          label: lastLatencyMs !== null ? `LIVE · ${Math.min(lastLatencyMs, 999)}ms` : "LIVE",
          icon: Radio,
          cls: "bg-emeraldBrand-50 text-emeraldBrand-700 border-emeraldBrand-200",
        }
      : wsStatus === "reconnecting" || wsStatus === "connecting"
        ? { label: "Syncing…", icon: Wifi, cls: "bg-royal-50 text-royal-700 border-royal-100" }
        : { label: "Reconnecting", icon: WifiOff, cls: "bg-orange-50 text-orange-700 border-orange-200" };

  const StatusIcon = statusMeta.icon;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={mobileDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileDrawerOpen}
            onClick={() => dispatch(toggleMobileDrawer())}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
          >
            {mobileDrawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="flex items-center gap-2.5 focus-visible:outline-none">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emeraldBrand-600 to-royal-700 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-royal-800">
                Krik<span className="text-emeraldBrand-600">buzz</span>
              </span>
              <span className="ml-1.5 rounded-md bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Live
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {TOP_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors",
                    isActive
                      ? "bg-emeraldBrand-50 text-emeraldBrand-700 border border-emeraldBrand-200/70"
                      : "text-slate-700 hover:bg-slate-100 hover:text-royal-800"
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            title={wsInstanceId ? `Connected via ${wsInstanceId}` : "WebSocket status"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums",
              statusMeta.cls
            )}
          >
            <StatusIcon
              className={cn("h-3.5 w-3.5", wsStatus === "live" && !isOfflineSnapshot && "animate-pulse")}
            />
            <span className="hidden sm:inline">{statusMeta.label}</span>
            <span className="sm:hidden">{wsStatus === "live" ? "LIVE" : "SYNC"}</span>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                <User className="h-4 w-4 text-emeraldBrand-600" />
                <span className="hidden max-w-[110px] truncate sm:inline">{user.name}</span>
                {user.role === "admin" && (
                  <Badge variant="orange" className="hidden px-1.5 py-0 text-[9px] sm:inline-flex">
                    ADMIN
                  </Badge>
                )}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Log out"
                onClick={() => dispatch(logout())}
                className="h-9 w-9 text-slate-500 hover:text-red-600"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => dispatch(openAuthModal("login"))}
              >
                Log in
              </Button>
              <Button
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => dispatch(openAuthModal("signup"))}
              >
                Join Free
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
