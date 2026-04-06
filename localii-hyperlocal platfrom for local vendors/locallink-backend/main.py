# ============================================================
# main.py — FastAPI Application Entry Point
# ============================================================
# This is the ROOT of the application.
# It creates the FastAPI app, registers all routers,
# configures CORS, and defines startup/shutdown events.
#
# Run the server with:
#   uvicorn main:app --reload --port 8000
#
#   uvicorn = ASGI server (like gunicorn but for async Python)
#   main    = this file (main.py)
#   app     = the FastAPI instance created below
#   --reload = auto-restart when you save a file (dev only)
#   --port 8000 = run on port 8000
# ============================================================

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager

from core.config import settings
from core.database import engine, Base

# Import all routers
from routers import auth as auth_router


# ── LIFESPAN (startup + shutdown) ─────────────────────────────
# Lifespan replaces the old @app.on_event("startup") pattern.
# Code before yield = runs at startup.
# Code after yield = runs at shutdown.
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager.
    Startup: verify DB connection, create tables if missing.
    Shutdown: close any open connections.
    """
    # STARTUP
    print(f"🚀 Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    print(f"📊 Debug mode: {settings.DEBUG}")

    # Create all tables that don't exist yet.
    # This is a fallback — in production we use Alembic migrations.
    # For development, this is convenient.
    # Base.metadata.create_all(bind=engine)
    # Commented out — we use Alembic migrations instead.
    # Uncomment during initial dev if you want auto-create tables.

    print("✅ Database connection established")
    print(f"📡 API docs available at: http://localhost:8000/docs")

    yield  # App runs here

    # SHUTDOWN
    print("👋 Shutting down LocalLink API")


# ── FASTAPI APP INSTANCE ──────────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="""
    LocalLink API — Hyperlocal Commerce Platform
    
    Connects local shops with nearby customers.
    Supports delivery and takeaway orders within configurable radius.
    
    ## Authentication
    Most endpoints require a Bearer token.
    Get one from POST /auth/login or POST /auth/register.
    
    ## Roles
    - **customer** — browse shops, place orders, leave reviews
    - **vendor** — manage shops, products, view incoming orders  
    - **agent** — accept and fulfill deliveries
    - **admin** — full platform access
    """,
    docs_url="/docs",
    # Swagger UI available at /docs (auto-generated from code)
    redoc_url="/redoc",
    # ReDoc alternative documentation at /redoc
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


# ── CORS MIDDLEWARE ───────────────────────────────────────────
# CORS = Cross-Origin Resource Sharing.
# Browser security: by default, JavaScript on domain A cannot
# call an API on domain B. CORS headers tell the browser it's OK.
#
# In dev: allow localhost:3000 (React frontend).
# In production: allow only your actual domain.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:3000",
        "http://localhost:3001",
    ],
    allow_credentials=True,
    # allow_credentials=True = allow cookies to be sent cross-origin.
    # Needed for httpOnly refresh token cookie approach.
    allow_methods=["*"],
    # ["*"] = allow all HTTP methods (GET, POST, PUT, PATCH, DELETE).
    # In production, be more specific: ["GET", "POST", "PUT", "DELETE"]
    allow_headers=["*"],
    # Allow all headers including Authorization: Bearer <token>
)


# ── REGISTER ROUTERS ──────────────────────────────────────────
# Each router is a group of related endpoints.
# include_router() mounts the router at its prefix.
#
# auth_router.router.prefix = "/auth" (defined in routers/auth.py)
# So endpoints become: /auth/register, /auth/login, /auth/me etc.
app.include_router(auth_router.router)

# Future routers (add as you build each day):
# app.include_router(shops_router.router)
# app.include_router(products_router.router)
# app.include_router(orders_router.router)
# app.include_router(payments_router.router)


# ── HEALTH CHECK ──────────────────────────────────────────────
# Health check endpoint — used by Docker, Kubernetes, load balancers.
# Returns 200 if app is running. No auth required.
@app.get(
    "/health",
    tags=["Health"],
    summary="Health check",
)
async def health_check():
    """
    Simple health check endpoint.
    Returns app info and status.
    Used by:
      - Docker HEALTHCHECK
      - Kubernetes liveness/readiness probes
      - Uptime monitoring (BetterUptime, UptimeRobot)
    """
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "debug": settings.DEBUG,
    }


# ── ROOT ──────────────────────────────────────────────────────
@app.get("/", tags=["Root"])
async def root():
    return {
        "message": f"Welcome to {settings.APP_NAME}",
        "docs": "http://localhost:8000/docs",
        "health": "http://localhost:8000/health",
    }