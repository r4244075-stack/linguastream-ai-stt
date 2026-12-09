"use client";

import React, { useState } from "react";
import {
  Search,
  Pencil,
  Trash2,
  Volume2,
  Copy,
  Check,
  Download,
  FileJson,
  Plus,
  FileText,
  Clock,
  Globe,
} from "lucide-react";
import {
  createTranscription,
  deleteTranscription,
  Transcription,
  updateTranscription,
} from "@/lib/api";
import EditModal from "./EditModal";

interface TranscriptionDashboardProps {
  items: Transcription[];
  total: number;
  loading: boolean;
  search: string;
  languageFilter: string;
  onSearchChange: (value: string) => void;
  onLanguageFilterChange: (value: string) => void;
  onRefresh: () => Promise<void>;
}

export default function TranscriptionDashboard({
  items,
  total,
  loading,
  search,
  languageFilter,
  onSearchChange,
  onLanguageFilterChange,
  onRefresh,
}: TranscriptionDashboardProps) {
  const [editingItem, setEditingItem] = useState<Transcription | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newText, setNewText] = useState("");
  const [newLang, setNewLang] = useState("multilingual");
  const [newTags, setNewTags] = useState("");

  const handleCopy = async (item: Transcription) => {
    await navigator.clipboard.writeText(item.transcript_text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSpeak = (item: Transcription) => {
    if (typeof window === "undefined") return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(item.transcript_text);
    utterance.lang = item.language_hint === "hi-IN" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utterance);
  };

  const handleExportTxt = (item: Transcription) => {
    const content = `Title: ${item.title}\nLanguage: ${item.language_hint}\nModel: ${item.model_used}\nCreated: ${item.created_at}\n\n${item.transcript_text}\n`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = (item: Transcription) => {
    const blob = new Blob([JSON.stringify(item, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    await deleteTranscription(id);
    await onRefresh();
  };

  const handleUpdate = async (
    id: string,
    payload: {
      title: string;
      transcript_text: string;
      language_hint: string;
      tags: string;
    }
  ) => {
    await updateTranscription(id, payload);
    await onRefresh();
  };

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newText.trim()) return;
    await createTranscription({
      title: newTitle.trim(),
      transcript_text: newText.trim(),
      language_hint: newLang,
      model_used: "manual-entry",
      duration_seconds: 0,
      tags: newTags.trim(),
    });
    setNewTitle("");
    setNewText("");
    setNewTags("");
    setShowCreateForm(false);
    await onRefresh();
  };

  return (
    <section className="rounded-3xl border border-white/15 bg-slate-900/60 p-6 shadow-2xl backdrop-blur-2xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              Transcription History Vault
            </h2>
            <p className="text-xs text-slate-400">
              {total} {total === 1 ? "record" : "records"} persisted in
              relational database • Full CRUD, TTS &amp; Export
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
        >
          <Plus className="h-4 w-4 text-cyan-400" />
          {showCreateForm ? "Close Form" : "Add Manual Note"}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleManualCreate}
          className="mb-5 space-y-3 rounded-2xl border border-white/10 bg-slate-950/75 p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Title"
              className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            <select
              value={newLang}
              onChange={(e) => setNewLang(e.target.value)}
              className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="multilingual">Multilingual</option>
              <option value="hi-IN">Hindi (hi-IN)</option>
              <option value="en-IN">English (en-IN)</option>
            </select>
            <input
              type="text"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              placeholder="Tags (comma-separated)"
              className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>
          <textarea
            rows={3}
            required
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Enter multilingual transcript text..."
            className="w-full rounded-xl border border-white/10 bg-slate-900 p-3 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Create Record
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-8">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search transcripts by title, keywords, or tags..."
            className="w-full rounded-xl border border-white/10 bg-slate-950/75 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <select
          value={languageFilter}
          onChange={(e) => onLanguageFilterChange(e.target.value)}
          className="rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none sm:col-span-4"
        >
          <option value="all" className="bg-slate-900">
            All Languages
          </option>
          <option value="multilingual" className="bg-slate-900">
            Multilingual
          </option>
          <option value="hi-IN" className="bg-slate-900">
            Hindi (hi-IN)
          </option>
          <option value="en-IN" className="bg-slate-900">
            English (en-IN)
          </option>
          <option value="en-US" className="bg-slate-900">
            English (en-US)
          </option>
        </select>
      </div>

      {/* Records List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Loading transcription vault...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-slate-950/40 py-12 text-center">
          <p className="text-sm font-medium text-slate-200">
            No transcriptions saved yet
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Record a live voice session above or add a manual note to get
            started.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="group rounded-2xl border border-white/10 bg-slate-950/60 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-400/40 hover:bg-slate-950/85"
            >
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-white group-hover:text-indigo-200">
                    {item.title}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1 text-cyan-300">
                      <Globe className="h-3.5 w-3.5" />
                      {item.language_hint}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Clock className="h-3.5 w-3.5" />
                      {item.duration_seconds}s
                    </span>
                    <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                      {item.model_used}
                    </span>
                    <span>{new Date(item.created_at).toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSpeak(item)}
                    title="Play via TTS"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-cyan-500/15 hover:text-cyan-300"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    title="Copy transcript"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-emerald-500/15 hover:text-emerald-300"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportTxt(item)}
                    title="Download .txt"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-500/15 hover:text-indigo-300"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportJson(item)}
                    title="Download .json"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-violet-500/15 hover:text-violet-300"
                  >
                    <FileJson className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(item)}
                    title="Edit"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-amber-500/15 hover:text-amber-300"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    title="Delete"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {item.transcript_text}
              </p>

              {item.tags && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.tags
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200"
                      >
                        #{tag}
                      </span>
                    ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {editingItem && (
        <EditModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={handleUpdate}
        />
      )}
    </section>
  );
}
