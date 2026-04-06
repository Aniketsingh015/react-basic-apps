# ============================================================
# core/config.py
# ============================================================
# WHAT THIS FILE DOES:
#   Loads all environment variables from .env file using
#   pydantic-settings. Every secret and config value lives
#   here. The rest of the app imports from this file.
#
# WHY PYDANTIC SETTINGS?
#   - Auto-reads from .env file
#   - Type-validates every variable (DATABASE_URL must be a string)
#   - Gives helpful error if a required variable is missing
#   - One place to see ALL configuration
# ============================================================

from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """
    All app configuration loaded from environment variables.
    Pydantic reads from .env automatically when you use BaseSettings.
    
    How it works:
      - Define a field with a type → pydantic reads matching env var
      - If env var missing → pydantic raises an error at startup
      - If type doesn't match → pydantic raises an error at startup
      This means you catch config problems immediately, not mid-request.
    """

    # ── Database ─────────────────────────────────────────────
    DATABASE_URL: str
    # This is the full PostgreSQL connection string.
    # SQLAlchemy uses this to know WHERE to connect.
    # Format: postgresql://user:password@host:port/dbname

    # ── JWT Configuration ─────────────────────────────────────
    JWT_ACCESS_SECRET: str
    # Secret key used to SIGN access tokens.
    # Signing = cryptographically proves the token came from us.
    # If someone changes the token payload, signature becomes invalid.

    JWT_REFRESH_SECRET: str
    # DIFFERENT secret for refresh tokens.
    # Why different? If access secret leaks, refresh tokens still safe.
    # Defense in depth.

    JWT_ACCESS_EXPIRE_MINUTES: int = 15
    # Access token lives for 15 minutes.
    # Short lifespan = stolen token becomes useless quickly.
    # Default value (= 15) means it works even if not in .env

    JWT_REFRESH_EXPIRE_DAYS: int = 7
    # Refresh token lives for 7 days.
    # Used ONLY to get a new access token when the old one expires.
    # Stored securely (httpOnly cookie in frontend).

    # ── App Settings ──────────────────────────────────────────
    APP_NAME: str = "LocalLink API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    FRONTEND_URL: str = "http://localhost:3000"

    class Config:
        """
        Pydantic config class.
        env_file = ".env" tells pydantic WHERE to read variables from.
        case_sensitive = False means DATABASE_URL and database_url both work.
        """
        env_file = ".env"
        case_sensitive = False


# lru_cache means: call get_settings() 100 times → reads .env only ONCE.
# Caches the Settings object after first creation. Efficient.
@lru_cache()
def get_settings() -> Settings:
    return Settings()


# Convenience: import settings directly anywhere in the app.
# Usage in other files: from core.config import settings
settings = get_settings()