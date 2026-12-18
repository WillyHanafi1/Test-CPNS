from time import perf_counter
from urllib.parse import urlsplit
import uuid

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from redis.exceptions import ConnectionError as RedisConnectionError, TimeoutError as RedisTimeoutError
from sqlalchemy.exc import TimeoutError as SQLAlchemyTimeoutError
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIASGIMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from starlette.datastructures import Headers, MutableHeaders
from starlette.requests import cookie_parser

from backend.api.v1.endpoints.auth import router as auth_router
from backend.api.v1.endpoints.package_api import router as package_router
from backend.api.v1.endpoints.exam import router as exam_router
from backend.api.v1.endpoints.learning import router as learning_router
from backend.api.v1.endpoints.admin_questions import router as admin_questions_router
from backend.api.v1.endpoints.admin_import import router as admin_import_router
from backend.api.v1.endpoints.admin_packages import router as admin_packages_router
from backend.api.v1.endpoints.admin_users import router as admin_users_router
from backend.api.v1.endpoints.public_stats import router as public_stats_router
from backend.api.v1.endpoints.admin_transactions import router as admin_transactions_router
from backend.api.v1.endpoints.admin_analytics import router as admin_analytics_router
from backend.api.v1.endpoints.admin_feedback import router as admin_feedback_router
from backend.api.v1.endpoints.transactions_api import router as transactions_router
from backend.api.v1.endpoints.transactions_api import doku_webhook
from backend.api.v1.endpoints.user_api import router as user_router
from backend.api.v1.endpoints.analytics import router as analytics_router
from backend.api.v1.endpoints.membership import router as membership_router
from backend.api.v1.endpoints.referrals import router as referrals_router
from backend.config import settings
from backend.core.rate_limiter import limiter, rate_limit_exceeded_handler

import logging

logging.basicConfig(level=settings.LOG_LEVEL.upper())
logger = logging.getLogger(__name__)

is_production = settings.ENV == "production"

app = FastAPI(
    title="CPNS Platform API",
    description="Latest Tech Stack CPNS Exam Practice Platform",
    version="1.0.0",
    redirect_slashes=True,
    docs_url=None if is_production else "/docs",
    redoc_url=None if is_production else "/redoc",
    openapi_url=None if is_production else "/openapi.json",
)

# Configure CORS — origins read from settings (configurable via .env CORS_ORIGINS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Exam-Protocol", "X-Requested-With", "X-Referral-Device", "Accept"],
)

# GZIP Compression for payload efficiency
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Rate Limiting — slowapi backed by Redis (pure ASGI, no BaseHTTPMiddleware overhead)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)
app.add_middleware(SlowAPIASGIMiddleware)


def redis_unavailable(request, exc):
    # SlowAPI's middleware also calls this handler synchronously. Never skip
    # the token revocation or rate-limit check on a connection failure.
    return JSONResponse(
        status_code=503,
        content={"detail": "Layanan sementara tidak tersedia. Coba lagi sebentar."},
        headers={"Retry-After": "3", "Cache-Control": "no-store"},
    )


app.add_exception_handler(RedisConnectionError, redis_unavailable)
app.add_exception_handler(RedisTimeoutError, redis_unavailable)
app.add_exception_handler(SQLAlchemyTimeoutError, redis_unavailable)

CSRF_EXEMPT_PATHS = frozenset({
    "/api/payments/doku/notifications",
    "/api/v1/transactions/webhook",
})
CSRF_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


def _referer_origin(referer: str) -> str:
    parsed = urlsplit(referer)
    if not parsed.scheme or not parsed.netloc:
        return ""
    return f"{parsed.scheme}://{parsed.netloc}"


