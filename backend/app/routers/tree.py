from collections import deque

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..models import Family, FamilyMember, Member, Relationship
from ..schemas import FamilyOut, TreeEdge, TreeOut, TreeNode

router = APIRouter(prefix="/api/tree", tags=["tree"], dependencies=[Depends(current_user)])


@router.get("/family/{family_id}", response_model=TreeOut)
def family_tree(family_id: int, db: Session = Depends(get_session)):
    family = db.get(Family, family_id)
    if not family:
        raise HTTPException(404, "Family not found")
    member_ids = set(
        db.scalars(select(FamilyMember.member_id).where(FamilyMember.family_id == family_id))
    )
    if not member_ids:
        return TreeOut(family=FamilyOut.model_validate(family), nodes=[], edges=[])

    # Walk every verified edge from the family members. This keeps the whole
    # connected family tree visible, not only the first generation.
    rels = list(db.scalars(select(Relationship)))
    touching: dict[int, list[Relationship]] = {}
    for rel in rels:
        touching.setdefault(rel.member_a_id, []).append(rel)
        touching.setdefault(rel.member_b_id, []).append(rel)

    visible = set(member_ids)
    queue = deque(sorted(member_ids))
    while queue:
        current = queue.popleft()
        for rel in touching.get(current, []):
            other = rel.member_b_id if rel.member_a_id == current else rel.member_a_id
            if other not in visible:
                visible.add(other)
                queue.append(other)

    members = {m.id: m for m in db.scalars(select(Member).where(Member.id.in_(visible)))}
    rels = [r for r in rels if r.member_a_id in members and r.member_b_id in members]

    parents: dict[int, list[int]] = {mid: [] for mid in members}
    children: dict[int, list[int]] = {mid: [] for mid in members}
    for rel in rels:
        if rel.rel_type == "parent_child":
            parents.setdefault(rel.member_b_id, []).append(rel.member_a_id)
            children.setdefault(rel.member_a_id, []).append(rel.member_b_id)

    # Generation: roots (no parents) at 0; a child sits one level below its deepest parent.
    generation: dict[int, int] = {}

    def resolve(mid: int, stack: set[int]) -> int:
        if mid in generation:
            return generation[mid]
        if mid in stack:
            return 0
        stack.add(mid)
        ps = [p for p in parents.get(mid, []) if p in members]
        gen = 0 if not ps else max(resolve(p, stack) for p in ps) + 1
        stack.discard(mid)
        generation[mid] = gen
        return gen

    for mid in members:
        resolve(mid, set())

    # A spouse should sit on the same generation as the partner.
    for _ in range(3):
        for rel in rels:
            if rel.rel_type != "spouse":
                continue
            a, b = rel.member_a_id, rel.member_b_id
            ga, gb = generation.get(a, 0), generation.get(b, 0)
            if ga > gb:
                generation[b] = ga
            elif gb > ga:
                generation[a] = gb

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
            relation_unknown=m.relation_unknown,
            is_adopted=m.is_adopted,
        )
        for m in members.values()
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
        )
        for r in rels
    ]
    return TreeOut(family=FamilyOut.model_validate(family), nodes=nodes, edges=edges)
