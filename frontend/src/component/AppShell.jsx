import React, { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Info, X, Flame } from "lucide-react";
import { TopNavbar } from "./TopNavbar";
import { DesktopSidebar, MobileDrawer } from "./DesktopSidebar";
import { MobileBottomNav } from "./MobileBottomNav";
import { AuthModal } from "./AuthModal";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { dismissToast, dismissWicketBanner } from "../context/uiSlice";

export function AppShell({ children }) {
  const dispatch = useAppDispatch();
  const { toast, wicketBanner } = useAppSelector((s) => s.ui);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => dispatch(dismissToast()), 4200);
    return () => clearTimeout(t);
  }, [toast, dispatch]);

  useEffect(() => {
    if (!wicketBanner) return;
    const t = setTimeout(() => dispatch(dismissWicketBanner()), 6000);
    return () => clearTimeout(t);
  }, [wicketBanner, dispatch]);

  return (
    <div className="flex min-h-screen flex-col">
      <TopNavbar />

      {wicketBanner && (
        <div
          role="status"
          aria-live="assertive"
          className="sticky top-16 z-30 border-b border-red-700 bg-gradient-to-r from-red-600 via-orange-600 to-red-600 px-4 py-2.5 text-white shadow-md"
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Flame className="h-5 w-5 shrink-0 animate-bounce text-amber-200" />
              <div className="text-sm font-bold">
                <span>{wicketBanner.title}</span>
                {wicketBanner.body && (
                  <span className="ml-2 font-medium text-red-50">{wicketBanner.body}</span>
                )}
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss wicket alert"
              onClick={() => dispatch(dismissWicketBanner())}
              className="rounded-lg p-1 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <DesktopSidebar />
        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-6 lg:pb-10">
          {children}
        </main>
      </div>

      <MobileBottomNav />
      <MobileDrawer />
      <AuthModal />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl lg:bottom-6 lg:right-6"
        >
          <div className="flex items-start gap-3">
            {toast.variant === "error" ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            ) : toast.variant === "emerald" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emeraldBrand-600" />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-royal-700" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dispatch(dismissToast())}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
