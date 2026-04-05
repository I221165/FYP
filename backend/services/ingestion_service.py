"""
Ingestion Service
-----------------
Full PDF ingestion pipeline: file validation, text extraction, chunking,
indexing into ChromaDB via corpus_service, and user stat updates.

Large PDFs are processed in the background so the upload request returns
immediately.
"""
import sys as _sys
import os as _os
_BACKEND_DIR = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
if _BACKEND_DIR not in _sys.path:
    _sys.path.insert(0, _BACKEND_DIR)

import os
import re
import asyncio
import logging
from datetime import datetime
from typing import Dict
import pdfplumber

from config import Config
from auth import update_user_stats
from database import db_manager
from services.corpus_service import add_file_to_corpus, get_user_files
from services.embedding_service import EmbeddingService

logger = logging.getLogger(__name__)

# In-memory status tracker: {username::filename -> status dict}
_processing_status: Dict[str, dict] = {}


def _status_key(username: str, filename: str) -> str:
    return f"{username}::{filename}"


def get_file_status(username: str, filename: str) -> dict | None:
    return _processing_status.get(_status_key(username, filename))


# ──────────────────────────────────────────────
# Filename helpers
# ──────────────────────────────────────────────

def sanitize_filename(filename: str) -> str:
    """Strip path components and replace unsafe characters."""
    filename = os.path.basename(filename)
    filename = re.sub(r'[^\w\s\-.]', '_', filename)
    filename = filename.strip('. ')
    return filename or 'upload'


def allowed_file(filename: str) -> bool:
    """Return True if *filename* has an allowed extension (currently: pdf)."""
    return (
        '.' in filename
        and filename.rsplit('.', 1)[1].lower() in Config.ALLOWED_EXTENSIONS
    )


# ──────────────────────────────────────────────
# Text extraction
# ──────────────────────────────────────────────

def extract_text_from_pdf(filepath: str) -> tuple[str, int]:
    """
    Extract full text from a PDF file using pdfplumber.

    Returns:
        (text, page_count) where *text* prefixes each page with [Page N].
    """
    with pdfplumber.open(filepath) as pdf:
        text = '\n\n'.join(
            f"[Page {i + 1}] {page.extract_text() or ''}"
            for i, page in enumerate(pdf.pages)
        )
        page_count = len(pdf.pages)
    return text, page_count


# ──────────────────────────────────────────────
# Chunking
# ──────────────────────────────────────────────

def split_text_into_chunks(text: str, chunk_size: int = 1000, overlap: int = 200) -> list:
    """
    Split *text* into overlapping fixed-size chunks that break on word boundaries.
    """
    text = re.sub(r"\s+", ' ', text).strip()
    chunks, start = [], 0
    while start < len(text):
        end = start + chunk_size
        if start > 0:
            start -= overlap
        if end >= len(text):
            chunks.append(text[start:])
            break
        last_space = text.rfind(' ', start, end)
        if last_space != -1:
            end = last_space
        chunks.append(text[start:end])
        start = end
    return chunks


_PAGE_MARKER_RE = re.compile(r"\[Page\s+(\d+)\]")


def assign_chunk_pages(chunks: list[str]) -> list[int | None]:
    """
    Determine the starting page for each chunk by scanning for [Page N] markers.
    Chunks without a marker inherit the page from the nearest preceding chunk.
    """
    pages: list[int | None] = []
    for chunk in chunks:
        matches = _PAGE_MARKER_RE.findall(chunk)
        pages.append(int(matches[0]) if matches else None)

    last_known: int | None = None
    for i in range(len(pages)):
        if pages[i] is not None:
            last_known = pages[i]
        else:
            pages[i] = last_known
    return pages


# ──────────────────────────────────────────────
# Background embedding task
# ──────────────────────────────────────────────

