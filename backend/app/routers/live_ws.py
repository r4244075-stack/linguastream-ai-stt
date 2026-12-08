import asyncio
import json
import logging

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.config import get_settings
from app.services.gemini_live import bridge_gemini_live_session

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Live Transcription"])


@router.websocket("/ws/transcribe")
async def websocket_transcribe(
    websocket: WebSocket,
    model: str | None = Query(default=None),
    mode: str = Query(default="smart"),
    language_hint: str = Query(default="multilingual"),
) -> None:
    """
    WebSocket endpoint for real-time multilingual speech-to-text.
    Client sends binary PCM 16kHz mono 16-bit LE chunks, or JSON control messages:
      {"type": "stop"}
    Server emits JSON events:
      {"type": "status", "status": "connecting" | "connected", "model": "..."}
      {"type": "transcript", "is_final": bool, "text": "..."}
      {"type": "error", "message": "..."}
    """
    await websocket.accept()
    settings = get_settings()

    if not settings.gemini_api_key or settings.gemini_api_key == "your_gemini_api_key_here":
        await websocket.send_json({
            "type": "error",
            "message": "GEMINI_API_KEY is not configured on the backend server.",
        })
        await websocket.close(code=1008)
        return

    selected_model = model or settings.gemini_live_model
    audio_queue: asyncio.Queue[bytes | dict | None] = asyncio.Queue()

    async def send_to_client(payload: dict) -> None:
        await websocket.send_json(payload)

    bridge_task = asyncio.create_task(
        bridge_gemini_live_session(
            api_key=settings.gemini_api_key,
            model=selected_model,
            mode=mode,
            language_hint=language_hint,
            audio_queue=audio_queue,
            send_to_client=send_to_client,
        )
    )

    try:
        while True:
            message = await websocket.receive()
            if message["type"] == "websocket.disconnect":
                await audio_queue.put(None)
                break
            if "bytes" in message and message["bytes"] is not None:
                await audio_queue.put(message["bytes"])
            elif "text" in message and message["text"] is not None:
                try:
                    data = json.loads(message["text"])
                except json.JSONDecodeError:
                    continue
                if data.get("type") == "stop":
                    await audio_queue.put({"type": "end_turn"})
                elif data.get("type") == "close":
                    await audio_queue.put(None)
                    break
    except WebSocketDisconnect:
        await audio_queue.put(None)
    except Exception as exc:
        logger.exception("WebSocket transcription error")
        try:
            await websocket.send_json({"type": "error", "message": str(exc)})
        except Exception:
            pass
    finally:
        await audio_queue.put(None)
        if not bridge_task.done():
            bridge_task.cancel()
        else:
            exc = bridge_task.exception()
            if exc and not isinstance(exc, asyncio.CancelledError):
                logger.error("Gemini Live bridge failed: %s", exc)
                try:
                    await websocket.send_json({"type": "error", "message": str(exc)})
                except Exception:
                    pass
