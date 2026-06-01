"""
Knowledge Base Models — MODULE 3: AI RAG Knowledge Base
"""
import enum
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, JSON, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class DocumentSource(str, enum.Enum):
    PDF = "pdf"
    DOCX = "docx"
    TXT = "txt"
    URL = "url"
    NOTION = "notion"
    GOOGLE_DRIVE = "google_drive"
    EMAIL = "email"
    MANUAL = "manual"


class DocumentStatus(str, enum.Enum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    INDEXED = "indexed"
    FAILED = "failed"
    OUTDATED = "outdated"


class KnowledgeBase(BaseModel):
    """A collection of documents for RAG retrieval"""
    __tablename__ = "knowledge_bases"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)

    # Configuration
    embedding_model = Column(String(100), default="text-embedding-3-small")
    chunk_size = Column(Integer, default=512)
    chunk_overlap = Column(Integer, default=64)
    languages = Column(JSON, default=lambda: ["en", "sw"])

    # Index state
    faiss_index_path = Column(String(500), nullable=True)
    elasticsearch_index = Column(String(100), nullable=True)
    total_documents = Column(Integer, default=0)
    total_chunks = Column(Integer, default=0)
    last_indexed_at = Column(String, nullable=True)

    is_active = Column(Boolean, default=True)
    is_public = Column(Boolean, default=False)

    tenant = relationship("Tenant", back_populates="knowledge_bases")
    documents = relationship("Document", back_populates="knowledge_base", cascade="all, delete-orphan")


class Document(BaseModel):
    """A source document in the knowledge base"""
    __tablename__ = "documents"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    knowledge_base_id = Column(UUID(as_uuid=True), ForeignKey("knowledge_bases.id", ondelete="CASCADE"), nullable=False)
    uploaded_by_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    title = Column(String(500), nullable=False)
    source_type = Column(SAEnum(DocumentSource))
    source_url = Column(String(1000), nullable=True)
    file_path = Column(String(500), nullable=True)
    file_size_bytes = Column(Integer, nullable=True)
    mime_type = Column(String(100), nullable=True)

    status = Column(SAEnum(DocumentStatus), default=DocumentStatus.UPLOADED)
    language = Column(String(10), nullable=True)
    total_chars = Column(Integer, default=0)
    total_chunks = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    metadata = Column(JSON, default=dict)

    knowledge_base = relationship("KnowledgeBase", back_populates="documents")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")


class DocumentChunk(BaseModel):
    """A chunk of text with its vector embedding"""
    __tablename__ = "document_chunks"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    document_id = Column(UUID(as_uuid=True), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    knowledge_base_id = Column(UUID(as_uuid=True), ForeignKey("knowledge_bases.id"), nullable=False)

    chunk_index = Column(Integer, nullable=False)
    text = Column(Text, nullable=False)
    embedding_id = Column(String(255), nullable=True)  # FAISS / ES index ID
    char_count = Column(Integer, default=0)
    token_count = Column(Integer, default=0)

    # Metadata for filtering
    page_number = Column(Integer, nullable=True)
    section_title = Column(String(500), nullable=True)
    language = Column(String(10), nullable=True)
    chunk_metadata = Column(JSON, default=dict)

    document = relationship("Document", back_populates="chunks")
