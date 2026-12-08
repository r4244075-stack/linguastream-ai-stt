export interface Transcription {
  id: string;
  title: string;
  transcript_text: string;
  language_hint: string;
  model_used: string;
  duration_seconds: number;
  tags: string;
  created_at: string;
  updated_at: string;
}

export interface TranscriptionCreatePayload {
  title: string;
  transcript_text: string;
  language_hint: string;
  model_used: string;
  duration_seconds: number;
  tags: string;
}

export interface TranscriptionUpdatePayload {
  title?: string;
  transcript_text?: string;
  language_hint?: string;
  tags?: string;
}

export interface TranscriptionListResponse {
  items: Transcription[];
  total: number;
  limit: number;
  offset: number;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, "") ||
  API_BASE.replace(/^http/, "ws");

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    let detail = text || `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(text);
      if (parsed.detail) detail = parsed.detail;
    } catch {
      // keep raw text
    }
    throw new Error(detail);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function fetchTranscriptions(params?: {
  search?: string;
  language_hint?: string;
  limit?: number;
  offset?: number;
}): Promise<TranscriptionListResponse> {
  const url = new URL(`${API_BASE}/api/transcriptions`);
  if (params?.search) url.searchParams.set("search", params.search);
  if (params?.language_hint && params.language_hint !== "all") {
    url.searchParams.set("language_hint", params.language_hint);
  }
  if (params?.limit) url.searchParams.set("limit", String(params.limit));
  if (params?.offset) url.searchParams.set("offset", String(params.offset));

  const res = await fetch(url.toString(), { cache: "no-store" });
  return handleResponse<TranscriptionListResponse>(res);
}

export async function createTranscription(
  payload: TranscriptionCreatePayload
): Promise<Transcription> {
  const res = await fetch(`${API_BASE}/api/transcriptions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<Transcription>(res);
}

export async function updateTranscription(
  id: string,
  payload: TranscriptionUpdatePayload
): Promise<Transcription> {
  const res = await fetch(`${API_BASE}/api/transcriptions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<Transcription>(res);
}

export async function deleteTranscription(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/transcriptions/${id}`, {
    method: "DELETE",
  });
  return handleResponse<void>(res);
}

export async function checkBackendHealth(): Promise<{
  status: string;
  model: string;
  database: string;
}> {
  const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
  return handleResponse(res);
}
