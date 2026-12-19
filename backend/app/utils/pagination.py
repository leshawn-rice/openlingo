from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql import Select


async def paginate(
    db: AsyncSession,
    stmt: Select,
    skip: int,
    limit: int,
) -> tuple[list, int]:
    total = await db.scalar(select(func.count()).select_from(stmt.subquery()))
    result = await db.execute(stmt.offset(skip).limit(limit))
    rows = result.scalars().all()
    return rows, total or 0
