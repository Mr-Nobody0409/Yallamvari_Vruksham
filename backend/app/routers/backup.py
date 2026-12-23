import csv
import io
import json
from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..models import Family, FamilyMember, FamilyPhoto, Member, Relationship
from ..schemas import ImportResult

router = APIRouter(prefix="/api/backup", tags=["backup"], dependencies=[Depends(current_user)])


def _date(value) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def _int(value, default: int | None = None) -> int | None:
    """Never raise on a bad number in a hand-edited backup file."""
    try:
        if value is None or value == "":
            return default
        return int(value)
    except (TypeError, ValueError):
        return default


def _dump(db: Session) -> dict:
    families = list(db.scalars(select(Family).order_by(Family.id)))
    members = list(db.scalars(select(Member).order_by(Member.id)))
    links = list(db.scalars(select(FamilyMember)))
    rels = list(db.scalars(select(Relationship).order_by(Relationship.id)))
    photos = list(db.scalars(select(FamilyPhoto).order_by(FamilyPhoto.id)))
    return {
        "version": 1,
        "families": [
            {
                "id": f.id,
                "name": f.name,
                "surname": f.surname,
                "village": f.village,
                "root_member_id": f.root_member_id,
                "is_favorite": f.is_favorite,
            }
            for f in families
        ],
        "members": [
            {
                "id": m.id,
                "name": m.name,
                "surname": m.surname,
                "village": m.village,
                "gender": m.gender,
                "is_alive": m.is_alive,
                "dob": m.dob.isoformat() if m.dob else None,
                "dod": m.dod.isoformat() if m.dod else None,
                "married_from": m.married_from,
                "married_to": m.married_to,
                "birth_order": m.birth_order,
                "generation_override": m.generation_override,
                "relation_unknown": m.relation_unknown,
                "is_adopted": m.is_adopted,
            }
            for m in members
        ],
        "family_members": [
            {"family_id": l.family_id, "member_id": l.member_id} for l in links
        ],
        "photos": [
            {
                "id": p.id,
                "family_id": p.family_id,
                "caption": p.caption,
                "mime": p.mime,
                "data": p.data,
            }
            for p in photos
        ],
        "relationships": [
            {
                "id": r.id,
                "rel_type": r.rel_type,
                "member_a_id": r.member_a_id,
                "member_b_id": r.member_b_id,
                "is_intercaste": r.is_intercaste,
                "is_adopted": r.is_adopted,
                "spouse_order": r.spouse_order,
                "co_parent_id": r.co_parent_id,
            }
            for r in rels
        ],
    }


@router.get("/export")
def export(format: str = "json", db: Session = Depends(get_session)):
    data = _dump(db)
    if format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            ["kind", "id", "name_or_type", "surname_or_a", "village_or_b", "extra"]
        )
        for m in data["members"]:
            writer.writerow(["member", m["id"], m["name"], m["surname"], m["village"], ""])
        for f in data["families"]:
            writer.writerow(
                ["family", f["id"], f["name"], f["surname"], f["village"],
                 "favorite" if f["is_favorite"] else ""]
            )
        for r in data["relationships"]:
            writer.writerow(
                ["relationship", r["id"], r["rel_type"], r["member_a_id"], r["member_b_id"],
                 "intercaste" if r["is_intercaste"] else ""]
            )
        for l in data["family_members"]:
            writer.writerow(["link", "", l["family_id"], l["member_id"], "", ""])
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=family-tree-backup.csv"},
        )
    return StreamingResponse(
        iter([json.dumps(data, indent=2)]),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=family-tree-backup.json"},
    )


