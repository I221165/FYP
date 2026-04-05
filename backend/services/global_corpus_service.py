"""
Global Corpus Service
---------------------
Keeps global ChromaDB vectors synchronized with PDFs present in backend/global_corpus.
Uses SHA-256 hashing to skip files that haven't changed since last indexing.
"""
import os
import glob
import hashlib
import logging

from database import db_manager
from services.embedding_service import EmbeddingService
from services.ingestion_service import extract_text_from_pdf, split_text_into_chunks, assign_chunk_pages

logger = logging.getLogger(__name__)

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLOBAL_CORPUS_DIR = os.path.join(BACKEND_DIR, "global_corpus")

_HASH_COLLECTION = "global_corpus_meta"


def _file_sha256(filepath: str) -> str:
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def _get_meta_collection():
    """Return the MongoDB collection that stores per-file hash metadata."""
    return db_manager.db[_HASH_COLLECTION]


def _load_hash_map() -> dict:
    """Return {filename: sha256_hash} from MongoDB."""
    coll = _get_meta_collection()
    return {doc["filename"]: doc["sha256"] for doc in coll.find({}, {"filename": 1, "sha256": 1})}


def _upsert_hash(filename: str, sha256: str, chunk_count: int):
    coll = _get_meta_collection()
    coll.update_one(
        {"filename": filename},
        {"$set": {"filename": filename, "sha256": sha256, "chunk_count": chunk_count}},
        upsert=True,
    )


def _delete_hash(filename: str):
    coll = _get_meta_collection()
    coll.delete_one({"filename": filename})


def sync_global_corpus() -> dict:
    """
    Synchronize global corpus vectors with files currently present on disk.
    - Removes stale indexed docs no longer in folder.
    - Only re-indexes PDFs whose SHA-256 hash has changed or that are new.
    - Skips unchanged files entirely.
    """
    os.makedirs(GLOBAL_CORPUS_DIR, exist_ok=True)
    collection = db_manager.get_global_collection()

    disk_files = sorted(glob.glob(os.path.join(GLOBAL_CORPUS_DIR, "*.pdf")))
    disk_names = {os.path.basename(p) for p in disk_files}
    indexed_names = db_manager.get_global_indexed_filenames()
    stored_hashes = _load_hash_map()

    removed = 0
    indexed = 0
    skipped_unchanged = 0
    skipped_empty = 0

    for stale_name in sorted(indexed_names - disk_names):
        removed += db_manager.delete_chunks_by_filename(collection, stale_name)
        _delete_hash(stale_name)

    for filepath in disk_files:
        filename = os.path.basename(filepath)
        current_hash = _file_sha256(filepath)

        if filename in stored_hashes and stored_hashes[filename] == current_hash:
            skipped_unchanged += 1
            continue

        logger.info("Indexing global PDF: %s", filename)
        text, page_count = extract_text_from_pdf(filepath)
        if not text.strip():
            skipped_empty += 1
            db_manager.delete_chunks_by_filename(collection, filename)
            _delete_hash(filename)
            continue

        chunks = split_text_into_chunks(text)
        if not chunks:
            skipped_empty += 1
            db_manager.delete_chunks_by_filename(collection, filename)
            _delete_hash(filename)
            continue

        chunk_pages = assign_chunk_pages(chunks)
        embeddings = EmbeddingService.embed_documents(chunks)
        db_manager.delete_chunks_by_filename(collection, filename)

        ids = [f"global_{filename}_chunk_{i}" for i in range(len(chunks))]
        metadatas = []
        for i in range(len(chunks)):
            m = {
                "filename": filename,
                "source_scope": "global",
                "page_count": page_count,
                "chunk_index": i,
            }
            if chunk_pages[i] is not None:
                m["start_page"] = chunk_pages[i]
            metadatas.append(m)

        collection.add(
            documents=chunks,
            embeddings=embeddings,
            ids=ids,
            metadatas=metadatas
        )
        _upsert_hash(filename, current_hash, len(chunks))
        indexed += 1

    return {
        "pdfs_on_disk": len(disk_files),
        "indexed_docs": indexed,
        "skipped_unchanged": skipped_unchanged,
        "removed_chunks": removed,
        "empty_or_invalid_docs": skipped_empty,
    }
