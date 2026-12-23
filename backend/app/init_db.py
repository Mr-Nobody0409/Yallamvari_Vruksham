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
        "married_to VARCHAR(120) NOT NULL DEFAULT ''",
        "birth_order INTEGER NOT NULL DEFAULT 0",
        "generation_override INTEGER",
        "relation_unknown BOOLEAN NOT NULL DEFAULT FALSE",
        "is_adopted BOOLEAN NOT NULL DEFAULT FALSE",
        "x_offset INTEGER NOT NULL DEFAULT 0",
        "y_offset INTEGER NOT NULL DEFAULT 0",
    ],
    "relationships": [
        "is_adopted BOOLEAN NOT NULL DEFAULT FALSE",
        "spouse_order INTEGER NOT NULL DEFAULT 0",
        "co_parent_id INTEGER",
        "label VARCHAR(80) NOT NULL DEFAULT ''",
        "is_verified BOOLEAN NOT NULL DEFAULT TRUE",
        "is_divorced BOOLEAN NOT NULL DEFAULT FALSE",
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


def link_connected_members() -> None:
    """Repair family membership for people already joined by relationships.

    Older data can hold members that are connected in the tree but not in
    the family list. This adds the missing links once and is safe to run again.
    """
    from collections import deque

    from .models import FamilyMember, Relationship

    with SessionLocal() as db:
        rels = list(db.query(Relationship.member_a_id, Relationship.member_b_id))
        if not rels:
            return
        neighbours: dict[int, list[int]] = {}
        for a_id, b_id in rels:
            neighbours.setdefault(a_id, []).append(b_id)
            neighbours.setdefault(b_id, []).append(a_id)
        links = list(db.query(FamilyMember.family_id, FamilyMember.member_id))
        by_family: dict[int, list[int]] = {}
        for family_id, member_id in links:
            by_family.setdefault(family_id, []).append(member_id)
        added = 0
        for family_id, members in by_family.items():
            seen = set(members)
            queue = deque(members)
            while queue:
                current = queue.popleft()
                for other in neighbours.get(current, []):
                    if other not in seen:
                        seen.add(other)
                        queue.append(other)
            for member_id in seen:
                if not db.get(FamilyMember, (family_id, member_id)):
                    db.add(FamilyMember(family_id=family_id, member_id=member_id))
                    added += 1
        if added:
            db.commit()
            print(f"Linked {added} connected members into their families.")


def init_db() -> None:
    ensure_schema()
    link_connected_members()
    if settings.jwt_secret == "change-me-in-env":
        print("WARNING: JWT_SECRET is still the default value. Set a long random value.")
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
