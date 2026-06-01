from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr
from typing import Optional
from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User, UserRole
from app.core.security import hash_password
router = APIRouter()

class InviteUserRequest(BaseModel):
    email: EmailStr
    full_name: str
    role: str = "agent"
    language: str = "en"

@router.get("/")
async def list_users(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.tenant_id == current_user.tenant_id, User.is_active == True))
    users = result.scalars().all()
    return [{"id": str(u.id), "email": u.email, "full_name": u.full_name, "role": u.role} for u in users]

@router.post("/invite", status_code=201)
async def invite_user(data: InviteUserRequest, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if current_user.role not in (UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Only admins can invite users")
    user = User(
        tenant_id=current_user.tenant_id,
        email=data.email,
        full_name=data.full_name,
        hashed_password=hash_password("ChangeMe123!"),
        role=UserRole(data.role),
        language=data.language,
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    await db.commit()
    return {"status": "invited", "email": data.email}

@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": str(current_user.id),
        "email": current_user.email,
        "full_name": current_user.full_name,
        "role": current_user.role,
        "language": current_user.language,
        "avatar_url": current_user.avatar_url,
        "tenant_id": str(current_user.tenant_id) if current_user.tenant_id else None,
    }

@router.put("/me")
async def update_me(data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    allowed = {"full_name", "language", "phone", "timezone"}
    for key, value in data.items():
        if key in allowed:
            setattr(current_user, key, value)
    await db.commit()
    return {"status": "updated"}

@router.put("/{user_id}/role")
async def update_user_role(user_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if current_user.role not in (UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Admins only")
    result = await db.execute(select(User).where(User.id == user_id, User.tenant_id == current_user.tenant_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    try:
        user.role = UserRole(data.get("role", "agent"))
        await db.commit()
        return {"status": "updated", "role": user.role}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid role")

@router.delete("/{user_id}")
async def deactivate_user(user_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if current_user.role not in (UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403)
    result = await db.execute(select(User).where(User.id == user_id, User.tenant_id == current_user.tenant_id))
    user = result.scalar_one_or_none()
    if user:
        user.is_active = False
        await db.commit()
    return {"status": "deactivated"}
