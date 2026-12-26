import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
  AlertCircle,
  Ban,
  BarChart3,
  Target,
  BookOpen,
  Scale,
  Copy,
  ThumbsUp,
  ThumbsDown,
  User,
  Clock,
  CloudSun,
  Trophy,
  Zap,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setAsking, addAskExchange, setAskError } from "../context/askSlice";
import { api } from "../controller/apiController";
import { showToast } from "../context/uiSlice";
import { PageHeaderBanner } from "../component/PageHeaderBanner";
import { Card, CardContent } from "../component/Card";
import { Button } from "../component/Button";
import { Badge } from "../component/Badge";

const SUGGESTED = [
  { q: "Who is the top scorer?", icon: Trophy },
  { q: "Runs needed to win?", icon: Target },
  { q: "Who is the best bowler?", icon: Zap },
  { q: "What is the current run rate?", icon: BarChart3 },
  { q: "How many fours and sixes?", icon: Sparkles },
  { q: "Who took the last wicket?", icon: AlertCircle },
  { q: "What happened in over 10?", icon: Clock },
  { q: "What is the weather tomorrow?", icon: CloudSun },
];

const CAPABILITIES = [
  { title: "Analyze", desc: "Match stats & key insights", icon: BarChart3, color: "bg-emeraldBrand-50 text-emeraldBrand-600", prompt: "What is the current run rate and score?" },
  { title: "Predict", desc: "Possible outcomes & scenarios", icon: Target, color: "bg-emeraldBrand-50 text-emeraldBrand-600", prompt: "Runs needed to win?" },
  { title: "Explain", desc: "Rules, terms & decisions", icon: BookOpen, color: "bg-emeraldBrand-50 text-emeraldBrand-600", prompt: "Who took the last wicket?" },
  { title: "Compare", desc: "Players, teams & performance", icon: Scale, color: "bg-emeraldBrand-50 text-emeraldBrand-600", prompt: "Who is the top scorer and best bowler?" },
];

