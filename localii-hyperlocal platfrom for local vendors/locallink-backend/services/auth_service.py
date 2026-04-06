# ============================================================
# services/auth_service.py
# ============================================================
# WHAT IS A SERVICE LAYER?
#   The service layer contains all BUSINESS LOGIC.
#   Routers (endpoints) should be thin — just receive request,
#   call service, return response.
#   Services are where the actual work happens.
#
# WHY SEPARATE SERVICE FROM ROUTER?
#   1. Testability — you can unit test services without HTTP.
#   2. Reusability — multiple routes can call the same service.
#   3. Separation of concerns — router handles HTTP, service handles logic.
#   4. Readability — route files stay clean and short.
#
# PATTERN: Router → calls → Service → calls → ORM Model → DB
# ============================================================

from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException, status
from uuid import UUID

from models.user import User, UserRole
from schemas.auth import RegisterRequest, LoginRequest
from core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    verify_refresh_token,
)


class AuthService:
    """
    Authentication service — handles all auth business logic.
    
    Pattern: instantiate with a DB session, call methods.
    The session is injected (dependency injection pattern).
    
    Usage in router:
        service = AuthService(db)
        result = service.register(request_data)
    """

    def __init__(self, db: Session):
        """
        Constructor receives a SQLAlchemy session.
        
        Dependency Injection: instead of creating a DB connection inside
        the service, we receive it from outside. This makes testing easy
        (inject a test DB, not the real one) and avoids connection leaks.
        """
        self.db = db

    # ── REGISTER ──────────────────────────────────────────────
    def register(self, data: RegisterRequest) -> dict:
        """
        Register a new user.
        
        Steps:
          1. Check phone not already registered
          2. Check email not already taken (if provided)
          3. Hash the password
          4. Create User ORM object
          5. Save to database
          6. Generate tokens
          7. Return tokens + user data
        
        Args:
            data: RegisterRequest pydantic schema (already validated)
        
        Returns:
            dict with access_token, refresh_token, user
        
        Raises:
            HTTPException 409 if phone or email already registered
            HTTPException 500 if unexpected DB error
        """

        # STEP 1: Check for duplicate phone
        # db.query(User) = start a SELECT query on the users table
        # .filter() = adds WHERE clause
        # .first() = LIMIT 1, returns object or None
        existing_phone = (
            self.db.query(User)
            .filter(User.phone == data.phone)
            .first()
        )
        if existing_phone:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Phone number already registered. Please login.",
            )
            # 409 Conflict = the resource already exists.
            # More specific than 400 Bad Request.

        # STEP 2: Check for duplicate email (only if email provided)
        if data.email:
            existing_email = (
                self.db.query(User)
                .filter(User.email == data.email)
                .first()
            )
            if existing_email:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Email already registered with another account.",
                )

        # STEP 3: Hash the password
        # NEVER store plain text passwords. Ever.
        password_hash = hash_password(data.password)

        # STEP 4: Create the User ORM object
        # This does NOT save to DB yet. Just creates a Python object.
        new_user = User(
            full_name=data.full_name,
            phone=data.phone,
            email=data.email,
            password_hash=password_hash,
            role=UserRole(data.role),
        )

        # STEP 5: Save to database
        try:
            self.db.add(new_user)
            # db.add() = tell SQLAlchemy "track this object, insert it"
            # Still not saved yet — it's in the "pending" state.

            self.db.commit()
            # commit() = execute the INSERT SQL and save permanently.
            # If anything fails before this line → nothing was saved.
            # This is the ACID transaction guarantee.

            self.db.refresh(new_user)
            # refresh() = reload the object from DB.
            # After INSERT, DB fills in server-side defaults
            # (created_at, updated_at). refresh() gets those values
            # back into our Python object.

        except IntegrityError:
            # IntegrityError = DB constraint violated.
            # Could be UNIQUE violation or NOT NULL violation.
            # Even though we checked above, this handles race conditions
            # (two requests at the exact same millisecond).
            self.db.rollback()
            # rollback() = undo any pending changes. Clean state.
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Registration failed — user already exists.",
            )

        # STEP 6: Generate tokens
        access_token  = create_access_token(str(new_user.id), new_user.role.value)
        refresh_token = create_refresh_token(str(new_user.id))

        # STEP 7: Return the data
        return {
            "access_token":  access_token,
            "refresh_token": refresh_token,
            "token_type":    "bearer",
            "user":          new_user,
        }

    # ── LOGIN ─────────────────────────────────────────────────
    def login(self, data: LoginRequest) -> dict:
        """
        Authenticate a user with phone + password.
        
        Steps:
          1. Find user by phone
          2. Check account is not deleted
          3. Verify password against stored hash
          4. Generate new tokens
          5. Return tokens + user data
        
        Security note: steps 1, 2, 3 all return the SAME error message
        ("Invalid credentials"). This prevents user enumeration attacks
        where an attacker probes which phones are registered.
        """

        # STEP 1: Find user by phone
        user = (
            self.db.query(User)
            .filter(User.phone == data.phone)
            .first()
        )

        # STEP 2 & 3: Verify user exists and password is correct
        # We check BOTH before raising error — same error message either way.
        # This prevents attacker from knowing if phone exists.
        if not user or not verify_password(data.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid phone number or password.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        # Check soft delete
        if user.is_deleted:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account has been deactivated. Contact support.",
            )

        # STEP 4: Generate fresh tokens
        access_token  = create_access_token(str(user.id), user.role.value)
        refresh_token = create_refresh_token(str(user.id))

        return {
            "access_token":  access_token,
            "refresh_token": refresh_token,
            "token_type":    "bearer",
            "user":          user,
        }

    # ── REFRESH TOKEN ─────────────────────────────────────────
    def refresh_access_token(self, refresh_token: str) -> dict:
        """
        Issue a new access token using a valid refresh token.
        
        OAuth 2.0 refresh token flow:
          1. Client sends refresh_token
          2. We verify it's valid and not expired
          3. We look up the user
          4. We return a NEW access token
          5. We do NOT rotate the refresh token (keep same one)
             (Rotation is more secure but adds complexity — V2 feature)
        """

        # Verify the refresh token (raises 401 if invalid/expired)
        payload = verify_refresh_token(refresh_token)
        user_id = payload.get("sub")

        # Look up current user state (role may have changed since token issued)
        user = self.db.query(User).filter(User.id == user_id).first()

        if not user or user.is_deleted:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or deactivated.",
            )

        # Issue new access token with current role
        new_access_token = create_access_token(str(user.id), user.role.value)

        return {
            "access_token": new_access_token,
            "token_type":   "bearer",
        }

    # ── GET CURRENT USER ──────────────────────────────────────
    def get_current_user(self, user_id: str) -> User:
        """
        Fetch the currently authenticated user's full profile.
        Called by the /auth/me endpoint.
        
        user_id comes from the JWT token (extracted by middleware).
        """
        user = (
            self.db.query(User)
            .filter(User.id == user_id, User.deleted_at == None)
            .first()
        )

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )

        return user