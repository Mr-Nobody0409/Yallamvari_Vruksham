from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..models import Family, FamilyMember, Member
from ..schemas import FamilyDetail, FamilyIn, FamilyOut, MemberBrief, MemberIn

router = APIRouter(
    prefix="/api/families", tags=["families"], dependencies=[Depends(current_user)]
)


def _detail(db: Session, family: Family) -> FamilyDetail:
    members = list(
        db.scalars(
            select(Member)
            .join(FamilyMember, FamilyMember.member_id == Member.id)
            .where(FamilyMember.family_id == family.id)
            .order_by(Member.created_at.asc(), Member.id.asc())
        )
    )
    out = FamilyDetail.model_validate(family)
    out.members = [MemberBrief.model_validate(m) for m in members]
    out.member_count = len(members)
    return out


def _get(db: Session, family_id: int) -> Family:
    family = db.get(Family, family_id)
    if not family:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Family not found")
    return family


@router.get("", response_model=list[FamilyOut])
def list_families(
    q: str | None = None,
    favorite: bool | None = None,
    db: Session = Depends(get_session),
):
    stmt = select(Family).order_by(Family.is_favorite.desc(), Family.name)
    if favorite is not None:
        stmt = stmt.where(Family.is_favorite == favorite)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(Family.name.ilike(like), Family.surname.ilike(like), Family.village.ilike(like))
        )
    return list(db.scalars(stmt))


@router.post("", response_model=FamilyDetail, status_code=201)
def create_family(payload: FamilyIn, db: Session = Depends(get_session)):
    if payload.root_member_id and not db.get(Member, payload.root_member_id):
        raise HTTPException(400, "Root member does not exist")
    family = Family(**payload.model_dump())
    db.add(family)
    db.flush()
    if family.root_member_id:
        db.add(FamilyMember(family_id=family.id, member_id=family.root_member_id))
    db.commit()
    db.refresh(family)
    return _detail(db, family)


@router.get("/{family_id}", response_model=FamilyDetail)
def get_family(family_id: int, db: Session = Depends(get_session)):
    return _detail(db, _get(db, family_id))


@router.patch("/{family_id}", response_model=FamilyDetail)
def update_family(family_id: int, payload: FamilyIn, db: Session = Depends(get_session)):
    family = _get(db, family_id)
    data = payload.model_dump()
    if data["root_member_id"] and not db.get(Member, data["root_member_id"]):
        raise HTTPException(400, "Root member does not exist")
    for key, value in data.items():
        if key != "root_member_id":
            setattr(family, key, value)
    family.root_member_id = data["root_member_id"]
    if family.root_member_id:
        exists = db.get(FamilyMember, (family.id, family.root_member_id))
        if not exists:
            db.add(FamilyMember(family_id=family.id, member_id=family.root_member_id))
    db.commit()
    db.refresh(family)
    return _detail(db, family)


@router.delete("/{family_id}", status_code=204)
def delete_family(family_id: int, db: Session = Depends(get_session)):
    db.delete(_get(db, family_id))
    db.commit()


@router.post("/{family_id}/favorite", response_model=FamilyDetail)
def toggle_favorite(family_id: int, db: Session = Depends(get_session)):
    family = _get(db, family_id)
    family.is_favorite = not family.is_favorite
    db.commit()
    db.refresh(family)
    return _detail(db, family)


@router.post("/{family_id}/members", response_model=FamilyDetail)
def add_member(
    family_id: int, payload: MemberIn | None = None, member_id: int = Query(default=0),
    db: Session = Depends(get_session),
):
    family = _get(db, family_id)
    if member_id:
        member = db.get(Member, member_id)
        if not member:
            raise HTTPException(404, "Member not found")
    elif payload:
        member = Member(**payload.model_dump())
        db.add(member)
        db.flush()
    else:
        raise HTTPException(400, "Send member_id or a member payload")
    if not db.get(FamilyMember, (family.id, member.id)):
        db.add(FamilyMember(family_id=family.id, member_id=member.id))
    db.commit()
    db.refresh(family)
    return _detail(db, family)


@router.delete("/{family_id}/members/{member_id}", response_model=FamilyDetail)
def remove_member(family_id: int, member_id: int, db: Session = Depends(get_session)):
    family = _get(db, family_id)
    link = db.get(FamilyMember, (family_id, member_id))
    if not link:
        raise HTTPException(404, "Member is not in this family")
    db.delete(link)
    if family.root_member_id == member_id:
        family.root_member_id = None
    db.commit()
    db.refresh(family)
    return _detail(db, family)


@router.get("/{family_id}/count", response_model=int)
def member_count(family_id: int, db: Session = Depends(get_session)):
    return int(
        db.scalar(
            select(func.count())
            .select_from(FamilyMember)
            .where(FamilyMember.family_id == family_id)
        )
        or 0
    )
