# ============================================================
# models/user.py
# ============================================================
# WHAT IS AN ORM MODEL?
#   A Python class that represents a database table.
#   Instead of writing SQL strings, you work with Python objects.
#   SQLAlchemy translates Python → SQL automatically.
#
#   Without ORM:  db.execute("SELECT * FROM users WHERE id = ?", [id])
#   With ORM:     db.query(User).filter(User.id == id).first()
#
#   Benefits:
#     - Type safety (Python types, not raw strings)
#     - SQL injection protection (parameters are escaped automatically)
#     - Database-agnostic (switch from PostgreSQL to MySQL by changing one line)
#     - IDE autocomplete works on model fields
#
# IMPORTANT: This model mirrors your Supabase users table EXACTLY.
#   Column names, types, and constraints must match.
# ============================================================

import uuid
from sqlalchemy import Column, String, Boolean, Float, Text, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
import enum
from core.database import Base


# ── Python Enum for user roles ────────────────────────────────
# Mirrors the user_role_enum we created in PostgreSQL.
# Python enum gives us type safety in code.
# SAEnum connects it to the PostgreSQL ENUM type.
class UserRole(str, enum.Enum):
    customer = "customer"
    vendor   = "vendor"
    agent    = "agent"
    admin    = "admin"


# ── User ORM Model ────────────────────────────────────────────
class User(Base):
    """
    SQLAlchemy ORM model for the users table.
    
    Inherits from Base — this registers the model with SQLAlchemy.
    SQLAlchemy knows about all Base subclasses and can:
      - Create tables from them (Base.metadata.create_all)
      - Query them (db.query(User))
      - Map DB rows to User objects automatically
    """

    __tablename__ = "users"
    # __tablename__ = the exact table name in PostgreSQL.
    # Must match the CREATE TABLE name exactly.

    # ── Columns ──────────────────────────────────────────────
    # Column() = defines a table column in the ORM.
    # Arguments:
    #   First arg  = SQLAlchemy type (maps to PostgreSQL type)
    #   primary_key = this is the PK
    #   default     = Python-side default (different from DB default)
    #   nullable    = whether NULL is allowed
    #   unique      = enforce uniqueness

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        # uuid.uuid4 = Python function called on INSERT to generate UUID.
        # We use Python-side default here so SQLAlchemy knows the id
        # immediately after INSERT (before DB responds).
    )

    full_name = Column(String, nullable=False)

    phone = Column(String, nullable=False, unique=True)
    # unique=True → SQLAlchemy adds a UNIQUE constraint.

    email = Column(String, unique=True, nullable=True)
    # nullable=True is the default. Written explicitly for clarity.

    password_hash = Column(String, nullable=False)
    # We store the HASHED password, never plain text.
    # The column name is password_hash to make this obvious.
    # This column does NOT exist in our Supabase schema — we add it.
    # (Supabase Auth would handle this, but we're building custom auth.)

    profile_pic_url = Column(Text, nullable=True)

    role = Column(
        SAEnum(UserRole, name="user_role_enum", create_type=False),
        # create_type=False = the ENUM already exists in PostgreSQL.
        # Don't try to create it again. We already ran our SQL schema.
        nullable=False,
        default=UserRole.customer,
        server_default="customer",
        # server_default = the DEFAULT value set at DB level.
        # This matches DEFAULT 'customer' in our CREATE TABLE.
    )

    default_lat    = Column(Float, nullable=True)
    default_lng    = Column(Float, nullable=True)
    default_address = Column(Text, nullable=True)
    fcm_token      = Column(String, nullable=True)

    # ── Audit timestamps ──────────────────────────────────────
    created_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        # server_default=func.now() → DEFAULT now() in PostgreSQL.
        # Set by DB on INSERT. We never pass this manually.
        nullable=False,
    )

    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        # onupdate=func.now() → SQLAlchemy automatically sets this
        # column to now() whenever the row is updated.
        # This complements our DB trigger — double protection.
        nullable=False,
    )

    deleted_at = Column(
        TIMESTAMP(timezone=True),
        nullable=True,
        default=None,
        # Soft delete column. NULL = active user.
    )

    # ── Python helpers ────────────────────────────────────────
    @property
    def is_deleted(self) -> bool:
        """Check if user is soft-deleted."""
        return self.deleted_at is not None

    @property
    def is_active(self) -> bool:
        """Check if user is active (not soft-deleted)."""
        return self.deleted_at is None

    def __repr__(self) -> str:
        """String representation for debugging."""
        return f"<User id={self.id} phone={self.phone} role={self.role}>"