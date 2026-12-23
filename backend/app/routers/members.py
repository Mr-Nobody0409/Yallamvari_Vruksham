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


def _brief(
    m: Member, generation: int = 0, sibling_count: int = 0, marital: str = "single"
) -> MemberBrief:
    out = MemberBrief.model_validate(m)
    out.generation = generation
    out.sibling_count = sibling_count
    out.marital_status = marital
    return out


def _marital_map(members: dict[int, Member], rels: list[Relationship]) -> dict[int, str]:
    """Single, married, divorced or widowed for each member."""
    state: dict[int, str] = {}
    for rel in rels:
        if rel.rel_type != "spouse":
            continue
        for mid in (rel.member_a_id, rel.member_b_id):
            if mid not in members:
                continue
            if rel.is_divorced:
                if state.get(mid) != "married":
                    state[mid] = "divorced"
            else:
                state[mid] = "married"
    for mid, value in list(state.items()):
        member = members.get(mid)
        if value != "married" and member is not None and not member.is_alive:
            state[mid] = "widowed"
    return state


def _family_data(
    db: Session,
) -> tuple[dict[int, int], dict[int, int], dict[int, str]]:
    """Return generation, sibling count and marital state for every member."""
    rels = list(db.scalars(select(Relationship)))
    parents: dict[int, list[int]] = {}
    for rel in rels:
        if rel.rel_type == "parent_child":
            parents.setdefault(rel.member_b_id, []).append(rel.member_a_id)

    generation: dict[int, int] = {}

    def resolve(mid: int, stack: set[int]) -> int:
        if mid in generation:
            return generation[mid]
        if mid in stack:
            return 0
        stack.add(mid)
        ps = parents.get(mid, [])
        gen = 0 if not ps else max(resolve(p, stack) for p in ps) + 1
        stack.discard(mid)
        generation[mid] = gen
        return gen

    member_ids = {m.id for m in db.scalars(select(Member))}
    for mid in member_ids:
        resolve(mid, set())
    child_edges = [(rel.member_a_id, rel.member_b_id) for rel in rels if rel.rel_type == "parent_child"]
    # Spouses share a row and a child sits one row below each parent. Run both
    # rules until stable so a late-added spouse cannot leave a child on the
    # mother's row.
    for _ in range(len(member_ids) + 3):
        changed = False
        for rel in rels:
            if rel.rel_type != "spouse":
                continue
            ga = generation.get(rel.member_a_id, 0)
            gb = generation.get(rel.member_b_id, 0)
            if ga != gb:
                generation[rel.member_a_id] = generation[rel.member_b_id] = max(ga, gb)
                changed = True
        for parent_id, child_id in child_edges:
            want = generation.get(parent_id, 0) + 1
            if generation.get(child_id, 0) < want:
                generation[child_id] = want
                changed = True
        if not changed:
            break

    sibling_count: dict[int, int] = {}
    for child, ps in parents.items():
        siblings: set[int] = set()
        for parent in ps:
            siblings.update(
                rel.member_b_id
                for rel in rels
                if rel.rel_type == "parent_child" and rel.member_a_id == parent
            )
        siblings.discard(child)
        sibling_count[child] = len(siblings)
    all_members = {m.id: m for m in db.scalars(select(Member))}
    # A manual generation in the tree page wins over the computed one.
    for member in all_members.values():
        if member.generation_override is not None:
            generation[member.id] = member.generation_override
    return generation, sibling_count, _marital_map(all_members, rels)


