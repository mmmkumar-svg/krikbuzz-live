import { createSlice } from "@reduxjs/toolkit";

const loadSavedUser = () => {
  try {
    const raw = localStorage.getItem("krikbuzz_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const loadSavedToken = () => {
  try {
    return localStorage.getItem("krikbuzz_token") || null;
  } catch {
    return null;
  }
};

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: loadSavedUser(),
    token: loadSavedToken(),
    authModalOpen: false,
    authModalMode: "login",
  },
  reducers: {
    setCredentials(state, action) {
      const { token, user } = action.payload;
      state.token = token;
      state.user = user;
      state.authModalOpen = false;
      try {
        localStorage.setItem("krikbuzz_token", token);
        localStorage.setItem("krikbuzz_user", JSON.stringify(user));
      } catch {
        // Ignore
      }
    },
    logout(state) {
      state.token = null;
      state.user = null;
      try {
        localStorage.removeItem("krikbuzz_token");
        localStorage.removeItem("krikbuzz_user");
      } catch {
        // Ignore
      }
    },
    openAuthModal(state, action) {
      state.authModalOpen = true;
      state.authModalMode = action.payload || "login";
    },
    closeAuthModal(state) {
      state.authModalOpen = false;
    },
  },
});

export const { setCredentials, logout, openAuthModal, closeAuthModal } = authSlice.actions;
export default authSlice.reducer;
