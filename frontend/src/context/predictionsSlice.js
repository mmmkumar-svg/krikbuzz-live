import { createSlice } from "@reduxjs/toolkit";

const predictionsSlice = createSlice({
  name: "predictions",
  initialState: {
    openWindow: null,
    myPredictions: [],
    myStats: { points: 0, exactHits: 0, adjacentHits: 0, totalPredictions: 0, streak: 0, rank: 0 },
    leaderboard: [],
    currentUserRank: null,
    loading: false,
    submitting: false,
    error: null,
    successMessage: null,
  },
  reducers: {
    setMyPredictionData(state, action) {
      state.openWindow = action.payload.openWindow || null;
      state.myPredictions = action.payload.predictions || [];
      state.myStats = action.payload.stats || state.myStats;
      state.loading = false;
    },
    setLeaderboard(state, action) {
      if (Array.isArray(action.payload)) {
        state.leaderboard = action.payload;
      } else {
        state.leaderboard = action.payload?.leaderboard || action.payload?.entries || [];
        state.currentUserRank = action.payload?.currentUserRank ?? state.currentUserRank;
      }
    },
    addPrediction(state, action) {
      state.myPredictions.unshift(action.payload);
      state.submitting = false;
      state.error = null;
      state.successMessage = `Locked prediction ${action.payload.bucket} for Over ${action.payload.over}!`;
    },
    setSubmitting(state, action) {
      state.submitting = action.payload;
      if (action.payload) {
        state.error = null;
        state.successMessage = null;
      }
    },
    setPredictionError(state, action) {
      state.error = action.payload;
      state.submitting = false;
    },
    clearPredictionFeedback(state) {
      state.error = null;
      state.successMessage = null;
    },
  },
});

export const {
  setMyPredictionData,
  setLeaderboard,
  addPrediction,
  setSubmitting,
  setPredictionError,
  clearPredictionFeedback,
} = predictionsSlice.actions;
export default predictionsSlice.reducer;
