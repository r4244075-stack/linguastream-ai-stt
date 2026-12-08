"use client";

import React, { useState } from "react";
import {
  Mic,
  Square,
  Save,
  RotateCcw,
  Volume2,
  AlertCircle,
  Loader2,
  Info,
  Sliders,
  Sparkles,
} from "lucide-react";
import { SttEngine, useAudioStreamer } from "@/hooks/useAudioStreamer";
import { createTranscription, Transcription } from "@/lib/api";
import AudioVisualizerCanvas from "./AudioVisualizerCanvas";

interface LiveTranscriberProps {
  onSaved: (record: Transcription) => void;
}

const ENGINES: { id: SttEngine; label: string }[] = [
  { id: "auto-live", label: "Auto Live (Instant Multilingual — Recommended)" },
  { id: "gemini-3.8-live", label: "Gemini 3.8 Live (WebSocket + Auto Fallback)" },
  { id: "gemini-3.5-transcribe-live", label: "Gemini 3.5 Transcribe Live" },
  { id: "browser-live", label: "Browser Ultra-Sensitive Live" },
];

const LANGUAGES = [
  { id: "multilingual", label: "Multilingual (Hindi + English / Hinglish)" },
  { id: "hi-IN", label: "Hindi (हिन्दी)" },
  { id: "en-IN", label: "English (India)" },
  { id: "en-US", label: "English (US)" },
];

