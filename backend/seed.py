"""Idempotent seed script for EventPass HQ backend.

Run from the `backend/` directory:
    python seed.py
"""

from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.auth import hash_password
from app.database import Base, SessionLocal, engine
from app.models import (
    Event,
    EventMode,
    PaymentStatus,
    Registration,
    TeamMember,
    User,
    UserRole,
)


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # 1. Seed test users across all three roles
        users_spec = [
            (
                "Demo Organizer",
                "organizer@campus.edu",
                UserRole.ORGANIZER.value,
            ),
            (
                "Demo Gate Volunteer",
                "volunteer@campus.edu",
                UserRole.GATE_VOLUNTEER.value,
            ),
            (
                "Demo Attendee",
                "attendee@campus.edu",
                UserRole.ATTENDEE.value,
            ),
        ]
        users_by_email = {}
        for name, email, role in users_spec:
            user = db.execute(
                select(User).where(User.email == email)
            ).scalar_one_or_none()
            if user is None:
                user = User(
                    name=name,
                    email=email,
                    password_hash=hash_password("demo1234"),
                    role=role,
                )
                db.add(user)
                db.flush()
            users_by_email[email] = user

        organizer = users_by_email["organizer@campus.edu"]
        volunteer = users_by_email["volunteer@campus.edu"]
        attendee = users_by_email["attendee@campus.edu"]

        # 2. Seed sample events if none exist
        existing_events = db.execute(select(Event)).scalars().all()
        if existing_events:
            print(
                f"Database already seeded ({len(existing_events)} events found). Skipping duplicate seed."
            )
            db.commit()
            return

        now = datetime.now(timezone.utc)
        events_data = [
            Event(
                title="HackSphere 24H National Hackathon",
                description=(
                    "Build AI-native developer tools or campus sustainability solutions "
                    "in 24 hours with mentor office hours and demo day pitching."
                ),
                venue="Main Innovation Atrium, Block C",
                event_date=now + timedelta(days=14),
                ticket_price_inr=799,
                mode=EventMode.TEAM.value,
                max_team_size=4,
                total_capacity=20,
                remaining_capacity=18,
                created_by=organizer.id,
            ),
            Event(
                title="Cloud Native & Kubernetes Workshop",
                description=(
                    "Hands-on workshop on container orchestration, Helm charts, "
                    "and live Kubernetes cluster debugging."
                ),
                venue="Systems Seminar Hall 204",
                event_date=now + timedelta(days=7),
                ticket_price_inr=299,
                mode=EventMode.SOLO.value,
                max_team_size=1,
                total_capacity=30,
                remaining_capacity=29,
                created_by=organizer.id,
            ),
            Event(
                title="GenAI & Autonomous Agents Bootcamp",
                description=(
                    "Intensive small-cohort lab on multi-step tool calling, RAG "
                    "evaluation, and guardrail engineering."
                ),
                venue="AI Research Lab, Block A",
                event_date=now + timedelta(days=10),
                ticket_price_inr=499,
                mode=EventMode.SOLO.value,
                max_team_size=1,
                total_capacity=2,
                remaining_capacity=0,
                created_by=organizer.id,
            ),
            Event(
                title="Open Source Summit & Lightning Talks",
                description=(
                    "Community maintainers share lessons on OSS governance, RFCs, "
                    "and shipping developer tooling."
                ),
                venue="Vivekananda Mini Auditorium",
                event_date=now + timedelta(days=21),
                ticket_price_inr=0,
                mode=EventMode.SOLO.value,
                max_team_size=1,
                total_capacity=80,
                remaining_capacity=80,
                created_by=organizer.id,
            ),
        ]
        db.add_all(events_data)
        db.flush()

        hack_evt, k8s_evt, genai_evt, _oss_evt = events_data

        # 3. Seed sample registrations covering paid, pending, checked-in, and full capacity
        reg_k8s = Registration(
            pass_code="PASS-EVT-1041",
            event_id=k8s_evt.id,
            primary_user_id=attendee.id,
            attendee_name="Aarav Sharma",
            attendee_email="aarav.sharma@campus.edu",
            team_name=None,
            payment_status=PaymentStatus.PAID.value,
            checked_in=False,
        )

        reg_hack_paid = Registration(
            pass_code="PASS-EVT-1042",
            event_id=hack_evt.id,
            primary_user_id=None,
            attendee_name="Diya Nair",
            attendee_email="diya.nair@campus.edu",
            team_name="ByteBenders",
            payment_status=PaymentStatus.PAID.value,
            checked_in=True,
            checked_in_at=now - timedelta(hours=1),
            checked_in_by=volunteer.id,
        )

        reg_hack_pending = Registration(
            pass_code="PASS-EVT-1043",
            event_id=hack_evt.id,
            primary_user_id=None,
            attendee_name="Kabir Verma",
            attendee_email="kabir.v@campus.edu",
            team_name="PromptCraft",
            payment_status=PaymentStatus.PENDING.value,
            checked_in=False,
        )

        reg_genai_1 = Registration(
            pass_code="PASS-EVT-1044",
            event_id=genai_evt.id,
            primary_user_id=None,
            attendee_name="Sneha Patel",
            attendee_email="sneha.patel@campus.edu",
            team_name=None,
            payment_status=PaymentStatus.PAID.value,
            checked_in=True,
            checked_in_at=now - timedelta(minutes=30),
            checked_in_by=volunteer.id,
        )

        reg_genai_2 = Registration(
            pass_code="PASS-EVT-1045",
            event_id=genai_evt.id,
            primary_user_id=None,
            attendee_name="Vikramaditya Menon",
            attendee_email="vikram.menon@campus.edu",
            team_name=None,
            payment_status=PaymentStatus.PAID.value,
            checked_in=False,
        )

        db.add_all(
            [reg_k8s, reg_hack_paid, reg_hack_pending, reg_genai_1, reg_genai_2]
        )
        db.flush()

        db.add_all(
            [
                TeamMember(
                    registration_id=reg_hack_paid.id,
                    member_name="Diya Nair",
                    member_email="diya.nair@campus.edu",
                ),
                TeamMember(
                    registration_id=reg_hack_paid.id,
                    member_name="Rohan Kulkarni",
                    member_email="rohan.k@campus.edu",
                ),
                TeamMember(
                    registration_id=reg_hack_paid.id,
                    member_name="Meera Iyer",
                    member_email="meera.iyer@campus.edu",
                ),
                TeamMember(
                    registration_id=reg_hack_pending.id,
                    member_name="Kabir Verma",
                    member_email="kabir.v@campus.edu",
                ),
                TeamMember(
                    registration_id=reg_hack_pending.id,
                    member_name="Ananya Rao",
                    member_email="ananya.rao@campus.edu",
                ),
            ]
        )

        db.commit()
        print("Seeded users, events, registrations, and team members successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
