"""Andhra-style Telugu relation names for a verified path.

Directions are steps taken from the first person to the second person:
"parent" (went up), "child" (went down) and "spouse" (went across).

The phonetic spelling is what people in Andhra Pradesh use in daily
speech, for example "Naanna", "Amma", "Baava" and "Maradalu".
"""

# signature: (english, telugu script, phonetic) for male, female and unknown
Rows = dict[tuple[str, ...], tuple[tuple[str, str, str], tuple[str, str, str], tuple[str, str, str]]]

TABLE: Rows = {
    (): (
        ("Self", "నేను", "Nenu"),
        ("Self", "నేను", "Nenu"),
        ("Self", "నేను", "Nenu"),
    ),
    ("parent",): (
        ("Father", "నాన్న", "Naanna"),
        ("Mother", "అమ్మ", "Amma"),
        ("Parent", "తల్లిదండ్రులు", "Parent"),
    ),
    ("child",): (
        ("Son", "కొడుకు", "Koduku"),
        ("Daughter", "కూతురు", "Koothuru"),
        ("Child", "సంతానం", "Child"),
    ),
    ("spouse",): (
        ("Husband", "భర్త", "Bharta"),
        ("Wife", "భార్య", "Bharya"),
        ("Spouse", "జీవిత భాగస్వామి", "Spouse"),
    ),
    ("parent", "parent"): (
        ("Grandfather", "తాతయ్య", "Taata"),
        ("Grandmother", "నానమ్మ", "Nanamma"),
        ("Grandparent", "తాత / నానమ్మ", "Taata / Nanamma"),
    ),
    ("parent", "parent", "parent"): (
        ("Great-grandfather", "ముత్తాత", "Muthaata"),
        ("Great-grandmother", "ముత్తవ్వ", "Muthavva"),
        ("Great-grandparent", "ముత్తాత / ముత్తవ్వ", "Muthaata / Muthavva"),
    ),
    ("child", "child"): (
        ("Grandson", "మనవడు", "Manavadu"),
        ("Granddaughter", "మనవరాలు", "Manavaralu"),
        ("Grandchild", "మనవాళ్లు", "Manavadu / Manavaralu"),
    ),
    ("child", "child", "child"): (
        ("Great-grandson", "ముని మనవడు", "Muni Manavadu"),
        ("Great-granddaughter", "ముని మనవరాలు", "Muni Manavaralu"),
        ("Great-grandchild", "ముని మనవాళ్లు", "Muni Manavadu / Manavaralu"),
    ),
    ("parent", "child"): (
        ("Brother", "సహోదరుడు (అన్న / తమ్ముడు)", "Sahodarudu (Anna / Thammudu)"),
        ("Sister", "సహోదరి (అక్క / చెల్లి)", "Sahodari (Akka / Chelli)"),
        ("Sibling", "సహోదరులు", "Sahodarudu / Sahodari"),
    ),
    ("parent", "parent", "child"): (
        ("Uncle", "బాబాయి / పెద్దన్న", "Babai / Peddananna"),
        ("Aunt", "పెద్దమ్మ / అత్త", "Peddamma / Aththa"),
        ("Uncle or aunt", "బాబాయి / పెద్దమ్మ", "Babai / Peddamma"),
    ),
    ("parent", "child", "child"): (
        ("Nephew", "మేనల్లుడు", "Menalludu"),
        ("Niece", "మేనకోడలు", "Menakodalu"),
        ("Nephew or niece", "మేనల్లుడు / మేనకోడలు", "Menalludu / Menakodalu"),
    ),
    ("parent", "parent", "child", "child"): (
        ("Cousin brother", "బావ", "Baava"),
        ("Cousin sister", "మరదలు", "Maradalu"),
        ("Cousin", "బావ / మరదలు", "Baava / Maradalu"),
    ),
    ("spouse", "parent"): (
        ("Father-in-law", "మామయ్య", "Maamayya"),
        ("Mother-in-law", "అత్తమ్మ", "Aththamma"),
        ("Parent-in-law", "మామయ్య / అత్తమ్మ", "Maamayya / Aththamma"),
    ),
    ("spouse", "parent", "child"): (
        ("Wife's brother or sister's husband", "బావ", "Baava"),
        ("Husband's sister or brother's wife", "మరదలు / వదిన", "Maradalu / Vadina"),
        ("In-law sibling", "బావ / మరదలు", "Baava / Maradalu"),
    ),
    ("spouse", "child"): (
        ("Step-son", "సవతి కొడుకు", "Savati Koduku"),
        ("Step-daughter", "సవతి కూతురు", "Savati Koothuru"),
        ("Step-child", "సవతి సంతానం", "Savati Child"),
    ),
    ("child", "spouse"): (
        ("Son-in-law", "అల్లుడు", "Alludu"),
        ("Daughter-in-law", "కోడలు", "Kodalu"),
        ("Child-in-law", "అల్లుడు / కోడలు", "Alludu / Kodalu"),
    ),
    ("parent", "child", "spouse"): (
        ("Sister's husband", "బావ", "Baava"),
        ("Brother's wife", "వదిన", "Vadina"),
        ("Sibling-in-law", "బావ / వదిన", "Baava / Vadina"),
    ),
    ("spouse", "parent", "parent"): (
        ("Wife's grandfather", "మామయ్య తాత", "Maamayya Taata"),
        ("Husband's grandmother", "అత్తమ్మ నానమ్మ", "Aththamma Nanamma"),
        ("In-law grandparent", "మామయ్య తాత", "In-law grandparent"),
    ),
    ("child", "child", "spouse"): (
        ("Grandson's wife", "మనవరాలి భర్త", "Manavaralu Bharta"),
        ("Granddaughter's husband", "మనవడి భార్య", "Manavadu Bharya"),
        ("Grandchild-in-law", "మనవాళ్ల భాగస్వామి", "Grandchild-in-law"),
    ),
}


def sibling_labels(start_order: int, end_order: int, end_gender: str) -> tuple[str, str, str] | None:
    """Name a brother or sister as elder or younger from the saved order."""
    if not start_order or not end_order or start_order == end_order:
        return None
    elder = start_order < end_order
    if end_gender == "male":
        return ("Elder brother", "అన్న", "Anna") if elder else ("Younger brother", "తమ్ముడు", "Thammudu")
    if end_gender == "female":
        return ("Elder sister", "అక్క", "Akka") if elder else ("Younger sister", "చెల్లి", "Chelli")
    return None


def relation_labels(directions: list[str], end_gender: str) -> tuple[str, str, str]:
    """Return (english, telugu, phonetic) for a path."""
    row = TABLE.get(tuple(directions))
    if row is None:
        # Try the reverse direction, for example a niece asking about an aunt.
        reverse = {"parent": "child", "child": "parent", "spouse": "spouse"}
        alt = TABLE.get(tuple(reverse[d] for d in reversed(directions)))
        if alt is None:
            return ("Relative", "బంధువు", "Bandhuvu")
        row = alt
    index = 0 if end_gender == "male" else 1 if end_gender == "female" else 2
    return row[index]
