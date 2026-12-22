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
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../context/AppContext";
import { setAsking, addAskExchange, setAskError } from "../context/askSlice";
import { api } from "../controller/apiController";
import { Card, CardContent } from "../component/Card";
import { Button } from "../component/Button";
import { Badge } from "../component/Badge";

const SUGGESTED = [
  "Who is the top scorer?",
  "Runs needed to win?",
  "Who is the best bowler?",
  "What is the current run rate?",
  "How many fours and sixes?",
  "Who took the last wicket?",
  "What happened in over 10?",
  "What is the weather tomorrow?",
];

export function AskMatchPage() {
  const dispatch = useAppDispatch();
  const { activeMatchId, activeMatch } = useAppSelector((s) => s.match);
  const { history, asking, error } = useAppSelector((s) => s.ask);
  const [question, setQuestion] = useState("");
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [aiStatus, setAiStatus] = useState(null);
  const recognitionRef = useRef(null);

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

  // Bonus: Live Voice "Ask the Match" via Web Speech API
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
        if (finalText.trim()) {
          submitQuestion(finalText.trim());
        }
      };
      recognitionRef.current = rec;
      rec.start();
    } catch (err) {
      setVoiceError("Could not start microphone: " + err.message);
      setListening(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-royal-900 sm:text-3xl">
          Ask the Match
        </h1>
        <p className="text-sm text-slate-500">
          Every answer is strictly grounded in stored MongoDB match data and verified numerically.
        </p>
      </div>

      {/* Assistant Intro Card */}
      <Card className="border-emeraldBrand-300 bg-gradient-to-br from-emeraldBrand-50 via-white to-aiBanner-50 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emeraldBrand-600 text-white shadow-sm">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-royal-900">
                Krik AI Assistant
              </h2>
              <p className="text-xs text-slate-600">
                Match: <strong>{activeMatch?.title || "India vs Australia"}</strong> · Anti-hallucination guardrails active
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="emerald">
              <ShieldCheck className="h-3 w-3" />
              {aiStatus?.provider || "grounded-engine"}
            </Badge>
            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              aria-label={speakReplies ? "Mute voice replies" : "Read answers aloud"}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                speakReplies
                  ? "border-emeraldBrand-600 bg-emeraldBrand-600 text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {speakReplies ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              {speakReplies ? "TTS On" : "TTS Off"}
            </button>
          </div>
        </div>

        {/* Prompt Form + Voice Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion();
          }}
          className="mt-5 space-y-3"
        >
          <div className="relative">
            <textarea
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
              className="w-full resize-none rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emeraldBrand-600 focus:outline-none focus:ring-2 focus:ring-emeraldBrand-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={listening ? "danger" : "outlineEmerald"}
                onClick={toggleVoice}
                className={listening ? "animate-pulse" : ""}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {listening ? "Listening… tap to stop" : "Voice Ask"}
              </Button>
              <span className="text-[11px] text-slate-500 hidden sm:inline">
                Works hands-free in Chrome/Edge (Web Speech API)
              </span>
            </div>

            <Button type="submit" disabled={asking || !question.trim()}>
              <Send className="h-4 w-4" />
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
          {SUGGESTED.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => submitQuestion(q)}
              disabled={asking}
              className="rounded-full border border-emeraldBrand-600/50 bg-white px-3 py-1.5 text-xs font-semibold text-emeraldBrand-700 transition-colors hover:bg-emeraldBrand-600 hover:text-white disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </Card>

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Grounded Answer History */}
      <div className="space-y-4">
        {history.map((item, idx) => (
          <Card
            key={item.ts + "-" + idx}
            className={
              item.refused
                ? "border-orange-200 bg-orange-50/40"
                : "border-aiBanner-300 bg-aiBanner-100/80"
            }
          >
            <CardContent className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-royal-800">
                  {item.refused ? (
                    <span className="inline-flex items-center gap-1 text-orange-700">
                      <Ban className="h-3.5 w-3.5" /> Guardrail Refusal (No Hallucination)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-aiBanner-800">
                      <Sparkles className="h-3.5 w-3.5" /> AI Match Insight
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={item.refused ? "orange" : "emerald"}>
                    <ShieldCheck className="h-3 w-3" /> {item.verifierAction || "VERIFIED"}
                  </Badge>
                  {typeof item.asOfSeq === "number" && (
                    <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                      seq #{item.asOfSeq}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs font-semibold text-slate-500">Q: “{item.question}”</p>
              <p className="text-sm leading-relaxed font-medium text-slate-900">{item.answer}</p>

              {item.sources?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Sources:
                  </span>
                  {item.sources.map((s) => (
                    <span
                      key={s}
                      className="rounded-md border border-aiBanner-300 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}

        {history.length === 0 && (
          <Card className="border-dashed p-8 text-center text-sm text-slate-500">
            Ask a question above or tap the microphone for hands-free voice Q&A.
          </Card>
        )}
      </div>
    </div>
  );
}
