"""
Global Corpus Service
---------------------
Keeps global ChromaDB vectors synchronized with PDFs present in backend/global_corpus.
"""
import os
import glob

from database import db_manager
from services.embedding_service import EmbeddingService
from services.ingestion_service import extract_text_from_pdf, split_text_into_chunks


BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLOBAL_CORPUS_DIR = os.path.join(BACKEND_DIR, "global_corpus")


def sync_global_corpus() -> dict:
    """
    Synchronize global corpus vectors with files currently present on disk.
    - Removes stale indexed docs no longer in folder.
    - Re-indexes every current PDF (idempotent per filename).
    """
    os.makedirs(GLOBAL_CORPUS_DIR, exist_ok=True)
    collection = db_manager.get_global_collection()

    disk_files = sorted(glob.glob(os.path.join(GLOBAL_CORPUS_DIR, "*.pdf")))
    disk_names = {os.path.basename(p) for p in disk_files}
    indexed_names = db_manager.get_global_indexed_filenames()

    removed = 0
    indexed = 0
    skipped_empty = 0

    # Remove docs that were deleted from disk.
    for stale_name in sorted(indexed_names - disk_names):
        removed += db_manager.delete_chunks_by_filename(collection, stale_name)

    # Rebuild docs that exist on disk (safe because we purge same filename first).
    for filepath in disk_files:
        filename = os.path.basename(filepath)
        text, page_count = extract_text_from_pdf(filepath)
        if not text.strip():
            skipped_empty += 1
            db_manager.delete_chunks_by_filename(collection, filename)
            continue

        chunks = split_text_into_chunks(text)
        if not chunks:
            skipped_empty += 1
            db_manager.delete_chunks_by_filename(collection, filename)
            continue

        embeddings = EmbeddingService.embed_documents(chunks)
        db_manager.delete_chunks_by_filename(collection, filename)

        ids = [f"global_{filename}_chunk_{i}" for i in range(len(chunks))]
        metadatas = [{
            "filename": filename,
            "source_scope": "global",
            "page_count": page_count,
            "chunk_index": i
        } for i in range(len(chunks))]

        collection.add(
            documents=chunks,
            embeddings=embeddings,
            ids=ids,
            metadatas=metadatas
        )
        indexed += 1

    return {
        "pdfs_on_disk": len(disk_files),
        "indexed_docs": indexed,
        "removed_chunks": removed,
        "empty_or_invalid_docs": skipped_empty
    }
