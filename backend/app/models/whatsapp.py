"""
WhatsApp Models — MODULE 2: WhatsApp Business Automation
"""
import enum
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, JSON, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class WhatsAppProvider(str, enum.Enum):
    META_CLOUD = "meta_cloud"      # Official Meta Cloud API
    TWILIO = "twilio"
    MANYCHAT = "manychat"


class ConversationStatus(str, enum.Enum):
    ACTIVE = "active"
    WAITING_AI = "waiting_ai"
    WAITING_HUMAN = "waiting_human"
    ESCALATED = "escalated"
    CLOSED = "closed"
    ABANDONED = "abandoned"


class MessageType(str, enum.Enum):
    TEXT = "text"
    IMAGE = "image"
    AUDIO = "audio"
    VIDEO = "video"
    DOCUMENT = "document"
    LOCATION = "location"
    INTERACTIVE = "interactive"
    TEMPLATE = "template"
    STICKER = "sticker"
    REACTION = "reaction"


class MessageDirection(str, enum.Enum):
    INBOUND = "inbound"
    OUTBOUND = "outbound"


class LeadStage(str, enum.Enum):
    NEW = "new"
    ENGAGED = "engaged"
    QUALIFIED = "qualified"
    BOOKED = "booked"
    CONVERTED = "converted"
    LOST = "lost"


class WhatsAppAccount(BaseModel):
    """WhatsApp Business account"""
    __tablename__ = "whatsapp_accounts"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(SAEnum(WhatsAppProvider), default=WhatsAppProvider.META_CLOUD)

    # Meta Cloud API
    phone_number = Column(String(20), nullable=False)
    phone_number_id = Column(String(100), nullable=True)
    waba_id = Column(String(100), nullable=True)
    access_token_encrypted = Column(Text, nullable=True)
    display_name = Column(String(255), nullable=True)
    is_verified = Column(Boolean, default=False)

    # Bot settings
    bot_enabled = Column(Boolean, default=True)
    welcome_message = Column(Text, nullable=True)
    away_message = Column(Text, nullable=True)
    business_hours = Column(JSON, default=dict)
    languages = Column(JSON, default=lambda: ["sw", "en"])

    # Human handoff
    human_handoff_enabled = Column(Boolean, default=True)
    handoff_keywords = Column(JSON, default=lambda: ["human", "agent", "mtu", "msaada"])
    handoff_timeout_minutes = Column(Integer, default=30)

    is_active = Column(Boolean, default=True)

    tenant = relationship("Tenant", back_populates="whatsapp_accounts")
    conversations = relationship("WhatsAppConversation", back_populates="account")

    def __repr__(self):
        return f"<WhatsAppAccount {self.phone_number}>"


class WhatsAppConversation(BaseModel):
    """A WhatsApp conversation session with a contact"""
    __tablename__ = "whatsapp_conversations"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("whatsapp_accounts.id"), nullable=False)

    # Contact info
    contact_phone = Column(String(20), nullable=False, index=True)
    contact_name = Column(String(255), nullable=True)
    contact_profile_pic = Column(String(500), nullable=True)

    # State
    status = Column(SAEnum(ConversationStatus), default=ConversationStatus.ACTIVE)
    current_flow = Column(String(100), nullable=True)  # which bot flow is active
    flow_state = Column(JSON, default=dict)              # current step in flow
    context = Column(JSON, default=dict)                 # collected data

    # Lead info
    lead_stage = Column(SAEnum(LeadStage), nullable=True)
    lead_score = Column(Float, default=0.0)
    detected_language = Column(String(10), default="en")

    # Assignment
    assigned_agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    escalated_at = Column(String, nullable=True)

    # Stats
    total_messages = Column(Integer, default=0)
    last_message_at = Column(String, nullable=True)

    account = relationship("WhatsAppAccount", back_populates="conversations")
    messages = relationship("WhatsAppMessage", back_populates="conversation", order_by="WhatsAppMessage.created_at")


class WhatsAppMessage(BaseModel):
    """Individual WhatsApp message"""
    __tablename__ = "whatsapp_messages"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    conversation_id = Column(UUID(as_uuid=True), ForeignKey("whatsapp_conversations.id"), nullable=False)
    wa_message_id = Column(String(255), nullable=True, index=True)

    direction = Column(SAEnum(MessageDirection))
    message_type = Column(SAEnum(MessageType), default=MessageType.TEXT)

    # Content
    text_body = Column(Text, nullable=True)
    media_url = Column(String(500), nullable=True)
    media_mime_type = Column(String(100), nullable=True)
    interactive_payload = Column(JSON, nullable=True)
    template_name = Column(String(255), nullable=True)

    # AI processing
    intent = Column(String(100), nullable=True)
    entities = Column(JSON, default=dict)
    sentiment = Column(String(20), nullable=True)
    confidence = Column(Float, default=0.0)
    ai_generated = Column(Boolean, default=False)
    ai_model_used = Column(String(100), nullable=True)

    # Status
    is_read = Column(Boolean, default=False)
    delivered_at = Column(String, nullable=True)
    read_at = Column(String, nullable=True)

    conversation = relationship("WhatsAppConversation", back_populates="messages")
