from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app import crud
from app.auth import require_roles
from app.database import get_db
from app.models import User, UserRole
from app.schemas import EventCreate, EventModeLiteral, EventOut

router = APIRouter(prefix="/events", tags=["Events"])


@router.get(
    "",
    response_model=List[EventOut],
    summary="List events with remaining capacity and ₹ pricing",
)
def list_events(
    mode: Optional[EventModeLiteral] = Query(
        default=None, description="Filter by 'solo' or 'team'"
    ),
    search: Optional[str] = Query(
        default=None, description="Search title, venue, or description"
    ),
    db: Session = Depends(get_db),
):
    return crud.list_events(db, mode=mode, search=search)


@router.get(
    "/{event_id}",
    response_model=EventOut,
    summary="Get event details by ID",
)
def get_event(event_id: int, db: Session = Depends(get_db)):
    return crud.get_event_or_404(db, event_id)


@router.post(
    "",
    response_model=EventOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new event (Organizer only)",
)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    organizer: User = Depends(require_roles(UserRole.ORGANIZER)),
):
    return crud.create_event(db, payload, organizer)
