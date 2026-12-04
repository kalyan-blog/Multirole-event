from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud
from app.auth import require_roles
from app.database import get_db
from app.models import User, UserRole
from app.schemas import CheckInPassResponse, EventSummaryOut, RegistrationOut

router = APIRouter(prefix="/checkin", tags=["Gate Check-In"])


@router.get(
    "/{pass_code}",
    response_model=CheckInPassResponse,
    summary="Look up a pass for gate verification (Gate Volunteer / Organizer)",
)
def lookup_pass(
    pass_code: str,
    db: Session = Depends(get_db),
    _staff: User = Depends(
        require_roles(UserRole.GATE_VOLUNTEER, UserRole.ORGANIZER)
    ),
):
    reg = crud.get_registration_by_pass_code(db, pass_code)
    if reg.checked_in:
        msg = "Pass already checked in."
    elif reg.payment_status != "paid":
        msg = f"Payment pending ({reg.payment_status})."
    else:
        msg = "Valid paid pass ready for check-in."

    return CheckInPassResponse(
        valid=True,
        message=msg,
        registration=RegistrationOut.model_validate(reg),
        event=EventSummaryOut.model_validate(reg.event),
    )


@router.post(
    "/{pass_code}",
    response_model=CheckInPassResponse,
    summary="Check in a pass at the gate (enforces paid status and no double check-in)",
)
def check_in_pass(
    pass_code: str,
    db: Session = Depends(get_db),
    volunteer: User = Depends(
        require_roles(UserRole.GATE_VOLUNTEER, UserRole.ORGANIZER)
    ),
):
    reg, event = crud.perform_checkin(db, pass_code, volunteer)
    return CheckInPassResponse(
        valid=True,
        message="Attendee checked in successfully.",
        registration=RegistrationOut.model_validate(reg),
        event=EventSummaryOut.model_validate(event),
    )
