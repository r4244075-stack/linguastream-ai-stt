import os
from contextlib import asynccontextmanager

import certifi

# Ensure Windows Python SSL trusts certifi's CA bundle for outbound WSS/HTTPS to Gemini API
os.environ.setdefault("SSL_CERT_FILE", certifi.where())
os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, engine
from app.routers import live_ws, stats, transcriptions

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize relational database tables on startup."""
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Real-time multilingual Speech-to-Text service powered by Gemini Live API with PostgreSQL/SQLite persistence.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transcriptions.router)
app.include_router(live_ws.router)
app.include_router(stats.router)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "model": settings.gemini_live_model,
        "database": "postgresql" if "postgresql" in settings.database_url else "sqlite",
    }