@router.get("", response_model=list[MemberBrief])
def list_members(
    q: str | None = None,
    family_id: int | None = None,
    gender: str | None = None,
    surname: str | None = None,
    generation: int | None = None,
    siblings_only: bool = False,
    marital: str | None = None,
    vital: str | None = None,
    limit: int = 2000,
    db: Session = Depends(get_session),
):
    stmt = select(Member).order_by(Member.created_at.asc(), Member.id.asc()).limit(max(1, min(limit, 5000)))
    if family_id:
        stmt = stmt.join(FamilyMember, FamilyMember.member_id == Member.id).where(
            FamilyMember.family_id == family_id
        )
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(Member.name.ilike(like), Member.surname.ilike(like), Member.village.ilike(like))
        )
    if gender:
        stmt = stmt.where(Member.gender == gender)
    if surname:
        stmt = stmt.where(Member.surname.ilike(surname.strip()))
    gens, sibling_count, marital_map = _family_data(db)
    out = [
        _brief(
            m, gens.get(m.id, 0), sibling_count.get(m.id, 0), marital_map.get(m.id, "single")
        )
        for m in db.scalars(stmt)
    ]
    if generation is not None:
        out = [m for m in out if m.generation == generation]
    if siblings_only:
        out = [m for m in out if m.sibling_count > 0]
    if marital:
        wanted = marital.strip().lower()
        if wanted == "with_spouse":
            out = [m for m in out if m.marital_status in ("married", "divorced", "widowed")]
        elif wanted:
            out = [m for m in out if m.marital_status == wanted]
    if vital == "alive":
        out = [m for m in out if m.is_alive]
    elif vital == "deceased":
        out = [m for m in out if not m.is_alive]
    return out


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
    gens, sibling_count, marital_map = _family_data(db)
    out = MemberDetail.model_validate(member)
    out.generation = gens.get(member_id, 0)
    out.sibling_count = sibling_count.get(member_id, 0)
    out.marital_status = marital_map.get(member_id, "single")
    out.families = [
        FamilyOut.model_validate(f)
        for f in db.scalars(
            select(Family)
            .join(FamilyMember, FamilyMember.family_id == Family.id)
            .where(FamilyMember.member_id == member_id)
            .order_by(Family.name)
        )
    ]
    parents, children, spouse_rows = [], [], []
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
            spouse_rows.append((rel.spouse_order or 0, other))
    parent_ids = [m.id for m in parents]
    sibling_ids: list[int] = []
    if parent_ids:
        for rel in db.scalars(
            select(Relationship).where(
                Relationship.rel_type == "parent_child",
                Relationship.member_a_id.in_(parent_ids),
            )
        ):
            if rel.member_b_id != member_id and rel.member_b_id not in sibling_ids:
                sibling_ids.append(rel.member_b_id)
    siblings = [m for m in (db.get(Member, sid) for sid in sibling_ids) if m]

    def person_key(m: Member) -> tuple:
        return (m.birth_order or 0, m.dob or m.created_at.date(), m.id)

    def brief(m: Member) -> MemberBrief:
        return _brief(m, gens.get(m.id, 0), sibling_count.get(m.id, 0), marital_map.get(m.id, "single"))

    out.parents = [brief(m) for m in sorted(parents, key=person_key)]
    out.children = [brief(m) for m in sorted(children, key=person_key)]
    out.siblings = [brief(m) for m in sorted(siblings, key=person_key)]
    out.spouses = [
        brief(m)
        for _, m in sorted(spouse_rows, key=lambda row: (row[0], row[1].id))
    ]
    return out


@router.post("/{member_id}/confirm", response_model=MemberDetail)
def confirm_relations(member_id: int, db: Session = Depends(get_session)):
    """Clear the flag that says a relation is still unknown."""
    member = _get(db, member_id)
    member.relation_unknown = False
    db.commit()
    return get_member(member_id, db)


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
    # Keep the children where they are. Removing a parent removes its links,
    # so without a saved row the child and its whole subtree would jump up.
    gens, _, _ = _family_data(db)
    child_ids = list(
        db.scalars(
            select(Relationship.member_b_id).where(
                Relationship.rel_type == "parent_child",
                Relationship.member_a_id == member_id,
            )
        )
    )
    for child_id in child_ids:
        child = db.get(Member, child_id)
        if child is None:
            continue
        other_parent = db.scalar(
            select(Relationship.id).where(
                Relationship.rel_type == "parent_child",
                Relationship.member_b_id == child_id,
                Relationship.member_a_id != member_id,
            )
        )
        if other_parent is None and child.generation_override is None:
            child.generation_override = gens.get(child_id, 0)
    for family in db.scalars(select(Family).where(Family.root_member_id == member_id)):
        family.root_member_id = None
    # Some databases run without foreign key checks, so clear the rows that
    # point at this member before the member row goes away.
    for link in db.scalars(select(FamilyMember).where(FamilyMember.member_id == member_id)):
        db.delete(link)
    for rel in db.scalars(
        select(Relationship).where(
            or_(Relationship.member_a_id == member_id, Relationship.member_b_id == member_id)
        )
    ):
        db.delete(rel)
    for rel in db.scalars(select(Relationship).where(Relationship.co_parent_id == member_id)):
        rel.co_parent_id = None
    db.delete(member)
    db.commit()
