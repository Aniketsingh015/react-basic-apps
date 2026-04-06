# ============================================================
# schemas/auth.py
# ============================================================
# WHAT ARE PYDANTIC SCHEMAS?
#   Schemas define the SHAPE of data coming IN (requests) and
#   going OUT (responses). They are NOT the same as DB models.
#
#   DB Model  = maps to a database table. Has ALL columns.
#   Schema    = defines what the API accepts/returns. Subset of data.
#
#   Why separate?
#     - Never expose password_hash to the client (response schema)
#     - Validate input before it hits the database (request schema)
#     - API contract is explicit and documented in Swagger automatically
#
# PYDANTIC VALIDATION:
#   FastAPI passes request body → Pydantic validates automatically.
#   If validation fails → FastAPI returns 422 Unprocessable Entity.
#   No manual validation code needed.
# ============================================================

from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
from uuid import UUID
from datetime import datetime
import re


# ── REQUEST SCHEMAS (what client sends TO us) ─────────────────

class RegisterRequest(BaseModel):
    """
    Schema for POST /auth/register request body.
    
    Pydantic validates every field automatically:
      - full_name must be a string, at least 2 chars
      - phone must match Indian mobile format
      - password must be strong enough
      - email is optional but must be valid if provided
    
    If ANY validation fails → FastAPI returns 422 with clear error message.
    No try/except needed in route code.
    """

    full_name: str = Field(
        ...,
        min_length=2,
        max_length=100,
        description="User's full name",
        # ... = required field (no default)
        # min_length/max_length validated automatically
        examples=["Aniket Kumar"]
    )

    phone: str = Field(
        ...,
        description="Indian mobile number (10 digits)",
        examples=["9876543210"]
    )

    password: str = Field(
        ...,
        min_length=8,
        description="Password (min 8 chars, must contain uppercase, lowercase, number)",
        examples=["SecurePass123"]
    )

    email: Optional[EmailStr] = Field(
        None,
        description="Optional email address",
        examples=["aniket@example.com"]
    )
    # EmailStr = pydantic's email validator.
    # Checks format (has @, has domain, etc.)
    # Import from pydantic[email] — needs email-validator package.

    role: Optional[str] = Field(
        "customer",
        description="User role: customer, vendor, or agent"
    )

    # ── Custom validators ─────────────────────────────────────
    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """
        Validate Indian mobile number.
        Must be exactly 10 digits, starting with 6-9.
        Examples: 9876543210, 7012345678
        
        @field_validator runs BEFORE the field is set.
        cls = the schema class (not an instance).
        v = the value being validated.
        Return the value (possibly transformed) or raise ValueError.
        """
        # Remove spaces and dashes if user includes them
        cleaned = re.sub(r"[\s\-]", "", v)

        if not re.match(r"^[6-9]\d{9}$", cleaned):
            raise ValueError(
                "Phone must be a valid 10-digit Indian mobile number "
                "(starting with 6, 7, 8, or 9)"
            )
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        """
        Enforce password strength rules:
          - At least 8 characters (already in Field min_length)
          - At least one uppercase letter
          - At least one lowercase letter
          - At least one digit
        
        WHY? Weak passwords are the #1 account security risk.
        Enforcing at API level means every client (web, mobile) benefits.
        """
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not re.search(r"[a-z]", v):
            raise ValueError("Password must contain at least one lowercase letter")
        if not re.search(r"\d", v):
            raise ValueError("Password must contain at least one number")
        return v

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        allowed = {"customer", "vendor", "agent"}
        if v not in allowed:
            raise ValueError(f"Role must be one of: {', '.join(allowed)}")
        return v


class LoginRequest(BaseModel):
    """
    Schema for POST /auth/login request body.
    Simple — just phone and password.
    """
    phone: str = Field(..., description="Registered phone number")
    password: str = Field(..., description="Account password")


class RefreshTokenRequest(BaseModel):
    """
    Schema for POST /auth/refresh.
    Client sends their refresh token to get a new access token.
    """
    refresh_token: str = Field(..., description="Valid refresh token")


# ── RESPONSE SCHEMAS (what we send BACK to client) ────────────

class UserResponse(BaseModel):
    """
    User data safe to return to the client.
    
    NEVER include password_hash here.
    Only include fields the client actually needs.
    
    model_config with from_attributes=True tells Pydantic:
    "You can create this from a SQLAlchemy model object,
    not just from a dict."
    This is needed because SQLAlchemy returns objects, not dicts.
    """
    id: UUID
    full_name: str
    phone: str
    email: Optional[str]
    role: str
    profile_pic_url: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}
    # from_attributes=True = allows:
    #   UserResponse.model_validate(user_orm_object)
    # Pydantic reads attributes from the SQLAlchemy User object.


class AuthResponse(BaseModel):
    """
    Response for both register and login endpoints.
    Contains tokens and user data.
    """
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    # token_type = "bearer" is the OAuth 2.0 standard.
    # Client sends: Authorization: Bearer <access_token>
    user: UserResponse


class RefreshResponse(BaseModel):
    """Response for the refresh token endpoint."""
    access_token: str
    token_type: str = "bearer"


class MessageResponse(BaseModel):
    """Generic success message response."""
    message: str
    success: bool = True