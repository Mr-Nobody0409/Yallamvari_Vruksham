from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..graph import bridge_families, shortest_path
from ..models import Family, FamilyMember, Member, Relationship
from ..schemas import (
    FamilyOut,
    MemberBrief,
    PathOut,
    RelationshipIn,
    RelationshipOut,
    SurnameAnalysis,
    SurnameGroup,
    SurnameLink,
)

router = APIRouter(
    prefix="/api/relationships", tags=["relationships"], dependencies=[Depends(current_user)]
)


def _join_families(db: Session, a_id: int, b_id: int) -> None:
    """Put a new person into a family when the other person already has one.

    Only a person with no family yet is added. A member that the owner
    removed from a family stays out, so splitting the tree into sub trees
    is not undone by a later relationship.
    """
    for keeper, fresh in ((a_id, b_id), (b_id, a_id)):
        fresh_families = db.scalars(
            select(FamilyMember.family_id).where(FamilyMember.member_id == fresh)
        ).first()
        if fresh_families:
            continue
        family_ids = set(
            db.scalars(select(FamilyMember.family_id).where(FamilyMember.member_id == keeper))
        )
        for family_id in family_ids:
            db.add(FamilyMember(family_id=family_id, member_id=fresh))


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
    db.flush()
    _join_families(db, payload.member_a_id, payload.member_b_id)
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


@router.get("/surname-analysis", response_model=SurnameAnalysis)
def surname_analysis(
    names: str = Query(description="Comma separated surnames"),
    db: Session = Depends(get_session),
):
    """Split the saved families by the surnames you type, then show bridges."""
    wanted: list[str] = []
    for raw in names.replace(";", ",").replace("\n", ",").split(","):
        clean = raw.strip()
        if clean and clean.lower() not in {w.lower() for w in wanted}:
            wanted.append(clean)
    wanted = wanted[:10]
    if not wanted:
        raise HTTPException(400, "Type at least one surname")

    groups: list[SurnameGroup] = []
    member_sets: list[set[int]] = []
    for surname in wanted:
        members = list(
            db.scalars(
                select(Member)
                .where(func.lower(Member.surname) == surname.lower())
                .order_by(Member.created_at.asc(), Member.id.asc())
            )
        )
        member_ids = {m.id for m in members}
        families = list(
            db.scalars(
                select(Family)
                .where(func.lower(Family.surname) == surname.lower())
                .order_by(Family.name)
            )
        )
        if member_ids:
            linked = db.scalars(
                select(Family)
                .join(FamilyMember, FamilyMember.family_id == Family.id)
                .where(FamilyMember.member_id.in_(member_ids))
                .order_by(Family.name)
            )
            known = {f.id for f in families}
            for family in linked:
                if family.id not in known:
                    families.append(family)
                    known.add(family.id)
        groups.append(
            SurnameGroup(
                surname=surname,
                family_count=len(families),
                member_count=len(members),
                families=[FamilyOut.model_validate(f) for f in families],
                members=[MemberBrief.model_validate(m) for m in members],
            )
        )
        member_sets.append(member_ids)

    links: list[SurnameLink] = []
    for i in range(len(wanted)):
        for j in range(i + 1, len(wanted)):
            a, b = wanted[i], wanted[j]
            if not member_sets[i] or not member_sets[j]:
                links.append(
                    SurnameLink(
                        a=a,
                        b=b,
                        found=False,
                        note="One surname group has no members yet.",
                    )
                )
                continue
            path = bridge_families(db, member_sets[i], member_sets[j])
            links.append(
                SurnameLink(a=a, b=b, found=path.found, hops=path.hops, note=path.note)
            )
    return SurnameAnalysis(groups=groups, links=links)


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
