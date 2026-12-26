const STATIC_CACHE = "krikbuzz-static-v1";
const API_CACHE = "krikbuzz-scorecard-v1";
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== API_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Skip WebSocket, non-HTTP, and Vite dev/HMR module requests
  if (
    !url.protocol.startsWith("http") ||
    url.pathname.startsWith("/ws") ||
    url.pathname.startsWith("/@") ||
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/node_modules/")
  ) {
    return;
  }

  // Network-first with offline cache fallback for scorecard & matches API
  if (
    url.pathname.startsWith("/api/matches") ||
    url.pathname.includes("/scorecard") ||
    url.pathname.includes("/leaderboard")
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return (
            cached ||
            new Response(JSON.stringify({ offline: true, error: "OFFLINE" }), {
              status: 503,
              headers: { "Content-Type": "application/json" },
            })
          );
        })
    );
    return;
  }

  // Skip other /api/* requests so auth/realtime errors pass straight through
  if (url.pathname.startsWith("/api/")) return;

  // SPA navigation fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match("/index.html")) || Response.error())
    );
    return;
  }

  // Cache-first for static assets (always return a valid Response)
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request)
          .then((response) => {
            if (response.ok && url.origin === self.location.origin) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => new Response("", { status: 504 }))
    )
  );
});

// Handle real Web Push wicket alerts
self.addEventListener("push", (event) => {
  let payload = { title: "WICKET! Krikbuzz Live", body: "A wicket just fell — open Match Centre!" };
  try {
    if (event.data) payload = event.data.json();
  } catch {
    if (event.data) payload.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || "Krikbuzz Live Wicket Alert", {
      body: payload.body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: "krikbuzz-wicket-" + (payload.seq || Date.now()),
      vibrate: [180, 80, 180],
      data: { url: "/match/" + (payload.matchId || "demo") },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/match/demo";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
