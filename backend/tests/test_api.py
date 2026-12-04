import os
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# Ensure test environment uses an isolated in-memory SQLite DB before importing app
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-pytest-suite-only-32chars"

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(
        bind=engine, autocommit=False, autoflush=False, expire_on_commit=False
    )
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def _demo_headers(client: TestClient, role: str) -> dict:
    resp = client.post("/auth/demo-token", json={"role": role})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_check(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"


def test_event_creation_rbac_and_validation(client: TestClient):
    attendee_headers = _demo_headers(client, "attendee")
    organizer_headers = _demo_headers(client, "organizer")

    event_payload = {
        "title": "FastAPI & Postgres Workshop",
        "description": "Deep dive into locking and transactions.",
        "venue": "Lab 101",
        "event_date": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
        "ticket_price_inr": 350,
        "mode": "solo",
        "max_team_size": 1,
        "total_capacity": 10,
    }

    # Attendee cannot create event
    forbidden = client.post(
        "/events", json=event_payload, headers=attendee_headers
    )
    assert forbidden.status_code == 403

    # Organizer can create event
    created = client.post(
        "/events", json=event_payload, headers=organizer_headers
    )
    assert created.status_code == 201
    data = created.json()
    assert data["total_capacity"] == 10
    assert data["remaining_capacity"] == 10
    assert data["ticket_price_inr"] == 350


def test_registration_capacity_duplicate_payment_checkin_and_csv(client: TestClient):
    organizer_headers = _demo_headers(client, "organizer")
    volunteer_headers = _demo_headers(client, "gate_volunteer")
    attendee_headers = _demo_headers(client, "attendee")

    # Create a capacity-1 team event
    evt_resp = client.post(
        "/events",
        json={
            "title": "Mini Hackathon",
            "description": "Team sprint",
            "venue": "Main Hall",
            "event_date": (
                datetime.now(timezone.utc) + timedelta(days=3)
            ).isoformat(),
            "ticket_price_inr": 500,
            "mode": "team",
            "max_team_size": 3,
            "total_capacity": 1,
        },
        headers=organizer_headers,
    )
    assert evt_resp.status_code == 201
    event_id = evt_resp.json()["id"]

    # Register team with pending payment
    reg_payload = {
        "event_id": event_id,
        "attendee_name": "Riya Sen",
        "attendee_email": "riya@campus.edu",
        "team_name": "AlphaSquad",
        "members": [
            {"member_name": "Riya Sen", "member_email": "riya@campus.edu"},
            {"member_name": "Arjun K", "member_email": "arjun@campus.edu"},
        ],
        "payment_status": "pending",
    }
    reg_resp = client.post(
        "/registrations", json=reg_payload, headers=attendee_headers
    )
    assert reg_resp.status_code == 201, reg_resp.text
    pass_code = reg_resp.json()["pass_code"]
    assert pass_code.startswith("PASS-EVT-")
    assert reg_resp.json()["payment_status"] == "pending"
    assert len(reg_resp.json()["team_members"]) == 2

    # Remaining capacity is now 0 -> second registration blocked with 409
    second_resp = client.post(
        "/registrations",
        json={
            **reg_payload,
            "attendee_name": "Other User",
            "attendee_email": "other@campus.edu",
            "team_name": "BetaSquad",
        },
        headers=attendee_headers,
    )
    assert second_resp.status_code == 409

    # Check-in lookup by attendee should be 403
    assert (
        client.get(f"/checkin/{pass_code}", headers=attendee_headers).status_code
        == 403
    )

    # Gate volunteer lookup succeeds
    lookup = client.get(f"/checkin/{pass_code}", headers=volunteer_headers)
    assert lookup.status_code == 200
    assert lookup.json()["registration"]["payment_status"] == "pending"

    # Attempting check-in while unpaid returns 409
    unpaid_checkin = client.post(
        f"/checkin/{pass_code}", headers=volunteer_headers
    )
    assert unpaid_checkin.status_code == 409
    assert unpaid_checkin.json()["error"] == "payment_required"

    # Update payment -> paid
    pay_resp = client.patch(
        f"/registrations/{pass_code}/payment",
        json={"payment_status": "paid"},
        headers=volunteer_headers,
    )
    assert pay_resp.status_code == 200
    assert pay_resp.json()["payment_status"] == "paid"

    # Check-in succeeds now
    checkin_resp = client.post(
        f"/checkin/{pass_code}", headers=volunteer_headers
    )
    assert checkin_resp.status_code == 200
    assert checkin_resp.json()["registration"]["checked_in"] is True
    assert checkin_resp.json()["registration"]["checked_in_at"] is not None

    # Double check-in blocked with 409
    double_checkin = client.post(
        f"/checkin/{pass_code}", headers=volunteer_headers
    )
    assert double_checkin.status_code == 409
    assert double_checkin.json()["error"] == "already_checked_in"

    # Organizer summary & CSV export
    org_regs = client.get(
        f"/organizer/events/{event_id}/registrations", headers=organizer_headers
    )
    assert org_regs.status_code == 200
    summary = org_regs.json()["summary"]
    assert summary["total_registrations"] == 1
    assert summary["paid_count"] == 1
    assert summary["checked_in_count"] == 1
    assert summary["collected_revenue_inr"] == 500

    csv_resp = client.get(
        f"/organizer/events/{event_id}/export.csv", headers=organizer_headers
    )
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert pass_code in csv_resp.text
    assert "AlphaSquad" in csv_resp.text


def test_duplicate_email_booking_rejected_with_409(client: TestClient):
    organizer_headers = _demo_headers(client, "organizer")
    evt = client.post(
        "/events",
        json={
            "title": "Solo Coding Contest",
            "description": "Algorithms",
            "venue": "Lab B",
            "event_date": (
                datetime.now(timezone.utc) + timedelta(days=2)
            ).isoformat(),
            "ticket_price_inr": 0,
            "mode": "solo",
            "max_team_size": 1,
            "total_capacity": 5,
        },
        headers=organizer_headers,
    ).json()

    payload = {
        "event_id": evt["id"],
        "attendee_name": "Kiran Rao",
        "attendee_email": "kiran@campus.edu",
    }
    first = client.post("/registrations", json=payload)
    assert first.status_code == 201
    # Free event auto-marks payment_status as paid
    assert first.json()["payment_status"] == "paid"

    dup = client.post("/registrations", json=payload)
    assert dup.status_code == 409
    assert dup.json()["error"] == "duplicate_registration"


def test_auth_register_login_me_and_team_size_validation(client: TestClient):
    # Register an organizer via /auth/register
    reg_user = client.post(
        "/auth/register",
        json={
            "name": "Priya Nair",
            "email": "priya.org@campus.edu",
            "password": "password123",
            "role": "organizer",
        },
    )
    assert reg_user.status_code == 201

    # Login via /auth/login
    login_resp = client.post(
        "/auth/login",
        json={"email": "priya.org@campus.edu", "password": "password123"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Verify /auth/me
    me_resp = client.get("/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["role"] == "organizer"

    # Create team event with max_team_size=2
    evt = client.post(
        "/events",
        json={
            "title": "Robotics Duo",
            "description": "Two-person bot challenge",
            "venue": "Arena 1",
            "event_date": (
                datetime.now(timezone.utc) + timedelta(days=4)
            ).isoformat(),
            "ticket_price_inr": 400,
            "mode": "team",
            "max_team_size": 2,
            "total_capacity": 5,
        },
        headers=headers,
    ).json()

    # Team of 3 exceeds max_team_size=2 -> 400
    oversized = client.post(
        "/registrations",
        json={
            "event_id": evt["id"],
            "attendee_name": "Lead",
            "attendee_email": "lead@campus.edu",
            "team_name": "TriBots",
            "members": [
                {"member_name": "Lead", "member_email": "lead@campus.edu"},
                {"member_name": "M2", "member_email": "m2@campus.edu"},
                {"member_name": "M3", "member_email": "m3@campus.edu"},
            ],
        },
    )
    assert oversized.status_code == 400
    assert oversized.json()["error"] == "invalid_team_size"

    # Filter GET /events?mode=team&search=Robotics
    filtered = client.get("/events", params={"mode": "team", "search": "Robotics"})
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1
    assert filtered.json()[0]["title"] == "Robotics Duo"