def _run_embedding_pipeline(username: str, filename: str, filepath: str):
    """CPU-bound embedding + indexing work. Runs in a thread via asyncio."""
    key = _status_key(username, filename)
    try:
        _processing_status[key] = {"status": "extracting", "progress": 0}

        text, page_count = extract_text_from_pdf(filepath)
        if not text.strip():
            _processing_status[key] = {"status": "error", "detail": "No text found in PDF"}
            return

        _processing_status[key] = {"status": "chunking", "progress": 20}
        chunks = split_text_into_chunks(text)
        chunk_pages = assign_chunk_pages(chunks)

        _processing_status[key] = {"status": "embedding", "progress": 40, "total_chunks": len(chunks)}
        embeddings = EmbeddingService.embed_documents(chunks)

        _processing_status[key] = {"status": "indexing", "progress": 80}
        metadata = {
            'filename':    filename,
            'page_count':  page_count,
            'upload_time': datetime.now().isoformat(),
            'username':    username,
            'local_path':  filepath,
        }
        add_file_to_corpus(username, filename, metadata, chunks, embeddings, chunk_pages=chunk_pages)

        files = get_user_files(username)
        update_user_stats(username, pdf_count=len(files))

        try:
            from services.progress_service import log_activity, _ensure_progress_doc
            from services.gamification_service import award_xp
            _ensure_progress_doc(username)
            log_activity(
                username=username,
                action_type="document_uploaded",
                title=f"Uploaded {filename}",
                description=f"{page_count} pages, {len(chunks)} chunks indexed",
            )
            award_xp(username, "pdf_uploaded")
        except Exception:
            pass

        _processing_status[key] = {
            "status": "ready",
            "progress": 100,
            "text_length": len(text),
            "chunks_count": len(chunks),
            "page_count": page_count,
        }
        logger.info("Background indexing complete for %s/%s (%d chunks)", username, filename, len(chunks))
    except Exception as exc:
        logger.exception("Background indexing failed for %s/%s", username, filename)
        _processing_status[key] = {"status": "error", "detail": str(exc)}


async def _background_embed(username: str, filename: str, filepath: str):
    """Kick the CPU-bound work into a thread so we don't block the event loop."""
    loop = asyncio.get_running_loop()
    await loop.run_in_executor(None, _run_embedding_pipeline, username, filename, filepath)


# ──────────────────────────────────────────────
# Upload orchestration
# ──────────────────────────────────────────────

async def process_pdf_upload(file, username: str) -> dict:
    """
    Save the uploaded PDF and start background embedding.
    Returns immediately with status "processing" so the client can poll.
    """
    if not getattr(file, 'filename', None) or not allowed_file(file.filename):
        raise ValueError('Invalid file type')

    user_dirs = db_manager.get_user_directory(username)
    filename = sanitize_filename(file.filename)
    filepath = os.path.join(user_dirs['pdfs'], filename)

    if hasattr(file, 'save'):
        file.save(filepath)
    else:
        file.file.seek(0)
        with open(filepath, 'wb') as out:
            out.write(file.file.read())

    key = _status_key(username, filename)
    _processing_status[key] = {"status": "processing", "progress": 0}

    asyncio.create_task(_background_embed(username, filename, filepath))

    return {
        'message': 'PDF upload received, indexing in background',
        'filename': filename,
        'status': 'processing',
    }


# ──────────────────────────────────────────────
# Listing
# ──────────────────────────────────────────────

def list_user_pdfs(username: str) -> list:
    """
    List all PDF files present in the user's filesystem PDF directory,
    sorted newest-first by modification time.
    """
    user_dirs = db_manager.get_user_directory(username)
    pdf_dir = user_dirs['pdfs']

    if not os.path.exists(pdf_dir):
        return []

    files = []
    for fname in os.listdir(pdf_dir):
        if allowed_file(fname):
            full_path = os.path.join(pdf_dir, fname)
            mtime = datetime.fromtimestamp(os.path.getmtime(full_path)).isoformat()
            try:
                size_bytes = os.path.getsize(full_path)
            except OSError:
                size_bytes = 0
            files.append({
                'filename': fname,
                'upload_time': mtime,
                'size_bytes': size_bytes,
            })

    files.sort(key=lambda x: x['upload_time'], reverse=True)
    return files
