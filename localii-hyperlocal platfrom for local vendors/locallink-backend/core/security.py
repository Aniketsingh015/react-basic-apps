# ============================================================
# core/security.py
# ============================================================
# WHAT THIS FILE DOES:
#   All cryptographic operations in one place:
#     1. Password hashing with bcrypt
#     2. JWT access token creation and verification
#     3. JWT refresh token creation and verification
#
# CONCEPTS:
#   JWT = JSON Web Token. Three parts: header.payload.signature
#     - Header: algorithm used (HS256)
#     - Payload: data we store (user_id, role, expiry)
#     - Signature: HMAC-SHA256 of header+payload using our secret
#   
#   WHY JWT?
#     Stateless — server doesn't store sessions anywhere.
#     Client sends token with every request.
#     Server verifies signature (no DB lookup needed).
#     Scales to millions of users easily.
#
#   OAuth 2.0 Flow we implement:
#     Login → access_token (15 min) + refresh_token (7 days)
#     Access token used for API calls.
#     When access expires → send refresh_token → get new access_token.
#     When refresh expires → user must login again.
# ============================================================

from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import HTTPException, status
from core.config import settings


# ── PASSWORD HASHING ──────────────────────────────────────────
# CryptContext sets up the hashing algorithm.
# bcrypt is the industry standard for password hashing.
#
# WHY NOT SHA256 OR MD5?
#   MD5/SHA256 are FAST — great for files, terrible for passwords.
#   Attacker with GPU can try billions of passwords per second.
#   bcrypt is deliberately SLOW (work factor / rounds).
#   default rounds = 12 means: each hash takes ~100ms.
#   100ms is fine for login. Makes brute force take years.
#
# deprecated="auto" = automatically handle old hash formats.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain_password: str) -> str:
    """
    Hash a plain text password using bcrypt.
    
    Input:  "mypassword123"
    Output: "$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW"
    
    The output includes the salt (random data) baked in.
    Same password hashed twice → different outputs (salt is random).
    That's intentional — prevents rainbow table attacks.
    """
    return pwd_context.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify a plain password against a bcrypt hash.
    
    bcrypt extracts the salt from the hash, re-hashes the plain
    password with that same salt, and compares.
    
    Returns True if match, False if wrong password.
    Never returns the plain password — one-way function.
    """
    return pwd_context.verify(plain_password, hashed_password)


# ── JWT TOKEN CREATION ────────────────────────────────────────
# TOKEN_TYPE constants — stored in token payload.
# Lets us reject a refresh token used where access token expected.
ACCESS_TOKEN_TYPE  = "access"
REFRESH_TOKEN_TYPE = "refresh"


def create_access_token(user_id: str, role: str) -> str:
    """
    Create a short-lived JWT access token.
    
    Payload (what's stored inside the token):
        sub  = user_id (subject — who this token belongs to)
        role = user's role (customer/vendor/agent/admin)
        type = "access" (so we can reject refresh tokens here)
        exp  = expiry timestamp (set by python-jose automatically)
        iat  = issued at timestamp
    
    The payload is BASE64 encoded, NOT encrypted.
    Anyone can decode it and read the payload.
    But they CANNOT modify it without invalidating the signature.
    NEVER put sensitive data (password, credit card) in JWT payload.
    
    Returns: JWT string like "eyJhbGci...header.payload.signature"
    """
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.JWT_ACCESS_EXPIRE_MINUTES)

    payload = {
        "sub": str(user_id),          # subject — identifies the user
        "role": role,                  # role — used for authorization
        "type": ACCESS_TOKEN_TYPE,     # token type guard
        "iat": now,                    # issued at
        "exp": expire,                 # expiry — jose auto-rejects expired tokens
    }

    # jwt.encode() = creates the JWT.
    # Signs the payload using JWT_ACCESS_SECRET with HS256 algorithm.
    # HS256 = HMAC-SHA256. Symmetric — same key signs and verifies.
    token = jwt.encode(
        payload,
        settings.JWT_ACCESS_SECRET,
        algorithm="HS256"
    )
    return token


def create_refresh_token(user_id: str) -> str:
    """
    Create a long-lived JWT refresh token.
    
    Refresh token has LESS data in payload by design.
    It's only used to get a new access token — doesn't need role.
    Uses a DIFFERENT secret than access token.
    
    If access secret is somehow leaked, refresh tokens are still safe.
    """
    now = datetime.now(timezone.utc)
    expire = now + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS)

    payload = {
        "sub": str(user_id),
        "type": REFRESH_TOKEN_TYPE,
        "iat": now,
        "exp": expire,
    }

    token = jwt.encode(
        payload,
        settings.JWT_REFRESH_SECRET,
        algorithm="HS256"
    )
    return token


# ── JWT TOKEN VERIFICATION ────────────────────────────────────
def verify_access_token(token: str) -> dict:
    """
    Verify and decode a JWT access token.
    
    What this checks:
      1. Signature valid (token not tampered with)
      2. Token not expired
      3. Token type is "access" (not a refresh token being misused)
    
    Returns the payload dict if valid.
    Raises HTTPException 401 if anything is wrong.
    
    This is called in EVERY protected endpoint via the middleware.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
        # WWW-Authenticate header tells client HOW to authenticate.
        # "Bearer" means: send a Bearer token in Authorization header.
    )

    try:
        # jwt.decode() does three things:
        #   1. Verifies the signature using JWT_ACCESS_SECRET
        #   2. Checks the exp claim — raises JWTError if expired
        #   3. Returns the payload dict if everything is valid
        payload = jwt.decode(
            token,
            settings.JWT_ACCESS_SECRET,
            algorithms=["HS256"]
        )

        # Extract user_id from "sub" claim
        user_id: Optional[str] = payload.get("sub")
        if user_id is None:
            raise credentials_exception

        # Guard: reject if someone sends a refresh token here
        token_type = payload.get("type")
        if token_type != ACCESS_TOKEN_TYPE:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type. Access token required.",
            )

        return payload

    except JWTError:
        # JWTError covers: expired token, invalid signature, malformed token.
        # We raise the same 401 for all cases — don't reveal WHY it failed.
        # Security principle: don't give attackers information.
        raise credentials_exception


def verify_refresh_token(token: str) -> dict:
    """
    Verify and decode a JWT refresh token.
    Uses JWT_REFRESH_SECRET (different from access secret).
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_REFRESH_SECRET,
            algorithms=["HS256"]
        )

        user_id: Optional[str] = payload.get("sub")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token",
            )

        token_type = payload.get("type")
        if token_type != REFRESH_TOKEN_TYPE:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type. Refresh token required.",
            )

        return payload

    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )