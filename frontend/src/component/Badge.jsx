import React from "react";
import { cn } from "../controller/helpers";

const VARIANTS = {
  default: "bg-slate-100 text-slate-700 border-slate-200",
  emerald: "bg-emeraldBrand-50 text-emeraldBrand-700 border-emeraldBrand-200",
  royal: "bg-royal-50 text-royal-700 border-royal-100",
  orange: "bg-orange-50 text-orange-700 border-orange-200",
  yellow: "bg-aiBanner-100 text-aiBanner-800 border-aiBanner-300",
  red: "bg-red-50 text-red-700 border-red-200",
  gold: "bg-amber-100 text-amber-800 border-amber-300",
};

export function Badge({ className, variant = "default", children, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        VARIANTS[variant] || VARIANTS.default,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
