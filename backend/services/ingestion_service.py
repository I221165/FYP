"""
Ingestion Service
-----------------
Full PDF ingestion pipeline: file validation, text extraction, chunking,
indexing into ChromaDB via corpus_service, and user stat updates.
"""
import sys as _sys
import os as _os
_BACKEND_DIR = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
if _BACKEND_DIR not in _sys.path:
    _sys.path.insert(0, _BACKEND_DIR)

import os
import re
from datetime import datetime
import pdfplumber

from config import Config
from auth import update_user_stats
from database import db_manager
from services.corpus_service import add_file_to_corpus, get_user_files
from services.embedding_service import EmbeddingService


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

    Args:
        text:       The full document text to split.
        chunk_size: Approximate maximum characters per chunk.
        overlap:    Number of characters to overlap between consecutive chunks.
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


# ──────────────────────────────────────────────
# Upload orchestration
# ──────────────────────────────────────────────

def process_pdf_upload(file, username: str) -> dict:
    """
    End-to-end PDF ingestion:
      1. Validate file type.
      2. Save to the user's PDF directory.
      3. Extract text with pdfplumber.
      4. Split into overlapping chunks.
      5. Index chunks in ChromaDB + update MongoDB via corpus_service.
      6. Update the user's pdf_count stat.

    Args:
        file:     FastAPI UploadFile (or Flask FileStorage) object.
        username: Authenticated user who owns the upload.

    Returns:
        Dict with message, metadata, text_length, chunks_count.

    Raises:
        ValueError: If the file type is invalid or the PDF contains no text.
    """
    if not getattr(file, 'filename', None) or not allowed_file(file.filename):
        raise ValueError('Invalid file type')

    # Save file to user's PDF directory
    user_dirs = db_manager.get_user_directory(username)
    filename  = sanitize_filename(file.filename)
    filepath  = os.path.join(user_dirs['pdfs'], filename)

    if hasattr(file, 'save'):
        file.save(filepath)
    else:
        # FastAPI UploadFile
        file.file.seek(0)
        with open(filepath, 'wb') as out:
            out.write(file.file.read())

    # Extract and validate text
    text, page_count = extract_text_from_pdf(filepath)
    if not text.strip():
        raise ValueError('No text found in PDF')

    # Build metadata and chunk
    metadata = {
        'filename':    filename,
        'page_count':  page_count,
        'upload_time': datetime.now().isoformat(),
        'username':    username,
        'local_path':  filepath,
    }
    chunks = split_text_into_chunks(text)
    embeddings = EmbeddingService.embed_documents(chunks)

    # Persist to ChromaDB + MongoDB
    add_file_to_corpus(username, filename, metadata, chunks, embeddings)

    # Refresh user stat
    files = get_user_files(username)
    update_user_stats(username, pdf_count=len(files))

    return {
        'message':      'PDF processed successfully',
        'metadata':     metadata,
        'text_length':  len(text),
        'chunks_count': len(chunks),
    }


# ──────────────────────────────────────────────
# Listing
# ──────────────────────────────────────────────

def list_user_pdfs(username: str) -> list:
    """
    List all PDF files present in the user's filesystem PDF directory,
    sorted newest-first by modification time.

    Each entry is a dict with: filename, upload_time.
    """
    user_dirs = db_manager.get_user_directory(username)
    pdf_dir   = user_dirs['pdfs']

    if not os.path.exists(pdf_dir):
        return []

    files = []
    for fname in os.listdir(pdf_dir):
        if allowed_file(fname):
            full_path = os.path.join(pdf_dir, fname)
            mtime     = datetime.fromtimestamp(os.path.getmtime(full_path)).isoformat()
            files.append({'filename': fname, 'upload_time': mtime})

    files.sort(key=lambda x: x['upload_time'], reverse=True)
    return files
