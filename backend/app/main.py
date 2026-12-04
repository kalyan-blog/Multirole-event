from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import Base, engine, get_db
from app.exceptions import register_exception_handlers
from app.routers import auth, checkin, events, organizer, registrations

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure tables exist on startup for frictionless local / Render / Railway boots;
    # for production schema migrations, run `alembic upgrade head`.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "Production-structured Multi-Role Event, Ticketing & Check-In API "
        "(Attendee, Organizer, Gate Volunteer) built with FastAPI, SQLAlchemy 2.0, "
        "Pydantic v2, and PostgreSQL."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

app.include_router(auth.router)
app.include_router(events.router)
app.include_router(registrations.router)
app.include_router(checkin.router)
app.include_router(organizer.router)


@app.get("/health", tags=["Health"], summary="Service & database health check")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {
            "status": "ok",
            "database": "connected",
            "environment": settings.ENVIRONMENT,
        }
    except Exception as exc:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "degraded",
                "database": "disconnected",
                "detail": str(exc),
            },
        )
