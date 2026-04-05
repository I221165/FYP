"""
Corpus Service
--------------
Manages a user's PDF corpus: listing, adding, and deleting files and collections.
This is the single source of truth for corpus state changes across
ChromaDB (vectors) and MongoDB (metadata).
"""
import sys as _sys
import os as _os
_BACKEND_DIR = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
if _BACKEND_DIR not in _sys.path:
    _sys.path.insert(0, _BACKEND_DIR)

from database import db_manager
from auth import update_user_stats
from schemas.retrieval import QueryScopePlan


# ──────────────────────────────────────────────
# Query Scope Planning
# ──────────────────────────────────────────────

from typing import Union, List

def plan_query_scope(username: str, active_doc_id: Union[str, List[str]] = None) -> QueryScopePlan:
    """
    Determine whether to search private user docs, global corpus, or both.
    Deterministic planning based on inputs.
    """
    if active_doc_id is not None:
        doc_list = active_doc_id if isinstance(active_doc_id, list) else [active_doc_id]
        if doc_list:
            return QueryScopePlan(
                mode="private_and_global",
                use_private=True,
                use_global=True,
                selected_doc_ids=doc_list,
                fallback_allowed=True,
                reason="Searching explicitly attached session documents and falling back to global corpus."
            )
        else:
            return QueryScopePlan(
                mode="global_only",
                use_private=False,
                use_global=True,
                selected_doc_ids=[],
                fallback_allowed=False,
                reason="Explicitly empty document list provided. Searching only global corpus to enforce isolation."
            )
    
    # Legacy generic chat where session state is entirely absent.
    return QueryScopePlan(
        mode="hybrid",
        use_private=True,
        use_global=True,
        fallback_allowed=True,
        reason="No specific document selected; searching private first with global fallback allowed."
    )


# ──────────────────────────────────────────────
# Read
# ──────────────────────────────────────────────

def get_user_files(username: str) -> list:
    """
    Return the list of indexed PDF file metadata dicts for *username*.
    Each dict contains: filename, upload_time, page_count, local_path.
    """
    return db_manager.get_user_files(username)


# ──────────────────────────────────────────────
# Write / index
# ──────────────────────────────────────────────

def add_file_to_corpus(username: str, filename: str, metadata: dict, chunks: list, embeddings: list = None, chunk_pages: list = None) -> None:
    """
    Persist a processed PDF to the user's corpus:
      1. Stores text *chunks* in ChromaDB with *metadata* (and explicit *embeddings*).
      2. Updates the MongoDB user_collections record.

    Args:
        username: Owner of the corpus.
        filename: Sanitised PDF filename.
        metadata: Dict with upload_time, page_count, local_path, username.
        chunks:   List of text chunk strings from ingestion_service.
        embeddings: List of explicit embedding vectors for the chunks.
        chunk_pages: Per-chunk starting page numbers (same length as chunks).
    """
    db_manager.add_file_to_collection(username, filename, metadata, chunks, embeddings, chunk_pages=chunk_pages)


# ──────────────────────────────────────────────
# Delete
# ──────────────────────────────────────────────

def delete_file(username: str, filename: str) -> None:
    """
    Remove a single PDF from:
      - the local filesystem
      - the ChromaDB collection (all its chunks)
      - the MongoDB file metadata record

    Also recounts and updates the user's pdf_count stat.
    """
    db_manager.delete_file(username, filename)
    # Refresh pdf_count stat
    files = db_manager.get_user_files(username)
    update_user_stats(username, pdf_count=len(files))


def delete_collection(username: str) -> None:
    """
    Drop the user's entire ChromaDB collection and remove the corresponding
    MongoDB user_collections document.  Individual files on disk are NOT removed.
    """
    db_manager.delete_collection(username)


def delete_user_data(username: str) -> None:
    """
    Completely wipe all data for a user:
      - entire user directory on disk (PDFs + ChromaDB)
      - MongoDB user_collections entry
      - MongoDB conversations entry
    """
    db_manager.delete_user_data(username)
