import os
import tempfile
import unittest

from fastapi import HTTPException

# Configure isolated temporary SQLite DB before importing app modules
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import health_check  # noqa: E402
from app.routers.transcriptions import (  # noqa: E402
    create_transcription,
    delete_transcription,
    get_transcription,
    list_transcriptions,
    update_transcription,
)
from app.schemas import TranscriptionCreate, TranscriptionUpdate  # noqa: E402


class TestTranscriptionsCRUD(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        Base.metadata.create_all(bind=engine)

    @classmethod
    def tearDownClass(cls) -> None:
        engine.dispose()
        if os.path.exists(_tmp_db.name):
            os.remove(_tmp_db.name)

    def test_health_check(self) -> None:
        result = health_check()
        self.assertEqual(result["status"], "ok")

    def test_full_crud_lifecycle(self) -> None:
        db = SessionLocal()
        try:
            # 1. Create
            created = create_transcription(
                TranscriptionCreate(
                    title="Hinglish Demo",
                    transcript_text="Hello, आज का demo start करते हैं",
                    language_hint="multilingual",
                    model_used="gemini-3.8-live",
                    duration_seconds=12.5,
                    tags="demo,hindi",
                ),
                db=db,
            )
            item_id = created.id
            self.assertEqual(created.title, "Hinglish Demo")

            # 2. List + search
            listed = list_transcriptions(
                search="Hinglish",
                language_hint=None,
                limit=50,
                offset=0,
                db=db,
            )
            self.assertGreaterEqual(listed.total, 1)

            # 3. Get single
            fetched = get_transcription(item_id, db=db)
            self.assertEqual(fetched.id, item_id)

            # 4. Update
            updated = update_transcription(
                item_id,
                TranscriptionUpdate(title="Updated Hinglish Demo"),
                db=db,
            )
            self.assertEqual(updated.title, "Updated Hinglish Demo")

            # 5. Delete
            delete_transcription(item_id, db=db)

            # 6. Verify 404 after delete
            with self.assertRaises(HTTPException) as ctx:
                get_transcription(item_id, db=db)
            self.assertEqual(ctx.exception.status_code, 404)
        finally:
            db.close()


if __name__ == "__main__":
    unittest.main()