export function AskMatchPage() {
  const dispatch = useAppDispatch();
  const { activeMatchId, activeMatch, scoreboard } = useAppSelector((s) => s.match);
  const { history, asking, error } = useAppSelector((s) => s.ask);
  const [question, setQuestion] = useState("");
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [aiStatus, setAiStatus] = useState(null);
  const [feedback, setFeedback] = useState({});
  const recognitionRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    api.aiStatus().then(setAiStatus).catch(() => {});
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
    };
  }, []);

  const submitQuestion = async (raw) => {
    const q = (raw ?? question).trim();
    if (!q) return;
    setQuestion(q);
    dispatch(setAsking(true));
    try {
      const res = await api.askMatch(activeMatchId, q);
      dispatch(addAskExchange({ question: q, ...res, ts: Date.now() }));
      if (speakReplies && typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(res.answer);
          utter.rate = 1.04;
          window.speechSynthesis.speak(utter);
        } catch {
          // Ignore
        }
      }
      setQuestion("");
    } catch (err) {
      dispatch(setAskError(err?.response?.data?.message || "AI service could not answer right now."));
    }
  };

  const toggleVoice = () => {
    setVoiceError("");
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError("Voice input requires a browser with Web Speech API support (e.g. Chrome or Edge).");
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onstart = () => setListening(true);
      rec.onerror = (evt) => {
        setVoiceError(`Voice error: ${evt.error}`);
        setListening(false);
      };
      rec.onend = () => setListening(false);
      rec.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += transcript;
          else interimText += transcript;
        }
        setQuestion(finalText || interimText);
        if (finalText.trim()) submitQuestion(finalText.trim());
      };
      recognitionRef.current = rec;
      rec.start();
    } catch (err) {
      setVoiceError("Could not start microphone: " + err.message);
      setListening(false);
    }
  };

  const copyText = (text) => {
    navigator.clipboard?.writeText(text).then(() => {
      dispatch(showToast({ variant: "emerald", title: "Copied to clipboard" }));
    }).catch(() => {});
  };

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        icon={Sparkles}
        title="Ask the Match"
        subtitle="Every answer is strictly grounded in stored match data and verified numerically."
      />

      {/* Main Krik AI Assistant Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emeraldBrand-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-extrabold text-royal-900">Krik AI Assistant</h2>
                <Badge variant="emerald">
                  <span className="h-1.5 w-1.5 rounded-full bg-emeraldBrand-600 animate-pulse-dot" />
                  LIVE MATCH
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Match: <strong className="text-royal-800">{activeMatch?.title || "India vs Australia"}</strong> · Anti-hallucination guardrails active
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="emerald" className="py-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              {aiStatus?.provider === "deterministic" || !aiStatus?.provider ? "Grounded Engine" : aiStatus.provider}
            </Badge>
            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                speakReplies
                  ? "border-emeraldBrand-600 bg-emeraldBrand-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {speakReplies ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {speakReplies ? "TTS On" : "TTS Off"}
            </button>
          </div>
        </div>

        {/* Prompt Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion();
          }}
          className="mt-4 space-y-3"
        >
          <textarea
            ref={textareaRef}
            rows={3}
            aria-label="Ask about the match"
            placeholder="Ask about the match… (e.g., Who is the top scorer? Runs needed? Or try asking about tomorrow's weather to test guardrails!)"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitQuestion();
              }
            }}
            className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emeraldBrand-600 focus:outline-none focus:ring-2 focus:ring-emeraldBrand-600/20"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleVoice}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                  listening
                    ? "animate-pulse border-red-500 bg-red-600 text-white"
                    : "border-blue-200 bg-blue-50 text-royal-800 hover:bg-blue-100"
                }`}
              >
                {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-royal-700" />}
                {listening ? "Listening…" : "Voice Ask"}
              </button>
              <span className="hidden text-xs text-slate-400 sm:inline">
                Works hands-free in Chrome/Edge (Web Speech API)
              </span>
            </div>

            <Button type="submit" className="rounded-full px-5" disabled={asking || !question.trim()}>
              <Send className="h-3.5 w-3.5" />
              {asking ? "Checking facts…" : "Ask Match AI"}
            </Button>
          </div>
        </form>

        {voiceError && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-orange-700">
            <AlertCircle className="h-3.5 w-3.5" /> {voiceError}
          </p>
        )}

        {/* Suggested Quick Questions */}
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTED.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.q}
                type="button"
                onClick={() => submitQuestion(item.q)}
                disabled={asking}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/50 px-3 py-1.5 text-xs font-semibold text-royal-900 transition-colors hover:border-emeraldBrand-500 hover:bg-emeraldBrand-50 hover:text-emeraldBrand-800 disabled:opacity-50"
              >
                <Icon className="h-3.5 w-3.5 text-royal-700" />
                {item.q}
              </button>
            );
          })}
        </div>

        {/* 4 Capability Quick Cards */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3 sm:grid-cols-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.title}
                type="button"
                onClick={() => {
                  setQuestion(cap.prompt);
                  textareaRef.current?.focus();
                }}
                className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 text-left border border-slate-100 hover:border-emeraldBrand-300 transition-colors"
              >
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cap.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-royal-900">{cap.title}</p>
                  <p className="truncate text-[10px] text-slate-500">{cap.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Conversational Grounded Answer Stream */}
      <div className="space-y-4">
        {history.map((item, idx) => (
          <Card key={item.ts + "-" + idx} className="p-5 space-y-3">
            {/* Right-aligned User Question Bubble */}
            <div className="flex items-center justify-end gap-2.5">
              <div className="rounded-2xl rounded-tr-sm bg-blue-50 border border-blue-100 px-4 py-2 text-sm font-semibold text-royal-900">
                {item.question}
              </div>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-royal-700">
                <User className="h-4 w-4" />
              </div>
            </div>

            {/* Left-aligned Grounded AI Response */}
            <div className="flex items-start gap-3">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${
                  item.refused ? "bg-orange-500" : "bg-emeraldBrand-600"
                }`}
              >
                {item.refused ? <Ban className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              </div>

              <div className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-sm font-medium leading-relaxed text-slate-900">{item.answer}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={item.refused ? "orange" : "emerald"}>
                      <ShieldCheck className="h-3 w-3" /> {item.verifierAction || "VERIFIED"}
                    </Badge>
                    {typeof item.asOfSeq === "number" && (
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 border border-slate-200">
                        Ball #{item.asOfSeq}
                      </span>
                    )}
                    {item.sources?.slice(0, 2).map((s) => (
                      <span key={s} className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500 border border-slate-200">
                        {s}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-400">
                    <button
                      type="button"
                      aria-label="Copy answer"
                      onClick={() => copyText(item.answer)}
                      className="rounded-lg p-1 hover:bg-white hover:text-slate-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Helpful"
                      onClick={() => setFeedback((f) => ({ ...f, [idx]: "up" }))}
                      className={`rounded-lg p-1 hover:bg-white ${feedback[idx] === "up" ? "text-emeraldBrand-600" : ""}`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Not helpful"
                      onClick={() => setFeedback((f) => ({ ...f, [idx]: "down" }))}
                      className={`rounded-lg p-1 hover:bg-white ${feedback[idx] === "down" ? "text-red-500" : ""}`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        ))}

        {history.length === 0 && (
          <Card className="border-dashed p-8 text-center text-sm text-slate-500">
            Ask a question above or tap the microphone for hands-free voice Q&amp;A.
          </Card>
        )}
      </div>

      {/* Live Match Context & Popular Questions Strip (matching Ask the Match mockup) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Live Match Context</p>
            <Badge variant="emerald">LIVE</Badge>
          </div>
          {scoreboard ? (
            <div className="mt-3 space-y-2 text-xs text-slate-600">
              <p className="font-display text-base font-extrabold text-royal-900 tabular-nums">
                {scoreboard.battingTeam?.flag} {scoreboard.battingTeam?.code} {scoreboard.runs}/{scoreboard.wickets} ({scoreboard.overs} ov)
              </p>
              <p>Current RR: <span className="font-bold text-emeraldBrand-700">{Number(scoreboard.runRate || 0).toFixed(2)}</span> · Live data through ball #{scoreboard.lastSeq || 0}</p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">Connecting to live match feed...</p>
          )}
        </Card>

        <Card className="p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Popular Questions</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {["Who is the top scorer?", "Runs needed to win?", "Who is the best bowler?", "What is the current run rate?"].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => submitQuestion(q)}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-ivory px-3 py-2 text-left text-xs font-semibold text-royal-900 hover:border-emeraldBrand-400"
              >
                <span className="truncate">{q}</span>
                <span className="text-slate-400">›</span>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
