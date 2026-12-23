"""Verified graph traversal. Only database edges are used."""

from collections import defaultdict, deque

from sqlalchemy import select
from sqlalchemy.orm import Session

from .kinship import relation_labels
from .models import Member, Relationship
from .schemas import MemberBrief, PathOut, PathStep


def build_adjacency(db: Session):
    """Undirected adjacency for traversal: node -> list of (neighbour, relationship)."""
    adj: dict[int, list[tuple[int, Relationship]]] = defaultdict(list)
    for rel in db.scalars(select(Relationship)):
        # An owner-unverified link is not used by the finder.
        if rel.is_verified is False:
            continue
        adj[rel.member_a_id].append((rel.member_b_id, rel))
        adj[rel.member_b_id].append((rel.member_a_id, rel))
    return adj


def _bfs(
    adj: dict[int, list[tuple[int, Relationship]]],
    starts: set[int],
    goals: set[int],
) -> list[Relationship] | None:
    """Shortest edge sequence between any start and any goal, plus the visited nodes."""
    if not starts or not goals:
        return None
    if starts & goals:
        return []
    prev: dict[int, tuple[int, Relationship]] = {}
    seen = set(starts)
    queue = deque(sorted(starts))
    while queue:
        node = queue.popleft()
        for neighbour, rel in adj.get(node, []):
            if neighbour in seen:
                continue
            seen.add(neighbour)
            prev[neighbour] = (node, rel)
            if neighbour in goals:
                edges: list[Relationship] = []
                cur = neighbour
                while cur in prev:
                    parent, edge = prev[cur]
                    edges.append(edge)
                    cur = parent
                edges.reverse()
                return edges
            queue.append(neighbour)
    return None


def _edge_nodes(start: int, edges: list[Relationship]) -> list[int]:
    nodes = [start]
    cur = start
    for rel in edges:
        cur = rel.member_b_id if rel.member_a_id == cur else rel.member_a_id
        nodes.append(cur)
    return nodes


def _direction(rel: Relationship, cur: int) -> str:
    if rel.rel_type == "spouse":
        return "spouse"
    return "child" if rel.member_a_id == cur else "parent"


def path_to_out(db: Session, start: int, edges: list[Relationship] | None) -> PathOut:
    if edges is None:
        return PathOut(found=False, note="No verified relationship path exists in the database.")
    node_ids = _edge_nodes(start, edges)
    people = {m.id: m for m in db.scalars(select(Member).where(Member.id.in_(node_ids)))} if node_ids else {}
    nodes = [MemberBrief.model_validate(people[i]) for i in node_ids if i in people]
    genders = [people[i].gender if i in people else "" for i in node_ids]
    orders = [people[i].birth_order if i in people else 0 for i in node_ids]
    steps: list[PathStep] = []
    directions: list[str] = []
    cur = start
    for rel in edges:
        nxt = rel.member_b_id if rel.member_a_id == cur else rel.member_a_id
        a, b = people.get(cur), people.get(nxt)
        direction = _direction(rel, cur)
        directions.append(direction)
        step_en, _, step_phonetic = relation_labels(
            [direction],
            b.gender if b else "",
            [a.gender if a else "", b.gender if b else ""],
            [a.birth_order if a else 0, b.birth_order if b else 0],
        )
        # An owner-written link name replaces the computed word.
        if rel.label:
            step_en = rel.label
            step_phonetic = rel.label
        steps.append(
            PathStep(
                from_id=cur,
                to_id=nxt,
                from_name=f"{a.name} {a.surname}".strip() if a else str(cur),
                to_name=f"{b.name} {b.surname}".strip() if b else str(nxt),
                rel_type=(
                    rel.rel_type
                    if rel.rel_type == "spouse" or rel.member_a_id == cur
                    else "child_parent"
                ),
                is_intercaste=rel.is_intercaste,
                from_gender=a.gender if a else "",
                to_gender=b.gender if b else "",
                relation_en=step_en,
                relation_phonetic=step_phonetic,
            )
        )
        cur = nxt
    end = people.get(node_ids[-1]) if node_ids else None
    relation_en, relation_te, relation_phonetic = relation_labels(
        directions, end.gender if end else "", genders, orders
    )
    return PathOut(
        found=True,
        nodes=nodes,
        steps=steps,
        hops=len(steps),
        relation_en=relation_en,
        relation_te=relation_te,
        relation_phonetic=relation_phonetic,
    )


def shortest_path(db: Session, start: int, goal: int, adj=None) -> PathOut:
    if start == goal:
        member = db.get(Member, start)
        if not member:
            return PathOut(found=False, note="Member not found.")
        relation_en, relation_te, relation_phonetic = relation_labels(
            [], member.gender, [member.gender], [member.birth_order]
        )
        return PathOut(
            found=True,
            nodes=[MemberBrief.model_validate(member)],
            hops=0,
            relation_en=relation_en,
            relation_te=relation_te,
            relation_phonetic=relation_phonetic,
        )
    adj = adj if adj is not None else build_adjacency(db)
    edges = _bfs(adj, {start}, {goal})
    return path_to_out(db, start, edges)


def bridge_families(db: Session, start_ids: set[int], goal_ids: set[int]) -> PathOut:
    shared = start_ids & goal_ids
    if shared:
        member_id = sorted(shared)[0]
        member = db.get(Member, member_id)
        if member:
            return PathOut(
                found=True,
                nodes=[MemberBrief.model_validate(member)],
                hops=0,
                note="Both families share this member.",
                relation_en="Same member",
                relation_te="ఒకే వ్యక్తి",
                relation_phonetic="Same person",
            )
    adj = build_adjacency(db)
    edges = _bfs(adj, start_ids, goal_ids)
    if edges is None:
        return PathOut(found=False, note="No verified path bridges these families.")
    # Find the start that the BFS used: walk back from the first edge end.
    first = edges[0]
    start = first.member_a_id if first.member_a_id in start_ids else first.member_b_id
    return path_to_out(db, start, edges)
