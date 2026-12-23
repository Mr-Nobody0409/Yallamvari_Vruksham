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
    RelationshipUpdate,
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


def _parents_of(db: Session, member_id: int) -> set[int]:
    return set(
        db.scalars(
            select(Relationship.member_a_id).where(
                Relationship.rel_type == "parent_child",
                Relationship.member_b_id == member_id,
            )
        )
    )


def _ancestors_of(db: Session, member_id: int) -> set[int]:
    """Every parent, grandparent and so on above this person."""
    seen: set[int] = set()
    stack = list(_parents_of(db, member_id))
    while stack:
        current = stack.pop()
        if current in seen:
            continue
        seen.add(current)
        stack.extend(_parents_of(db, current))
    return seen


def _siblings_of(db: Session, member_id: int) -> set[int]:
    parents = _parents_of(db, member_id)
    if not parents:
        return set()
    siblings: set[int] = set()
    for parent in parents:
        siblings.update(
            db.scalars(
                select(Relationship.member_b_id).where(
                    Relationship.rel_type == "parent_child",
                    Relationship.member_a_id == parent,
                )
            )
        )
    siblings.discard(member_id)
    return siblings


def _has_spouse_edge(db: Session, a: int, b: int) -> bool:
    return db.scalar(
        select(Relationship.id).where(
            Relationship.rel_type == "spouse",
            or_(
                (Relationship.member_a_id == a) & (Relationship.member_b_id == b),
                (Relationship.member_a_id == b) & (Relationship.member_b_id == a),
            ),
        )
    ) is not None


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

    if payload.rel_type == "parent_child":
        if payload.member_b_id in _ancestors_of(db, payload.member_a_id):
            raise HTTPException(400, "This link would make a person their own ancestor")
        if _has_spouse_edge(db, payload.member_a_id, payload.member_b_id):
            raise HTTPException(400, "A parent and a child cannot also be spouses")
        if payload.co_parent_id is not None:
            if payload.co_parent_id in (payload.member_a_id, payload.member_b_id):
                raise HTTPException(400, "The other parent must be a different member")
            if not db.get(Member, payload.co_parent_id):
                raise HTTPException(400, "The other parent does not exist")
    else:
        if (
            payload.member_b_id in _ancestors_of(db, payload.member_a_id)
            or payload.member_a_id in _ancestors_of(db, payload.member_b_id)
        ):
            raise HTTPException(400, "A person cannot marry an ancestor or a descendant")
        if payload.member_b_id in _siblings_of(db, payload.member_a_id):
            raise HTTPException(400, "Siblings cannot be spouses")
        payload = payload.model_copy(
            update={"co_parent_id": None, "spouse_order": max(0, payload.spouse_order)}
        )

    values = payload.model_dump(exclude={"link_co_parent"})
    rel = Relationship(**values)
    db.add(rel)
    db.flush()
    _join_families(db, payload.member_a_id, payload.member_b_id)
    # The owner can add both parents in one step, so a child gets a full lineage.
    other_parent = payload.co_parent_id
    if (
        payload.rel_type == "parent_child"
        and payload.link_co_parent
        and other_parent is not None
        and not db.scalar(
            select(Relationship.id).where(
                Relationship.rel_type == "parent_child",
                Relationship.member_a_id == other_parent,
                Relationship.member_b_id == payload.member_b_id,
            )
        )
    ):
        db.add(
            Relationship(
                rel_type="parent_child",
                member_a_id=other_parent,
                member_b_id=payload.member_b_id,
                is_adopted=payload.is_adopted,
                co_parent_id=payload.member_a_id,
                is_verified=payload.is_verified,
            )
        )
        _join_families(db, other_parent, payload.member_b_id)
    db.commit()
    db.refresh(rel)
    return rel


@router.patch("/{rel_id}", response_model=RelationshipOut)
def update_relationship(
    rel_id: int, payload: RelationshipUpdate, db: Session = Depends(get_session)
):
    """Change the owner label, the verified mark or the divorce mark."""
    rel = db.get(Relationship, rel_id)
    if not rel:
        raise HTTPException(404, "Relationship not found")
    data = payload.model_dump(exclude_none=True)
    for key, value in data.items():
        setattr(rel, key, value)
    if rel.label:
        rel.label = rel.label.strip()[:80]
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
