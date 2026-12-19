from fastapi import Request
from slowapi import Limiter

from app.core.config import settings


def _get_real_ip(request: Request) -> str:
    """Return the real client IP, trusting X-Real-IP set by a trusted reverse proxy.

    nginx should be configured with:  proxy_set_header X-Real-IP $remote_addr;
    This header cannot be spoofed by clients because nginx overwrites it with
    the socket-level remote address.
    """
    x_real_ip = request.headers.get("X-Real-IP", "").strip()
    if x_real_ip:
        return x_real_ip
    # Proxies append the peer they saw, so the right-most X-Forwarded-For entry
    # comes from the nearest proxy. The left-most entry is whatever the client
    # sent and must never be trusted, or anyone could pick their own rate-limit key.
    forwarded_for = [part.strip() for part in request.headers.get("X-Forwarded-For", "").split(",")]
    forwarded_for = [part for part in forwarded_for if part]
    if forwarded_for:
        return forwarded_for[-1]
    return request.client.host if request.client else "unknown"


limiter = Limiter(
    key_func=_get_real_ip,
    default_limits=["60/minute"] if settings.RATE_LIMIT_ENABLED else [],
    enabled=settings.RATE_LIMIT_ENABLED,
    storage_uri=settings.REDIS_URL,
)
