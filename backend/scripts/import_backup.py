"""Load a JSON backup into the database named by DATABASE_URL.

Usage: python scripts/import_backup.py path/to/backup.json

It uses the same validation and import code as the web upload, so a bad
file stops before any row is removed.
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import func, select  # noqa: E402

from app.db import SessionLocal  # noqa: E402
from app.init_db import ensure_schema  # noqa: E402
from app.models import Family, FamilyMember, Member, Relationship  # noqa: E402
from app.routers.backup import _validate_backup, apply_import  # noqa: E402


def count(db, model) -> int:
    return db.scalar(select(func.count()).select_from(model)) or 0


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: import_backup.py path/to/backup.json")
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ensure_schema()
    with SessionLocal() as db:
        print("before: members =", count(db, Member))
        _validate_backup(data)
        result = apply_import(db, data, "replace")
        print("import:", result.model_dump())
        print("families:", count(db, Family))
        print("members:", count(db, Member))
        print("links:", count(db, FamilyMember))
        print("relationships:", count(db, Relationship))


if __name__ == "__main__":
    main()
