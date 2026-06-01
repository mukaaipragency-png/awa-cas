"""
Analytics Models — MODULE 8: AI Analytics Dashboard
"""
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, JSON, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from app.models.base import BaseModel


class EmailAnalytics(BaseModel):
    """Daily email analytics per account"""
    __tablename__ = "email_analytics"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("email_accounts.id"), nullable=False)
    date = Column(Date, nullable=False, index=True)

    total_received = Column(Integer, default=0)
    total_auto_replied = Column(Integer, default=0)
    total_escalated = Column(Integer, default=0)
    total_awaiting_approval = Column(Integer, default=0)
    total_spam_detected = Column(Integer, default=0)
    total_leads_detected = Column(Integer, default=0)

    # Rates
    open_rate = Column(Float, default=0.0)
    reply_rate = Column(Float, default=0.0)
    auto_reply_rate = Column(Float, default=0.0)
    resolution_rate = Column(Float, default=0.0)
    avg_response_time_minutes = Column(Float, nullable=True)

    # By intent
    intent_breakdown = Column(JSON, default=dict)
    sentiment_breakdown = Column(JSON, default=dict)
    language_breakdown = Column(JSON, default=dict)

    # AI cost
    ai_tokens_used = Column(Integer, default=0)
    ai_cost_usd = Column(Float, default=0.0)


class WhatsAppAnalytics(BaseModel):
    """Daily WhatsApp analytics per account"""
    __tablename__ = "whatsapp_analytics"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("whatsapp_accounts.id"), nullable=False)
    date = Column(Date, nullable=False, index=True)

    total_conversations = Column(Integer, default=0)
    total_messages_inbound = Column(Integer, default=0)
    total_messages_outbound = Column(Integer, default=0)
    total_leads_generated = Column(Integer, default=0)
    total_bookings = Column(Integer, default=0)
    total_escalations = Column(Integer, default=0)
    total_resolved = Column(Integer, default=0)

    # Lead stages
    leads_new = Column(Integer, default=0)
    leads_engaged = Column(Integer, default=0)
    leads_qualified = Column(Integer, default=0)
    leads_converted = Column(Integer, default=0)

    avg_conversation_length = Column(Float, nullable=True)
    avg_response_time_seconds = Column(Float, nullable=True)
    satisfaction_avg = Column(Float, nullable=True)

    language_breakdown = Column(JSON, default=dict)
    ai_tokens_used = Column(Integer, default=0)
    ai_cost_usd = Column(Float, default=0.0)


class AIAnalytics(BaseModel):
    """Daily AI usage analytics"""
    __tablename__ = "ai_analytics"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)

    # Model usage
    total_api_calls = Column(Integer, default=0)
    total_tokens_input = Column(Integer, default=0)
    total_tokens_output = Column(Integer, default=0)
    total_cost_usd = Column(Float, default=0.0)

    # By provider
    anthropic_calls = Column(Integer, default=0)
    openai_calls = Column(Integer, default=0)
    gemini_calls = Column(Integer, default=0)

    # By module
    email_calls = Column(Integer, default=0)
    whatsapp_calls = Column(Integer, default=0)
    knowledge_calls = Column(Integer, default=0)
    agent_calls = Column(Integer, default=0)

    # Quality
    avg_confidence_score = Column(Float, nullable=True)
    avg_latency_ms = Column(Float, nullable=True)
    hallucination_flags = Column(Integer, default=0)
    escalation_flags = Column(Integer, default=0)

    # Prompt performance
    prompt_quality_avg = Column(Float, nullable=True)
    top_performing_prompts = Column(JSON, default=list)
