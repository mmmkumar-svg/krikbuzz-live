import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, ShieldCheck, AlertCircle, KeyRound } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { closeAuthModal, setCredentials } from "../context/authSlice";
import { showToast } from "../context/uiSlice";
import { api } from "../controller/apiController";
import { Button } from "./Button";
import { Input } from "./Primitives";

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com", "tempmail.com", "temp-mail.org", "10minutemail.com",
  "guerrillamail.com", "yopmail.com", "throwawaymail.com", "fakeinbox.com",
  "trashmail.com", "example.com", "test.com", "fake.com", "asdf.com", "invalid.com",
]);

const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address (e.g. name@gmail.com)")
  .refine((val) => !val.includes(".."), "Email address format is invalid")
  .refine((val) => {
    const domain = val.split("@")[1]?.toLowerCase() || "";
    return !DISPOSABLE_DOMAINS.has(domain);
  }, "Temporary or fake email domains are not allowed");

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60)
    .refine((v) => /[A-Za-z]/.test(v), "Name must contain letters"),
  email: emailSchema,
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must contain at least one letter and one number")
    .refine(
      (v) => !["123456", "12345678", "password", "password1", "qwerty123", "admin123"].includes(v.toLowerCase()),
      "Choose a stronger password"
    ),
});

export function AuthModal() {
  const dispatch = useAppDispatch();
  const { authModalOpen, authModalMode } = useAppSelector((s) => s.auth);
  const [mode, setMode] = useState(authModalMode); // login | signup | forgot
  const [serverError, setServerError] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetStep, setResetStep] = useState(1);
  const [resetEmail, setResetEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devCodeHint, setDevCodeHint] = useState("");

  const schema = mode === "signup" ? signupSchema : loginSchema;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    setMode(authModalMode);
    setServerError("");
    setResetStep(1);
    setDevCodeHint("");
    reset();
  }, [authModalMode, authModalOpen, reset]);

  if (!authModalOpen) return null;

  const onAuthSubmit = async (values) => {
    setServerError("");
    try {
      const res =
        mode === "signup"
          ? await api.signup(values)
          : await api.login({ email: values.email, password: values.password });
      dispatch(setCredentials(res));
      dispatch(
        showToast({
          variant: "emerald",
          title: mode === "signup" ? `Welcome, ${res.user.name}!` : `Welcome back, ${res.user.name}!`,
          description: `Signed in as ${res.user.role}. Predictions and fan chat are unlocked.`,
        })
      );
      reset();
    } catch (err) {
      setServerError(err?.response?.data?.message || "Authentication failed. Please check your details.");
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    try {
      if (resetStep === 1) {
        const res = await api.forgotPassword({ email: resetEmail });
        if (res.devResetCode) setDevCodeHint(res.devResetCode);
        setResetStep(2);
      } else {
        await api.resetPassword({ email: resetEmail, resetToken: resetCode, newPassword });
        dispatch(
          showToast({
            variant: "emerald",
            title: "Password updated!",
            description: "You can now log in with your new password.",
          })
        );
        setMode("login");
      }
    } catch (err) {
      setServerError(err?.response?.data?.message || "Password reset failed.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-royal-800">
              {mode === "signup"
                ? "Create your fan account"
                : mode === "forgot"
                  ? "Reset your password"
                  : "Sign in to Krikbuzz Live"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "signup"
                ? "Predict overs, climb the leaderboard, and join live fan chat."
                : mode === "forgot"
                  ? "Generate a reset code and set a new password."
                  : "Welcome back! Pick up your live streak right where you left off."}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => dispatch(closeAuthModal())}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {mode !== "forgot" && (
          <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => { setMode("login"); setServerError(""); }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === "login" ? "bg-white text-emeraldBrand-700 shadow-sm" : "text-slate-600"
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => { setMode("signup"); setServerError(""); }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === "signup" ? "bg-white text-emeraldBrand-700 shadow-sm" : "text-slate-600"
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {mode === "forgot" ? (
          <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <Input
                id="reset-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="fan@krikbuzz.live"
              />
            </div>
            {resetStep === 2 && (
              <>
                {devCodeHint && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Reset code: <strong className="font-mono">{devCodeHint}</strong>
                  </div>
                )}
                <div>
                  <label htmlFor="reset-code" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Reset Code
                  </label>
                  <Input
                    id="reset-code"
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="8-character code"
                  />
                </div>
                <div>
                  <label htmlFor="reset-pass" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    New Password
                  </label>
                  <Input
                    id="reset-pass"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                  />
                </div>
              </>
            )}
            {serverError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}
            <Button type="submit" size="lg" className="w-full">
              <KeyRound className="h-4 w-4" />
              {resetStep === 1 ? "Send Reset Code" : "Update Password"}
            </Button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="w-full text-center text-xs font-semibold text-royal-700 hover:underline"
            >
              Back to Log In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit(onAuthSubmit)} className="mt-5 space-y-4">
            {mode === "signup" && (
              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Display Name
                </label>
                <Input id="auth-name" type="text" placeholder="e.g. Aarav Singh" {...register("name")} />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <Input id="auth-email" type="email" placeholder="fan@krikbuzz.live" {...register("email")} />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="auth-password" className="text-xs font-semibold text-slate-700">
                  Password
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => { setMode("forgot"); setServerError(""); }}
                    className="text-[11px] font-semibold text-royal-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <Input id="auth-password" type="password" placeholder="Minimum 6 characters" {...register("password")} />
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>

            {serverError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Please wait…" : mode === "signup" ? "Create Fan Account" : "Log In"}
            </Button>
          </form>
        )}

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emeraldBrand-50/70 px-3 py-2 text-[11px] text-emeraldBrand-800">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emeraldBrand-600" />
          <span>Validated with Zod + React Hook Form. Secured with BCrypt & JWT.</span>
        </div>
      </div>
    </div>
  );
}
