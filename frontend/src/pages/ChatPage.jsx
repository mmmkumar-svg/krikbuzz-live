import React, { useEffect, useRef, useState } from "react";
import { Send, ShieldAlert, ShieldCheck, AlertCircle } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { openAuthModal } from "../context/authSlice";
import {
  setChatMessages,
  appendChatMessage,
  recordSendTimestamp,
  setChatSending,
  setChatError,
  setBlockedNotice,
  clearChatAlerts,
} from "../context/chatSlice";
import { api } from "../controller/apiController";
import { Card } from "../component/Card";
import { Button } from "../component/Button";
import { Input, Avatar } from "../component/Primitives";
import { Badge } from "../component/Badge";
import { formatShortTime } from "../controller/helpers";

export function ChatPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeMatchId } = useAppSelector((s) => s.match);
  const { messages, sending, error, blockedNotice, recentSendTimestamps } = useAppSelector(
    (s) => s.chat
  );
  const [text, setText] = useState("");
  const endRef = useRef(null);

  useEffect(() => {
    api
      .getChat(activeMatchId, 80)
      .then((res) => dispatch(setChatMessages(res.messages || [])))
      .catch(() => {});
  }, [activeMatchId, dispatch]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const now = Date.now();
  const usedInWindow = recentSendTimestamps.filter((t) => now - t < 10000).length;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(openAuthModal("login"));
      return;
    }
    const clean = text.trim();
    if (!clean) return;

    dispatch(setChatSending(true));
    try {
      const res = await api.postChat(activeMatchId, clean);
      dispatch(recordSendTimestamp(Date.now()));
      if (res.message) dispatch(appendChatMessage(res.message));
      setText("");
      dispatch(setChatSending(false));
    } catch (err) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || "Failed to send message.";
      if (status === 422) {
        dispatch(setBlockedNotice(msg));
      } else if (status === 429) {
        dispatch(setChatError(msg));
      } else {
        dispatch(setChatError(msg));
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-royal-900 sm:text-3xl">
            Fan Community Chat
          </h1>
          <p className="text-sm text-slate-500">
            Live stadium banter protected by AI toxicity moderation (HTTP 422) & 5 msgs / 10s rate limit.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="emerald">
            <ShieldCheck className="h-3 w-3" /> AI Moderated
          </Badge>
          <Badge variant={usedInWindow >= 4 ? "orange" : "royal"}>
            {usedInWindow}/5 msgs · 10s
          </Badge>
        </div>
      </div>

      <Card className="flex h-[calc(100vh-16rem)] min-h-[420px] flex-col overflow-hidden">
        {/* Message Feed */}
        <div
          role="log"
          aria-live="polite"
          aria-label="Fan community messages"
          className="flex-1 space-y-3 overflow-y-auto bg-ivory/50 p-4 sm:p-5 scrollbar-thin"
        >
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No messages yet. Kick off the match conversation!
            </div>
          ) : (
            messages.map((m) => {
              const isMe = user && m.userId === user.id;
              return (
                <div
                  key={m.id || m.chatSeq}
                  className={`flex items-start gap-2.5 ${isMe ? "flex-row-reverse" : ""}`}
                >
                  <Avatar
                    name={m.userName}
                    className="h-8 w-8 text-[11px]"
                    colorClass={
                      m.userRole === "admin"
                        ? "bg-orange-500 text-white"
                        : "bg-emeraldBrand-600 text-white"
                    }
                  />
                  <div className={`max-w-[78%] sm:max-w-[68%] ${isMe ? "items-end" : "items-start"}`}>
                    <div className={`flex items-center gap-2 mb-0.5 ${isMe ? "flex-row-reverse" : ""}`}>
                      <span className="text-xs font-bold text-slate-900">{m.userName}</span>
                      {m.userRole === "admin" && (
                        <Badge variant="orange" className="px-1.5 py-0 text-[9px]">
                          ADMIN
                        </Badge>
                      )}
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {formatShortTime(m.ts)}
                      </span>
                    </div>
                    <div
                      className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                        isMe
                          ? "rounded-tr-sm bg-emeraldBrand-600 text-white"
                          : "rounded-tl-sm border border-slate-200 bg-slate-100 text-slate-800"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Alerts */}
        {(blockedNotice || error) && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 border-t border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800"
          >
            <div className="flex items-center gap-2">
              {blockedNotice ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-orange-600" />
              )}
              <span>{blockedNotice || error}</span>
            </div>
            <button
              type="button"
              onClick={() => dispatch(clearChatAlerts())}
              className="text-red-700 underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 sm:p-4">
          <Input
            type="text"
            maxLength={400}
            aria-label="Write a message to fan chat"
            placeholder={
              user ? "Share your reaction to the match…" : "Log in to join the live fan chat…"
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={sending}
            className="flex-1"
          />
          <Button type="submit" disabled={sending || (user && !text.trim())}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">{user ? "Send" : "Log in"}</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
