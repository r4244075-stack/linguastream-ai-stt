"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Radio,
  CheckCircle2,
  XCircle,
  Loader2,
  Sparkles,
  Languages,
  Database,
  Activity,
} from "lucide-react";
import LiveTranscriber from "@/components/LiveTranscriber";
import TranscriptionDashboard from "@/components/TranscriptionDashboard";
import {
  checkBackendHealth,
  fetchTranscriptions,
  Transcription,
} from "@/lib/api";

export default function HomePage() {
  const [items, setItems] = useState<Transcription[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [backendStatus, setBackendStatus] = useState<string>("checking");

  const loadTranscriptions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchTranscriptions({
        search,
        language_hint: languageFilter,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch {
      // ignore when backend is offline
    } finally {
      setLoading(false);
    }
  }, [languageFilter, search]);

  useEffect(() => {
    checkBackendHealth()
      .then((res) => setBackendStatus(`${res.status} (${res.database})`))
      .catch(() => setBackendStatus("offline"));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTranscriptions();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadTranscriptions]);

  const totalWords = items.reduce(
    (sum, item) =>
      sum + item.transcript_text.trim().split(/\s+/).filter(Boolean).length,
    0
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050814] text-slate-100">
      {/* Living Animated Background Layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {/* Drifting perspective grid */}
        <div className="animate-grid-drift absolute inset-0 opacity-60" />

        {/* Moving Aurora Orbs */}
        <div className="animate-aurora absolute -left-32 -top-32 h-[34rem] w-[34rem] rounded-full bg-indigo-600/25 blur-[130px]" />
        <div className="animate-aurora-reverse absolute -right-24 top-1/4 h-[30rem] w-[30rem] rounded-full bg-cyan-500/20 blur-[130px]" />
        <div className="animate-float-slow absolute bottom-0 left-1/3 h-[26rem] w-[26rem] rounded-full bg-emerald-500/15 blur-[140px]" />
      </div>

      {/* Top Floating Glass Navbar */}
      <nav className="sticky top-0 z-30 border-b border-white/10 bg-[#070b1a]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 text-white shadow-lg shadow-indigo-500/30">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-lg font-bold tracking-tight text-transparent">
                  LinguaStream AI
                </span>
                <span className="hidden items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300 sm:inline-flex">
                  <Sparkles className="h-2.5 w-2.5" />
                  Live Voice Studio
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Real-Time Multilingual Speech Intelligence • Hindi, English &amp;
                Hinglish
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur">
            {backendStatus.startsWith("ok") ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : backendStatus === "offline" ? (
              <XCircle className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
            )}
            <span>DB API: {backendStatus}</span>
          </div>
        </div>
      </nav>

      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-7 pb-16 sm:px-6 lg:px-8">
        {/* Executive Telemetry Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="group rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-xl transition hover:border-indigo-400/30 hover:bg-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Vault Sessions
              </span>
              <Database className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-white">
              {total}{" "}
              <span className="text-xs font-normal text-slate-400">
                ({totalWords} words stored)
              </span>
            </p>
          </div>

          <div className="group rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-xl transition hover:border-cyan-400/30 hover:bg-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Multilingual Engine
              </span>
              <Languages className="h-4 w-4 text-cyan-400" />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-white">
              Hindi • English • Hinglish Code-Switch
            </p>
          </div>

          <div className="group rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-xl transition hover:border-emerald-400/30 hover:bg-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Streaming Pipeline
              </span>
              <Activity className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-emerald-300">
              Gemini Live 3.8 + Ultra-Sensitive 16kHz AGC
            </p>
          </div>
        </div>

        <LiveTranscriber onSaved={() => loadTranscriptions()} />

        <TranscriptionDashboard
          items={items}
          total={total}
          loading={loading}
          search={search}
          languageFilter={languageFilter}
          onSearchChange={setSearch}
          onLanguageFilterChange={setLanguageFilter}
          onRefresh={loadTranscriptions}
        />
      </main>
    </div>
  );
}
