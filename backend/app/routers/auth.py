import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_session
from ..deps import current_user
from ..models import User
from ..schemas import LoginIn, TokenOut
from ..security import create_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Slow down password guessing. A single owner never needs ten tries in five
# minutes, so this cannot hurt normal use.
FAIL_WINDOW_SECONDS = 300
MAX_FAILS = 10
_fails: dict[str, deque[float]] = defaultdict(deque)


def _recent_fails(key: str) -> deque[float]:
    now = time.monotonic()
    q = _fails[key]
    while q and now - q[0] > FAIL_WINDOW_SECONDS:
        q.popleft()
    return q


def _client_key(request: Request) -> str:
    """Use the real visitor IP when a proxy such as Render adds the header."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    return request.client.host if request.client else "unknown"


@router.post("/login", response_model=TokenOut)
def login(
    payload: LoginIn,
    response: Response,
    request: Request,
    db: Session = Depends(get_session),
):
    key = _client_key(request)
    fails = _recent_fails(key)
    if len(fails) >= MAX_FAILS:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many sign-in attempts. Wait five minutes and try again.",
        )
    user = db.scalar(select(User).where(User.username == payload.username))
    if not user or not verify_password(payload.password, user.password_hash):
        fails.append(time.monotonic())
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong username or password")
    _fails.pop(key, None)
    token = create_token(user.username)
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )
    return TokenOut(access_token=token)


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(settings.cookie_name, path="/")
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(current_user)):
    return {"username": user.username}
