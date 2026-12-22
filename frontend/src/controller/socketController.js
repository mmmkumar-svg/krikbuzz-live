/**
 * Resilient native WebSocket client for /ws?matchId=<id>&since=<seq>.
 * - Tracks highest seen `seq` continuously.
 * - On disconnect/network loss, reconnects with exponential backoff + jitter,
 *   passing `?since=<lastSeq>` so the server replays EVERY missed ball in order
 *   before streaming live ones!
 * - Measures live delivery latency and handles ping/pong keepalive.
 */
export function createLiveSocket({ matchId, getLastSeq, onEvent, onStatusChange }) {
  let ws = null;
  let closedManually = false;
  let attempt = 0;
  let reconnectTimer = null;
  let pingTimer = null;

  const buildUrl = () => {
    const customWs = import.meta.env.VITE_WS_BASE_URL;
    const apiBase = import.meta.env.VITE_API_BASE_URL;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const base =
      customWs ||
      (apiBase ? apiBase.replace(/^http/i, "ws").replace(/\/+$/, "") : `${protocol}//${window.location.host}`);
    const lastSeq = getLastSeq();
    const params = new URLSearchParams({ matchId });
    if (typeof lastSeq === "number" && lastSeq > 0) {
      params.set("since", String(lastSeq));
    }
    return `${base}/ws?${params.toString()}`;
  };

  const clearTimers = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  };

  const connect = () => {
    if (closedManually) return;
    clearTimers();
    onStatusChange?.(attempt === 0 ? "connecting" : "reconnecting", attempt);

    try {
      ws = new WebSocket(buildUrl());
    } catch {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      attempt = 0;
      onStatusChange?.("live", 0);
      pingTimer = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping", clientTs: Date.now() }));
        }
      }, 20000);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        const now = Date.now();
        const latencyMs = msg.serverTs ? Math.max(0, now - msg.serverTs) : null;
        onEvent?.(msg, latencyMs);
      } catch {
        // Ignore malformed payloads
      }
    };

    ws.onclose = () => {
      clearTimers();
      if (!closedManually) {
        onStatusChange?.("offline", attempt);
        scheduleReconnect();
      }
    };

    ws.onerror = () => {
      try {
        ws?.close();
      } catch {
        // Ignore
      }
    };
  };

  const scheduleReconnect = () => {
    if (closedManually) return;
    attempt += 1;
    const baseDelay = Math.min(8000, 400 * Math.pow(1.6, attempt));
    const jitter = Math.floor(Math.random() * 250);
    reconnectTimer = setTimeout(connect, baseDelay + jitter);
  };

  connect();

  return {
    forceReconnect() {
      if (ws) {
        try {
          ws.close();
        } catch {
          // Ignore
        }
      } else {
        connect();
      }
    },
    close() {
      closedManually = true;
      clearTimers();
      if (ws) {
        try {
          ws.close();
        } catch {
          // Ignore
        }
      }
    },
  };
}
