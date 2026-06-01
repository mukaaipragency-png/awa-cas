"""
AWA-CAS FastAPI Application Entry Point
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
import sentry_sdk
from prometheus_fastapi_instrumentator import Instrumentator

from app.core.config import settings
from app.core.database import init_db
from app.api.v1.router import api_router
from app.middleware.rate_limiter import RateLimitMiddleware
from app.middleware.audit import AuditMiddleware
from app.middleware.tenant import TenantMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events"""
    # Startup
    await init_db()
    print(f"🚀 {settings.APP_NAME} v{settings.APP_VERSION} started [{settings.APP_ENV}]")
    yield
    # Shutdown
    print("👋 AWA-CAS shutting down...")


# ── Initialize Sentry ─────────────────────────────────────────────────────
if settings.SENTRY_DSN:
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.APP_ENV,
        traces_sample_rate=0.1,
    )


# ── Create FastAPI App ────────────────────────────────────────────────────
app = FastAPI(
    title="Automate With AI — Communication Automation System",
    description="""
    **AWA-CAS** is an enterprise AI communication platform for Tanzania.

    ## Features
    - 📧 AI Email Automation (Gmail + Claude AI)
    - 💬 WhatsApp Business Automation
    - 🧠 RAG Knowledge Base (Swahili/English)
    - 🤖 Multi-Agent System
    - 📊 Analytics Dashboard
    - 🔒 Enterprise Security & Governance

    **Brand:** Automate With AI Tanzania
    """,
    version=settings.APP_VERSION,
    docs_url="/docs" if not settings.is_production else None,
    redoc_url="/redoc" if not settings.is_production else None,
    lifespan=lifespan,
)


# ── Middleware ────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(TenantMiddleware)
app.add_middleware(AuditMiddleware)


# ── Prometheus Metrics ────────────────────────────────────────────────────
if settings.PROMETHEUS_ENABLED:
    Instrumentator().instrument(app).expose(app)


# ── Routes ────────────────────────────────────────────────────────────────
app.include_router(api_router, prefix=settings.api_v1_prefix)


# ── Health Check ──────────────────────────────────────────────────────────
@app.get("/health", tags=["System"])
async def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
    }


@app.get("/", tags=["System"])
async def root():
    return {
        "message": "Automate With AI — Communication Automation System",
        "brand": "Automate With AI Tanzania",
        "docs": "/docs",
        "health": "/health",
    }


# ── Global Exception Handler ──────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    import traceback
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "type": type(exc).__name__},
    )
