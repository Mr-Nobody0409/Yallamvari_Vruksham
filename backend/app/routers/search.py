from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..models import Family, FamilyMember, Member, Relationship
from ..schemas import FamilyOut, MemberBrief, StatsOut

router = APIRouter(prefix="/api", tags=["search"], dependencies=[Depends(current_user)])


@router.get("/stats", response_model=StatsOut)
def stats(db: Session = Depends(get_session)):
    total_families = db.scalar(select(func.count()).select_from(Family)) or 0
    total_members = db.scalar(select(func.count()).select_from(Member)) or 0
    total_relationships = db.scalar(select(func.count()).select_from(Relationship)) or 0
    favorites = list(
        db.scalars(select(Family).where(Family.is_favorite.is_(True)).order_by(Family.name).limit(8))
    )
    recent_members = list(
        db.scalars(select(Member).order_by(Member.created_at.desc(), Member.id.desc()).limit(5))
    )
    recent_families = list(
        db.scalars(select(Family).order_by(Family.created_at.desc(), Family.id.desc()).limit(5))
    )
    return StatsOut(
        total_families=total_families,
        total_members=total_members,
        total_relationships=total_relationships,
        favorites=[FamilyOut.model_validate(f) for f in favorites],
        recent_members=[MemberBrief.model_validate(m) for m in recent_members],
        recent_families=[FamilyOut.model_validate(f) for f in recent_families],
    )


@router.get("/search")
def search(
    q: str = "",
    favorite: bool | None = None,
    limit: int = Query(default=25, le=100),
    db: Session = Depends(get_session),
):
    term = q.strip()
    like = f"%{term}%"
    member_stmt = select(Member).order_by(Member.name).limit(limit)
    family_stmt = select(Family).order_by(Family.name).limit(limit)
    if term:
        member_stmt = member_stmt.where(
            or_(Member.name.ilike(like), Member.surname.ilike(like), Member.village.ilike(like))
        )
        family_stmt = family_stmt.where(
            or_(Family.name.ilike(like), Family.surname.ilike(like), Family.village.ilike(like))
        )
    if favorite is not None:
        family_stmt = family_stmt.where(Family.is_favorite == favorite)
        if favorite:
            member_stmt = member_stmt.join(
                FamilyMember, FamilyMember.member_id == Member.id
            ).join(Family, Family.id == FamilyMember.family_id).where(
                Family.is_favorite.is_(True)
            ).distinct()
    members = list(db.scalars(member_stmt)) if term else []
    families = list(db.scalars(family_stmt))
    return {
        "query": term,
        "members": [MemberBrief.model_validate(m) for m in members],
        "families": [FamilyOut.model_validate(f) for f in families],
    }
