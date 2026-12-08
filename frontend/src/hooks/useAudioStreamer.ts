"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WS_BASE } from "@/lib/api";

export type StreamStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "stopping"
  | "error";

export type SttEngine =
  | "auto-live"
  | "gemini-3.8-live"
  | "gemini-3.5-transcribe-live"
  | "browser-live";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface UseAudioStreamerOptions {
  engine: SttEngine;
  mode: "smart" | "verbatim";
  languageHint: string;
  micGain?: number;
}

function downsampleBuffer(
  buffer: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000
): Float32Array {
  if (inputSampleRate === targetSampleRate) return buffer;
  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (
      let i = offsetBuffer;
      i < nextOffsetBuffer && i < buffer.length;
      i++
    ) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

export function useAudioStreamer({
  engine,
  mode,
  languageHint,
  micGain = 3.5,
}: UseAudioStreamerOptions) {
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [activeEngineLabel, setActiveEngineLabel] = useState<string>("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finalTranscript, setFinalTranscript] = useState<string>("");
  const [interimTranscript, setInterimTranscript] = useState<string>("");
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const isUserStoppedRef = useRef<boolean>(false);

  const cleanupAll = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startMicMeter = useCallback(
    (stream: MediaStream, forwardToWs: boolean) => {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        const rawFloat = e.inputBuffer.getChannelData(0);
        const resampled = downsampleBuffer(rawFloat, audioCtx.sampleRate, 16000);
        const int16 = new Int16Array(resampled.length);
        let sumSquares = 0;

        for (let i = 0; i < resampled.length; i++) {
          // Ultra-sensitive soft-voice boost using tanh soft-limiting
          const boosted = Math.tanh(resampled[i] * micGain);
          sumSquares += boosted * boosted;
          int16[i] = boosted < 0 ? boosted * 0x8000 : boosted * 0x7fff;
        }

        const rms = Math.sqrt(sumSquares / resampled.length);
        setAudioLevel(Math.min(100, Math.round(rms * 280)));

        if (
          forwardToWs &&
          wsRef.current &&
          wsRef.current.readyState === WebSocket.OPEN
        ) {
          wsRef.current.send(int16.buffer);
        }
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);

      startTimeRef.current = Date.now();
      setElapsedSeconds(0);
      timerRef.current = setInterval(() => {
        setElapsedSeconds(
          Math.round((Date.now() - startTimeRef.current) / 1000)
        );
      }, 500);
    },
    [micGain]
  );

  const startBrowserSpeech = useCallback(
    async (fallbackReason?: string) => {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (!SpeechRec) {
        setError(
          "Your browser does not support Web Speech Recognition. Please use Google Chrome or Microsoft Edge."
        );
        setStatus("error");
        cleanupAll();
        return;
      }

      if (fallbackReason) {
        setNotice(fallbackReason);
      }

      if (!mediaStreamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: true,
          },
        });
        mediaStreamRef.current = stream;
        startMicMeter(stream, false);
      }

      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang =
        languageHint === "hi-IN"
          ? "hi-IN"
          : languageHint === "en-US"
          ? "en-US"
          : "en-IN";

      recognition.onstart = () => {
        setStatus("connected");
        setActiveEngineLabel(
          `Browser Live (${recognition.lang}) • Ultra-Sensitive`
        );
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = "";
        let finalizedChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || "";
          if (result.isFinal) {
            finalizedChunk += text + " ";
          } else {
            interim += text;
          }
        }
        if (finalizedChunk.trim()) {
          setFinalTranscript((prev) =>
            prev ? `${prev.trim()} ${finalizedChunk.trim()}` : finalizedChunk.trim()
          );
        }
        setInterimTranscript(interim.trim());
      };

      recognition.onerror = (ev: { error: string }) => {
        if (ev.error === "no-speech" || ev.error === "aborted") {
          return;
        }
        if (ev.error === "not-allowed") {
          setError("Microphone permission denied. Please allow mic access in Chrome.");
          setStatus("error");
        }
      };

      recognition.onend = () => {
        if (!isUserStoppedRef.current) {
          try {
            recognition.start();
          } catch {
            // ignore restart race
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    },
    [cleanupAll, languageHint, startMicMeter]
  );

  const stop = useCallback(() => {
    isUserStoppedRef.current = true;
    setStatus("stopping");
    setInterimTranscript("");
    cleanupAll();

    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: "stop" }));
        setTimeout(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "close" }));
            ws.close();
          }
        }, 300);
      } catch {
        ws.close();
      }
    } else if (ws) {
      ws.close();
    }
    wsRef.current = null;
    setStatus("idle");
  }, [cleanupAll]);

  const start = useCallback(async () => {
    isUserStoppedRef.current = false;
    setError(null);
    setNotice(null);
    setInterimTranscript("");
    setStatus("connecting");

    try {
      if (engine === "browser-live" || engine === "auto-live") {
        await startBrowserSpeech();
        return;
      }

      // Gemini Live WebSocket mode (with automatic fallback if Gemini Live rejects)
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const wsUrl = new URL(`${WS_BASE}/ws/transcribe`);
      wsUrl.searchParams.set("model", engine);
      wsUrl.searchParams.set("mode", mode);
      wsUrl.searchParams.set("language_hint", languageHint);

      const ws = new WebSocket(wsUrl.toString());
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "status" && msg.status === "connected") {
            setStatus("connected");
            setActiveEngineLabel(`${engine} (WebSocket)`);
          } else if (msg.type === "transcript") {
            const incoming = (msg.text || "").trim();
            if (!incoming) return;
            if (msg.is_final) {
              setFinalTranscript((prev) =>
                prev ? `${prev.trim()} ${incoming}` : incoming
              );
              setInterimTranscript("");
            } else {
              setInterimTranscript(incoming);
            }
          } else if (msg.type === "error") {
            ws.close();
            wsRef.current = null;
            startBrowserSpeech(
              `Gemini Live unavailable (${msg.message}). Switched seamlessly to Ultra-Sensitive Browser Live STT.`
            );
          }
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        ws.close();
        wsRef.current = null;
        startBrowserSpeech(
          "Gemini Live WebSocket unreachable. Switched seamlessly to Ultra-Sensitive Browser Live STT."
        );
      };

      ws.onopen = () => {
        startMicMeter(stream, true);
      };
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Microphone access denied or unavailable."
      );
      setStatus("error");
      cleanupAll();
    }
  }, [
    cleanupAll,
    engine,
    languageHint,
    mode,
    startBrowserSpeech,
    startMicMeter,
  ]);

  const resetTranscript = useCallback(() => {
    setFinalTranscript("");
    setInterimTranscript("");
    setElapsedSeconds(0);
    setError(null);
    setNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      isUserStoppedRef.current = true;
      cleanupAll();
      if (wsRef.current) wsRef.current.close();
    };
  }, [cleanupAll]);

  return {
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
  };
}
