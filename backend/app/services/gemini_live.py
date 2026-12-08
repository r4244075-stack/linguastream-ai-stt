import asyncio
import json
import logging
from typing import Awaitable, Callable

from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

SUPPORTED_MODELS = {
    "gemini-3.8-live",
    "gemini-3.5-transcribe-live",
}


def build_live_config(model: str, mode: str = "smart", language_hint: str = "multilingual") -> types.LiveConnectConfig:
    """Build a LiveConnectConfig tailored to the chosen Gemini Live model."""
    if model == "gemini-3.5-transcribe-live":
        return types.LiveConnectConfig(
            response_modalities=[types.Modality.TEXT],
            input_audio_transcription=types.AudioTranscriptionConfig(mode=mode),
        )

    # Default: gemini-3.8-live (native audio model with input_audio_transcription enabled)
    return types.LiveConnectConfig(
        response_modalities=[types.Modality.AUDIO],
        input_audio_transcription=types.AudioTranscriptionConfig(),
        system_instruction=types.Content(
            parts=[
                types.Part(
                    text=(
                        "You are a silent real-time multilingual speech-to-text transcriber. "
                        f"Expected language context: {language_hint} (e.g., Hindi, English, Hinglish code-switching). "
                        "Listen silently and do not speak back."
                    )
                )
            ]
        ),
    )


async def bridge_gemini_live_session(
    api_key: str,
    model: str,
    mode: str,
    language_hint: str,
    audio_queue: asyncio.Queue[bytes | dict | None],
    send_to_client: Callable[[dict], Awaitable[None]],
) -> None:
    """
    Open a bidirectional Gemini Live WebSocket session and relay:
    - PCM 16kHz audio chunks from audio_queue -> Gemini Live
    - Interim & final input transcriptions from Gemini Live -> send_to_client
    """
    selected_model = model if model in SUPPORTED_MODELS else "gemini-3.8-live"
    config = build_live_config(selected_model, mode=mode, language_hint=language_hint)
    client = genai.Client(api_key=api_key)

    await send_to_client({
        "type": "status",
        "status": "connecting",
        "model": selected_model,
    })

    async with client.aio.live.connect(model=selected_model, config=config) as session:
        await send_to_client({
            "type": "status",
            "status": "connected",
            "model": selected_model,
        })

        async def forward_audio() -> None:
            while True:
                item = await audio_queue.get()
                if item is None:
                    await session.send_realtime_input(audio_stream_end=True)
                    break
                if isinstance(item, dict) and item.get("type") == "end_turn":
                    await session.send_realtime_input(audio_stream_end=True)
                    continue
                if isinstance(item, (bytes, bytearray)) and len(item) > 0:
                    await session.send_realtime_input(
                        audio=types.Blob(data=bytes(item), mime_type="audio/pcm;rate=16000")
                    )

        async def receive_transcripts() -> None:
            async for response in session.receive():
                content = getattr(response, "server_content", None)
                if not content:
                    continue

                interim = getattr(content, "interim_input_transcription", None)
                if interim and getattr(interim, "text", None):
                    await send_to_client({
                        "type": "transcript",
                        "is_final": False,
                        "text": interim.text,
                    })

                final_input = getattr(content, "input_transcription", None)
                if final_input and getattr(final_input, "text", None):
                    await send_to_client({
                        "type": "transcript",
                        "is_final": True,
                        "text": final_input.text,
                    })

                if getattr(content, "turn_complete", False):
                    await send_to_client({"type": "turn_complete"})

        sender_task = asyncio.create_task(forward_audio())
        receiver_task = asyncio.create_task(receive_transcripts())

        done, pending = await asyncio.wait(
            {sender_task, receiver_task},
            return_when=asyncio.FIRST_EXCEPTION,
        )

        for task in pending:
            task.cancel()
        for task in done:
            exc = task.exception()
            if exc and not isinstance(exc, asyncio.CancelledError):
                raise exc
