from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, select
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

    # Pull one hop outside the family so marriages into another family stay visible.
    rels = list(
        db.scalars(
            select(Relationship).where(
                or_(
                    Relationship.member_a_id.in_(member_ids),
                    Relationship.member_b_id.in_(member_ids),
                )
            )
        )
    )
    visible = set(member_ids)
    for rel in rels:
        visible.add(rel.member_a_id)
        visible.add(rel.member_b_id)

    members = {m.id: m for m in db.scalars(select(Member).where(Member.id.in_(visible)))}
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

    nodes = [
        TreeNode(
            id=m.id, name=m.name, surname=m.surname, village=m.village,
            generation=generation.get(m.id, 0),
        )
        for m in members.values()
    ]
    edges = [
        TreeEdge(
            from_id=r.member_a_id, to_id=r.member_b_id,
            rel_type=r.rel_type, is_intercaste=r.is_intercaste,
        )
        for r in rels
    ]
    return TreeOut(family=FamilyOut.model_validate(family), nodes=nodes, edges=edges)
