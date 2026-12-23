from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Family(Base):
    __tablename__ = "families"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    surname: Mapped[str] = mapped_column(String(120), index=True, default="")
    village: Mapped[str] = mapped_column(String(120), index=True, default="")
    root_member_id: Mapped[int | None] = mapped_column(
        ForeignKey("members.id", ondelete="SET NULL"), nullable=True
    )
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    links: Mapped[list["FamilyMember"]] = relationship(
        back_populates="family", cascade="all, delete-orphan"
    )


class FamilyPhoto(Base):
    """Family photo kept in our own database, served by our own API."""

    __tablename__ = "family_photos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    family_id: Mapped[int] = mapped_column(
        ForeignKey("families.id", ondelete="CASCADE"), index=True
    )
    caption: Mapped[str] = mapped_column(String(160), default="")
    mime: Mapped[str] = mapped_column(String(60))
    data: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Member(Base):
    __tablename__ = "members"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    surname: Mapped[str] = mapped_column(String(120), index=True, default="")
    village: Mapped[str] = mapped_column(String(120), index=True, default="")
    gender: Mapped[str] = mapped_column(String(12), default="")
    is_alive: Mapped[bool] = mapped_column(Boolean, default=True)
    dob: Mapped[date | None] = mapped_column(Date, nullable=True)
    dod: Mapped[date | None] = mapped_column(Date, nullable=True)
    married_from: Mapped[str] = mapped_column(String(120), default="")
    married_to: Mapped[str] = mapped_column(String(120), default="")
    birth_order: Mapped[int] = mapped_column(Integer, default=0)
    generation_override: Mapped[int | None] = mapped_column(Integer, nullable=True)
    relation_unknown: Mapped[bool] = mapped_column(Boolean, default=False)
    is_adopted: Mapped[bool] = mapped_column(Boolean, default=False)
    # Manual spot on the tree, in pixels, added to the computed spot.
    x_offset: Mapped[int] = mapped_column(Integer, default=0)
    y_offset: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    links: Mapped[list["FamilyMember"]] = relationship(
        back_populates="member", cascade="all, delete-orphan"
    )


class FamilyMember(Base):
    __tablename__ = "family_members"

    family_id: Mapped[int] = mapped_column(
        ForeignKey("families.id", ondelete="CASCADE"), primary_key=True
    )
    member_id: Mapped[int] = mapped_column(
        ForeignKey("members.id", ondelete="CASCADE"), primary_key=True
    )

    family: Mapped[Family] = relationship(back_populates="links")
    member: Mapped[Member] = relationship(back_populates="links")


class Relationship(Base):
    """parent_child: member_a is the parent, member_b is the child.
    spouse: undirected edge, optional is_intercaste flag.

    spouse_order says which wife or husband this is (1, 2, 3...).
    co_parent_id on a parent_child edge names the other parent, so a
    child can be shown as the child of the first or second wife.
    """

    __tablename__ = "relationships"
    __table_args__ = (
        UniqueConstraint("rel_type", "member_a_id", "member_b_id", name="uq_relationship"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    rel_type: Mapped[str] = mapped_column(String(20), index=True)
    member_a_id: Mapped[int] = mapped_column(
        ForeignKey("members.id", ondelete="CASCADE"), index=True
    )
    member_b_id: Mapped[int] = mapped_column(
        ForeignKey("members.id", ondelete="CASCADE"), index=True
    )
    is_intercaste: Mapped[bool] = mapped_column(Boolean, default=False)
    is_adopted: Mapped[bool] = mapped_column(Boolean, default=False)
    spouse_order: Mapped[int] = mapped_column(Integer, default=0)
    co_parent_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Owner-written name for the link, used by the finder and the link page.
    label: Mapped[str] = mapped_column(String(80), default="")
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    is_divorced: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
