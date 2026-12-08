from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class TranscriptionBase(BaseModel):
    title: str = Field(default="Untitled Session", min_length=1, max_length=200)
    transcript_text: str = Field(..., min_length=1)
    language_hint: str = Field(default="multilingual", max_length=64)
    model_used: str = Field(default="gemini-3.8-live", max_length=100)
    duration_seconds: float = Field(default=0.0, ge=0.0)
    tags: str = Field(default="", max_length=255)


class TranscriptionCreate(TranscriptionBase):
    pass


class TranscriptionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    transcript_text: str | None = Field(default=None, min_length=1)
    language_hint: str | None = Field(default=None, max_length=64)
    tags: str | None = Field(default=None, max_length=255)


class TranscriptionResponse(TranscriptionBase):
    id: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TranscriptionListResponse(BaseModel):
    items: list[TranscriptionResponse]
    total: int
    limit: int
    offset: int
