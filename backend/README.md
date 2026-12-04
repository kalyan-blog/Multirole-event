# EventPass HQ — FastAPI Backend

Production-structured REST API for the Multi-Role Event, Ticketing & Check-In Platform (`attendee`, `organizer`, `gate_volunteer`) built with FastAPI, SQLAlchemy 2.0, Pydantic v2, and PostgreSQL (Supabase compatible).

## Project Layout

```text
backend/
├── app/
│   ├── main.py            # FastAPI app, CORS, health check, exception handlers
│   ├── config.py          # Environment settings & DATABASE_URL normalization
│   ├── database.py        # SQLAlchemy 2.0 engine, SessionLocal, Base, get_db
│   ├── models.py          # User, Event, Registration, TeamMember
│   ├── schemas.py         # Pydantic v2 request/response schemas
│   ├── auth.py            # bcrypt password hashing, JWT tokens, role RBAC guards
│   ├── exceptions.py      # Centralized JSON error handlers
│   ├── crud.py            # Atomic SELECT FOR UPDATE booking, check-in, CSV export
│   └── routers/
│       ├── auth.py        # /auth/register, /auth/login, /auth/demo-token, /auth/me
│       ├── events.py      # /events, /events/{event_id}
│       ├── registrations.py # /registrations, /registrations/{pass_code}/payment
│       ├── checkin.py     # /checkin/{pass_code}
│       └── organizer.py   # /organizer/events/{event_id}/registrations & export.csv
├── alembic/               # Alembic migrations
├── tests/                 # Pytest integration suite
├── seed.py                # Sample events & demo accounts for all 3 roles
├── requirements.txt
└── .env.example
```

## Quick Start

1. Create and activate a virtual environment, then install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Copy `.env.example` to `.env` and set your PostgreSQL / Supabase `DATABASE_URL` and `JWT_SECRET_KEY`.
3. Run database migrations (or let startup `create_all` initialize tables) and seed demo data:
   ```bash
   alembic upgrade head
   python seed.py
   ```
4. Start the API server:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
5. Open interactive API docs at `http://localhost:8000/docs`.

## Demo Credentials (`seed.py`)

- Organizer: `organizer@campus.edu` / `demo1234`
- Gate Volunteer: `volunteer@campus.edu` / `demo1234`
- Attendee: `attendee@campus.edu` / `demo1234`
- Or call `POST /auth/demo-token` with `{"role": "organizer"}` (or `"attendee"`, `"gate_volunteer"`).
