"use client";

import React, { useEffect, useRef } from "react";

interface AudioVisualizerCanvasProps {
  audioLevel: number;
  isRecording: boolean;
}

export default function AudioVisualizerCanvas({
  audioLevel,
  isRecording,
}: AudioVisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef<number>(audioLevel);
  const recordingRef = useRef<boolean>(isRecording);

  levelRef.current = audioLevel;
  recordingRef.current = isRecording;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let phase = 0;
    let smoothedLevel = 4;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(80, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const waves = [
      { color: "rgba(99, 102, 241, 0.9)", freq: 0.018, speed: 0.055, ampScale: 1.0, width: 2.5 },
      { color: "rgba(34, 211, 238, 0.75)", freq: 0.025, speed: 0.075, ampScale: 0.72, width: 2.0 },
      { color: "rgba(52, 211, 153, 0.65)", freq: 0.032, speed: 0.04, ampScale: 0.5, width: 1.5 },
    ];

    const render = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const midY = height / 2;

      const targetLevel = recordingRef.current
        ? Math.max(12, levelRef.current)
        : 7;
      smoothedLevel += (targetLevel - smoothedLevel) * 0.16;

      ctx.clearRect(0, 0, width, height);

      // Center baseline glow
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Draw multi-layered harmonic acoustic waves
      waves.forEach((wave, idx) => {
        ctx.beginPath();
        const maxAmp = (height * 0.38) * (smoothedLevel / 100) * wave.ampScale + (recordingRef.current ? 4 : 2.5);

        for (let x = 0; x <= width; x += 3) {
          // Envelope tapers smoothly at left and right edges
          const normX = x / width;
          const envelope = Math.sin(normX * Math.PI);
          const y =
            midY +
            Math.sin(x * wave.freq + phase * (1 + idx * 0.25)) *
              maxAmp *
              envelope *
              Math.cos(x * 0.008 - phase * 0.4);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = wave.color;
        ctx.lineWidth = wave.width;
        ctx.shadowColor = wave.color;
        ctx.shadowBlur = recordingRef.current ? 14 : 6;
        ctx.stroke();
        ctx.shadowBlur = 0;
      });

      phase += recordingRef.current ? 0.09 : 0.035;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-24 w-full rounded-xl bg-slate-950/60 ring-1 ring-white/10"
    />
  );
}
