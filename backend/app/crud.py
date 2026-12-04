import csv
import io
import secrets
from datetime import datetime, timezone
from typing import List, Optional, Tuple

from fastapi import status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.auth import hash_password, verify_password
from app.exceptions import AppError
from app.models import (
    Event,
    EventMode,
    PaymentStatus,
    Registration,
    TeamMember,
    User,
    UserRole,
)
from app.schemas import (
    EventCreate,
    EventRegistrationSummary,
    OrganizerEventRegistrationsResponse,
    RegisterUserRequest,
    RegistrationCreate,
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


# ---------- Users & Auth ----------
def get_user_by_email(db: Session, email: str) -> Optional[User]:
    return db.execute(
        select(User).where(func.lower(User.email) == email.lower().strip())
    ).scalar_one_or_none()


def register_user(db: Session, payload: RegisterUserRequest) -> User:
    existing = get_user_by_email(db, payload.email)
    if existing:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            error="duplicate_email",
            detail=f"A user with email '{payload.email}' already exists.",
        )
    user = User(
        name=payload.name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    user = get_user_by_email(db, email)
    if not user or not verify_password(password, user.password_hash):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            error="invalid_credentials",
            detail="Invalid email or password.",
        )
    return user


DEMO_ROLE_DEFAULTS = {
    UserRole.ATTENDEE.value: ("Demo Attendee", "attendee@campus.edu"),
    UserRole.ORGANIZER.value: ("Demo Organizer", "organizer@campus.edu"),
    UserRole.GATE_VOLUNTEER.value: (
        "Demo Gate Volunteer",
        "volunteer@campus.edu",
    ),
}


def get_or_create_demo_user(
    db: Session,
    role: str,
    email: Optional[str] = None,
    name: Optional[str] = None,
) -> User:
    default_name, default_email = DEMO_ROLE_DEFAULTS[role]
    target_email = (email or default_email).lower().strip()
    user = get_user_by_email(db, target_email)
    if user:
        if user.role != role and email is None:
            user.role = role
            db.commit()
            db.refresh(user)
        elif user.role != role:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                error="role_mismatch",
                detail=(
                    f"Existing account '{target_email}' has role '{user.role}', "
                    f"not '{role}'."
                ),
            )
        return user

    user = User(
        name=(name or default_name).strip(),
        email=target_email,
        password_hash=hash_password("demo1234"),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


# ---------- Events ----------
def list_events(
    db: Session,
    mode: Optional[str] = None,
    search: Optional[str] = None,
) -> List[Event]:
    stmt = select(Event).order_by(Event.event_date.asc(), Event.id.desc())
    if mode:
        stmt = stmt.where(Event.mode == mode)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Event.title.ilike(term),
                Event.venue.ilike(term),
                Event.description.ilike(term),
            )
        )
    return list(db.execute(stmt).scalars().all())


def get_event_or_404(db: Session, event_id: int) -> Event:
    event = db.execute(
        select(Event).where(Event.id == event_id)
    ).scalar_one_or_none()
    if not event:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            error="event_not_found",
            detail=f"Event with id {event_id} was not found.",
        )
    return event


