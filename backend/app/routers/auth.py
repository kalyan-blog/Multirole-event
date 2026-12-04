from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app import crud
from app.auth import create_access_token, get_current_user
from app.config import get_settings
from app.database import get_db
from app.exceptions import AppError
from app.models import User
from app.schemas import (
    DemoTokenRequest,
    LoginRequest,
    RegisterUserRequest,
    TokenResponse,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account and issue a JWT",
)
def register(payload: RegisterUserRequest, db: Session = Depends(get_db)):
    user = crud.register_user(db, payload)
    token = create_access_token(user)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate with email and password",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = crud.authenticate_user(db, payload.email, payload.password)
    token = create_access_token(user)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/demo-token",
    response_model=TokenResponse,
    summary="Issue a JWT for attendee, organizer, or gate_volunteer demo role",
)
def issue_demo_token(
    payload: DemoTokenRequest, db: Session = Depends(get_db)
):
    if not settings.ALLOW_DEMO_AUTH:
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            error="demo_auth_disabled",
            detail="Demo token endpoint is disabled in this environment.",
        )
    user = crud.get_or_create_demo_user(
        db,
        role=payload.role,
        email=payload.email,
        name=payload.name,
    )
    token = create_access_token(user)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserOut.model_validate(user),
    )


@router.get(
    "/me",
    response_model=UserOut,
    summary="Inspect the currently authenticated user",
)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user
