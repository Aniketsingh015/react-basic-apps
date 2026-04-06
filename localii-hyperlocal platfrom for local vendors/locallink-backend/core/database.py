# ============================================================
# core/database.py
# ============================================================
# WHAT THIS FILE DOES:
#   Sets up the SQLAlchemy connection to Supabase PostgreSQL.
#   Creates three things every SQLAlchemy project needs:
#     1. engine     — the actual DB connection
#     2. SessionLocal — factory that creates DB sessions
#     3. Base       — parent class all ORM models inherit from
#
# CONCEPTS EXPLAINED:
#   Engine  = the connection to PostgreSQL. One per app.
#   Session = a unit of work. Open → run queries → commit/rollback → close.
#             Like a transaction wrapper. One per request.
#   ORM     = Object Relational Mapper. Write Python classes,
#             SQLAlchemy converts them to SQL automatically.
# ============================================================

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from core.config import settings


# ── ENGINE ───────────────────────────────────────────────────
# The engine is the core connection to PostgreSQL.
# create_engine() reads the DATABASE_URL and sets up connection pooling.
#
# Connection pooling = instead of opening/closing a new DB connection
# for every request (slow), we maintain a POOL of open connections
# and reuse them. Much faster at scale.
#
# pool_pre_ping=True:
#   Before giving a connection from the pool, test if it's still alive.
#   Prevents "connection lost" errors after DB restarts.
#
# pool_size=10:
#   Keep 10 connections open at all times. For production, tune this.
#
# max_overflow=20:
#   If pool is full, allow up to 20 extra temporary connections.
#   Total max = pool_size + max_overflow = 30 concurrent DB connections.
engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    echo=settings.DEBUG,
    # echo=True means: print every SQL query to console.
    # VERY useful for debugging. Set to False in production.
)


# ── SESSION FACTORY ───────────────────────────────────────────
# SessionLocal is a CLASS (factory) that creates Session objects.
# Every HTTP request gets its own session → queries → session closed.
#
# autocommit=False:
#   Don't auto-save changes. You must explicitly call session.commit().
#   This lets you rollback if something goes wrong mid-request.
#
# autoflush=False:
#   Don't auto-send pending changes to DB before queries.
#   We control exactly when data is written.
#
# bind=engine:
#   Which database does this session connect to? Our engine above.
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)


# ── BASE ──────────────────────────────────────────────────────
# All ORM model classes inherit from Base.
# Base tracks all your models and can create tables from them.
# When you write: class User(Base) — Base knows about the User model.
Base = declarative_base()


# ── DEPENDENCY: get_db ────────────────────────────────────────
# This is a FastAPI DEPENDENCY — a function that runs before each
# route handler and provides a value (the DB session).
#
# HOW IT WORKS:
#   FastAPI sees "db: Session = Depends(get_db)" in a route parameter.
#   It calls get_db(), which opens a session.
#   The route handler runs with that session.
#   After the route completes (success OR error), finally: runs.
#   finally: ensures session is ALWAYS closed — no connection leaks.
#
# yield = turns this into a generator function.
#   Everything before yield → setup (open session).
#   yield db → give the session to the route.
#   Everything after yield → teardown (close session).
def get_db():
    """
    FastAPI dependency that provides a database session.
    
    Usage in a route:
        from core.database import get_db
        from sqlalchemy.orm import Session
        from fastapi import Depends
        
        @router.get("/something")
        def my_route(db: Session = Depends(get_db)):
            result = db.query(User).all()
            return result
    
    The session is automatically closed after the request,
    even if an exception occurs.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()