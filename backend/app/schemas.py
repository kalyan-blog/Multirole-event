from datetime import datetime
from typing import Any, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

RoleLiteral = Literal["attendee", "organizer", "gate_volunteer"]
EventModeLiteral = Literal["solo", "team"]
PaymentStatusLiteral = Literal["pending", "paid", "refunded"]


# ---------- Shared Error Schema ----------
class ErrorResponse(BaseModel):
    error: str
    detail: Any
    status_code: int


# ---------- Auth & User Schemas ----------
class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: RoleLiteral
    created_at: datetime


class RegisterUserRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    role: RoleLiteral = "attendee"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class DemoTokenRequest(BaseModel):
    role: RoleLiteral
    email: Optional[EmailStr] = None
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserOut


# ---------- Event Schemas ----------
class EventCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(default="", max_length=3000)
    venue: str = Field(..., min_length=2, max_length=200)
    event_date: datetime
    ticket_price_inr: int = Field(default=0, ge=0, le=500000)
    mode: EventModeLiteral = "solo"
    max_team_size: int = Field(default=1, ge=1, le=20)
    total_capacity: int = Field(..., gt=0, le=50000)

    @model_validator(mode="after")
    def validate_mode_and_team_size(self) -> "EventCreate":
        if self.mode == "solo":
            if self.max_team_size != 1:
                raise ValueError("max_team_size must be 1 for solo events.")
        elif self.mode == "team":
            if self.max_team_size < 2:
                raise ValueError(
                    "max_team_size must be at least 2 for team events."
                )
        return self


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    venue: str
    event_date: datetime
    ticket_price_inr: int
    mode: EventModeLiteral
    max_team_size: int
    total_capacity: int
    remaining_capacity: int
    created_by: int
    created_at: datetime


# ---------- Registration & Team Schemas ----------
class TeamMemberCreate(BaseModel):
    member_name: str = Field(..., min_length=1, max_length=120)
    member_email: EmailStr


class TeamMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    member_name: str
    member_email: EmailStr


class RegistrationCreate(BaseModel):
    event_id: int = Field(..., gt=0)
    attendee_name: str = Field(..., min_length=2, max_length=120)
    attendee_email: EmailStr
    team_name: Optional[str] = Field(default=None, max_length=120)
    members: List[TeamMemberCreate] = Field(default_factory=list)
    payment_status: Literal["pending", "paid"] = "pending"

    @model_validator(mode="after")
    def normalize_inputs(self) -> "RegistrationCreate":
        self.attendee_email = self.attendee_email.lower().strip()
        self.attendee_name = self.attendee_name.strip()
        if self.team_name is not None:
            self.team_name = self.team_name.strip() or None
        for member in self.members:
            member.member_name = member.member_name.strip()
            member.member_email = member.member_email.lower().strip()
        return self


class RegistrationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pass_code: str
    event_id: int
    primary_user_id: Optional[int]
    attendee_name: str
    attendee_email: EmailStr
    team_name: Optional[str]
    payment_status: PaymentStatusLiteral
    checked_in: bool
    checked_in_at: Optional[datetime]
    checked_in_by: Optional[int]
    created_at: datetime
    team_members: List[TeamMemberOut] = Field(default_factory=list)


class PaymentUpdateRequest(BaseModel):
    payment_status: PaymentStatusLiteral


# ---------- Check-In Schemas ----------
class EventSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    venue: str
    event_date: datetime
    ticket_price_inr: int
    mode: EventModeLiteral


class CheckInPassResponse(BaseModel):
    valid: bool = True
    message: str
    registration: RegistrationOut
    event: EventSummaryOut


# ---------- Organizer Analytics Schemas ----------
class EventRegistrationSummary(BaseModel):
    event_id: int
    event_title: str
    total_capacity: int
    remaining_capacity: int
    total_registrations: int
    paid_count: int
    pending_count: int
    refunded_count: int
    checked_in_count: int
    collected_revenue_inr: int


class OrganizerEventRegistrationsResponse(BaseModel):
    summary: EventRegistrationSummary
    registrations: List[RegistrationOut]
