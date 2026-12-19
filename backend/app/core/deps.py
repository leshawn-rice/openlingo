from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jwt.exceptions import PyJWTError as JWTError
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.study_plan import StudyPlan
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

MAINTENANCE_KEY = "maintenance_mode"


async def get_redis():
    redis = Redis.from_url(settings.REDIS_URL, decode_responses=True)
    try:
        yield redis
    finally:
        await redis.aclose()


async def get_access_token_subject(token: str = Depends(oauth2_scheme)) -> int:
    try:
        payload = decode_access_token(token)
        return int(payload["sub"])
    except JWTError, KeyError, ValueError:
        raise HTTPException(status_code=401, detail="Invalid token") from None


async def get_current_user(
    user_id: int = Depends(get_access_token_subject), db: AsyncSession = Depends(get_db)
) -> User:
    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


async def check_maintenance_mode(redis: Redis = Depends(get_redis)) -> None:
    """Raise 503 if maintenance mode is active in Redis."""
    try:
        if await redis.get(MAINTENANCE_KEY) == "1":
            raise HTTPException(
                status_code=503,
                detail="Service temporarily unavailable — maintenance mode is active",
            )
    except HTTPException:
        raise
    except Exception:
        pass  # Redis failure → allow through


async def require_not_maintenance(
    current_user: User = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
) -> None:
    """Dependency for operational features disabled during maintenance mode."""
    if current_user.role != "admin":
        await check_maintenance_mode(redis)


async def get_active_study_plan(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StudyPlan:
    """Return the active study plan for the user's active language."""
    from app.services.user_language_service import get_active_language

    active_lang = await get_active_language(db, current_user.id)
    if not active_lang:
        raise HTTPException(status_code=404, detail="No active language set")

    result = await db.execute(
        select(StudyPlan).where(
            StudyPlan.user_language_id == active_lang.id,
            StudyPlan.is_active == True,  # noqa: E712
        )
    )
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="No active study plan found")
    return plan


async def get_exercise_study_plan(
    plan: StudyPlan = Depends(get_active_study_plan),
    expected_study_plan_id: int | None = None,
    expected_target_language: str | None = None,
    expected_level: str | None = None,
) -> StudyPlan:
    """Reject stale comprehension requests without changing active-plan authorization."""
    expected = (expected_study_plan_id, expected_target_language, expected_level)
    actual = (plan.id, plan.target_language, plan.cefr_level)
    if any(
        value is not None and value != current
        for value, current in zip(expected, actual, strict=True)
    ):
        raise HTTPException(status_code=409, detail="study_context_changed")
    return plan


async def get_active_study_plan_optional(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StudyPlan | None:
    """Return the active study plan, or None if no plan exists yet."""
    from app.services.user_language_service import get_active_language

    active_lang = await get_active_language(db, current_user.id)
    if not active_lang:
        return None

    result = await db.execute(
        select(StudyPlan).where(
            StudyPlan.user_language_id == active_lang.id,
            StudyPlan.is_active == True,  # noqa: E712
        )
    )
    return result.scalar_one_or_none()
