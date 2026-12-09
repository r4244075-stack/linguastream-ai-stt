from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Transcription

router = APIRouter(prefix="/api/stats", tags=["Analytics"])


@router.get("")
def get_transcription_stats(db: Session = Depends(get_db)) -> dict:
    """Return aggregate analytics across saved transcriptions."""
    total_sessions = db.query(func.count(Transcription.id)).scalar() or 0
    total_duration = db.query(func.coalesce(func.sum(Transcription.duration_seconds), 0.0)).scalar() or 0.0

    by_language_rows = (
        db.query(Transcription.language_hint, func.count(Transcription.id))
        .group_by(Transcription.language_hint)
        .all()
    )
    by_model_rows = (
        db.query(Transcription.model_used, func.count(Transcription.id))
        .group_by(Transcription.model_used)
        .all()
    )

    return {
        "total_sessions": total_sessions,
        "total_duration_seconds": round(float(total_duration), 2),
        "by_language": {lang: count for lang, count in by_language_rows},
        "by_model": {model: count for model, count in by_model_rows},
    }
