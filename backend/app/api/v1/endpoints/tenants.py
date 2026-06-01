from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User, UserRole
from app.models.tenant import Tenant
router = APIRouter()

@router.get("/me")
async def get_my_tenant(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        return {}
    return {"id": str(tenant.id), "name": tenant.name, "plan": tenant.plan, "status": tenant.status,
            "slug": tenant.slug, "default_language": tenant.default_language, "timezone": tenant.timezone}

@router.put("/me")
async def update_tenant(data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if current_user.role not in (UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN):
        from fastapi import HTTPException
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    result = await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Tenant not found")
    for k, v in data.items():
        if hasattr(tenant, k) and k not in ("id", "created_at"):
            setattr(tenant, k, v)
    await db.commit()
    return {"status": "updated"}
