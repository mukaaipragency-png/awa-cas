"""
Subscription & Billing Models — MODULE 10: SaaS Commercial Platform
"""
import enum
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, JSON, Date, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class SubscriptionStatus(str, enum.Enum):
    ACTIVE = "active"
    PAST_DUE = "past_due"
    CANCELLED = "cancelled"
    TRIALING = "trialing"
    UNPAID = "unpaid"
    PAUSED = "paused"


class BillingInterval(str, enum.Enum):
    MONTHLY = "monthly"
    ANNUAL = "annual"


class Subscription(BaseModel):
    __tablename__ = "subscriptions"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    plan = Column(String(50), nullable=False)
    status = Column(SAEnum(SubscriptionStatus), default=SubscriptionStatus.TRIALING)
    billing_interval = Column(SAEnum(BillingInterval), default=BillingInterval.MONTHLY)

    # Stripe
    stripe_subscription_id = Column(String(255), unique=True, nullable=True)
    stripe_price_id = Column(String(255), nullable=True)
    current_period_start = Column(String, nullable=True)
    current_period_end = Column(String, nullable=True)

    # Amount (in TZS and USD)
    amount_tzs = Column(Integer, nullable=True)
    amount_usd = Column(Float, nullable=True)

    trial_start = Column(String, nullable=True)
    trial_end = Column(String, nullable=True)
    cancelled_at = Column(String, nullable=True)

    tenant = relationship("Tenant", back_populates="subscriptions")


class UsageRecord(BaseModel):
    """Track usage against plan limits"""
    __tablename__ = "usage_records"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    subscription_id = Column(UUID(as_uuid=True), ForeignKey("subscriptions.id"), nullable=True)
    period_start = Column(Date, nullable=False)
    period_end = Column(Date, nullable=False)

    # Counters
    ai_calls = Column(Integer, default=0)
    ai_tokens = Column(Integer, default=0)
    emails_processed = Column(Integer, default=0)
    whatsapp_messages = Column(Integer, default=0)
    documents_indexed = Column(Integer, default=0)
    active_users = Column(Integer, default=0)

    # Cost
    estimated_cost_usd = Column(Float, default=0.0)
    overage_cost_usd = Column(Float, default=0.0)


class BillingInvoice(BaseModel):
    __tablename__ = "billing_invoices"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    stripe_invoice_id = Column(String(255), unique=True, nullable=True)
    amount_due_usd = Column(Float, default=0.0)
    amount_paid_usd = Column(Float, default=0.0)
    currency = Column(String(10), default="USD")
    status = Column(String(50), default="draft")
    invoice_pdf_url = Column(String(500), nullable=True)
    due_date = Column(Date, nullable=True)
    paid_at = Column(String, nullable=True)
    line_items = Column(JSON, default=list)


# SaaS Plan pricing configuration
PLAN_LIMITS = {
    "starter": {
        "price_usd_monthly": 29,
        "price_tzs_monthly": 75000,
        "max_users": 3,
        "max_email_accounts": 1,
        "max_whatsapp_accounts": 1,
        "max_knowledge_bases": 1,
        "max_monthly_ai_calls": 1000,
        "max_monthly_emails": 500,
        "max_monthly_whatsapp": 500,
        "max_documents": 50,
        "features": ["email_automation", "whatsapp_basic", "knowledge_base_basic"],
    },
    "growth": {
        "price_usd_monthly": 79,
        "price_tzs_monthly": 200000,
        "max_users": 10,
        "max_email_accounts": 3,
        "max_whatsapp_accounts": 2,
        "max_knowledge_bases": 3,
        "max_monthly_ai_calls": 10000,
        "max_monthly_emails": 5000,
        "max_monthly_whatsapp": 5000,
        "max_documents": 500,
        "features": ["email_automation", "whatsapp_full", "knowledge_base", "analytics", "integrations_basic"],
    },
    "business": {
        "price_usd_monthly": 199,
        "price_tzs_monthly": 500000,
        "max_users": 50,
        "max_email_accounts": 10,
        "max_whatsapp_accounts": 5,
        "max_knowledge_bases": 10,
        "max_monthly_ai_calls": 50000,
        "max_monthly_emails": 25000,
        "max_monthly_whatsapp": 25000,
        "max_documents": 5000,
        "features": ["all_growth_features", "multi_agent", "crm_integration", "advanced_analytics", "api_access"],
    },
    "enterprise": {
        "price_usd_monthly": None,  # Custom
        "price_tzs_monthly": None,
        "max_users": -1,  # unlimited
        "max_email_accounts": -1,
        "max_whatsapp_accounts": -1,
        "max_knowledge_bases": -1,
        "max_monthly_ai_calls": -1,
        "max_monthly_emails": -1,
        "max_monthly_whatsapp": -1,
        "max_documents": -1,
        "features": ["all_business_features", "white_label", "custom_ai_models", "dedicated_support", "sla"],
    },
}
