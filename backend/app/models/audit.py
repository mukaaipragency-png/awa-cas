"""
Audit Log Model — MODULE 7: Security & Governance
"""
from sqlalchemy import Column, String, Text, JSON, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, INET
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class AuditLog(BaseModel):
    """Immutable audit trail for all actions in the system"""
    __tablename__ = "audit_logs"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)

    # Action
    action = Column(String(100), nullable=False, index=True)
    resource_type = Column(String(100), nullable=False)
    resource_id = Column(String(255), nullable=True)

    # Context
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(500), nullable=True)
    request_id = Column(String(100), nullable=True)

    # Data (before/after for updates)
    old_values = Column(JSON, nullable=True)
    new_values = Column(JSON, nullable=True)
    metadata = Column(JSON, default=dict)

    # Outcome
    status = Column(String(20), default="success")  # success | failure | blocked
    error_message = Column(Text, nullable=True)

    tenant = relationship("Tenant", back_populates="audit_logs")
