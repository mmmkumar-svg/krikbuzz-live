import { api } from "./apiController";

// Registers the PWA service worker in production, and unregisters stale SWs during Vite dev so HMR never breaks.
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  if (import.meta.env.DEV) {
    return navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => null);
  }
  return navigator.serviceWorker
    .register("/sw.js")
    .then((reg) => reg)
    .catch(() => null);
}

export function getNotificationSupport() {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function enableWicketPushNotifications(matchId = "demo") {
  if (!getNotificationSupport()) {
    return { ok: false, reason: "Browser does not support notifications." };
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { ok: false, reason: "Notification permission was denied." };
  }
  try {
    const reg = await navigator.serviceWorker?.ready;
    await api.subscribePush(matchId, {
      endpoint: `browser-notification://${matchId}/${Date.now()}`,
      keys: { mode: "local-sw" },
    });
    if (reg?.showNotification) {
      reg.showNotification("Krikbuzz Live Alerts Active 🏏", {
        body: "You will get instant alerts whenever a wicket falls.",
        icon: "/icon.svg",
      });
    }
  } catch {
    // Still allow local browser notifications
  }
  try {
    localStorage.setItem("krikbuzz_wicket_push", "true");
  } catch {
    // Ignore
  }
  return { ok: true };
}

export function fireWicketNotification(alertPayload) {
  try {
    if (localStorage.getItem("krikbuzz_wicket_push") !== "true") return;
  } catch {
    return;
  }
  if (!getNotificationSupport() || Notification.permission !== "granted") return;
  const title = alertPayload?.title || "WICKET! Krikbuzz Live";
  const body = alertPayload?.body || "A wicket just fell — check the live scoreboard!";
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.ready
      .then((reg) =>
        reg.showNotification(title, {
          body,
          icon: "/icon.svg",
          badge: "/icon.svg",
          tag: "krikbuzz-wicket-" + (alertPayload?.seq || Date.now()),
          vibrate: [180, 80, 180],
        })
      )
      .catch(() => {});
  } else {
    try {
      new Notification(title, { body, icon: "/icon.svg" });
    } catch {
      // Ignore
    }
  }
}

export function saveOfflineScorecard(matchId, data) {
  try {
    localStorage.setItem(
      `krikbuzz_offline_scorecard_${matchId}`,
      JSON.stringify({ ...data, cachedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOfflineScorecard(matchId) {
  try {
    const raw = localStorage.getItem(`krikbuzz_offline_scorecard_${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
