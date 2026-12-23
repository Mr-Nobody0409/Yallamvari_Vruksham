"""Andhra-style Telugu relation names for a verified path.

Directions are steps taken from the first person to the second person:
"parent" (went up), "child" (went down) and "spouse" (went across).

The resolver also uses the gender of the people on the path, the side of
the family (father's side or mother's side) and the saved birth order.
Telugu treats the children of a father's brother and of a mother's sister
as brothers and sisters. The children of a father's sister and of a
mother's brother are "Bava" and "Maradalu" (cross-cousins).

The phonetic spelling is what people in Andhra Pradesh use in daily
speech, for example "Naanna", "Amma", "Baava" and "Maradalu".
"""

from typing import Optional

Row = tuple[str, str, str]


def _row(english: str, telugu: str, phonetic: str) -> Row:
    return (english, telugu, phonetic)


def _pick(end_gender: str, male: Row, female: Row, unknown: Row) -> Row:
    if end_gender == "male":
        return male
    if end_gender == "female":
        return female
    return unknown


def _elder_word(base_order: int, other_order: int) -> Optional[str]:
    """Other is elder when their birth order number is smaller (1 is eldest)."""
    if not base_order or not other_order or base_order == other_order:
        return None
    return "elder" if other_order < base_order else "younger"


def _sibling_row(start_order: int, end_order: int, end_gender: str) -> Row:
    word = _elder_word(start_order, end_order)
    if end_gender == "male":
        if word == "elder":
            return _row("Elder brother", "అన్న", "Anna")
        if word == "younger":
            return _row("Younger brother", "తమ్ముడు", "Thammudu")
        return _row("Brother", "సహోదరుడు (అన్న / తమ్ముడు)", "Sahodarudu (Anna / Thammudu)")
    if end_gender == "female":
        if word == "elder":
            return _row("Elder sister", "అక్క", "Akka")
        if word == "younger":
            return _row("Younger sister", "చెల్లి", "Chelli")
        return _row("Sister", "సహోదరి (అక్క / చెల్లి)", "Sahodari (Akka / Chelli)")
    return _row("Sibling", "సహోదరులు", "Sahodarudu / Sahodari")


def sibling_labels(start_order: int, end_order: int, end_gender: str) -> Optional[Row]:
    """Name a brother or sister as elder or younger from the saved order."""
    if not start_order or not end_order or start_order == end_order:
        return None
    return _sibling_row(start_order, end_order, end_gender)


