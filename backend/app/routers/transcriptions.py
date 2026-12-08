from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Transcription
from app.schemas import (
    TranscriptionCreate,
    TranscriptionListResponse,
    TranscriptionResponse,
    TranscriptionUpdate,
)

router = APIRouter(prefix="/api/transcriptions", tags=["Transcriptions"])


@router.post(
    "",
    response_model=TranscriptionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_transcription(
    payload: TranscriptionCreate,
    db: Session = Depends(get_db),
) -> Transcription:
    """Create and persist a new transcription record."""
    record = Transcription(
        title=payload.title.strip(),
        transcript_text=payload.transcript_text.strip(),
        language_hint=payload.language_hint.strip() or "multilingual",
        model_used=payload.model_used.strip() or "gemini-3.8-live",
        duration_seconds=payload.duration_seconds,
        tags=payload.tags.strip(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("", response_model=TranscriptionListResponse)
def list_transcriptions(
    search: str | None = Query(default=None, description="Search in title, transcript, or tags"),
    language_hint: str | None = Query(default=None, description="Filter by language hint"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> TranscriptionListResponse:
    """List saved transcriptions with optional search, language filter, and pagination."""
    query = db.query(Transcription)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Transcription.title.ilike(pattern),
                Transcription.transcript_text.ilike(pattern),
                Transcription.tags.ilike(pattern),
            )
        )

    if language_hint and language_hint.strip() and language_hint != "all":
        query = query.filter(Transcription.language_hint == language_hint.strip())

    total = query.with_entities(func.count(Transcription.id)).scalar() or 0
    items = (
        query.order_by(Transcription.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return TranscriptionListResponse(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{transcription_id}", response_model=TranscriptionResponse)
def get_transcription(
    transcription_id: str,
    db: Session = Depends(get_db),
) -> Transcription:
    """Retrieve a single transcription by ID."""
    record = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription not found",
        )
    return record


@router.patch("/{transcription_id}", response_model=TranscriptionResponse)
def update_transcription(
    transcription_id: str,
    payload: TranscriptionUpdate,
    db: Session = Depends(get_db),
) -> Transcription:
    """Update fields of an existing transcription."""
    record = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription not found",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(record, field, value)

    db.commit()
    db.refresh(record)
    return record


@router.delete("/{transcription_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transcription(
    transcription_id: str,
    db: Session = Depends(get_db),
) -> None:
    """Delete a transcription by ID."""
    record = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcription not found",
        )
    db.delete(record)
    db.commit()
