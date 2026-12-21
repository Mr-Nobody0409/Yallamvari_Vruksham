"""Optional demo data for local testing. Run: python -m scripts.seed_demo"""

from sqlalchemy import select

from app.db import SessionLocal
from app.init_db import init_db
from app.models import Family, FamilyMember, Member, Relationship

FAMILIES = [
    ("Reddy Family", "Reddy", "Kondapur", True),
    ("Rao Family", "Rao", "Nalgonda", False),
]

MEMBERS = [
    ("Ramaiah", "Reddy", "Kondapur"),
    ("Lakshmi", "Reddy", "Kondapur"),
    ("Srinivas", "Reddy", "Kondapur"),
    ("Anitha", "Rao", "Nalgonda"),
    ("Kiran", "Reddy", "Kondapur"),
    ("Meena", "Rao", "Nalgonda"),
]

# (type, a, b, is_intercaste) with a/b as index into MEMBERS
RELS = [
    ("parent_child", 0, 2, False),
    ("parent_child", 1, 2, False),
    ("spouse", 0, 1, False),
    ("spouse", 2, 3, True),
    ("parent_child", 2, 4, False),
    ("parent_child", 3, 4, False),
    ("parent_child", 2, 5, False),
]


def main() -> None:
    init_db()
    with SessionLocal() as db:
        if db.scalar(select(Member).limit(1)):
            print("Data exists. Demo seed skipped.")
            return
        fams = []
        for name, surname, village, fav in FAMILIES:
            fam = Family(name=name, surname=surname, village=village, is_favorite=fav)
            db.add(fam)
            fams.append(fam)
        people = []
        for name, surname, village in MEMBERS:
            mem = Member(name=name, surname=surname, village=village)
            db.add(mem)
            people.append(mem)
        db.flush()
        fams[0].root_member_id = people[0].id
        for midx, pidx in [(0, 0), (0, 1), (0, 2), (0, 4), (1, 3), (1, 5)]:
            db.add(FamilyMember(family_id=fams[midx].id, member_id=people[pidx].id))
        for rel_type, a, b, flag in RELS:
            db.add(
                Relationship(
                    rel_type=rel_type,
                    member_a_id=people[a].id,
                    member_b_id=people[b].id,
                    is_intercaste=flag,
                )
            )
        db.commit()
        print("Demo data created.")


if __name__ == "__main__":
    main()
