"""
RAG Service — PDF text extraction, chunking, embedding, and semantic search.
Uses sentence-transformers for embeddings and FAISS for vector storage.
"""
from __future__ import annotations
import re
import logging
from io import BytesIO
from dataclasses import dataclass, field

import numpy as np

logger = logging.getLogger(__name__)

# Lazy-loaded globals
_embedder = None
_faiss = None


def _get_embedder():
    global _embedder
    if _embedder is None:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedder


def _get_faiss():
    global _faiss
    if _faiss is None:
        import faiss as f
        _faiss = f
    return _faiss


@dataclass
class PDFChunk:
    text: str
    page_number: int
    chunk_index: int


@dataclass
class PDFVectorStore:
    chunks: list[PDFChunk] = field(default_factory=list)
    index: object = None  # FAISS index
    embeddings: np.ndarray | None = None


# In-memory store per PDF ID
_stores: dict[str, PDFVectorStore] = {}


def extract_pdf_text(file_bytes: bytes) -> tuple[list[dict], str | None]:
    """
    Extract text from PDF bytes.
    Returns (pages_list, error_message).
    pages_list = [{"page": 1, "text": "..."}, ...]
    """
    try:
        from pypdf import PdfReader
    except ImportError:
        return [], "pypdf not installed"

    try:
        reader = PdfReader(BytesIO(file_bytes))
        pages = []
        for i, page in enumerate(reader.pages, 1):
            text = page.extract_text() or ""
            if text.strip():
                pages.append({"page": i, "text": text.strip()})
        if not pages:
            return [], "No extractable text found in this PDF."
        return pages, None
    except Exception as e:
        return [], f"PDF read error: {e}"


def chunk_pages(pages: list[dict], chunk_size: int = 500, overlap: int = 50) -> list[PDFChunk]:
    """Split pages into overlapping chunks for better retrieval."""
    chunks = []
    idx = 0
    for page_data in pages:
        page_num = page_data["page"]
        text = page_data["text"]
        # Split by sentences
        sentences = re.split(r'(?<=[.!?])\s+', text)
        current = ""
        for sent in sentences:
            if len(current) + len(sent) > chunk_size and current:
                chunks.append(PDFChunk(text=current.strip(), page_number=page_num, chunk_index=idx))
                idx += 1
                # Keep overlap
                words = current.split()
                current = " ".join(words[-overlap // 5:]) + " " + sent if overlap else sent
            else:
                current += " " + sent if current else sent
        if current.strip():
            chunks.append(PDFChunk(text=current.strip(), page_number=page_num, chunk_index=idx))
            idx += 1
    return chunks


def build_vector_store(pdf_id: str, pages: list[dict]) -> PDFVectorStore:
    """Build FAISS index from PDF pages."""
    faiss = _get_faiss()
    embedder = _get_embedder()

    chunks = chunk_pages(pages)
    if not chunks:
        store = PDFVectorStore()
        _stores[pdf_id] = store
        return store

    texts = [c.text for c in chunks]
    embeddings = embedder.encode(texts, show_progress_bar=False, normalize_embeddings=True)
    embeddings = np.array(embeddings, dtype="float32")

    dim = embeddings.shape[1]
    index = faiss.IndexFlatIP(dim)  # Inner product (cosine sim since normalized)
    index.add(embeddings)

    store = PDFVectorStore(chunks=chunks, index=index, embeddings=embeddings)
    _stores[pdf_id] = store
    logger.info(f"Built vector store for {pdf_id}: {len(chunks)} chunks, dim={dim}")
    return store


def semantic_search(pdf_id: str, query: str, top_k: int = 5) -> list[dict]:
    """
    Search the vector store for relevant chunks.
    Returns [{"text": ..., "page": ..., "score": ...}, ...]
    """
    store = _stores.get(pdf_id)
    if not store or store.index is None or not store.chunks:
        return []

    embedder = _get_embedder()
    q_emb = embedder.encode([query], normalize_embeddings=True).astype("float32")

    scores, indices = store.index.search(q_emb, min(top_k, len(store.chunks)))

    results = []
    for score, idx in zip(scores[0], indices[0]):
        if idx < 0:
            continue
        chunk = store.chunks[idx]
        results.append({
            "text": chunk.text,
            "page": chunk.page_number,
            "score": float(score),
        })
    return results


def get_pdf_context(pdf_id: str, query: str, max_chars: int = 6000) -> str:
    """Get formatted context string for the AI prompt with source references."""
    results = semantic_search(pdf_id, query, top_k=5)
    if not results:
        return ""

    parts = []
    total_len = 0
    for r in results:
        entry = f"[Page {r['page']}] {r['text']}"
        if total_len + len(entry) > max_chars:
            break
        parts.append(entry)
        total_len += len(entry)

    return "\n\n".join(parts)


def cleanup_store(pdf_id: str) -> None:
    """Remove a PDF's vector store from memory."""
    _stores.pop(pdf_id, None)
