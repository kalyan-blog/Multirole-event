from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app import crud
from app.auth import require_roles
from app.database import get_db
from app.models import User, UserRole
from app.schemas import (
    OrganizerEventRegistrationsResponse,
    PaymentStatusLiteral,
)

router = APIRouter(prefix="/organizer", tags=["Organizer"])


@router.get(
    "/events/{event_id}/registrations",
    response_model=OrganizerEventRegistrationsResponse,
    summary="Get event registration summary stats and filtered rows (Organizer only)",
)
def get_event_registrations(
    event_id: int,
    payment_status: Optional[PaymentStatusLiteral] = Query(default=None),
    checked_in: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _organizer: User = Depends(require_roles(UserRole.ORGANIZER)),
):
    return crud.get_organizer_event_registrations(
        db=db,
        event_id=event_id,
        payment_status=payment_status,
        checked_in=checked_in,
        search=search,
    )


@router.get(
    "/events/{event_id}/export.csv",
    summary="Download event registrations as a CSV file (Organizer only)",
)
def export_event_registrations_csv(
    event_id: int,
    db: Session = Depends(get_db),
    _organizer: User = Depends(require_roles(UserRole.ORGANIZER)),
):
    _event, csv_text = crud.build_event_registrations_csv(db, event_id)
    filename = f"event-{event_id}-registrations.csv"
    return StreamingResponse(
        iter([csv_text]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
