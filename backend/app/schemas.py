from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class LoginIn(BaseModel):
    username: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


Gender = Literal["", "male", "female", "other"]


class MemberBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    surname: str
    village: str
    gender: str = ""
    is_alive: bool = True
    dob: date | None = None
    dod: date | None = None
    married_from: str = ""
    married_to: str = ""
    birth_order: int = 0
    generation_override: int | None = None
    relation_unknown: bool = False
    is_adopted: bool = False
    x_offset: int = 0
    y_offset: int = 0
    generation: int = 0
    sibling_count: int = 0
    marital_status: str = "single"


class MemberIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    surname: str = Field(default="", max_length=120)
    village: str = Field(default="", max_length=120)
    gender: Gender = ""
    is_alive: bool = True
    dob: date | None = None
    dod: date | None = None
    married_from: str = Field(default="", max_length=120)
    married_to: str = Field(default="", max_length=120)
    birth_order: int = 0
    generation_override: int | None = None
    relation_unknown: bool = False
    is_adopted: bool = False
    x_offset: int = 0
    y_offset: int = 0


class FamilyIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    surname: str = Field(default="", max_length=120)
    village: str = Field(default="", max_length=120)
    root_member_id: int | None = None


class FamilyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    surname: str
    village: str
    root_member_id: int | None
    is_favorite: bool
    created_at: datetime


class FamilyDetail(FamilyOut):
    members: list[MemberBrief] = []
    member_count: int = 0


class PhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    family_id: int
    caption: str
    mime: str
    created_at: datetime


class PhotoCaptionIn(BaseModel):
    caption: str = Field(default="", max_length=160)


class MemberDetail(MemberBrief):
    created_at: datetime
    families: list[FamilyOut] = []
    parents: list[MemberBrief] = []
    children: list[MemberBrief] = []
    siblings: list[MemberBrief] = []
    spouses: list[MemberBrief] = []


RelType = Literal["parent_child", "spouse"]


class RelationshipIn(BaseModel):
    rel_type: RelType
    member_a_id: int
    member_b_id: int
    is_intercaste: bool = False
    is_adopted: bool = False
    spouse_order: int = 0
    co_parent_id: int | None = None
    label: str = Field(default="", max_length=80)
    is_verified: bool = True
    is_divorced: bool = False
    # Add the chosen co-parent as a second parent of the same child.
    link_co_parent: bool = False

    @field_validator("member_b_id")
    @classmethod
    def not_same(cls, v: int, info):
        if info.data.get("member_a_id") == v:
            raise ValueError("A relationship needs two different members")
        return v


class RelationshipOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    rel_type: str
    member_a_id: int
    member_b_id: int
    is_intercaste: bool
    is_adopted: bool = False
    spouse_order: int = 0
    co_parent_id: int | None = None
    label: str = ""
    is_verified: bool = True
    is_divorced: bool = False


class RelationshipUpdate(BaseModel):
    label: str | None = Field(default=None, max_length=80)
    is_verified: bool | None = None
    is_divorced: bool | None = None
    spouse_order: int | None = None
    co_parent_id: int | None = None


class PathStep(BaseModel):
    from_id: int
    to_id: int
    from_name: str
    to_name: str
    rel_type: str
    is_intercaste: bool
    from_gender: str = ""
    to_gender: str = ""
    relation_en: str = ""
    relation_phonetic: str = ""


class PathOut(BaseModel):
    found: bool
    nodes: list[MemberBrief] = []
    steps: list[PathStep] = []
    hops: int = 0
    note: str | None = None
    relation_en: str = ""
    relation_te: str = ""
    relation_phonetic: str = ""


class StatsOut(BaseModel):
    total_families: int
    total_members: int
    total_relationships: int
    favorites: list[FamilyOut]
    recent_members: list[MemberBrief]
    recent_families: list[FamilyOut]


class TreeEdge(BaseModel):
    from_id: int
    to_id: int
    rel_type: str
    is_intercaste: bool
    is_adopted: bool = False
    spouse_order: int = 0
    co_parent_id: int | None = None
    is_divorced: bool = False
    is_verified: bool = True
    label: str = ""


class TreeNode(BaseModel):
    id: int
    name: str
    surname: str
    village: str
    generation: int
    gender: str = ""
    is_alive: bool = True
    dob: date | None = None
    dod: date | None = None
    married_from: str = ""
    married_to: str = ""
    birth_order: int = 0
    relation_unknown: bool = False
    is_adopted: bool = False
    x_offset: int = 0
    y_offset: int = 0


class TreeOut(BaseModel):
    family: FamilyOut
    nodes: list[TreeNode]
    edges: list[TreeEdge]
    head_ids: list[int] = []


class ImportResult(BaseModel):
    families: int
    members: int
    links: int
    relationships: int
    skipped: int


class SurnameGroup(BaseModel):
    surname: str
    family_count: int = 0
    member_count: int = 0
    families: list[FamilyOut] = []
    members: list[MemberBrief] = []


class SurnameLink(BaseModel):
    a: str
    b: str
    found: bool
    hops: int = 0
    note: str | None = None


class SurnameAnalysis(BaseModel):
    groups: list[SurnameGroup]
    links: list[SurnameLink]
