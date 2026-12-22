"""Create tables, the single owner account and any new columns.

Safe to run more than once. The ALTER statements let an existing
database (for example the live PostgreSQL one) get the new columns
without a separate migration tool.
"""

from sqlalchemy import inspect, select, text

from .config import settings
from .db import Base, SessionLocal, engine
from .models import User

COLUMNS: dict[str, list[str]] = {
    "members": [
        "gender VARCHAR(12) NOT NULL DEFAULT ''",
        "is_alive BOOLEAN NOT NULL DEFAULT TRUE",
        "dob DATE",
        "dod DATE",
        "married_from VARCHAR(120) NOT NULL DEFAULT ''",
        "relation_unknown BOOLEAN NOT NULL DEFAULT FALSE",
        "is_adopted BOOLEAN NOT NULL DEFAULT FALSE",
    ],
    "relationships": [
        "is_adopted BOOLEAN NOT NULL DEFAULT FALSE",
        "spouse_order INTEGER NOT NULL DEFAULT 0",
        "co_parent_id INTEGER",
    ],
}


def ensure_schema() -> None:
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        for table, statements in COLUMNS.items():
            if table not in tables:
                continue
            existing = {col["name"] for col in inspector.get_columns(table)}
            for statement in statements:
                column = statement.split()[0]
                if column in existing:
                    continue
                try:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {statement}"))
                except Exception as exc:  # noqa: BLE001 - keep one bad column from blocking startup
                    print(f"Could not add {table}.{column}: {exc}")


def init_db() -> None:
    ensure_schema()
    if not settings.owner_password_hash:
        print("OWNER_PASSWORD_HASH is empty. Set it before you start the app.")
        return
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == settings.owner_username))
        if user is None:
            db.add(
                User(
                    username=settings.owner_username,
                    password_hash=settings.owner_password_hash,
                )
            )
            db.commit()
            print(f"Owner '{settings.owner_username}' created.")
        else:
            user.password_hash = settings.owner_password_hash
            db.commit()
            print(f"Owner '{settings.owner_username}' password synced.")


if __name__ == "__main__":
    init_db()
