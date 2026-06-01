"""
Email Models — MODULE 1: AI Email Automation
"""
import enum
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, JSON, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class EmailProvider(str, enum.Enum):
    GMAIL = "gmail"
    OUTLOOK = "outlook"
    SMTP = "smtp"


class EmailStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    AUTO_REPLIED = "auto_replied"
    ESCALATED = "escalated"
    AWAITING_APPROVAL = "awaiting_approval"
    SENT = "sent"
    FAILED = "failed"
    IGNORED = "ignored"


class EmailIntent(str, enum.Enum):
    SUPPORT = "support"
    SALES_INQUIRY = "sales_inquiry"
    COMPLAINT = "complaint"
    BOOKING = "booking"
    INFORMATION = "information"
    FOLLOW_UP = "follow_up"
    SPAM = "spam"
    OTHER = "other"


class EmailSentiment(str, enum.Enum):
    POSITIVE = "positive"
    NEUTRAL = "neutral"
    NEGATIVE = "negative"
    URGENT = "urgent"


class EmailAccount(BaseModel):
    """Gmail/Outlook account connected to the platform"""
    __tablename__ = "email_accounts"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    email_address = Column(String(255), nullable=False)
    display_name = Column(String(255), nullable=True)
    provider = Column(SAEnum(EmailProvider), default=EmailProvider.GMAIL)

    # OAuth tokens (encrypted)
    access_token_encrypted = Column(Text, nullable=True)
    refresh_token_encrypted = Column(Text, nullable=True)
    token_expires_at = Column(String, nullable=True)

    # Settings
    auto_reply_enabled = Column(Boolean, default=True)
    auto_reply_threshold = Column(Float, default=0.85)  # Confidence threshold
    human_approval_required = Column(Boolean, default=False)
    languages = Column(JSON, default=lambda: ["en", "sw"])
    signature = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)

    # Relationships
    tenant = relationship("Tenant", back_populates="email_accounts")
    messages = relationship("EmailMessage", back_populates="account", cascade="all, delete-orphan")
    threads = relationship("EmailThread", back_populates="account", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<EmailAccount {self.email_address}>"


class EmailThread(BaseModel):
    """A conversation thread (groups related emails)"""
    __tablename__ = "email_threads"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("email_accounts.id"), nullable=False)
    gmail_thread_id = Column(String(255), nullable=True, index=True)
    subject = Column(String(500), nullable=True)
    status = Column(SAEnum(EmailStatus), default=EmailStatus.PENDING)
    assigned_to_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    is_resolved = Column(Boolean, default=False)
    resolved_at = Column(String, nullable=True)

    account = relationship("EmailAccount", back_populates="threads")
    messages = relationship("EmailMessage", back_populates="thread", order_by="EmailMessage.created_at")


class EmailMessage(BaseModel):
    """Individual email message with AI analysis"""
    __tablename__ = "email_messages"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("email_accounts.id"), nullable=False)
    thread_id = Column(UUID(as_uuid=True), ForeignKey("email_threads.id"), nullable=True)
    gmail_message_id = Column(String(255), nullable=True, unique=True, index=True)

    # Email content
    sender_email = Column(String(255), nullable=False)
    sender_name = Column(String(255), nullable=True)
    recipient_emails = Column(JSON, default=list)
    subject = Column(String(500), nullable=True)
    body_text = Column(Text, nullable=True)
    body_html = Column(Text, nullable=True)
    attachments = Column(JSON, default=list)
    is_inbound = Column(Boolean, default=True)

    # AI Analysis
    intent = Column(SAEnum(EmailIntent), nullable=True)
    sentiment = Column(SAEnum(EmailSentiment), nullable=True)
    priority_score = Column(Float, default=0.5)
    confidence_score = Column(Float, default=0.0)
    detected_language = Column(String(10), nullable=True)
    is_spam = Column(Boolean, default=False)
    is_lead = Column(Boolean, default=False)
    extracted_entities = Column(JSON, default=dict)  # name, phone, company, etc.

    # Response
    status = Column(SAEnum(EmailStatus), default=EmailStatus.PENDING)
    ai_draft = Column(Text, nullable=True)
    ai_draft_approved = Column(Boolean, default=False)
    approved_by_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    sent_response = Column(Text, nullable=True)
    sent_at = Column(String, nullable=True)

    # Knowledge sources used
    knowledge_sources = Column(JSON, default=list)
    ai_model_used = Column(String(100), nullable=True)
    ai_tokens_used = Column(Integer, default=0)

    # Relationships
    account = relationship("EmailAccount", back_populates="messages")
    thread = relationship("EmailThread", back_populates="messages")
