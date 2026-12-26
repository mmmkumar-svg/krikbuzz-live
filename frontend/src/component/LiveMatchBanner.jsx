import React from "react";
import { Link } from "react-router-dom";
import { useAppSelector } from "../context/AppContext";

/**
 * Shared top live-match stadium banner with cricket ball & floodlights artwork,
 * matching the unified Krikbuzz Live design across inner Match Centre pages.
 */
export function LiveMatchBanner() {
  const { activeMatchId, activeMatch, scoreboard } = useAppSelector((s) => s.match);
  const sb = scoreboard || activeMatch?.scoreboard;
  const title = activeMatch?.title || "India vs Australia · 3rd T20I";
  const status = String(activeMatch?.status || "LIVE").toUpperCase();

  return (
    <Link
      to={`/match/${activeMatchId || "demo"}`}
      className="relative block overflow-hidden rounded-2xl bg-gradient-to-r from-royal-900 via-royal-800 to-emeraldBrand-600 px-5 py-4 text-white shadow-card transition hover:shadow-md sm:px-6"
    >
      {/* Stadium floodlights + green turf + red leather cricket ball on right */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 120"
        preserveAspectRatio="xMaxYMax slice"
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-1/2 opacity-95 md:block"
      >
        <defs>
          <linearGradient id="lmbTurf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#16A34A" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#15803D" stopOpacity="0.88" />
          </linearGradient>
          <radialGradient id="lmbBall" cx="35%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="58%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#450A0A" />
          </radialGradient>
          <radialGradient id="lmbGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="365" cy="22" r="46" fill="url(#lmbGlow)" />
        <rect x="351" y="14" width="28" height="14" rx="3" fill="#E0F2FE" opacity="0.8" />
        <path d="M130 105 Q280 72 420 92 L420 120 L110 120 Z" fill="url(#lmbTurf)" />
        <ellipse cx="320" cy="106" rx="28" ry="6" fill="#052E16" opacity="0.45" />
        <circle cx="320" cy="84" r="24" fill="url(#lmbBall)" />
        <path
          d="M304 67 Q320 84 336 101"
          stroke="#FEF2F2"
          strokeWidth="2"
          strokeDasharray="3 3"
          fill="none"
        />
      </svg>

      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emeraldBrand-500 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            {status}
          </span>
          <span className="text-xs font-semibold text-blue-100 sm:text-sm">{title}</span>
        </div>

        {sb && (
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <div className="flex items-center gap-2">
              <span className="text-xl">{sb.battingTeam?.flag || "🇮🇳"}</span>
              <span className="font-display text-sm font-bold text-blue-100">
                {sb.battingTeam?.code || "IND"}
              </span>
              <span className="font-display text-2xl font-extrabold">
                {sb.runs}/{sb.wickets}
              </span>
              <span className="text-xs text-blue-200">({sb.overs} Overs)</span>
            </div>

            <span className="hidden h-6 w-px bg-white/25 sm:inline-block" />

            <div className="flex items-center gap-2">
              <span className="text-xl">{sb.bowlingTeam?.flag || "🇦🇺"}</span>
              <div>
                <span className="font-display text-sm font-bold text-blue-100">
                  {sb.bowlingTeam?.code || "AUS"}
                </span>
                <p className="text-xs text-blue-200">
                  {sb.firstInnings && sb.innings === 2
                    ? `${sb.firstInnings.runs}/${sb.firstInnings.wickets} (${sb.firstInnings.overs})`
                    : "Yet to bat"}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}
