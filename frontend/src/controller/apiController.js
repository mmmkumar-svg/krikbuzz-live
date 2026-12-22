import axiosInstance from "./axiosClient";

// All backend REST API calls in one beginner-friendly file.
export const api = {
  health: () => axiosInstance.get("/api/health").then((r) => r.data),
  servicesHealth: () => axiosInstance.get("/api/health/services").then((r) => r.data),

  signup: (payload) => axiosInstance.post("/api/auth/signup", payload).then((r) => r.data),
  login: (payload) => axiosInstance.post("/api/auth/login", payload).then((r) => r.data),
  forgotPassword: (payload) => axiosInstance.post("/api/auth/forgot-password", payload).then((r) => r.data),
  resetPassword: (payload) => axiosInstance.post("/api/auth/reset-password", payload).then((r) => r.data),
  me: () => axiosInstance.get("/api/auth/me").then((r) => r.data),

  getAdminAudit: () => axiosInstance.get("/api/matches/admin/audit").then((r) => r.data),

  getMatches: () => axiosInstance.get("/api/matches").then((r) => r.data),
  getMatch: (id) => axiosInstance.get(`/api/matches/${encodeURIComponent(id)}`).then((r) => r.data),
  getScorecard: (id) => axiosInstance.get(`/api/matches/${encodeURIComponent(id)}/scorecard`).then((r) => r.data),
  getBallsSince: (id, since = 0, limit = 500) =>
    axiosInstance
      .get(`/api/matches/${encodeURIComponent(id)}/balls`, { params: { since, limit } })
      .then((r) => r.data),
  getSummaries: (id) => axiosInstance.get(`/api/matches/${encodeURIComponent(id)}/summaries`).then((r) => r.data),

  simulateBall: (id, outcome) =>
    axiosInstance
      .post(`/api/matches/${encodeURIComponent(id)}/simulate`, outcome ? { outcome } : {})
      .then((r) => r.data),

  submitPrediction: (id, payload) =>
    axiosInstance.post(`/api/matches/${encodeURIComponent(id)}/predictions`, payload).then((r) => r.data),
  getMyPredictions: (id) =>
    axiosInstance.get(`/api/matches/${encodeURIComponent(id)}/predictions/me`).then((r) => r.data),
  getLeaderboard: (id) =>
    axiosInstance.get(`/api/matches/${encodeURIComponent(id)}/leaderboard`).then((r) => r.data),

  getChat: (id, limit = 80) =>
    axiosInstance.get(`/api/matches/${encodeURIComponent(id)}/chat`, { params: { limit } }).then((r) => r.data),
  postChat: (id, text) =>
    axiosInstance.post(`/api/matches/${encodeURIComponent(id)}/chat`, { text }).then((r) => r.data),

  askMatch: (id, question) =>
    axiosInstance.post(`/api/matches/${encodeURIComponent(id)}/ask`, { question }).then((r) => r.data),
  aiStatus: () => axiosInstance.get("/api/ai/status").then((r) => r.data),

  realtimeStats: () => axiosInstance.get("/api/realtime/stats").then((r) => r.data),
  subscribePush: (id, sub) =>
    axiosInstance.post(`/api/matches/${encodeURIComponent(id)}/push/subscribe`, sub).then((r) => r.data),
};