def relation_labels(
    directions: list[str],
    end_gender: str,
    genders: Optional[list[str]] = None,
    orders: Optional[list[int]] = None,
) -> Row:
    """Return (english, telugu, phonetic) for a path.

    ``genders`` and ``orders`` hold one value per node, from the start person
    to the end person. They are optional so older callers still work.
    """
    dirs = tuple(directions)
    g = list(genders) if genders else []
    o = list(orders) if orders else []

    def gend(i: int) -> str:
        return g[i] if 0 <= i < len(g) else ""

    def order(i: int) -> int:
        return o[i] if 0 <= i < len(o) else 0

    end = len(dirs)
    if not g and end_gender:
        g = [""] * end + [end_gender]

    if dirs == ():
        return _row("Self", "నేను", "Nenu")

    if dirs == ("parent",):
        return _pick(
            gend(end),
            _row("Father", "నాన్న", "Naanna"),
            _row("Mother", "అమ్మ", "Amma"),
            _row("Parent", "తల్లిదండ్రులు", "Parent"),
        )

    if dirs == ("child",):
        return _pick(
            gend(end),
            _row("Son", "కొడుకు", "Koduku"),
            _row("Daughter", "కూతురు", "Koothuru"),
            _row("Child", "సంతానం", "Child"),
        )

    if dirs == ("spouse",):
        return _pick(
            gend(end),
            _row("Husband", "భర్త", "Bharta"),
            _row("Wife", "భార్య", "Bharya"),
            _row("Spouse", "జీవిత భాగస్వామి", "Spouse"),
        )

    if dirs == ("parent", "parent"):
        # The first step tells us the side: father's side or mother's side.
        side = gend(1)
        if gend(end) == "male":
            return _row("Grandfather", "తాతయ్య", "Taata")
        if gend(end) == "female":
            if side == "female":
                return _row("Maternal grandmother", "అమ్మమ్మ", "Ammamma")
            return _row("Paternal grandmother", "నానమ్మ", "Nanamma")
        return _row(
            "Grandparent",
            "తాతయ్య / నానమ్మ / అమ్మమ్మ",
            "Taata / Nanamma / Ammamma",
        )

    if dirs == ("parent", "parent", "parent"):
        return _pick(
            gend(end),
            _row("Great-grandfather", "ముత్తాత", "Muthaata"),
            _row("Great-grandmother", "మునిమామ్మ / ముత్తవ్వ", "Munimamma / Muthavva"),
            _row(
                "Great-grandparent",
                "ముత్తాత / మునిమామ్మ",
                "Muthaata / Munimamma",
            ),
        )

    if dirs == ("child", "child"):
        return _pick(
            gend(end),
            _row("Grandson", "మనవడు", "Manavadu"),
            _row("Granddaughter", "మనవరాలు", "Manavaralu"),
            _row("Grandchild", "మనవాళ్లు", "Manavadu / Manavaralu"),
        )

    if dirs == ("child", "child", "child"):
        return _pick(
            gend(end),
            _row("Great-grandson", "ముని మనవడు", "Muni Manavadu"),
            _row("Great-granddaughter", "ముని మనవరాలు", "Muni Manavaralu"),
            _row(
                "Great-grandchild",
                "ముని మనవాళ్లు",
                "Muni Manavadu / Manavaralu",
            ),
        )

    if dirs == ("parent", "child"):
        return _sibling_row(order(0), order(end), gend(end))

    if dirs == ("parent", "parent", "child"):
        parent = gend(1)  # father or mother
        relative = gend(2)  # their brother or sister
        word = _elder_word(order(1), order(2))
        if parent == "male":
            if relative == "male":
                if word == "elder":
                    return _row("Father's elder brother", "పెద్దనాన్న", "Peddananna")
                if word == "younger":
                    return _row("Father's younger brother", "బాబాయి / చిన్నాన్న", "Babai / Chinnanna")
                return _row("Father's brother", "పెద్దనాన్న / బాబాయి", "Peddananna / Babai")
            if relative == "female":
                return _row("Father's sister", "అత్త", "Atta")
            return _row(
                "Father's sibling",
                "పెద్దనాన్న / బాబాయి / అత్త",
                "Peddananna / Babai / Atta",
            )
        if parent == "female":
            if relative == "male":
                return _row("Mother's brother", "మామయ్య", "Maamayya")
            if relative == "female":
                if word == "elder":
                    return _row("Mother's elder sister", "పెద్దమ్మ", "Peddamma")
                if word == "younger":
                    return _row("Mother's younger sister", "పిన్ని / చిన్నమ్మ", "Pinni / Chinnamma")
                return _row("Mother's sister", "పెద్దమ్మ / పిన్ని", "Peddamma / Pinni")
            return _row(
                "Mother's sibling",
                "మామయ్య / పెద్దమ్మ / పిన్ని",
                "Maamayya / Peddamma / Pinni",
            )
        return _row("Uncle or aunt", "బాబాయి / పెద్దమ్మ", "Babai / Peddamma")

    if dirs == ("parent", "child", "child"):
        sibling = gend(1)
        if sibling == "female":
            return _pick(
                gend(end),
                _row("Sister's son", "మేనల్లుడు", "Menalludu"),
                _row("Sister's daughter", "మేనకోడలు", "Menakodalu"),
                _row("Sister's child", "మేనల్లుడు / మేనకోడలు", "Menalludu / Menakodalu"),
            )
        if sibling == "male":
            return _pick(
                gend(end),
                _row("Brother's son", "అన్న/తమ్ముడి కొడుకు", "Anna/Thammudi Koduku"),
                _row("Brother's daughter", "అన్న/తమ్ముడి కూతురు", "Anna/Thammudi Koothuru"),
                _row("Brother's child", "అన్న/తమ్ముడి సంతానం", "Anna/Thammudi Child"),
            )
        return _pick(
            gend(end),
            _row("Nephew", "మేనల్లుడు", "Menalludu"),
            _row("Niece", "మేనకోడలు", "Menakodalu"),
            _row("Nephew or niece", "మేనల్లుడు / మేనకోడలు", "Menalludu / Menakodalu"),
        )

    if dirs == ("parent", "parent", "child", "child"):
        parent = gend(1)
        aunt_or_uncle = gend(2)
        parallel = (parent == "male" and aunt_or_uncle == "male") or (
            parent == "female" and aunt_or_uncle == "female"
        )
        if parallel:
            # Father's brother's child or mother's sister's child: a sibling.
            return _sibling_row(order(0), order(end), gend(end))
        # Cross-cousin: father's sister's child or mother's brother's child.
        return _pick(
            gend(end),
            _row("Cross-cousin brother", "బావ", "Bava"),
            _row("Cross-cousin sister", "మరదలు", "Maradalu"),
            _row("Cousin", "బావ / మరదలు", "Bava / Maradalu"),
        )

    if dirs == ("spouse", "parent"):
        return _pick(
            gend(end),
            _row("Father-in-law", "మామయ్య", "Maamayya"),
            _row("Mother-in-law", "అత్తమ్మ", "Aththamma"),
            _row("Parent-in-law", "మామయ్య / అత్తమ్మ", "Maamayya / Aththamma"),
        )

    if dirs == ("spouse", "parent", "child"):
        return _pick(
            gend(end),
            _row("Brother-in-law", "బావ / బావమరిది", "Bava / Bava Maridi"),
            _row("Sister-in-law", "మరదలు / వదిన", "Maradalu / Vadina"),
            _row(
                "Sibling-in-law",
                "బావ / మరదలు / వదిన",
                "Bava / Maradalu / Vadina",
            ),
        )

    if dirs == ("spouse", "child"):
        return _pick(
            gend(end),
            _row("Step-son", "సవతి కొడుకు", "Savati Koduku"),
            _row("Step-daughter", "సవతి కూతురు", "Savati Koothuru"),
            _row("Step-child", "సవతి సంతానం", "Savati Child"),
        )

    if dirs == ("child", "spouse"):
        child = gend(0)
        if child == "male":
            return _row("Son's wife", "కోడలు", "Kodalu")
        if child == "female":
            return _row("Daughter's husband", "అల్లుడు", "Alludu")
        return _pick(
            gend(end),
            _row("Son-in-law", "అల్లుడు", "Alludu"),
            _row("Daughter-in-law", "కోడలు", "Kodalu"),
            _row("Child-in-law", "అల్లుడు / కోడలు", "Alludu / Kodalu"),
        )

    if dirs == ("parent", "child", "spouse"):
        sibling = gend(1)
        if sibling == "female":
            return _row("Sister's husband", "బావ", "Bava")
        if sibling == "male":
            return _row("Brother's wife", "వదిన", "Vadina")
        return _pick(
            gend(end),
            _row("Sibling-in-law", "బావ", "Bava"),
            _row("Sibling-in-law", "వదిన", "Vadina"),
            _row("Sibling-in-law", "బావ / వదిన", "Bava / Vadina"),
        )

    if dirs == ("spouse", "parent", "parent"):
        return _pick(
            gend(end),
            _row("In-law grandfather", "మామయ్య తాత", "Maamayya Taata"),
            _row("In-law grandmother", "అత్తమ్మ నానమ్మ", "Aththamma Nanamma"),
            _row("In-law grandparent", "మామయ్య తాత / అత్తమ్మ నానమ్మ", "In-law grandparent"),
        )

    if dirs == ("child", "child", "spouse"):
        grandchild = gend(1)
        if grandchild == "male":
            return _row("Grandson's wife", "మనవడి భార్య", "Manavadi Bharya")
        if grandchild == "female":
            return _row("Granddaughter's husband", "మనవరాలి భర్త", "Manavarali Bharta")
        return _row("Grandchild-in-law", "మనవాళ్ల భాగస్వామి", "Grandchild-in-law")

    # Unknown path: give a neutral name instead of guessing.
    return _row("Relative", "బంధువు", "Bandhuvu")
