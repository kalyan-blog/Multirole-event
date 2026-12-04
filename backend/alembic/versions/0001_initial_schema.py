"""Initial schema for EventPass HQ

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-04 13:40:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "role IN ('attendee', 'organizer', 'gate_volunteer')",
            name="ck_users_role",
        ),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("venue", sa.String(length=200), nullable=False),
        sa.Column("event_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ticket_price_inr", sa.Integer(), nullable=False),
        sa.Column("mode", sa.String(length=16), nullable=False),
        sa.Column("max_team_size", sa.Integer(), nullable=False),
        sa.Column("total_capacity", sa.Integer(), nullable=False),
        sa.Column("remaining_capacity", sa.Integer(), nullable=False),
        sa.Column(
            "created_by",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("ticket_price_inr >= 0", name="ck_events_price_non_neg"),
        sa.CheckConstraint("mode IN ('solo', 'team')", name="ck_events_mode"),
        sa.CheckConstraint("max_team_size >= 1", name="ck_events_max_team_size"),
        sa.CheckConstraint("total_capacity > 0", name="ck_events_total_capacity"),
        sa.CheckConstraint(
            "remaining_capacity >= 0 AND remaining_capacity <= total_capacity",
            name="ck_events_remaining_capacity",
        ),
    )
    op.create_index("ix_events_id", "events", ["id"])

    op.create_table(
        "registrations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("pass_code", sa.String(length=32), nullable=False),
        sa.Column(
            "event_id",
            sa.Integer(),
            sa.ForeignKey("events.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "primary_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("attendee_name", sa.String(length=120), nullable=False),
        sa.Column("attendee_email", sa.String(length=255), nullable=False),
        sa.Column("team_name", sa.String(length=120), nullable=True),
        sa.Column("payment_status", sa.String(length=20), nullable=False),
        sa.Column("checked_in", sa.Boolean(), nullable=False),
        sa.Column("checked_in_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "checked_in_by",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "event_id", "attendee_email", name="uq_registration_event_email"
        ),
        sa.CheckConstraint(
            "payment_status IN ('pending', 'paid', 'refunded')",
            name="ck_registrations_payment_status",
        ),
    )
    op.create_index("ix_registrations_id", "registrations", ["id"])
    op.create_index(
        "ix_registrations_pass_code",
        "registrations",
        ["pass_code"],
        unique=True,
    )
    op.create_index("ix_registrations_event_id", "registrations", ["event_id"])
    op.create_index(
        "ix_registrations_attendee_email",
        "registrations",
        ["attendee_email"],
    )

    op.create_table(
        "team_members",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "registration_id",
            sa.Integer(),
            sa.ForeignKey("registrations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("member_name", sa.String(length=120), nullable=False),
        sa.Column("member_email", sa.String(length=255), nullable=False),
    )
    op.create_index("ix_team_members_id", "team_members", ["id"])
    op.create_index(
        "ix_team_members_registration_id", "team_members", ["registration_id"]
    )


def downgrade() -> None:
    op.drop_table("team_members")
    op.drop_table("registrations")
    op.drop_table("events")
    op.drop_table("users")
