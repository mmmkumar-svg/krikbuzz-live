import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

const baseUrl = import.meta.env.VITE_API_BASE_URL || "";

/**
 * RTK Query API slice for server-state caching and automatic invalidation.
 */
export const krikbuzzApi = createApi({
  reducerPath: "krikbuzzApi",
  baseQuery: fetchBaseQuery({
    baseUrl,
    prepareHeaders: (headers) => {
      try {
        const token = localStorage.getItem("krikbuzz_token");
        if (token) headers.set("Authorization", `Bearer ${token}`);
      } catch {
        // Ignore storage errors
      }
      return headers;
    },
  }),
  tagTypes: ["Matches", "Match", "Leaderboard", "Predictions", "Chat", "AdminAudit"],
  endpoints: (builder) => ({
    getMatches: builder.query({
      query: () => "/api/matches",
      providesTags: ["Matches"],
    }),
    getMatchDetail: builder.query({
      query: (id) => `/api/matches/${encodeURIComponent(id)}`,
      providesTags: (_res, _err, id) => [{ type: "Match", id }],
    }),
    getLeaderboard: builder.query({
      query: (id) => `/api/matches/${encodeURIComponent(id)}/leaderboard`,
      providesTags: (_res, _err, id) => [{ type: "Leaderboard", id }],
    }),
    getMyPredictions: builder.query({
      query: (id) => `/api/matches/${encodeURIComponent(id)}/predictions/me`,
      providesTags: (_res, _err, id) => [{ type: "Predictions", id }],
    }),
    getServicesHealth: builder.query({
      query: () => "/api/health/services",
    }),
    getRealtimeStats: builder.query({
      query: () => "/api/realtime/stats",
    }),
    getAiStatus: builder.query({
      query: () => "/api/ai/status",
    }),
    getAdminAudit: builder.query({
      query: () => "/api/matches/admin/audit",
      providesTags: ["AdminAudit"],
    }),
    simulateMatchBall: builder.mutation({
      query: ({ id, outcome }) => ({
        url: `/api/matches/${encodeURIComponent(id)}/simulate`,
        method: "POST",
        body: outcome ? { outcome } : {},
      }),
      invalidatesTags: (_res, _err, { id }) => [{ type: "Match", id }, "AdminAudit"],
    }),
  }),
});

export const {
  useGetMatchesQuery,
  useGetMatchDetailQuery,
  useGetLeaderboardQuery,
  useGetMyPredictionsQuery,
  useGetServicesHealthQuery,
  useGetRealtimeStatsQuery,
  useGetAiStatusQuery,
  useGetAdminAuditQuery,
  useSimulateMatchBallMutation,
} = krikbuzzApi;
