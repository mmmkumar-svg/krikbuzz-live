import React from "react";
import { LiveMatchBanner } from "./LiveMatchBanner";

/**
 * Light-theme stadium floodlight & sky-emerald wave header banner
 * paired with the live match stadium strip across all inner pages.
 */
export function PageHeaderBanner({ icon: Icon, iconColor = "text-emeraldBrand-600", title, subtitle, right }) {
  return (
    <div className="space-y-4">
      <LiveMatchBanner />
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-card sm:px-6">
      {/* Subtle sky-blue to emerald stadium wave in top-right */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 opacity-85"
      >
        <defs>
          <linearGradient id="kbSkyWave" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0" />
            <stop offset="45%" stopColor="#DBEAFE" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="kbTurfWave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="600" height="120" fill="url(#kbSkyWave)" />
        <path d="M260,120 Q410,60 600,82 L600,120 Z" fill="url(#kbTurfWave)" />
        {/* Minimalist stadium floodlight towers */}
        <g stroke="#3B82F6" strokeWidth="2" opacity="0.55" fill="#60A5FA">
          <line x1="445" y1="88" x2="445" y2="34" />
          <rect x="430" y="20" width="30" height="14" rx="3" fill="#EFF6FF" />
          <circle cx="437" cy="25" r="2" />
          <circle cx="445" cy="25" r="2" />
          <circle cx="453" cy="25" r="2" />
          <circle cx="437" cy="30" r="2" />
          <circle cx="445" cy="30" r="2" />
          <circle cx="453" cy="30" r="2" />

          <line x1="540" y1="82" x2="540" y2="26" />
          <rect x="524" y="12" width="32" height="14" rx="3" fill="#EFF6FF" />
          <circle cx="532" cy="17" r="2" />
          <circle cx="540" cy="17" r="2" />
          <circle cx="548" cy="17" r="2" />
          <circle cx="532" cy="22" r="2" />
          <circle cx="540" cy="22" r="2" />
          <circle cx="548" cy="22" r="2" />
        </g>
      </svg>

      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          {Icon && (
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emeraldBrand-50 border border-emeraldBrand-200/80">
              <Icon className={`h-5 w-5 ${iconColor}`} />
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-royal-900 sm:text-[26px]">
              {title}
            </h1>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">{subtitle}</p>}
          </div>
        </div>
        {right && <div className="relative z-10">{right}</div>}
      </div>
    </div>
    </div>
  );
}
