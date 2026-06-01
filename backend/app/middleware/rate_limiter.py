"""Rate limiting middleware using Redis"""
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from app.core.redis_client import increment_counter

RATE_LIMITS = {
    "/api/v1/auth/login": (10, 60),
    "/api/v1/auth/register": (5, 60),
    "/api/v1/whatsapp/webhook": (1000, 60),
    "default": (200, 60),
}


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        ip = request.client.host if request.client else "unknown"
        limit, window = RATE_LIMITS.get(path, RATE_LIMITS["default"])
        key = f"rate:{ip}:{path}"
        try:
            count = await increment_counter(key, ttl=window)
            if count > limit:
                return JSONResponse(
                    {"detail": "Too many requests. Please slow down."},
                    status_code=429,
                    headers={"Retry-After": str(window)},
                )
        except Exception:
            pass
        return await call_next(request)
