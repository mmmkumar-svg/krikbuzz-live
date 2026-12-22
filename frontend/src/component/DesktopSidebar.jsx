import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Activity,
  Table2,
  Target,
  Trophy,
  MessageSquare,
  Sparkles,
  UserCircle,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { toggleMobileDrawer } from "../context/uiSlice";
import { cn } from "../controller/helpers";

export const SIDE_ITEMS = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/match/demo", label: "Match Centre", icon: Activity },
  { to: "/scorecard", label: "Scorecard", icon: Table2 },
  { to: "/predictions", label: "Predictions", icon: Target },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/chat", label: "Chat", icon: MessageSquare },
  { to: "/ask", label: "Ask the Match", icon: Sparkles },
  { to: "/profile", label: "My Profile", icon: UserCircle },
];

export function DesktopSidebar() {
  const { lastSeq, wsInstanceId } = useAppSelector((s) => s.match);
  const { user } = useAppSelector((s) => s.auth);
  const items = user?.role === "admin"
    ? [...SIDE_ITEMS, { to: "/admin", label: "Admin Console", icon: ShieldAlert }]
    : SIDE_ITEMS;
  return (
    <aside
      aria-label="Sidebar navigation"
      className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white/75 p-4 lg:flex"
    >
      <div className="space-y-1">
        <p className="px-3 pb-2 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Match Centre
        </p>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all",
                  isActive
                    ? "bg-emeraldBrand-600 text-white shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 hover:text-royal-700"
                )
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      <div className="rounded-2xl border border-emeraldBrand-200/80 bg-gradient-to-br from-emeraldBrand-50 via-white to-royal-50 p-3.5">
        <div className="flex items-center gap-2 text-xs font-bold text-royal-800">
          <ShieldCheck className="h-4 w-4 text-emeraldBrand-600" />
          Live Stream Sync
        </div>
        <div className="mt-2 space-y-1 text-[11px] text-slate-600 tabular-nums">
          <div className="flex justify-between">
            <span>Last Seq</span>
            <span className="font-bold text-slate-900">#{lastSeq || 0}</span>
          </div>
          <div className="flex justify-between">
            <span>Hub Node</span>
            <span className="font-bold text-emeraldBrand-700">{wsInstanceId || "hub-1"}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function MobileDrawer() {
  const dispatch = useAppDispatch();
  const { mobileDrawerOpen } = useAppSelector((s) => s.ui);
  if (!mobileDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
        onClick={() => dispatch(toggleMobileDrawer(false))}
      />
      <div className="fixed inset-y-0 left-0 w-72 max-w-[82vw] bg-white p-5 shadow-2xl">
        <p className="mb-4 font-display text-lg font-extrabold text-royal-800">
          Krik<span className="text-emeraldBrand-600">buzz</span> Live
        </p>
        <div className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => dispatch(toggleMobileDrawer(false))}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold",
                    isActive
                      ? "bg-emeraldBrand-600 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </div>
    </div>
  );
}
