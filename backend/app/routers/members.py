from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..models import Family, FamilyMember, Member, Relationship
from ..schemas import FamilyOut, MemberBrief, MemberDetail, MemberIn

router = APIRouter(
    prefix="/api/members", tags=["members"], dependencies=[Depends(current_user)]
)


def _get(db: Session, member_id: int) -> Member:
    member = db.get(Member, member_id)
    if not member:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found")
    return member


def _brief(m: Member) -> MemberBrief:
    return MemberBrief.model_validate(m)


@router.get("", response_model=list[MemberBrief])
def list_members(
    q: str | None = None,
    family_id: int | None = None,
    limit: int = 500,
    db: Session = Depends(get_session),
):
    stmt = select(Member).order_by(Member.name).limit(min(limit, 2000))
    if family_id:
        stmt = stmt.join(FamilyMember, FamilyMember.member_id == Member.id).where(
            FamilyMember.family_id == family_id
        )
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(Member.name.ilike(like), Member.surname.ilike(like), Member.village.ilike(like))
        )
    return list(db.scalars(stmt))


@router.post("", response_model=MemberDetail, status_code=201)
def create_member(payload: MemberIn, db: Session = Depends(get_session)):
    member = Member(**payload.model_dump())
    db.add(member)
    db.commit()
    db.refresh(member)
    return get_member(member.id, db)


@router.get("/{member_id}", response_model=MemberDetail)
def get_member(member_id: int, db: Session = Depends(get_session)):
    member = _get(db, member_id)
    out = MemberDetail.model_validate(member)
    out.families = [
        FamilyOut.model_validate(f)
        for f in db.scalars(
            select(Family)
            .join(FamilyMember, FamilyMember.family_id == Family.id)
            .where(FamilyMember.member_id == member_id)
            .order_by(Family.name)
        )
    ]
    parents, children, spouses = [], [], []
    for rel in db.scalars(
        select(Relationship).where(
            or_(Relationship.member_a_id == member_id, Relationship.member_b_id == member_id)
        )
    ):
        other_id = rel.member_b_id if rel.member_a_id == member_id else rel.member_a_id
        other = db.get(Member, other_id)
        if not other:
            continue
        if rel.rel_type == "parent_child":
            if rel.member_b_id == member_id:
                parents.append(other)
            else:
                children.append(other)
        else:
            spouses.append(other)
    out.parents = [_brief(m) for m in parents]
    out.children = [_brief(m) for m in children]
    out.spouses = [_brief(m) for m in spouses]
    return out


@router.patch("/{member_id}", response_model=MemberDetail)
def update_member(member_id: int, payload: MemberIn, db: Session = Depends(get_session)):
    member = _get(db, member_id)
    for key, value in payload.model_dump().items():
        setattr(member, key, value)
    db.commit()
    return get_member(member_id, db)


@router.delete("/{member_id}", status_code=204)
def delete_member(member_id: int, db: Session = Depends(get_session)):
    member = _get(db, member_id)
    for family in db.scalars(select(Family).where(Family.root_member_id == member_id)):
        family.root_member_id = None
    db.delete(member)
    db.commit()
