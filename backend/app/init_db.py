"""Create tables and the single owner account. Safe to run more than once."""

from sqlalchemy import select

from .config import settings
from .db import Base, SessionLocal, engine
from .models import User


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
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
