"""Public configuration endpoint.

Returns runtime flags the frontend needs to decide UI behaviour
(e.g. registration, TTS voices, and maintenance state).
No sensitive information is exposed.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import MAINTENANCE_KEY, get_redis
from app.core.limiter import limiter
from app.models.dashboard_banner import DashboardBanner
from app.services.analytics_service import analytics_service

router = APIRouter(tags=["config"])


@router.get("/api/config")
@limiter.limit("60/minute")
async def get_config(
    request: Request,  # noqa: ARG001
    redis: Redis = Depends(get_redis),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Return public runtime configuration flags."""
    maintenance_mode = False
    try:
        maintenance_mode = await redis.get(MAINTENANCE_KEY) == "1"
    except Exception:
        pass

    banner = await db.get(DashboardBanner, 1)
    public_banner = None
    if banner is not None and banner.is_active:
        public_banner = {
            "revision": banner.revision,
            "translations": banner.translations,
        }

    return {
        "analytics_enabled": analytics_service.enabled,
        "allow_registration": settings.ALLOW_REGISTRATION,
        "tts_provider": settings.TTS_PROVIDER,
        "openai_tts_voice": settings.OPENAI_TTS_VOICE,
        "gemini_tts_voice": settings.GEMINI_TTS_VOICE,
        "maintenance_mode": maintenance_mode,
        "dashboard_banner": public_banner,
    }
