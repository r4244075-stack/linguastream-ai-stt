import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Transcription(Base):
    """Relational database model for storing real-time speech transcriptions."""

    __tablename__ = "transcriptions"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False, default="Untitled Session")
    transcript_text: Mapped[str] = mapped_column(Text, nullable=False)
    language_hint: Mapped[str] = mapped_column(String(64), nullable=False, default="multilingual")
    model_used: Mapped[str] = mapped_column(String(100), nullable=False, default="gemini-3.8-live")
    duration_seconds: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    tags: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )
