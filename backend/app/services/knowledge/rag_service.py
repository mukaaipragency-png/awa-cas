"""
MODULE 3: RAG Knowledge Base Service
Pipeline: Document → Extract → Chunk → Embed → Index → Retrieve → Generate
"""
import os
import json
import hashlib
from typing import List, Optional
import numpy as np
import faiss
from sentence_transformers import SentenceTransformer
from elasticsearch import AsyncElasticsearch
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import (
    PyPDFLoader, Docx2txtLoader, TextLoader, WebBaseLoader
)

from app.core.config import settings


# Embedding model — multilingual, supports Swahili
EMBEDDING_MODEL = "paraphrase-multilingual-mpnet-base-v2"
EMBEDDING_DIM = 768


class RAGService:
    """
    Full RAG pipeline: ingest documents, build FAISS index, semantic search.
    Supports: PDF, DOCX, TXT, URLs, Notion, Google Drive
    Uses multilingual embeddings for Swahili/English/Swanglish support
    """

    def __init__(self):
        self._embedder: Optional[SentenceTransformer] = None
        self._es: Optional[AsyncElasticsearch] = None
        self._faiss_indexes: dict = {}  # kb_id → faiss.Index
        self._chunk_store: dict = {}    # kb_id → list of {"text", "source", "metadata"}

    @property
    def embedder(self) -> SentenceTransformer:
        if self._embedder is None:
            self._embedder = SentenceTransformer(EMBEDDING_MODEL)
        return self._embedder

    @property
    def es(self) -> AsyncElasticsearch:
        if self._es is None:
            self._es = AsyncElasticsearch([settings.ELASTICSEARCH_URL])
        return self._es

    # ── Document Processing ───────────────────────────────────

    async def process_document(
        self,
        file_path: str,
        source_type: str,
        knowledge_base_id: str,
        document_id: str,
        chunk_size: int = 512,
        chunk_overlap: int = 64,
        language: str = "en",
    ) -> dict:
        """
        Full ingestion pipeline for a single document.
        Returns: {"chunks_added": int, "total_tokens": int}
        """
        # Step 1: Load
        texts = await self._load_document(file_path, source_type)
        if not texts:
            raise ValueError(f"Could not extract text from {file_path}")

        # Step 2: Chunk
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            separators=["\n\n", "\n", ".", "!", "?", " "],
        )
        chunks = []
        for text in texts:
            splits = splitter.split_text(text["content"])
            for i, split in enumerate(splits):
                chunks.append({
                    "text": split.strip(),
                    "source": text.get("source", file_path),
                    "page": text.get("page", 0),
                    "document_id": document_id,
                    "language": language,
                    "chunk_index": i,
                })

        # Step 3: Embed and Index
        if chunks:
            await self._index_chunks(knowledge_base_id, chunks)

        return {"chunks_added": len(chunks), "total_chars": sum(len(c["text"]) for c in chunks)}

    async def _load_document(self, file_path: str, source_type: str) -> List[dict]:
        """Load document and return list of {content, source, page}"""
        results = []
        try:
            if source_type == "pdf":
                loader = PyPDFLoader(file_path)
                pages = loader.load()
                for i, page in enumerate(pages):
                    results.append({"content": page.page_content, "source": file_path, "page": i + 1})

            elif source_type == "docx":
                loader = Docx2txtLoader(file_path)
                docs = loader.load()
                results.append({"content": docs[0].page_content, "source": file_path, "page": 0})

            elif source_type in ("txt", "manual"):
                loader = TextLoader(file_path, encoding="utf-8")
                docs = loader.load()
                results.append({"content": docs[0].page_content, "source": file_path, "page": 0})

            elif source_type == "url":
                loader = WebBaseLoader(file_path)
                docs = loader.load()
                for doc in docs:
                    results.append({"content": doc.page_content, "source": file_path, "page": 0})

        except Exception as e:
            raise ValueError(f"Failed to load {source_type} document: {e}")

        return results

    async def _index_chunks(self, knowledge_base_id: str, chunks: List[dict]) -> None:
        """Embed chunks and store in FAISS + Elasticsearch"""
        texts = [c["text"] for c in chunks]
        embeddings = self.embedder.encode(texts, batch_size=32, show_progress_bar=False)
        embeddings = embeddings.astype(np.float32)

        # FAISS index
        if knowledge_base_id not in self._faiss_indexes:
            index = faiss.IndexFlatL2(EMBEDDING_DIM)
            self._faiss_indexes[knowledge_base_id] = index
            self._chunk_store[knowledge_base_id] = []

        self._faiss_indexes[knowledge_base_id].add(embeddings)
        self._chunk_store[knowledge_base_id].extend(chunks)

        # Elasticsearch (for keyword + hybrid search)
        if await self.es.indices.exists(index=f"awa_kb_{knowledge_base_id}"):
            pass
        else:
            await self.es.indices.create(
                index=f"awa_kb_{knowledge_base_id}",
                body={
                    "mappings": {
                        "properties": {
                            "text": {"type": "text", "analyzer": "standard"},
                            "source": {"type": "keyword"},
                            "language": {"type": "keyword"},
                            "document_id": {"type": "keyword"},
                        }
                    }
                },
            )

        for i, chunk in enumerate(chunks):
            await self.es.index(
                index=f"awa_kb_{knowledge_base_id}",
                body={"text": chunk["text"], "source": chunk["source"],
                      "language": chunk["language"], "document_id": chunk["document_id"]},
            )

    # ── Retrieval ────────────────────────────────────────────

    async def search(
        self,
        query: str,
        knowledge_base_id: str,
        top_k: int = 5,
        language: str = "en",
        search_mode: str = "hybrid",  # semantic | keyword | hybrid
    ) -> List[dict]:
        """
        Retrieve relevant chunks for a query.
        Returns list of {"text", "source", "score", "metadata"}
        """
        results = []

        if search_mode in ("semantic", "hybrid"):
            semantic_results = await self._semantic_search(query, knowledge_base_id, top_k)
            results.extend(semantic_results)

        if search_mode in ("keyword", "hybrid"):
            keyword_results = await self._keyword_search(query, knowledge_base_id, top_k)
            # Deduplicate
            seen = {r["text"][:50] for r in results}
            for r in keyword_results:
                if r["text"][:50] not in seen:
                    results.append(r)
                    seen.add(r["text"][:50])

        # Re-rank by score and return top_k
        results.sort(key=lambda x: x.get("score", 0), reverse=True)
        return results[:top_k]

    async def _semantic_search(self, query: str, knowledge_base_id: str, top_k: int) -> List[dict]:
        """FAISS semantic similarity search"""
        if knowledge_base_id not in self._faiss_indexes:
            return []

        query_embedding = self.embedder.encode([query]).astype(np.float32)
        index = self._faiss_indexes[knowledge_base_id]
        chunks = self._chunk_store[knowledge_base_id]

        if index.ntotal == 0:
            return []

        k = min(top_k, index.ntotal)
        distances, indices = index.search(query_embedding, k)

        results = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < len(chunks):
                chunk = chunks[idx]
                # Convert L2 distance to similarity score (0-1)
                score = 1 / (1 + float(dist))
                results.append({
                    "text": chunk["text"],
                    "source": chunk.get("source", ""),
                    "score": score,
                    "search_type": "semantic",
                    "metadata": {"page": chunk.get("page"), "document_id": chunk.get("document_id")},
                })
        return results

    async def _keyword_search(self, query: str, knowledge_base_id: str, top_k: int) -> List[dict]:
        """Elasticsearch keyword search"""
        try:
            index_name = f"awa_kb_{knowledge_base_id}"
            exists = await self.es.indices.exists(index=index_name)
            if not exists:
                return []

            resp = await self.es.search(
                index=index_name,
                body={
                    "query": {"match": {"text": {"query": query, "fuzziness": "AUTO"}}},
                    "size": top_k,
                },
            )
            results = []
            for hit in resp["hits"]["hits"]:
                results.append({
                    "text": hit["_source"]["text"],
                    "source": hit["_source"].get("source", ""),
                    "score": hit["_score"] / 10,
                    "search_type": "keyword",
                    "metadata": {},
                })
            return results
        except Exception:
            return []

    async def save_index(self, knowledge_base_id: str, path: str) -> None:
        """Persist FAISS index to disk"""
        if knowledge_base_id in self._faiss_indexes:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            faiss.write_index(self._faiss_indexes[knowledge_base_id], path)
            # Save chunk store
            chunk_path = path.replace(".index", "_chunks.json")
            with open(chunk_path, "w") as f:
                json.dump(self._chunk_store[knowledge_base_id], f)

    async def load_index(self, knowledge_base_id: str, path: str) -> None:
        """Load FAISS index from disk"""
        if os.path.exists(path):
            self._faiss_indexes[knowledge_base_id] = faiss.read_index(path)
            chunk_path = path.replace(".index", "_chunks.json")
            if os.path.exists(chunk_path):
                with open(chunk_path) as f:
                    self._chunk_store[knowledge_base_id] = json.load(f)
