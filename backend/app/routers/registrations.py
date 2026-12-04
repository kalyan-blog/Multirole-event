from typing import Optional

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app import crud
from app.auth import get_current_user, get_optional_current_user
from app.database import get_db
from app.models import User
from app.schemas import (
    PaymentUpdateRequest,
    RegistrationCreate,
    RegistrationOut,
)

router = APIRouter(prefix="/registrations", tags=["Registrations"])


@router.post(
    "",
    response_model=RegistrationOut,
    status_code=status.HTTP_201_CREATED,
    summary="Register for an event (solo or team) with atomic capacity locking",
)
def create_registration(
    payload: RegistrationCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    return crud.create_registration_atomic(db, payload, current_user)


@router.patch(
    "/{pass_code}/payment",
    response_model=RegistrationOut,
    summary="Update pass payment status (pending -> paid / refunded)",
)
def update_registration_payment(
    pass_code: str,
    payload: PaymentUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return crud.update_payment_status(
        db=db,
        pass_code=pass_code,
        new_status=payload.payment_status,
        current_user=current_user,
    )
