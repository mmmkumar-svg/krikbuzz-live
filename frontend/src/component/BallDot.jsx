import React from "react";
import { cn, getBallStyle } from "../controller/helpers";

export function BallDot({ ball, size = "md", className }) {
  const label = typeof ball === "string" ? ball : ball?.badge || ball?.label || "0";
  const display = label === "0" ? "•" : label;
  const sizes = {
    sm: "h-7 min-w-[28px] px-1 text-[11px]",
    md: "h-9 min-w-[36px] px-1.5 text-xs",
    lg: "h-11 min-w-[44px] px-2 text-sm",
  };
  return (
    <span
      title={typeof ball === "object" ? `Seq #${ball.seq || ""} · ${label}` : label}
      className={cn(
        "inline-flex items-center justify-center rounded-full border font-extrabold tabular-nums transition-transform",
        sizes[size] || sizes.md,
        getBallStyle(ball),
        className
      )}
    >
      {display}
    </span>
  );
}
