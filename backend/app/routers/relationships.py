from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..graph import bridge_families, shortest_path
from ..models import Family, FamilyMember, Member, Relationship
from ..schemas import PathOut, RelationshipIn, RelationshipOut

router = APIRouter(
    prefix="/api/relationships", tags=["relationships"], dependencies=[Depends(current_user)]
)


@router.get("", response_model=list[RelationshipOut])
def list_relationships(
    member_id: int | None = None, db: Session = Depends(get_session)
):
    stmt = select(Relationship).order_by(Relationship.id.desc())
    if member_id:
        stmt = stmt.where(
            or_(Relationship.member_a_id == member_id, Relationship.member_b_id == member_id)
        )
    return list(db.scalars(stmt))


@router.post("", response_model=RelationshipOut, status_code=201)
def create_relationship(payload: RelationshipIn, db: Session = Depends(get_session)):
    for mid in (payload.member_a_id, payload.member_b_id):
        if not db.get(Member, mid):
            raise HTTPException(400, f"Member {mid} does not exist")
    existing = db.scalar(
        select(Relationship).where(
            Relationship.rel_type == payload.rel_type,
            or_(
                (Relationship.member_a_id == payload.member_a_id)
                & (Relationship.member_b_id == payload.member_b_id),
                (Relationship.member_a_id == payload.member_b_id)
                & (Relationship.member_b_id == payload.member_a_id),
            ),
        )
    )
    if existing:
        raise HTTPException(409, "This relationship already exists")
    rel = Relationship(**payload.model_dump())
    db.add(rel)
    db.commit()
    db.refresh(rel)
    return rel


@router.delete("/{rel_id}", status_code=204)
def delete_relationship(rel_id: int, db: Session = Depends(get_session)):
    rel = db.get(Relationship, rel_id)
    if not rel:
        raise HTTPException(404, "Relationship not found")
    db.delete(rel)
    db.commit()


@router.get("/path", response_model=PathOut)
def find_path(
    from_id: int = Query(alias="from"), to_id: int = Query(alias="to"), db: Session = Depends(get_session)
):
    for mid in (from_id, to_id):
        if not db.get(Member, mid):
            raise HTTPException(404, f"Member {mid} not found")
    return shortest_path(db, from_id, to_id)


@router.get("/connections", response_model=PathOut)
def family_connection(
    family_a: int, family_b: int, db: Session = Depends(get_session)
):
    if family_a == family_b:
        raise HTTPException(400, "Pick two different families")
    families = [db.get(Family, family_a), db.get(Family, family_b)]
    if not all(families):
        raise HTTPException(404, "Family not found")
    start = set(
        db.scalars(select(FamilyMember.member_id).where(FamilyMember.family_id == family_a))
    )
    goal = set(
        db.scalars(select(FamilyMember.member_id).where(FamilyMember.family_id == family_b))
    )
    if not start or not goal:
        return PathOut(found=False, note="One family has no members yet.")
    return bridge_families(db, start, goal)
