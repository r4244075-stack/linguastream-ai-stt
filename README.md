# LinguaStream AI — Real-Time Multilingual Speech-to-Text

Full-stack real-time multilingual (Hindi, English, Hinglish) Speech-to-Text web application built with **FastAPI**, **Next.js (React + TypeScript)**, **PostgreSQL** (with SQLite local fallback), and the **Gemini Live API (`gemini-3.8-live` / `gemini-3.5-transcribe-live`)**.

## Features

- **Real-Time Multilingual Transcription**: Captures 16kHz mono PCM microphone audio in the browser and streams it over WebSocket (`/ws/transcribe`) to the Gemini Live API for low-latency Hindi, English, and Hinglish transcription.
- **Model & Mode Selection**: Switch between `gemini-3.8-live` and `gemini-3.5-transcribe-live` (`smart` punctuation or `verbatim`).
- **Full CRUD Dashboard**:
  - **Create**: Save live sessions or add manual notes.
  - **Read**: Search by title, transcript content, or tags; filter by language.
  - **Update**: Edit title, transcript text, language, and tags.
  - **Delete**: Remove saved records.
- **TTS Playback & Export**: Browser Web Speech API (`hi-IN` / `en-IN`) playback and `.txt` export.

## Architecture

```
Browser (Next.js + WebAudio 16kHz PCM)
   ├── WebSocket (/ws/transcribe) ──► FastAPI ──► Gemini Live API (gemini-3.8-live)
   └── REST API (/api/transcriptions) ──► FastAPI ──► SQLAlchemy ──► PostgreSQL / SQLite
```

## Quick Start (Docker Compose)

1. Set your Gemini API key:
   ```bash
   export GEMINI_API_KEY="your_gemini_api_key"
   ```
2. Run all services (PostgreSQL + FastAPI + Next.js):
   ```bash
   docker compose up --build
   ```
3. Open `http://localhost:3000`.

## Local Development

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY (and optional PostgreSQL DATABASE_URL)
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js)

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Cloud Deployment Guide

- **Backend + PostgreSQL**: Deploy `backend/` to **Render**, **Railway**, or **Fly.io** with a managed PostgreSQL instance (`DATABASE_URL=postgresql+psycopg2://...`) and `GEMINI_API_KEY` set in environment variables.
- **Frontend**: Deploy `frontend/` to **Vercel** (set `NEXT_PUBLIC_API_URL=https://your-backend-domain` and `NEXT_PUBLIC_WS_URL=wss://your-backend-domain`).

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health, active model, and database engine status |
| `POST` | `/api/transcriptions` | Save a new transcription session |
| `GET` | `/api/transcriptions` | List sessions with `search`, `language_hint`, `limit`, and `offset` |
| `GET` | `/api/transcriptions/{id}` | Retrieve a single transcription record |
| `PATCH` | `/api/transcriptions/{id}` | Update title, text, language hint, or tags |
| `DELETE` | `/api/transcriptions/{id}` | Delete a transcription record |
| `WS` | `/ws/transcribe` | Bidirectional 16kHz PCM audio stream to Gemini Live API |