@router.post("/import", response_model=ImportResult)
async def import_backup(
    file: UploadFile = File(...), mode: str = "merge", db: Session = Depends(get_session)
):
    raw = await file.read()
    if len(raw) > 8_000_000:
        raise HTTPException(413, "File is larger than 8 MB")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        raise HTTPException(400, "File is not valid JSON")
    if not isinstance(data, dict) or not isinstance(data.get("members"), list):
        raise HTTPException(400, "Backup must contain a 'members' list")

    if mode == "replace":
        for model in (Relationship, FamilyPhoto, FamilyMember, Family):
            db.query(model).delete()
        db.query(Member).delete()
        db.commit()

    family_map: dict[int, int] = {}
    member_map: dict[int, int] = {}
    skipped = 0

    for row in data.get("families", []):
        if not isinstance(row, dict) or not str(row.get("name", "")).strip():
            skipped += 1
            continue
        fam = Family(
            name=str(row["name"]).strip()[:120],
            surname=str(row.get("surname", ""))[:120],
            village=str(row.get("village", ""))[:120],
            is_favorite=bool(row.get("is_favorite", False)),
        )
        db.add(fam)
        db.flush()
        old_id = _int(row.get("id"))
        if old_id is not None:
            family_map[old_id] = fam.id

    for row in data["members"]:
        if not isinstance(row, dict) or not str(row.get("name", "")).strip():
            skipped += 1
            continue
        mem = Member(
            name=str(row["name"]).strip()[:120],
            surname=str(row.get("surname", ""))[:120],
            village=str(row.get("village", ""))[:120],
            gender=str(row.get("gender", ""))[:12],
            is_alive=bool(row.get("is_alive", True)),
            dob=_date(row.get("dob")),
            dod=_date(row.get("dod")),
            married_from=str(row.get("married_from", ""))[:120],
            married_to=str(row.get("married_to", ""))[:120],
            birth_order=_int(row.get("birth_order"), 0) or 0,
            generation_override=_int(row.get("generation_override")),
            relation_unknown=bool(row.get("relation_unknown", False)),
            is_adopted=bool(row.get("is_adopted", False)),
        )
        db.add(mem)
        db.flush()
        old_id = _int(row.get("id"))
        if old_id is not None:
            member_map[old_id] = mem.id

    links = 0
    for row in data.get("family_members", []):
        if not isinstance(row, dict):
            skipped += 1
            continue
        fid = family_map.get(_int(row.get("family_id"), -1))
        mid = member_map.get(_int(row.get("member_id"), -1))
        if fid and mid and not db.get(FamilyMember, (fid, mid)):
            db.add(FamilyMember(family_id=fid, member_id=mid))
            links += 1

    rels = 0
    for row in data.get("relationships", []):
        if not isinstance(row, dict) or row.get("rel_type") not in ("parent_child", "spouse"):
            skipped += 1
            continue
        a = member_map.get(_int(row.get("member_a_id"), -1))
        b = member_map.get(_int(row.get("member_b_id"), -1))
        if not a or not b or a == b:
            skipped += 1
            continue
        db.add(
            Relationship(
                rel_type=row["rel_type"],
                member_a_id=a,
                member_b_id=b,
                is_intercaste=bool(row.get("is_intercaste", False)),
                is_adopted=bool(row.get("is_adopted", False)),
                spouse_order=int(row.get("spouse_order") or 0),
                # The backup holds the old member id; point at the new row.
                co_parent_id=member_map.get(_int(row.get("co_parent_id"), -1)),
            )
        )
        rels += 1

    # root members and family roots from the old ids
    for row in data.get("families", []):
        if not isinstance(row, dict):
            continue
        fid = family_map.get(_int(row.get("id"), -1))
        mid = member_map.get(_int(row.get("root_member_id"), -1))
        if fid and mid:
            fam = db.get(Family, fid)
            if fam:
                fam.root_member_id = mid
                if not db.get(FamilyMember, (fid, mid)):
                    db.add(FamilyMember(family_id=fid, member_id=mid))

    for row in data.get("photos", []):
        if not isinstance(row, dict) or not str(row.get("data", "")).strip():
            skipped += 1
            continue
        fid = family_map.get(_int(row.get("family_id"), -1))
        if not fid:
            skipped += 1
            continue
        db.add(
            FamilyPhoto(
                family_id=fid,
                caption=str(row.get("caption", ""))[:160],
                mime=str(row.get("mime", "image/jpeg"))[:60],
                data=str(row["data"]),
            )
        )

    db.commit()
    return ImportResult(
        families=len(family_map), members=len(member_map), links=links,
        relationships=rels, skipped=skipped,
    )
