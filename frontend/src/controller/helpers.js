import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatTime(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

export function formatShortTime(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function initialsOf(name) {
  if (!name) return "KB";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function getBallStyle(ball) {
  const badge = typeof ball === "string" ? ball : ball?.badge || ball?.label || "0";
  if (badge === "W" || ball?.wicket) {
    return "bg-red-600 text-white border-red-700 shadow-sm";
  }
  if (badge === "6") {
    return "bg-orange-500 text-white border-orange-600 shadow-sm";
  }
  if (badge === "4") {
    return "bg-amber-400 text-slate-900 border-amber-500 shadow-sm";
  }
  if (String(badge).includes("WD") || String(badge).includes("NB")) {
    return "bg-royal-50 text-royal-700 border-royal-600/40";
  }
  if (String(badge).includes("B")) {
    return "bg-slate-100 text-slate-700 border-slate-300";
  }
  if (badge === "0" || badge === "•") {
    return "bg-white text-slate-400 border-2 border-slate-300";
  }
  return "bg-emeraldBrand-50 text-emeraldBrand-700 border-emeraldBrand-500/40";
}

export function playWicketChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 392.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.08, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });
  } catch {
    // Ignore autoplay errors silently
  }
}