export default function LiveTranscriber({ onSaved }: LiveTranscriberProps) {
  const [engine, setEngine] = useState<SttEngine>("auto-live");
  const [mode, setMode] = useState<"smart" | "verbatim">("smart");
  const [languageHint, setLanguageHint] = useState<string>("multilingual");
  const [micGain, setMicGain] = useState<number>(3.5);
  const [title, setTitle] = useState<string>("");
  const [tags, setTags] = useState<string>("hindi-english, live");
  const [saving, setSaving] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const {
    status,
    activeEngineLabel,
    notice,
    error,
    finalTranscript,
    setFinalTranscript,
    interimTranscript,
    audioLevel,
    elapsedSeconds,
    start,
    stop,
    resetTranscript,
  } = useAudioStreamer({ engine, mode, languageHint, micGain });

  const isRecording = status === "connected" || status === "connecting";
  const combinedText = [finalTranscript, interimTranscript]
    .filter(Boolean)
    .join(" ");

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const handleSave = async () => {
    const textToSave = combinedText.trim();
    if (!textToSave) return;

    setSaving(true);
    setSaveFeedback(null);
    try {
      const created = await createTranscription({
        title:
          title.trim() ||
          `Voice Session — ${new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}`,
        transcript_text: textToSave,
        language_hint: languageHint,
        model_used: activeEngineLabel || engine,
        duration_seconds: elapsedSeconds,
        tags: tags.trim(),
      });
      onSaved(created);
      setTitle("");
      resetTranscript();
      setSaveFeedback("Saved to database vault!");
      setTimeout(() => setSaveFeedback(null), 3500);
    } catch (err) {
      setSaveFeedback(
        err instanceof Error ? err.message : "Failed to save transcription"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSpeakPreview = () => {
    if (!combinedText.trim() || typeof window === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(combinedText.trim());
    utterance.lang = languageHint === "hi-IN" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-slate-900/60 p-6 shadow-2xl shadow-indigo-950/50 backdrop-blur-2xl">
      {/* Subtle top glow border */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/60 to-transparent" />

      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/30 to-cyan-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              Real-Time Neural Speech Studio
            </h2>
            <p className="text-xs text-slate-400">
              Speak naturally — even in a soft voice — in Hindi, English, or
              Hinglish
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeEngineLabel && isRecording && (
            <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200">
              {activeEngineLabel}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold ${
              status === "connected"
                ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/40"
                : status === "connecting"
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40"
                : status === "error"
                ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/40"
                : "bg-white/5 text-slate-300 ring-1 ring-white/10"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                status === "connected"
                  ? "animate-pulse bg-emerald-400"
                  : status === "connecting"
                  ? "animate-pulse bg-amber-400"
                  : status === "error"
                  ? "bg-rose-400"
                  : "bg-slate-400"
              }`}
            />
            {status === "connected"
              ? `Live • ${formatDuration(elapsedSeconds)}`
              : status === "connecting"
              ? "Initializing Mic..."
              : status === "error"
              ? "Error"
              : "Standby"}
          </span>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Speech Engine
          </label>
          <select
            value={engine}
            disabled={isRecording}
            onChange={(e) => setEngine(e.target.value as SttEngine)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none disabled:opacity-50"
          >
            {ENGINES.map((m) => (
              <option key={m.id} value={m.id} className="bg-slate-900">
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Language Mode
          </label>
          <select
            value={languageHint}
            disabled={isRecording}
            onChange={(e) => setLanguageHint(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none disabled:opacity-50"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id} className="bg-slate-900">
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Output Style
          </label>
          <select
            value={mode}
            disabled={isRecording}
            onChange={(e) => setMode(e.target.value as "smart" | "verbatim")}
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none disabled:opacity-50"
          >
            <option value="smart" className="bg-slate-900">
              Smart Punctuation
            </option>
            <option value="verbatim" className="bg-slate-900">
              Verbatim (Exact Words)
            </option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Sliders className="h-3.5 w-3.5 text-cyan-400" />
            Mic Boost ({micGain}x)
          </label>
          <select
            value={micGain}
            disabled={isRecording}
            onChange={(e) => setMicGain(Number(e.target.value))}
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none disabled:opacity-50"
          >
            <option value={1.5} className="bg-slate-900">
              Standard (1.5x)
            </option>
            <option value={3.5} className="bg-slate-900">
              Ultra Sensitive — Soft Voice (3.5x)
            </option>
            <option value={5} className="bg-slate-900">
              Max Whisper Boost (5x)
            </option>
          </select>
        </div>
      </div>

      {/* Live Waveform Stage + Orbital Mic Control */}
      <div className="mb-5 rounded-2xl border border-white/10 bg-slate-950/75 p-4 shadow-inner">
        <div className="mb-3">
          <AudioVisualizerCanvas
            audioLevel={audioLevel}
            isRecording={isRecording}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={start}
                className="group relative inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110 active:scale-[0.98]"
              >
                <Mic className="h-4 w-4 transition-transform group-hover:scale-110" />
                Start Live Transcription
              </button>
            ) : (
              <div className="relative inline-flex">
                <span className="animate-ripple absolute inset-0 rounded-xl bg-rose-500/50" />
                <button
                  type="button"
                  onClick={stop}
                  className="relative inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/30 transition hover:brightness-110 active:scale-[0.98]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Stop Recording
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSpeakPreview}
              disabled={!combinedText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
            >
              <Volume2 className="h-4 w-4 text-cyan-400" />
              Listen (TTS)
            </button>

            <button
              type="button"
              onClick={resetTranscript}
              disabled={isRecording || !combinedText}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              Clear
            </button>
          </div>

          <div className="text-xs text-slate-400">
            <span className="font-semibold text-slate-200">
              {combinedText.trim()
                ? combinedText.trim().split(/\s+/).length
                : 0}
            </span>{" "}
            words •{" "}
            <span className="font-semibold text-slate-200">
              {combinedText.length}
            </span>{" "}
            chars
          </div>
        </div>
      </div>

      {notice && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Interim Banner */}
      {interimTranscript && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-2.5 text-sm text-cyan-100">
          <span className="inline-block h-2 w-2 animate-ping rounded-full bg-cyan-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            Live:
          </span>
          <span className="italic">{interimTranscript}</span>
        </div>
      )}

      {/* Editable Live Transcript */}
      <div className="mb-4">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-medium text-slate-300">
            Transcribed Output (updates live as you speak)
          </label>
          <span className="text-[11px] text-slate-400">
            Try saying:{" "}
            <span className="text-indigo-300">
              &ldquo;Hello, आज का project demo start करते हैं&rdquo;
            </span>
          </span>
        </div>
        <textarea
          rows={5}
          value={finalTranscript}
          onChange={(e) => setFinalTranscript(e.target.value)}
          placeholder='Click "Start Live Transcription" and speak in a normal or soft voice — your words appear live here...'
          className="w-full rounded-2xl border border-white/10 bg-slate-950/80 p-4 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
        />
      </div>

      {/* Save Bar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Session title (e.g., Candidate Screening / Product Sync)"
          className="rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none sm:col-span-5"
        />
        <input
          type="text"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="Tags (comma-separated)"
          className="rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none sm:col-span-4"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !combinedText.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-40 sm:col-span-3"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save to Vault
        </button>
      </div>

      {saveFeedback && (
        <p className="mt-2.5 text-xs font-semibold text-emerald-400">
          {saveFeedback}
        </p>
      )}
    </section>
  );
}
