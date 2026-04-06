# ============================================================
# middleware/auth_middleware.py
# ============================================================
# WHAT IS MIDDLEWARE?
#   Code that runs on EVERY request before it reaches the route handler.
#   Like a security guard at the entrance — checks credentials
#   before letting the request in.
#
# FASTAPI APPROACH:
#   FastAPI uses "dependencies" instead of traditional middleware
#   for per-route auth. This is more flexible — some routes require
#   auth, some don't. Some routes require specific roles.
#
# HOW IT WORKS:
#   Route declares: current_user = Depends(get_current_user)
#   FastAPI calls get_current_user() before the route runs.
#   If token is valid → injects the User object into the route.
#   If token is invalid → returns 401 before route even runs.
#
# THREE DEPENDENCY LEVELS:
#   get_current_user  → any authenticated user
#   require_customer  → must be a customer
#   require_vendor    → must be a verified vendor
#   require_admin     → must be an admin
# ============================================================

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from core.database import get_db
from core.security import verify_access_token
from models.user import User, UserRole


# ── TOKEN EXTRACTION ──────────────────────────────────────────
# HTTPBearer is a FastAPI security utility.
# It reads the Authorization header and extracts the Bearer token.
#
# When a route uses Depends(bearer_scheme):
#   FastAPI looks for: Authorization: Bearer <token>
#   If header missing → returns 403 automatically
#   If found → passes HTTPAuthorizationCredentials object to the function
#
# auto_error=False means: don't auto-return 403 if header missing.
# We handle the error ourselves (better error messages).
bearer_scheme = HTTPBearer(auto_error=False)


# ── CORE DEPENDENCY: get_current_user ─────────────────────────
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    FastAPI dependency that extracts and validates the JWT token,
    then loads and returns the current user from the database.
    
    This is the CORE auth dependency. All other auth dependencies
    call this one first (dependency chaining).
    
    Flow:
      1. Extract Bearer token from Authorization header
      2. Verify JWT signature and expiry
      3. Extract user_id from token payload
      4. Load user from DB (verify user still exists and is active)
      5. Return User object → injected into route handler
    
    Usage in a route:
        @router.get("/protected")
        def protected_route(current_user: User = Depends(get_current_user)):
            return {"user_id": str(current_user.id)}
    """

    # STEP 1: Check Authorization header exists
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header missing. Send: Authorization: Bearer <token>",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    # credentials.credentials = the raw token string after "Bearer "
    # "Bearer eyJhbGci..." → token = "eyJhbGci..."

    # STEP 2: Verify the JWT token
    # verify_access_token raises HTTPException 401 if invalid.
    payload = verify_access_token(token)

    # STEP 3: Extract user_id from payload
    user_id: str = payload.get("sub")

    # STEP 4: Load user from DB
    # Why load from DB even though user_id is in token?
    #   - User may have been deleted since token was issued
    #   - User role may have changed
    #   - We need the full User object for authorization checks
    user = (
        db.query(User)
        .filter(User.id == user_id, User.deleted_at == None)
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or deactivated.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # STEP 5: Return user → injected into route
    return user


# ── OPTIONAL AUTH: may or may not be logged in ────────────────
async def get_optional_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """
    Like get_current_user but returns None if not authenticated.
    
    Use for routes that work for both guests and logged-in users.
    Example: Browse shops (works without login, but logged-in users
    get personalized results).
    """
    if not credentials:
        return None

    try:
        payload = verify_access_token(credentials.credentials)
        user_id = payload.get("sub")
        user = db.query(User).filter(User.id == user_id, User.deleted_at == None).first()
        return user
    except HTTPException:
        return None


# ── ROLE-BASED DEPENDENCIES ───────────────────────────────────
# These are dependency FACTORIES — functions that return dependencies.
# They call get_current_user first, then check the role.
# This is called DEPENDENCY CHAINING in FastAPI.

def require_role(*roles: UserRole):
    """
    Factory that creates a dependency requiring specific roles.
    
    Usage:
        # Require vendor role
        @router.post("/shops")
        def create_shop(
            current_user: User = Depends(require_role(UserRole.vendor))
        ):
            ...
        
        # Require vendor OR admin
        @router.delete("/shops/{id}")
        def delete_shop(
            current_user: User = Depends(require_role(UserRole.vendor, UserRole.admin))
        ):
            ...
    """
    async def role_dependency(
        current_user: User = Depends(get_current_user)
    ) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role(s): {[r.value for r in roles]}",
            )
        return current_user

    return role_dependency


# ── CONVENIENCE DEPENDENCIES (pre-built role checks) ──────────
# These are the dependencies you'll use most often in routes.

# Any authenticated user (customer, vendor, agent, admin)
require_auth = get_current_user

# Must be a customer
require_customer = require_role(UserRole.customer)

# Must be a vendor
require_vendor = require_role(UserRole.vendor)

# Must be a delivery agent
require_agent = require_role(UserRole.agent)

# Must be an admin
require_admin = require_role(UserRole.admin)

# Vendor OR admin (admin can do what vendors do)
require_vendor_or_admin = require_role(UserRole.vendor, UserRole.admin)

# Any authenticated user can do this (all roles)
require_any = require_role(
    UserRole.customer, UserRole.vendor,
    UserRole.agent, UserRole.admin
)