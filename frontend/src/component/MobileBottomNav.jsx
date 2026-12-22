import React from "react";
import { NavLink } from "react-router-dom";
import { Home, Activity, Target, MessageSquare, Sparkles } from "lucide-react";
import { cn } from "../controller/helpers";

const MOBILE_ITEMS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/match/demo", label: "Live", icon: Activity },
  { to: "/predictions", label: "Predict", icon: Target },
  { to: "/chat", label: "Chat", icon: MessageSquare },
  { to: "/ask", label: "AI", icon: Sparkles },
];

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors",
                  isActive ? "text-emeraldBrand-600" : "text-slate-500 hover:text-royal-700"
                )
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
