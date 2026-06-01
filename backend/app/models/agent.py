"""
Agent Models — MODULE 9: Multi-Agent System
"""
import enum
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, JSON, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class AgentType(str, enum.Enum):
    SALES = "sales"
    SUPPORT = "support"
    LEAD_QUALIFICATION = "lead_qualification"
    APPOINTMENT_BOOKING = "appointment_booking"
    KNOWLEDGE = "knowledge"
    MARKETING = "marketing"
    ADMIN = "admin"
    CUSTOM = "custom"


class AgentStatus(str, enum.Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    DRAFT = "draft"
    ARCHIVED = "archived"


class ConversationChannel(str, enum.Enum):
    EMAIL = "email"
    WHATSAPP = "whatsapp"
    WEB_CHAT = "web_chat"
    API = "api"


class Agent(BaseModel):
    """An AI agent configured for a specific role"""
    __tablename__ = "agents"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    agent_type = Column(SAEnum(AgentType), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(SAEnum(AgentStatus), default=AgentStatus.DRAFT)

    # AI Configuration
    ai_provider = Column(String(50), default="anthropic")
    ai_model = Column(String(100), default="claude-sonnet-4-6")
    system_prompt = Column(Text, nullable=True)
    temperature = Column(Float, default=0.3)
    max_tokens = Column(Integer, default=1024)

    # Knowledge
    knowledge_base_ids = Column(JSON, default=list)
    tools_enabled = Column(JSON, default=list)

    # Channels
    channels = Column(JSON, default=list)

    # Human handoff
    escalation_enabled = Column(Boolean, default=True)
    escalation_threshold = Column(Float, default=0.3)
    escalation_keywords = Column(JSON, default=list)

    # Personas
    persona_name = Column(String(100), default="Amara")
    persona_language = Column(String(10), default="en")
    persona_tone = Column(String(50), default="professional_friendly")

    # Stats
    total_conversations = Column(Integer, default=0)
    total_messages = Column(Integer, default=0)
    avg_satisfaction_score = Column(Float, nullable=True)
    resolution_rate = Column(Float, nullable=True)

    conversations = relationship("AgentConversation", back_populates="agent")


class AgentConversation(BaseModel):
    """A conversation handled by an agent"""
    __tablename__ = "agent_conversations"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    agent_id = Column(UUID(as_uuid=True), ForeignKey("agents.id"), nullable=True)
    channel = Column(SAEnum(ConversationChannel), nullable=True)

    # Multi-agent system fields
    agent_type = Column(String(50), nullable=True)         # e.g. "sales", "support"
    language = Column(String(10), default="en")
    status = Column(String(50), default="active")
    escalated = Column(Boolean, default=False)
    message_count = Column(Integer, default=0)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    context = Column(JSON, default=dict)

    # Reference IDs (link to email/WA message)
    email_thread_id = Column(UUID(as_uuid=True), nullable=True)
    whatsapp_conversation_id = Column(UUID(as_uuid=True), nullable=True)
    external_user_id = Column(String(255), nullable=True)

    # State
    is_active = Column(Boolean, default=True)
    is_escalated = Column(Boolean, default=False)
    escalated_to_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    resolved_at = Column(String, nullable=True)
    satisfaction_score = Column(Integer, nullable=True)  # 1-5

    # Cost tracking
    total_tokens = Column(Integer, default=0)
    estimated_cost_usd = Column(Float, default=0.0)

    agent = relationship("Agent", back_populates="conversations")
    messages = relationship("AgentMessage", back_populates="conversation", order_by="AgentMessage.created_at")


class AgentMessage(BaseModel):
    """Individual message in an agent conversation"""
    __tablename__ = "agent_messages"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    conversation_id = Column(UUID(as_uuid=True), ForeignKey("agent_conversations.id"), nullable=False)

    role = Column(String(20), nullable=False)  # user | assistant | system | tool
    content = Column(Text, nullable=False)

    # Multi-agent fields
    agent_type = Column(String(50), nullable=True)
    confidence_score = Column(Float, nullable=True)
    tool_calls = Column(JSON, nullable=True)
    tool_results = Column(JSON, nullable=True)

    # AI metadata
    model_used = Column(String(100), nullable=True)
    tokens_used = Column(Integer, default=0)
    latency_ms = Column(Integer, nullable=True)
    confidence = Column(Float, nullable=True)
    sources_cited = Column(JSON, default=list)

    conversation = relationship("AgentConversation", back_populates="messages")
