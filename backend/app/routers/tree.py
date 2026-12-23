from collections import deque
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..models import Family, FamilyMember, Member, Relationship
from ..schemas import FamilyOut, TreeEdge, TreeOut, TreeNode

router = APIRouter(prefix="/api/tree", tags=["tree"], dependencies=[Depends(current_user)])


def _generation_map(member_ids: set[int], rels: list[Relationship]) -> dict[int, int]:
    parents: dict[int, list[int]] = {mid: [] for mid in member_ids}
    for rel in rels:
        if rel.rel_type == "parent_child" and rel.member_b_id in member_ids:
            parents.setdefault(rel.member_b_id, []).append(rel.member_a_id)

    generation: dict[int, int] = {}

    def resolve(mid: int, stack: set[int]) -> int:
        if mid in generation:
            return generation[mid]
        if mid in stack:
            return 0
        stack.add(mid)
        ps = [p for p in parents.get(mid, []) if p in member_ids]
        gen = 0 if not ps else max(resolve(p, stack) for p in ps) + 1
        stack.discard(mid)
        generation[mid] = gen
        return gen

    for mid in member_ids:
        resolve(mid, set())

    child_edges = [
        (rel.member_a_id, rel.member_b_id)
        for rel in rels
        if rel.rel_type == "parent_child"
    ]

    # Two rules settle the rows: a husband and wife share a row, and a child
    # sits one row below every parent. A new spouse can lift a person to a new
    # row, so run both rules until nothing moves. Without this a child of a
    # late-added spouse stays on the mother's row and the tree looks jumbled.
    for _ in range(len(member_ids) + 3):
        changed = False
        for rel in rels:
            if rel.rel_type != "spouse":
                continue
            a, b = rel.member_a_id, rel.member_b_id
            if a not in member_ids or b not in member_ids:
                continue
            ga, gb = generation.get(a, 0), generation.get(b, 0)
            if ga != gb:
                generation[a] = generation[b] = max(ga, gb)
                changed = True
        for parent_id, child_id in child_edges:
            if parent_id not in member_ids or child_id not in member_ids:
                continue
            want = generation.get(parent_id, 0) + 1
            if generation.get(child_id, 0) < want:
                generation[child_id] = want
                changed = True
        if not changed:
            break
    return generation


def _sort_key(m: Member) -> tuple:
    return (m.birth_order or 0, m.dob or datetime.max.date(), m.id)


def _build_tree(
    db: Session,
    family: FamilyOut,
    member_ids: set[int],
    seed_ids: set[int],
    full: bool = False,
    head_ids: list[int] | None = None,
) -> TreeOut:
    if not member_ids:
        return TreeOut(family=family, nodes=[], edges=[], head_ids=head_ids or [])

    all_rels = list(db.scalars(select(Relationship)))
    touching: dict[int, list[Relationship]] = {}
    for rel in all_rels:
        touching.setdefault(rel.member_a_id, []).append(rel)
        touching.setdefault(rel.member_b_id, []).append(rel)
    all_members = {m.id: m for m in db.scalars(select(Member))}

    blocked: set[int] = set()
    if not full and family.surname:
        # A woman who married into this family keeps her own family out of
        # this tree. A cousin marriage inside the same surname stays visible.
        spouse_ids = {rel.member_a_id for rel in all_rels if rel.rel_type == "spouse"}
        spouse_ids |= {rel.member_b_id for rel in all_rels if rel.rel_type == "spouse"}
        for rel in all_rels:
            if rel.rel_type != "parent_child":
                continue
            child = all_members.get(rel.member_b_id)
            parent = all_members.get(rel.member_a_id)
            if not child or not parent:
                continue
            if (
                child.id in member_ids
                and child.gender == "female"
                and child.married_from
                and child.id in spouse_ids
                and parent.surname.strip().lower() != family.surname.strip().lower()
            ):
                blocked.add(parent.id)

    if full:
        visible = set(db.scalars(select(Member.id)))
    else:
        # Start with the family. Walk down to children and across to spouses.
        # Do not walk up from a person who married into this family, so the
        # parents of a married-in woman stay out of her husband's tree.
        core_ids = member_ids - blocked
        visible = set(core_ids)
        queue = deque(sorted(core_ids))
        while queue:
            current = queue.popleft()
            for rel in touching.get(current, []):
                other = rel.member_b_id if rel.member_a_id == current else rel.member_a_id
                include = False
                if rel.rel_type == "spouse":
                    include = True
                elif rel.member_a_id == current:
                    include = True  # current is a parent; show the child
                elif current in core_ids and other not in blocked:
                    include = True  # a family member's own parents
                if include and other not in visible:
                    visible.add(other)
                    queue.append(other)

    members = {m.id: m for m in db.scalars(select(Member).where(Member.id.in_(visible)))}
    rels = [r for r in all_rels if r.member_a_id in members and r.member_b_id in members]
    generation = _generation_map(set(members), rels)
    # A manual generation set on the tree page wins over the computed one.
    for m in members.values():
        if m.generation_override is not None:
            generation[m.id] = m.generation_override

    nodes = [
        TreeNode(
            id=m.id,
            name=m.name,
            surname=m.surname,
            village=m.village,
            generation=generation.get(m.id, 0),
            gender=m.gender,
            is_alive=m.is_alive,
            dob=m.dob,
            dod=m.dod,
            married_from=m.married_from,
            married_to=m.married_to,
            birth_order=m.birth_order or 0,
            generation_override=m.generation_override,
            relation_unknown=m.relation_unknown,
            is_adopted=m.is_adopted,
            x_offset=m.x_offset or 0,
            y_offset=m.y_offset or 0,
        )
        for m in sorted(members.values(), key=_sort_key)
    ]
    edges = [
        TreeEdge(
            from_id=r.member_a_id,
            to_id=r.member_b_id,
            rel_type=r.rel_type,
            is_intercaste=r.is_intercaste,
            is_adopted=r.is_adopted,
            spouse_order=r.spouse_order,
            co_parent_id=r.co_parent_id,
            is_divorced=r.is_divorced,
            is_verified=r.is_verified,
            label=r.label or "",
        )
        for r in rels
    ]
    return TreeOut(family=family, nodes=nodes, edges=edges, head_ids=head_ids or [])


@router.get("/full", response_model=TreeOut)
def full_tree(db: Session = Depends(get_session)):
    everyone = set(db.scalars(select(Member.id)))
    family = FamilyOut(
        id=0,
        name="All families",
        surname="",
        village="",
        root_member_id=None,
        is_favorite=False,
        created_at=datetime.now(timezone.utc),
    )
    heads = [
        fid
        for fid in db.scalars(select(Family.root_member_id).where(Family.root_member_id.is_not(None)))
        if fid is not None
    ]
    return _build_tree(db, family, everyone, everyone, full=True, head_ids=heads)


@router.get("/family/{family_id}", response_model=TreeOut)
def family_tree(family_id: int, db: Session = Depends(get_session)):
    family = db.get(Family, family_id)
    if not family:
        raise HTTPException(404, "Family not found")
    member_ids = set(
        db.scalars(select(FamilyMember.member_id).where(FamilyMember.family_id == family_id))
    )
    head_ids = [family.root_member_id] if family.root_member_id else []
    return _build_tree(db, FamilyOut.model_validate(family), member_ids, member_ids, head_ids=head_ids)
