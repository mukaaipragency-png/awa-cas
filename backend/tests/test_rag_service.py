"""
Tests for MODULE 3: RAG Knowledge Base
"""
import pytest
import numpy as np
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.knowledge.rag_service import RAGService


class TestRAGService:

    def test_chunk_splitting(self):
        """Document chunking respects chunk_size and overlap"""
        from langchain.text_splitter import RecursiveCharacterTextSplitter
        splitter = RecursiveCharacterTextSplitter(chunk_size=100, chunk_overlap=20)
        text = "This is a test document. " * 20
        chunks = splitter.split_text(text)
        assert len(chunks) > 1
        for chunk in chunks:
            assert len(chunk) <= 120  # Allow some overflow due to sentence boundaries

    def test_embedding_dim(self):
        """Embedding model produces correct dimension"""
        rag = RAGService()
        embeddings = rag.embedder.encode(["test sentence"])
        assert embeddings.shape == (1, 768)  # multilingual-mpnet

    def test_embedding_swahili(self):
        """Swahili text produces valid embeddings"""
        rag = RAGService()
        sw_text = "Habari ya asubuhi! Karibu kwenye mfumo wetu."
        embeddings = rag.embedder.encode([sw_text])
        assert embeddings.shape[1] == 768
        assert not np.any(np.isnan(embeddings))

    @pytest.mark.asyncio
    async def test_index_and_search(self):
        """Index chunks and retrieve with semantic search"""
        rag = RAGService()
        kb_id = "test_kb_001"

        # Index some chunks
        chunks = [
            {"text": "Our pricing is TZS 50,000 per month for the starter plan.", "source": "pricing.pdf", "document_id": "doc1", "language": "en"},
            {"text": "Bei ya mpango wa mwanzo ni shilingi 50,000 kwa mwezi.", "source": "bei.pdf", "document_id": "doc2", "language": "sw"},
            {"text": "We are located in Dar es Salaam, Tanzania.", "source": "about.pdf", "document_id": "doc3", "language": "en"},
        ]
        await rag._index_chunks(kb_id, chunks)

        # Search
        results = await rag._semantic_search("What is the price?", kb_id, top_k=2)
        assert len(results) > 0
        assert "text" in results[0]
        assert "score" in results[0]
        # Pricing doc should be most relevant
        assert "price" in results[0]["text"].lower() or "bei" in results[0]["text"].lower() or "pricing" in results[0]["text"].lower()

    @pytest.mark.asyncio
    async def test_search_swahili_query(self):
        """Swahili query returns relevant Swahili/English results"""
        rag = RAGService()
        kb_id = "test_kb_sw"
        chunks = [
            {"text": "Bei ya huduma zetu ni shilingi 50,000.", "source": "bei.pdf", "document_id": "d1", "language": "sw"},
            {"text": "Our office opens at 8 AM Monday to Friday.", "source": "hours.pdf", "document_id": "d2", "language": "en"},
        ]
        await rag._index_chunks(kb_id, chunks)
        results = await rag._semantic_search("bei ni nini?", kb_id, top_k=2)
        assert len(results) > 0
        # Should find the Swahili pricing doc
        texts = [r["text"] for r in results]
        assert any("50,000" in t for t in texts)