def create_event(db: Session, payload: EventCreate, organizer: User) -> Event:
    event = Event(
        title=payload.title.strip(),
        description=payload.description.strip(),
        venue=payload.venue.strip(),
        event_date=payload.event_date,
        ticket_price_inr=payload.ticket_price_inr,
        mode=payload.mode,
        max_team_size=1 if payload.mode == EventMode.SOLO.value else payload.max_team_size,
        total_capacity=payload.total_capacity,
        remaining_capacity=payload.total_capacity,
        created_by=organizer.id,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


# ---------- Registrations ----------
def _generate_unique_pass_code(db: Session) -> str:
    for _ in range(10):
        num = 1000 + secrets.randbelow(9000)
        code = f"PASS-EVT-{num}"
        exists = db.execute(
            select(Registration.id).where(Registration.pass_code == code)
        ).scalar_one_or_none()
        if exists is None:
            return code
    return f"PASS-EVT-{secrets.token_hex(3).upper()}"


def create_registration_atomic(
    db: Session,
    payload: RegistrationCreate,
    current_user: Optional[User] = None,
) -> Registration:
    """Create a solo or team registration using SELECT ... FOR UPDATE on Event."""
    try:
        # Lock target Event row inside active transaction to prevent overselling.
        event = db.execute(
            select(Event)
            .where(Event.id == payload.event_id)
            .with_for_update()
        ).scalar_one_or_none()

        if event is None:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                error="event_not_found",
                detail=f"Event with id {payload.event_id} was not found.",
            )

        if event.remaining_capacity <= 0:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                error="capacity_full",
                detail=f"Event '{event.title}' has reached full capacity.",
            )

        # Validate mode-specific fields
        if event.mode == EventMode.SOLO.value:
            if payload.team_name:
                raise AppError(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error="invalid_mode_payload",
                    detail="team_name is not allowed for solo events.",
                )
            if len(payload.members) > 1:
                raise AppError(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error="invalid_team_size",
                    detail="Solo events allow only 1 attendee.",
                )
        elif event.mode == EventMode.TEAM.value:
            if not payload.team_name:
                raise AppError(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error="team_name_required",
                    detail="team_name is required for team events.",
                )
            if not (1 <= len(payload.members) <= event.max_team_size):
                raise AppError(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error="invalid_team_size",
                    detail=(
                        f"Team size must be between 1 and {event.max_team_size} "
                        f"for '{event.title}'."
                    ),
                )
            member_emails = [m.member_email.lower() for m in payload.members]
            if len(set(member_emails)) != len(member_emails):
                raise AppError(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error="duplicate_team_member_email",
                    detail="Team members must have unique email addresses.",
                )

        # Duplicate check for (event_id, attendee_email)
        duplicate = db.execute(
            select(Registration).where(
                Registration.event_id == payload.event_id,
                func.lower(Registration.attendee_email) == payload.attendee_email,
            )
        ).scalar_one_or_none()
        if duplicate is not None:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                error="duplicate_registration",
                detail=(
                    f"Email '{payload.attendee_email}' is already registered "
                    f"for event '{event.title}' (Pass: {duplicate.pass_code})."
                ),
            )

        pass_code = _generate_unique_pass_code(db)
        resolved_payment = (
            PaymentStatus.PAID.value
            if event.ticket_price_inr == 0
            else payload.payment_status
        )

        # Atomic capacity decrement
        event.remaining_capacity -= 1

        registration = Registration(
            pass_code=pass_code,
            event_id=event.id,
            primary_user_id=current_user.id if current_user else None,
            attendee_name=payload.attendee_name,
            attendee_email=payload.attendee_email,
            team_name=payload.team_name if event.mode == EventMode.TEAM.value else None,
            payment_status=resolved_payment,
        )
        db.add(registration)
        db.flush()

        if event.mode == EventMode.TEAM.value:
            for member in payload.members:
                db.add(
                    TeamMember(
                        registration_id=registration.id,
                        member_name=member.member_name,
                        member_email=member.member_email,
                    )
                )

        db.commit()
        return get_registration_by_pass_code(db, registration.pass_code)
    except AppError:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            error="duplicate_registration",
            detail=(
                f"Email '{payload.attendee_email}' is already registered "
                f"for event {payload.event_id}."
            ),
        ) from exc


def get_registration_by_pass_code(
    db: Session, pass_code: str
) -> Registration:
    normalized = pass_code.strip().upper()
    reg = db.execute(
        select(Registration)
        .options(
            selectinload(Registration.team_members),
            selectinload(Registration.event),
        )
        .where(func.upper(Registration.pass_code) == normalized)
    ).scalar_one_or_none()
    if reg is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            error="pass_not_found",
            detail=f"Pass '{normalized}' was not found.",
        )
    return reg


def update_payment_status(
    db: Session,
    pass_code: str,
    new_status: str,
    current_user: User,
) -> Registration:
    normalized = pass_code.strip().upper()
    try:
        reg = db.execute(
            select(Registration)
            .where(func.upper(Registration.pass_code) == normalized)
            .with_for_update()
        ).scalar_one_or_none()

        if reg is None:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                error="pass_not_found",
                detail=f"Pass '{normalized}' was not found.",
            )

        is_staff = current_user.role in (
            UserRole.ORGANIZER.value,
            UserRole.GATE_VOLUNTEER.value,
        )
        is_owner = (
            reg.primary_user_id == current_user.id
            or reg.attendee_email.lower() == current_user.email.lower()
        )
        if not (is_staff or is_owner):
            raise AppError(
                status_code=status.HTTP_403_FORBIDDEN,
                error="forbidden",
                detail="You are not authorized to update payment for this pass.",
            )

        if (
            not is_staff
            and new_status == PaymentStatus.REFUNDED.value
        ):
            raise AppError(
                status_code=status.HTTP_403_FORBIDDEN,
                error="forbidden",
                detail="Only organizers can issue refunds.",
            )

        old_status = reg.payment_status
        if old_status != new_status:
            event = db.execute(
                select(Event).where(Event.id == reg.event_id).with_for_update()
            ).scalar_one()

            if (
                old_status != PaymentStatus.REFUNDED.value
                and new_status == PaymentStatus.REFUNDED.value
            ):
                event.remaining_capacity = min(
                    event.total_capacity, event.remaining_capacity + 1
                )
            elif (
                old_status == PaymentStatus.REFUNDED.value
                and new_status != PaymentStatus.REFUNDED.value
            ):
                if event.remaining_capacity <= 0:
                    raise AppError(
                        status_code=status.HTTP_409_CONFLICT,
                        error="capacity_full",
                        detail="Cannot reactivate refunded pass; event capacity is full.",
                    )
                event.remaining_capacity -= 1

            reg.payment_status = new_status

        db.commit()
        return get_registration_by_pass_code(db, reg.pass_code)
    except AppError:
        db.rollback()
        raise


