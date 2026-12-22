import { createSlice } from "@reduxjs/toolkit";

const chatSlice = createSlice({
  name: "chat",
  initialState: {
    messages: [],
    loading: false,
    sending: false,
    error: null,
    blockedNotice: null,
    recentSendTimestamps: [],
  },
  reducers: {
    setChatMessages(state, action) {
      state.messages = action.payload || [];
      state.loading = false;
    },
    appendChatMessage(state, action) {
      const msg = action.payload;
      if (!msg) return;
      const exists = state.messages.some((m) => m.id === msg.id || (msg.chatSeq && m.chatSeq === msg.chatSeq));
      if (!exists) {
        state.messages.push(msg);
        if (state.messages.length > 150) {
          state.messages = state.messages.slice(-150);
        }
      }
    },
    recordSendTimestamp(state, action) {
      const now = action.payload || Date.now();
      state.recentSendTimestamps = state.recentSendTimestamps
        .filter((t) => now - t < 10000)
        .concat(now);
    },
    setChatSending(state, action) {
      state.sending = action.payload;
      if (action.payload) {
        state.error = null;
        state.blockedNotice = null;
      }
    },
    setChatError(state, action) {
      state.error = action.payload;
      state.sending = false;
    },
    setBlockedNotice(state, action) {
      state.blockedNotice = action.payload;
      state.sending = false;
    },
    clearChatAlerts(state) {
      state.error = null;
      state.blockedNotice = null;
    },
  },
});

export const {
  setChatMessages,
  appendChatMessage,
  recordSendTimestamp,
  setChatSending,
  setChatError,
  setBlockedNotice,
  clearChatAlerts,
} = chatSlice.actions;
export default chatSlice.reducer;
