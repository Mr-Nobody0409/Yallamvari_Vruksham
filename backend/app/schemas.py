from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class LoginIn(BaseModel):
    username: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class MemberBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    surname: str
    village: str


class MemberIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    surname: str = Field(default="", max_length=120)
    village: str = Field(default="", max_length=120)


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
    spouses: list[MemberBrief] = []


RelType = Literal["parent_child", "spouse"]


class RelationshipIn(BaseModel):
    rel_type: RelType
    member_a_id: int
    member_b_id: int
    is_intercaste: bool = False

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


class PathStep(BaseModel):
    from_id: int
    to_id: int
    from_name: str
    to_name: str
    rel_type: str
    is_intercaste: bool


class PathOut(BaseModel):
    found: bool
    nodes: list[MemberBrief] = []
    steps: list[PathStep] = []
    hops: int = 0
    note: str | None = None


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


class TreeNode(BaseModel):
    id: int
    name: str
    surname: str
    village: str
    generation: int


class TreeOut(BaseModel):
    family: FamilyOut
    nodes: list[TreeNode]
    edges: list[TreeEdge]


class ImportResult(BaseModel):
    families: int
    members: int
    links: int
    relationships: int
    skipped: int
