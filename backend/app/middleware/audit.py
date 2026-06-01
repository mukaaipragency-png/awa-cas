"""Audit logging middleware — MODULE 7"""
import time
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

AUDIT_PATHS = ["/api/v1/email", "/api/v1/whatsapp", "/api/v1/knowledge", "/api/v1/subscriptions"]


class AuditMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.time()
        response = await call_next(request)
        duration = int((time.time() - start) * 1000)

        # Log to structured logger for compliance
        if any(request.url.path.startswith(p) for p in AUDIT_PATHS):
            import structlog
            logger = structlog.get_logger()
            logger.info(
                "api_request",
                method=request.method,
                path=request.url.path,
                status=response.status_code,
                duration_ms=duration,
                ip=request.client.host if request.client else "unknown",
            )
        return response
