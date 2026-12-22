import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./authSlice";
import matchReducer from "./matchSlice";
import predictionsReducer from "./predictionsSlice";
import chatReducer from "./chatSlice";
import askReducer from "./askSlice";
import uiReducer from "./uiSlice";
import { krikbuzzApi } from "./apiSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    match: matchReducer,
    predictions: predictionsReducer,
    chat: chatReducer,
    ask: askReducer,
    ui: uiReducer,
    [krikbuzzApi.reducerPath]: krikbuzzApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(krikbuzzApi.middleware),
});
