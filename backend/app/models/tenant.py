"""
Multi-Tenant Model — MODULE 10: SaaS Commercial Platform
"""
import enum
from sqlalchemy import Column, String, Boolean, Integer, JSON, Enum as SAEnum, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from app.models.base import BaseModel


class TenantPlan(str, enum.Enum):
    STARTER = "starter"
    GROWTH = "growth"
    BUSINESS = "business"
    ENTERPRISE = "enterprise"


class TenantStatus(str, enum.Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    TRIAL = "trial"
    CANCELLED = "cancelled"


class Tenant(BaseModel):
    """
    Represents a customer organization.
    All data is isolated per tenant (row-level multi-tenancy).
    """
    __tablename__ = "tenants"

    # Identity
    name = Column(String(255), nullable=False)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    domain = Column(String(255), unique=True, nullable=True)

    # Plan & Status
    plan = Column(SAEnum(TenantPlan), default=TenantPlan.STARTER, nullable=False)
    status = Column(SAEnum(TenantStatus), default=TenantStatus.TRIAL, nullable=False)
    trial_ends_at = Column(String, nullable=True)

    # Limits by plan
    max_users = Column(Integer, default=3)
    max_email_accounts = Column(Integer, default=1)
    max_whatsapp_accounts = Column(Integer, default=1)
    max_knowledge_bases = Column(Integer, default=1)
    max_monthly_ai_calls = Column(Integer, default=1000)
    max_monthly_emails = Column(Integer, default=500)
    max_monthly_whatsapp = Column(Integer, default=500)

    # Billing
    stripe_customer_id = Column(String(255), nullable=True)
    stripe_subscription_id = Column(String(255), nullable=True)

    # Localization
    default_language = Column(String(10), default="en")
    timezone = Column(String(50), default="Africa/Dar_es_Salaam")
    currency = Column(String(10), default="TZS")
    country = Column(String(10), default="TZ")

    # Settings
    settings = Column(JSON, default=dict)
    is_active = Column(Boolean, default=True)

    # Relationships
    users = relationship("User", back_populates="tenant", cascade="all, delete-orphan")
    email_accounts = relationship("EmailAccount", back_populates="tenant")
    whatsapp_accounts = relationship("WhatsAppAccount", back_populates="tenant")
    knowledge_bases = relationship("KnowledgeBase", back_populates="tenant")
    subscriptions = relationship("Subscription", back_populates="tenant")
    audit_logs = relationship("AuditLog", back_populates="tenant")

    def __repr__(self):
        return f"<Tenant {self.slug} [{self.plan}]>"
