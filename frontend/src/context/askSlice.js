import { createSlice } from "@reduxjs/toolkit";

const askSlice = createSlice({
  name: "ask",
  initialState: {
    history: [],
    asking: false,
    error: null,
  },
  reducers: {
    setAsking(state, action) {
      state.asking = action.payload;
      if (action.payload) state.error = null;
    },
    addAskExchange(state, action) {
      state.history.unshift(action.payload);
      state.asking = false;
      state.error = null;
    },
    setAskError(state, action) {
      state.error = action.payload;
      state.asking = false;
    },
    clearAskHistory(state) {
      state.history = [];
    },
  },
});

export const { setAsking, addAskExchange, setAskError, clearAskHistory } = askSlice.actions;
export default askSlice.reducer;
