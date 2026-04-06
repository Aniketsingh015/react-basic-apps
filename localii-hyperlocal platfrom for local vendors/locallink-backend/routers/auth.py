# ============================================================
# routers/auth.py
# ============================================================
# WHAT IS A ROUTER?
#   A FastAPI router groups related endpoints together.
#   Think of it as a mini-app for one domain (auth, shops, orders).
#   The main app imports all routers and mounts them.
#
# ROUTE HANDLERS SHOULD BE THIN:
#   Receive request → validate (pydantic does this) → call service → return response.
#   No business logic here. That lives in services/.
#
# ENDPOINTS IN THIS FILE:
#   POST /auth/register   → create new account
#   POST /auth/login      → get tokens
#   POST /auth/refresh    → refresh access token
#   GET  /auth/me         → get current user profile
#   POST /auth/logout     → (client-side token disposal, documented here)
# ============================================================

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from core.database import get_db
from schemas.auth import (
    RegisterRequest,
    LoginRequest,
    RefreshTokenRequest,
    AuthResponse,
    RefreshResponse,
    UserResponse,
    MessageResponse,
)
from services.auth_service import AuthService
from middleware.auth_middleware import get_current_user
from models.user import User


# APIRouter = a router instance.
# prefix = all routes in this router start with /auth
# tags = Swagger UI groups these endpoints under "Authentication"
router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


# ── POST /auth/register ───────────────────────────────────────
@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    # 201 Created = resource was successfully created.
    # More specific than 200 OK for POST that creates something.
    summary="Register a new user account",
    description="""
    Create a new user account with phone number and password.
    
    Returns access_token and refresh_token immediately — 
    user is logged in right after registration.
    
    Role options: customer (default), vendor, agent
    """,
)
async def register(
    data: RegisterRequest,
    # FastAPI reads the request body and passes it to RegisterRequest.
    # Pydantic validates it. If invalid → 422 returned automatically.
    db: Session = Depends(get_db),
    # Depends(get_db) = inject a DB session for this request.
):
    """
    Register endpoint — thin by design.
    Just calls the service and returns the result.
    All logic is in AuthService.register().
    """
    service = AuthService(db)
    result = service.register(data)
    return result
    # FastAPI sees response_model=AuthResponse and validates/serializes
    # the returned dict against the AuthResponse schema automatically.


# ── POST /auth/login ──────────────────────────────────────────
@router.post(
    "/login",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
    summary="Login with phone and password",
    description="""
    Authenticate with phone number and password.
    
    Returns access_token (15 min) and refresh_token (7 days).
    
    Store access_token in memory (not localStorage).
    Store refresh_token in httpOnly cookie.
    Send access_token in Authorization: Bearer header for all API calls.
    """,
)
async def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    service = AuthService(db)
    result = service.login(data)
    return result


# ── POST /auth/refresh ────────────────────────────────────────
@router.post(
    "/refresh",
    response_model=RefreshResponse,
    status_code=status.HTTP_200_OK,
    summary="Refresh access token",
    description="""
    Exchange a valid refresh token for a new access token.
    
    Call this endpoint when the access token expires (after 15 min).
    The user stays logged in without re-entering credentials.
    
    OAuth 2.0 refresh token grant type.
    """,
)
async def refresh_token(
    data: RefreshTokenRequest,
    db: Session = Depends(get_db),
):
    service = AuthService(db)
    result = service.refresh_access_token(data.refresh_token)
    return result


# ── GET /auth/me ──────────────────────────────────────────────
@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get current user profile",
    description="""
    Returns the profile of the currently authenticated user.
    
    Requires: Authorization: Bearer <access_token> header.
    
    Use this to:
      - Show user profile page
      - Check current user's role
      - Verify token is still valid
    """,
)
async def get_me(
    current_user: User = Depends(get_current_user),
    # Depends(get_current_user) = this route is PROTECTED.
    # FastAPI calls get_current_user() first.
    # If token invalid → 401 returned before this route runs.
    # If valid → current_user is the User ORM object.
):
    """
    Protected route example.
    current_user is injected by the get_current_user dependency.
    We just return it — no DB call needed here.
    """
    return current_user
    # FastAPI serializes User ORM object using UserResponse schema.
    # from_attributes=True in UserResponse makes this work.


# ── POST /auth/logout ─────────────────────────────────────────
@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Logout current user",
    description="""
    JWT logout is client-side — client deletes the tokens.
    
    This endpoint documents the logout flow and can be used
    to add server-side token blacklisting in V2 (Redis-based).
    
    For now: client should delete access_token from memory
    and refresh_token from httpOnly cookie.
    """,
)
async def logout(
    current_user: User = Depends(get_current_user),
):
    """
    Logout explanation:
    
    JWT tokens are STATELESS — server doesn't track them.
    True logout = client deletes the tokens.
    
    Server-side logout (token blacklist) requires Redis:
      - On logout: add token jti (JWT ID) to Redis blacklist
      - On every request: check if token jti is blacklisted
      - Redis auto-expiry removes entries after token expiry time
    
    We'll add this in Day 10 when we set up Redis.
    For now, client-side deletion is the approach.
    """
    return {
        "message": f"Successfully logged out. Please delete your tokens.",
        "success": True,
    }