from datetime import datetime, timezone
from enum import Enum
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class UserRole(str, Enum):
    ATTENDEE = "attendee"
    ORGANIZER = "organizer"
    GATE_VOLUNTEER = "gate_volunteer"


class EventMode(str, Enum):
    SOLO = "solo"
    TEAM = "team"


class PaymentStatus(str, Enum):
    PENDING = "pending"
    PAID = "paid"
    REFUNDED = "refunded"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(
        String(255), unique=True, index=True, nullable=False
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(
        String(32), nullable=False, default=UserRole.ATTENDEE.value
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    created_events: Mapped[List["Event"]] = relationship(
        back_populates="creator",
        foreign_keys="Event.created_by",
    )
    registrations: Mapped[List["Registration"]] = relationship(
        back_populates="primary_user",
        foreign_keys="Registration.primary_user_id",
    )
    checked_in_passes: Mapped[List["Registration"]] = relationship(
        back_populates="volunteer",
        foreign_keys="Registration.checked_in_by",
    )

    __table_args__ = (
        CheckConstraint(
            "role IN ('attendee', 'organizer', 'gate_volunteer')",
            name="ck_users_role",
        ),
    )


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    venue: Mapped[str] = mapped_column(String(200), nullable=False)
    event_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    ticket_price_inr: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )
    mode: Mapped[str] = mapped_column(
        String(16), nullable=False, default=EventMode.SOLO.value
    )
    max_team_size: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    total_capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    remaining_capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    created_by: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    creator: Mapped["User"] = relationship(
        back_populates="created_events",
        foreign_keys=[created_by],
    )
    registrations: Mapped[List["Registration"]] = relationship(
        back_populates="event",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        CheckConstraint("ticket_price_inr >= 0", name="ck_events_price_non_neg"),
        CheckConstraint("mode IN ('solo', 'team')", name="ck_events_mode"),
        CheckConstraint("max_team_size >= 1", name="ck_events_max_team_size"),
        CheckConstraint("total_capacity > 0", name="ck_events_total_capacity"),
        CheckConstraint(
            "remaining_capacity >= 0 AND remaining_capacity <= total_capacity",
            name="ck_events_remaining_capacity",
        ),
    )


class Registration(Base):
    __tablename__ = "registrations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    pass_code: Mapped[str] = mapped_column(
        String(32), unique=True, index=True, nullable=False
    )
    event_id: Mapped[int] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True
    )
    primary_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    attendee_name: Mapped[str] = mapped_column(String(120), nullable=False)
    attendee_email: Mapped[str] = mapped_column(
        String(255), nullable=False, index=True
    )
    team_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    payment_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=PaymentStatus.PENDING.value
    )
    checked_in: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    checked_in_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    checked_in_by: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    event: Mapped["Event"] = relationship(back_populates="registrations")
    primary_user: Mapped[Optional["User"]] = relationship(
        back_populates="registrations",
        foreign_keys=[primary_user_id],
    )
    volunteer: Mapped[Optional["User"]] = relationship(
        back_populates="checked_in_passes",
        foreign_keys=[checked_in_by],
    )
    team_members: Mapped[List["TeamMember"]] = relationship(
        back_populates="registration",
        cascade="all, delete-orphan",
        order_by="TeamMember.id",
    )

    __table_args__ = (
        UniqueConstraint(
            "event_id", "attendee_email", name="uq_registration_event_email"
        ),
        CheckConstraint(
            "payment_status IN ('pending', 'paid', 'refunded')",
            name="ck_registrations_payment_status",
        ),
    )


class TeamMember(Base):
    __tablename__ = "team_members"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    registration_id: Mapped[int] = mapped_column(
        ForeignKey("registrations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    member_name: Mapped[str] = mapped_column(String(120), nullable=False)
    member_email: Mapped[str] = mapped_column(String(255), nullable=False)

    registration: Mapped["Registration"] = relationship(
        back_populates="team_members"
    )
