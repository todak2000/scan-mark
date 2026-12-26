"""Backfill search_keywords for all existing documents.

Run once after deploying the server-side pagination changes to populate the
``search_keywords`` array on every student, lecturer, course, and
attendance_session document.

Usage (from the backend directory):
    python -m scripts.backfill_search_keywords
"""

import sys
from pathlib import Path

# Ensure the backend package is importable when running as a script.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.firebase_admin import get_db  # noqa: E402
from app.services.search_utils import generate_search_keywords  # noqa: E402


def _backfill_collection(
    db,
    collection: str,
    keyword_fields: list[str],
    *,
    label: str | None = None,
) -> int:
    label = label or collection
    docs = db.collection(collection).get()
    updated = 0
    for doc in docs:
        if not doc.exists:
            continue
        data = doc.to_dict() or {}
        values = [str(data.get(f, "")) for f in keyword_fields]
        keywords = generate_search_keywords(*values)
        if data.get("search_keywords") != keywords:
            doc.reference.update({"search_keywords": keywords})
            updated += 1
    print(f"  {label}: {updated} document(s) updated out of {len(docs)} total.")
    return updated


def main() -> None:
    db = get_db()
    print("Backfilling search_keywords ...")

    _backfill_collection(db, "students", ["full_name", "email", "matric_number"])
    _backfill_collection(db, "lecturers", ["full_name", "email", "staff_number"])
    _backfill_collection(db, "courses", ["course_code", "course_title"])
    _backfill_collection(
        db,
        "attendance_sessions",
        ["title"],
        label="sessions",
    )

    print("Done.")


if __name__ == "__main__":
    main()
