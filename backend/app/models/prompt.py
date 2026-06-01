"""
Prompt Models — MODULE 5: Prompt Engineering Engine
"""
import enum
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, JSON, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class PromptType(str, enum.Enum):
    SYSTEM = "system"
    USER = "user"
    FEW_SHOT = "few_shot"
    CHAIN_OF_THOUGHT = "chain_of_thought"
    REACT = "react"
    PERSONA = "persona"


class PromptCategory(str, enum.Enum):
    EMAIL_REPLY = "email_reply"
    WHATSAPP_CHAT = "whatsapp_chat"
    LEAD_QUALIFICATION = "lead_qualification"
    APPOINTMENT_BOOKING = "appointment_booking"
    CUSTOMER_SUPPORT = "customer_support"
    SALES = "sales"
    KNOWLEDGE_QA = "knowledge_qa"
    CLASSIFICATION = "classification"
    SUMMARIZATION = "summarization"
    TRANSLATION = "translation"


class PromptTemplate(BaseModel):
    """A prompt template with versioning"""
    __tablename__ = "prompt_templates"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    name = Column(String(255), nullable=False)
    slug = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    category = Column(SAEnum(PromptCategory), nullable=False)
    prompt_type = Column(SAEnum(PromptType), default=PromptType.SYSTEM)
    language = Column(String(10), default="en")
    is_global = Column(Boolean, default=False)  # Platform-wide vs tenant-specific
    is_active = Column(Boolean, default=True)
    active_version_id = Column(UUID(as_uuid=True), nullable=True)

    # Stats
    total_uses = Column(Integer, default=0)
    avg_quality_score = Column(Float, nullable=True)
    avg_tokens_used = Column(Float, nullable=True)

    versions = relationship("PromptVersion", back_populates="template", cascade="all, delete-orphan")


class PromptVersion(BaseModel):
    """A specific version of a prompt"""
    __tablename__ = "prompt_versions"

    template_id = Column(UUID(as_uuid=True), ForeignKey("prompt_templates.id", ondelete="CASCADE"), nullable=False)
    version_number = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    variables = Column(JSON, default=list)  # List of variable names in template

    # Few-shot examples
    examples = Column(JSON, default=list)  # [{input: "...", output: "..."}]

    # Chain-of-thought config
    cot_enabled = Column(Boolean, default=False)
    cot_instructions = Column(Text, nullable=True)

    # ReAct config
    react_enabled = Column(Boolean, default=False)
    available_tools = Column(JSON, default=list)

    # Performance
    avg_quality_score = Column(Float, nullable=True)
    avg_latency_ms = Column(Float, nullable=True)
    total_uses = Column(Integer, default=0)
    created_by_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    notes = Column(Text, nullable=True)

    template = relationship("PromptTemplate", back_populates="versions")
