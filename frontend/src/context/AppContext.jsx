import React, { createContext, useContext } from "react";
import { useDispatch, useSelector } from "react-redux";

/**
 * Beginner-friendly React Context + Redux Toolkit bridge.
 * Components can import useAppDispatch / useAppSelector directly from here,
 * or read shared app metadata via useAppContext().
 */
const AppContext = createContext({
  appName: "Krikbuzz Live",
  defaultMatchId: "demo",
});

export function AppContextProvider({ children }) {
  return (
    <AppContext.Provider value={{ appName: "Krikbuzz Live", defaultMatchId: "demo" }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}

export const useAppDispatch = () => useDispatch();
export const useAppSelector = useSelector;
