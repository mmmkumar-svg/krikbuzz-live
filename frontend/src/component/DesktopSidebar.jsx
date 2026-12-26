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
  const { user } = useAppSelector((s) => s.auth);
  const items = user?.role === "admin"
    ? [...SIDE_ITEMS, { to: "/admin", label: "Admin Console", icon: ShieldAlert }]
    : SIDE_ITEMS;
  return (
    <aside
      aria-label="Sidebar navigation"
      className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col justify-between overflow-hidden border-r border-slate-200/80 bg-white p-4 lg:flex"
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

      {/* Subtle Stadium Floodlight & Turf Illustration matching UI mockups */}
      <div aria-hidden="true" className="-mx-4 -mb-4 mt-4 select-none">
        <svg viewBox="0 0 240 120" className="w-full h-28 opacity-85" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="sideSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.8" />
            </linearGradient>
            <linearGradient id="sideTurf" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="240" height="120" fill="url(#sideSky)" />
          <path d="M0,92 Q115,62 240,86 L240,120 L0,120 Z" fill="url(#sideTurf)" />
          <path d="M0,104 Q115,78 240,98" stroke="#10B981" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />
          <g stroke="#3B82F6" strokeWidth="1.6" opacity="0.5" fill="#60A5FA">
            <line x1="36" y1="90" x2="36" y2="40" />
            <rect x="24" y="28" width="24" height="12" rx="2.5" fill="#EFF6FF" />
            <circle cx="30" cy="34" r="1.5" />
            <circle cx="36" cy="34" r="1.5" />
            <circle cx="42" cy="34" r="1.5" />
            <line x1="168" y1="80" x2="168" y2="48" />
            <rect x="158" y="38" width="20" height="10" rx="2" fill="#EFF6FF" />
            <circle cx="163" cy="43" r="1.3" />
            <circle cx="168" cy="43" r="1.3" />
            <circle cx="173" cy="43" r="1.3" />
          </g>
        </svg>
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
