"""
Knowledge Base Endpoints — MODULE 3: RAG
"""
import os
import uuid
import aiofiles
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.models.knowledge import KnowledgeBase, Document, DocumentChunk, DocumentSource, DocumentStatus
from app.services.knowledge.rag_service import RAGService

router = APIRouter()
rag = RAGService()
UPLOAD_DIR = "/tmp/awa_uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


class CreateKBRequest(BaseModel):
    name: str
    description: Optional[str] = None
    chunk_size: int = 512
    chunk_overlap: int = 64
    languages: list[str] = ["en", "sw"]


class SearchRequest(BaseModel):
    query: str
    knowledge_base_id: str
    top_k: int = 5
    language: str = "en"
    search_mode: str = "hybrid"


@router.post("/bases", status_code=201)
async def create_knowledge_base(
    data: CreateKBRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    kb = KnowledgeBase(
        tenant_id=current_user.tenant_id,
        name=data.name,
        description=data.description,
        chunk_size=data.chunk_size,
        chunk_overlap=data.chunk_overlap,
        languages=data.languages,
    )
    db.add(kb)
    await db.commit()
    await db.refresh(kb)
    return {"id": str(kb.id), "name": kb.name, "status": "created"}


@router.get("/bases")
async def list_knowledge_bases(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(KnowledgeBase).where(
            KnowledgeBase.tenant_id == current_user.tenant_id,
            KnowledgeBase.is_active == True,
        )
    )
    kbs = result.scalars().all()
    return [
        {"id": str(kb.id), "name": kb.name, "total_documents": kb.total_documents,
         "total_chunks": kb.total_chunks, "languages": kb.languages}
        for kb in kbs
    ]


@router.post("/bases/{kb_id}/documents/upload")
async def upload_document(
    kb_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    language: str = Form("en"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload and index a document (PDF, DOCX, TXT)"""
    # Validate KB
    kb_result = await db.execute(
        select(KnowledgeBase).where(
            KnowledgeBase.id == kb_id,
            KnowledgeBase.tenant_id == current_user.tenant_id,
        )
    )
    kb = kb_result.scalar_one_or_none()
    if not kb:
        raise HTTPException(status_code=404, detail="Knowledge base not found")

    # Validate file type
    allowed_types = {"application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                     "text/plain"}
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Unsupported file type. Use PDF, DOCX, or TXT.")

    # Save file
    file_id = str(uuid.uuid4())
    ext = file.filename.split(".")[-1].lower()
    file_path = os.path.join(UPLOAD_DIR, f"{file_id}.{ext}")
    async with aiofiles.open(file_path, "wb") as f:
        content = await file.read()
        await f.write(content)

    # Source type mapping
    source_map = {"pdf": DocumentSource.PDF, "docx": DocumentSource.DOCX, "txt": DocumentSource.TXT}
    source_type = source_map.get(ext, DocumentSource.TXT)

    # Create document record
    doc = Document(
        tenant_id=current_user.tenant_id,
        knowledge_base_id=kb_id,
        uploaded_by_id=current_user.id,
        title=file.filename,
        source_type=source_type,
        file_path=file_path,
        file_size_bytes=len(content),
        mime_type=file.content_type,
        status=DocumentStatus.UPLOADED,
        language=language,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    # Process in background
    background_tasks.add_task(
        _index_document_background, doc, kb, db
    )

    return {
        "id": str(doc.id),
        "title": doc.title,
        "status": "processing",
        "message": "Document uploaded and indexing started",
    }


async def _index_document_background(doc: Document, kb: KnowledgeBase, db: AsyncSession):
    """Background task: chunk and embed document"""
    try:
        doc.status = DocumentStatus.PROCESSING
        await db.commit()

        result = await rag.process_document(
            file_path=doc.file_path,
            source_type=doc.source_type.value,
            knowledge_base_id=str(kb.id),
            document_id=str(doc.id),
            chunk_size=kb.chunk_size,
            chunk_overlap=kb.chunk_overlap,
            language=doc.language or "en",
        )

        doc.status = DocumentStatus.INDEXED
        doc.total_chunks = result["chunks_added"]
        doc.total_chars = result["total_chars"]
        kb.total_documents += 1
        kb.total_chunks += result["chunks_added"]

        # Persist FAISS index
        index_path = f"{kb.faiss_index_path or f'/app/data/faiss/{kb.id}'}.index"
        await rag.save_index(str(kb.id), index_path)
        kb.faiss_index_path = index_path

        await db.commit()
    except Exception as e:
        doc.status = DocumentStatus.FAILED
        doc.error_message = str(e)
        await db.commit()


@router.post("/search")
async def search_knowledge_base(
    data: SearchRequest,
    current_user: User = Depends(get_current_user),
):
    """Semantic + keyword search across a knowledge base"""
    results = await rag.search(
        query=data.query,
        knowledge_base_id=data.knowledge_base_id,
        top_k=data.top_k,
        language=data.language,
        search_mode=data.search_mode,
    )
    return {"query": data.query, "results": results, "count": len(results)}


@router.get("/bases/{kb_id}/documents")
async def list_documents(
    kb_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List documents in a knowledge base"""
    result = await db.execute(
        select(Document).where(
            Document.knowledge_base_id == kb_id,
            Document.tenant_id == current_user.tenant_id,
        ).order_by(Document.created_at.desc())
    )
    docs = result.scalars().all()
    return [
        {
            "id": str(d.id),
            "filename": d.title,
            "source_type": d.source_type.value if d.source_type else "unknown",
            "status": d.status.value if d.status else "pending",
            "total_chunks": d.total_chunks,
            "language": d.language,
            "file_size_bytes": d.file_size_bytes,
            "created_at": str(d.created_at),
        }
        for d in docs
    ]


@router.post("/bases/{kb_id}/documents/url")
async def ingest_url_alias(
    kb_id: str,
    data: dict,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Index a URL into the knowledge base (alias for ingest-url)"""
    url = data.get("url", "")
    language = data.get("language", "en")
    return await ingest_url(kb_id, url, background_tasks, language, current_user, db)


@router.post("/bases/{kb_id}/ingest-url")
async def ingest_url(
    kb_id: str,
    url: str,
    background_tasks: BackgroundTasks,
    language: str = "en",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Index a URL (web page) into the knowledge base"""
    kb_result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == kb_id)
    )
    kb = kb_result.scalar_one_or_none()
    if not kb:
        raise HTTPException(status_code=404, detail="Knowledge base not found")

    doc = Document(
        tenant_id=current_user.tenant_id,
        knowledge_base_id=kb_id,
        uploaded_by_id=current_user.id,
        title=url,
        source_type=DocumentSource.URL,
        source_url=url,
        status=DocumentStatus.UPLOADED,
        language=language,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    background_tasks.add_task(_index_document_background, doc, kb, db)
    return {"id": str(doc.id), "url": url, "status": "processing"}
