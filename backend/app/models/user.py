"""
User Model — Authentication, Roles, OAuth
"""
import enum
from sqlalchemy import Column, String, Boolean, Enum as SAEnum, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class UserRole(str, enum.Enum):
    SUPER_ADMIN = "super_admin"   # Platform owner
    TENANT_ADMIN = "tenant_admin" # Org admin
    MANAGER = "manager"
    AGENT = "agent"               # Support/sales agent
    VIEWER = "viewer"


class OAuthProvider(str, enum.Enum):
    EMAIL = "email"
    GOOGLE = "google"
    MICROSOFT = "microsoft"


class User(BaseModel):
    __tablename__ = "users"

    # Tenant
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=True, index=True)

    # Identity
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=True)
    full_name = Column(String(255), nullable=False)
    avatar_url = Column(String(500), nullable=True)
    phone = Column(String(20), nullable=True)

    # Auth
    role = Column(SAEnum(UserRole), default=UserRole.AGENT, nullable=False)
    oauth_provider = Column(SAEnum(OAuthProvider), default=OAuthProvider.EMAIL)
    oauth_sub = Column(String(255), nullable=True)

    # State
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    email_verified_at = Column(String, nullable=True)
    last_login_at = Column(String, nullable=True)

    # Preferences
    language = Column(String(10), default="en")
    timezone = Column(String(50), default="Africa/Dar_es_Salaam")
    preferences = Column(JSON, default=dict)

    # Relationships
    tenant = relationship("Tenant", back_populates="users")

    def __repr__(self):
        return f"<User {self.email} [{self.role}]>"