class RequestGuardAndLogMiddleware:
    """Pure ASGI middleware for CSRF origin checks, request IDs, Cache-Control, and guarded INFO logging."""

    def __init__(self, app):
        self.app = app
        self._cors_raw: str | None = None
        self._allowed_origins: frozenset[str] = frozenset()

    def _get_allowed_origins(self) -> frozenset[str]:
        raw = settings.CORS_ORIGINS
        if raw != self._cors_raw:
            self._allowed_origins = frozenset(settings.cors_origins_list)
            self._cors_raw = raw
        return self._allowed_origins

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        method = scope["method"]
        path = scope["path"]

        if method in CSRF_METHODS and path not in CSRF_EXEMPT_PATHS:
            headers = Headers(scope=scope)
            cookie_headers = headers.getlist("cookie")
            has_access_cookie = (
                bool(cookie_parser("; ".join(cookie_headers)).get("access_token"))
                if cookie_headers
                else False
            )
            if has_access_cookie:
                allowed_origins = self._get_allowed_origins()
                origin = headers.get("origin")
                if origin is not None:
                    if origin not in allowed_origins:
                        resp = JSONResponse(
                            status_code=403,
                            content={"detail": "Asal permintaan tidak diizinkan."},
                        )
                        await resp(scope, receive, send)
                        return
                else:
                    referer = headers.get("referer")
                    if referer:
                        if _referer_origin(referer) not in allowed_origins:
                            resp = JSONResponse(
                                status_code=403,
                                content={"detail": "Asal permintaan tidak diizinkan."},
                            )
                            await resp(scope, receive, send)
                            return
                    elif not (headers.get("x-exam-protocol") or headers.get("x-requested-with")):
                        resp = JSONResponse(
                            status_code=403,
                            content={"detail": "Asal permintaan tidak dapat diverifikasi."},
                        )
                        await resp(scope, receive, send)
                        return

        request_id = uuid.uuid4().hex
        log_info = logger.isEnabledFor(logging.INFO)
        started = perf_counter() if log_info else 0.0
        if log_info:
            # Password-reset tokens and payment callbacks may appear in query strings.
            logger.info("Incoming request: %s %s", method, path)
        # NOTE: Cookies and Authorization headers are NOT logged for security

        is_api_path = path.startswith("/api/")
        status_code = 500

        async def send_wrapper(message):
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
                response_headers = MutableHeaders(scope=message)
                response_headers["X-Request-ID"] = request_id
                if is_api_path and "cache-control" not in response_headers:
                    response_headers["Cache-Control"] = "private, no-store"
            await send(message)

        await self.app(scope, receive, send_wrapper)
        if log_info:
            logger.info(
                "request_id=%s method=%s path=%s status=%s duration_ms=%.1f",
                request_id,
                method,
                path,
                status_code,
                (perf_counter() - started) * 1000,
            )


app.add_middleware(RequestGuardAndLogMiddleware)

app.include_router(auth_router, prefix="/api/v1")
app.include_router(package_router, prefix="/api/v1")
app.include_router(exam_router, prefix="/api/v1")
app.include_router(learning_router, prefix="/api/v1")
app.include_router(admin_questions_router, prefix="/api/v1")
app.include_router(admin_import_router, prefix="/api/v1")
app.include_router(admin_packages_router, prefix="/api/v1")
app.include_router(admin_users_router, prefix="/api/v1")
app.include_router(admin_transactions_router, prefix="/api/v1")
app.include_router(admin_analytics_router, prefix="/api/v1")
app.include_router(admin_feedback_router, prefix="/api/v1")
app.include_router(transactions_router, prefix="/api/v1")
app.add_api_route("/api/payments/doku/notifications", doku_webhook, methods=["POST"], tags=["transactions"])
app.include_router(public_stats_router, prefix="/api/v1")
app.include_router(user_router, prefix="/api/v1")
app.include_router(analytics_router, prefix="/api/v1")
app.include_router(membership_router, prefix="/api/v1")
app.include_router(referrals_router, prefix="/api/v1")

@app.get("/")
async def root():
    return {"message": "CPNS Platform API is running", "version": "1.0.0"}

@app.get("/health")
@limiter.exempt
async def health_check():
    """
    Enhanced health check: verifies DB and Redis are reachable.
    Returns 503 if any dependency is down, so load balancers can route traffic away.
    """
    from sqlalchemy import text
    from backend.db.session import get_async_session
    from backend.core.redis_service import redis_service
    
    health = {"status": "healthy", "db": "unknown", "redis": "unknown"}
    is_healthy = True
    
    # Check Database
    try:
        async for db in get_async_session():
            await db.execute(text("SELECT 1"))
            health["db"] = "ok"
            break
    except Exception as e:
        logger.warning("Health check database failure: %s", type(e).__name__)
        health["db"] = "error" if settings.ENV == "production" else f"error: {type(e).__name__}"
        is_healthy = False
    
    # Check Redis
    try:
        if redis_service.redis:
            await redis_service.redis.ping()
            health["redis"] = "ok"
        else:
            health["redis"] = "error" if settings.ENV == "production" else "not initialized"
            is_healthy = False
    except Exception as e:
        logger.warning("Health check Redis failure: %s", type(e).__name__)
        health["redis"] = "error" if settings.ENV == "production" else f"error: {type(e).__name__}"
        is_healthy = False
    
    if not is_healthy:
        health["status"] = "unhealthy"
        return JSONResponse(status_code=503, content=health)
    
    return health


@app.get("/api/v1/health/live", include_in_schema=False)
@limiter.exempt
async def liveness():
    """Process liveness only. /health separately checks DB and Redis readiness."""
    return {"status": "alive"}
