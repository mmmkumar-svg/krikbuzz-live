import { createSlice } from "@reduxjs/toolkit";

const uiSlice = createSlice({
  name: "ui",
  initialState: {
    mobileDrawerOpen: false,
    wicketBanner: null,
    soundEnabled: true,
    pushEnabled: (() => {
      try {
        return localStorage.getItem("krikbuzz_wicket_push") === "true";
      } catch {
        return false;
      }
    })(),
    toast: null,
  },
  reducers: {
    toggleMobileDrawer(state, action) {
      state.mobileDrawerOpen = typeof action.payload === "boolean" ? action.payload : !state.mobileDrawerOpen;
    },
    showWicketBanner(state, action) {
      state.wicketBanner = { ...action.payload, id: Date.now() };
    },
    dismissWicketBanner(state) {
      state.wicketBanner = null;
    },
    setSoundEnabled(state, action) {
      state.soundEnabled = action.payload;
    },
    setPushEnabled(state, action) {
      state.pushEnabled = action.payload;
    },
    showToast(state, action) {
      state.toast = { ...action.payload, id: Date.now() };
    },
    dismissToast(state) {
      state.toast = null;
    },
  },
});

export const {
  toggleMobileDrawer,
  showWicketBanner,
  dismissWicketBanner,
  setSoundEnabled,
  setPushEnabled,
  showToast,
  dismissToast,
} = uiSlice.actions;
export default uiSlice.reducer;