# ---------- Gate Check-In ----------
def perform_checkin(
    db: Session,
    pass_code: str,
    volunteer_user: User,
) -> Tuple[Registration, Event]:
    normalized = pass_code.strip().upper()
    try:
        reg = db.execute(
            select(Registration)
            .where(func.upper(Registration.pass_code) == normalized)
            .with_for_update()
        ).scalar_one_or_none()

        if reg is None:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                error="pass_not_found",
                detail=f"Pass '{normalized}' does not exist.",
            )

        if reg.payment_status != PaymentStatus.PAID.value:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                error="payment_required",
                detail=(
                    f"Cannot check in pass '{reg.pass_code}': payment is required. "
                    f"Current payment_status is '{reg.payment_status}'."
                ),
            )

        if reg.checked_in:
            timestamp_str = (
                reg.checked_in_at.isoformat() if reg.checked_in_at else "unknown"
            )
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                error="already_checked_in",
                detail=(
                    f"Duplicate check-in blocked: pass '{reg.pass_code}' was "
                    f"already checked in at {timestamp_str}."
                ),
            )

        reg.checked_in = True
        reg.checked_in_at = utc_now()
        reg.checked_in_by = volunteer_user.id

        db.commit()
        updated = get_registration_by_pass_code(db, reg.pass_code)
        return updated, updated.event
    except AppError:
        db.rollback()
        raise


# ---------- Organizer Dashboard & CSV Export ----------
def get_organizer_event_registrations(
    db: Session,
    event_id: int,
    payment_status: Optional[str] = None,
    checked_in: Optional[bool] = None,
    search: Optional[str] = None,
) -> OrganizerEventRegistrationsResponse:
    event = get_event_or_404(db, event_id)

    all_regs = list(
        db.execute(
            select(Registration)
            .options(selectinload(Registration.team_members))
            .where(Registration.event_id == event_id)
            .order_by(Registration.created_at.desc(), Registration.id.desc())
        )
        .scalars()
        .all()
    )

    paid_count = sum(
        1 for r in all_regs if r.payment_status == PaymentStatus.PAID.value
    )
    pending_count = sum(
        1 for r in all_regs if r.payment_status == PaymentStatus.PENDING.value
    )
    refunded_count = sum(
        1 for r in all_regs if r.payment_status == PaymentStatus.REFUNDED.value
    )
    checked_in_count = sum(1 for r in all_regs if r.checked_in)

    filtered = all_regs
    if payment_status:
        filtered = [r for r in filtered if r.payment_status == payment_status]
    if checked_in is not None:
        filtered = [r for r in filtered if r.checked_in is checked_in]
    if search:
        q = search.strip().lower()
        filtered = [
            r
            for r in filtered
            if q in r.pass_code.lower()
            or q in r.attendee_name.lower()
            or q in r.attendee_email.lower()
            or (r.team_name and q in r.team_name.lower())
        ]

    summary = EventRegistrationSummary(
        event_id=event.id,
        event_title=event.title,
        total_capacity=event.total_capacity,
        remaining_capacity=event.remaining_capacity,
        total_registrations=len(all_regs),
        paid_count=paid_count,
        pending_count=pending_count,
        refunded_count=refunded_count,
        checked_in_count=checked_in_count,
        collected_revenue_inr=paid_count * event.ticket_price_inr,
    )

    return OrganizerEventRegistrationsResponse(
        summary=summary,
        registrations=filtered,
    )


def build_event_registrations_csv(
    db: Session, event_id: int
) -> Tuple[Event, str]:
    data = get_organizer_event_registrations(db, event_id)
    event = get_event_or_404(db, event_id)

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "pass_code",
            "event_id",
            "event_title",
            "mode",
            "team_name",
            "attendee_name",
            "attendee_email",
            "team_members",
            "ticket_price_inr",
            "payment_status",
            "checked_in",
            "checked_in_at",
            "created_at",
        ]
    )

    for reg in data.registrations:
        members_str = "; ".join(
            f"{m.member_name} <{m.member_email}>" for m in reg.team_members
        )
        writer.writerow(
            [
                reg.pass_code,
                event.id,
                event.title,
                event.mode,
                reg.team_name or "",
                reg.attendee_name,
                reg.attendee_email,
                members_str,
                event.ticket_price_inr,
                reg.payment_status,
                "true" if reg.checked_in else "false",
                reg.checked_in_at.isoformat() if reg.checked_in_at else "",
                reg.created_at.isoformat(),
            ]
        )

    return event, buffer.getvalue()
