"""
Session Service
---------------
Chat session lifecycle management: create, query, rename, delete sessions
and add/retrieve messages within them.  All operations delegate to the
DatabaseManager's chat_sessions_collection (MongoDB).
"""
import sys as _sys
import os as _os
_BACKEND_DIR = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
if _BACKEND_DIR not in _sys.path:
    _sys.path.insert(0, _BACKEND_DIR)

from datetime import datetime
from database import db_manager


# ──────────────────────────────────────────────
# Session CRUD
# ──────────────────────────────────────────────

def create_session(username: str, session_name: str = "New Chat") -> dict | None:
    """
    Create a new chat session for *username*.
    Returns the session dict on success, or None on failure.
    """
    return db_manager.create_chat_session(username, session_name)


def get_user_sessions(username: str) -> list:
    """Return a list of all chat sessions for *username*, newest first."""
    return db_manager.get_user_chat_sessions(username)


def get_session(session_id: str) -> dict | None:
    """Return the raw session document for *session_id*, or None if not found."""
    return db_manager.get_chat_session(session_id)


def rename_session(session_id: str, new_name: str) -> bool:
    """Rename a chat session.  Returns True on success."""
    return db_manager.update_chat_session_name(session_id, new_name)


def delete_session(session_id: str) -> bool:
    """Delete a chat session and all its messages.  Returns True on success."""
    return db_manager.delete_chat_session(session_id)


def attach_docs(session_id: str, docs: list) -> bool:
    """Attach a list of document filenames to a chat session."""
    return db_manager.attach_docs_to_chat_session(session_id, docs)


def detach_doc(session_id: str, filename: str) -> bool:
    """Detach a document from a chat session."""
    return db_manager.detach_doc_from_chat_session(session_id, filename)


# ──────────────────────────────────────────────
# Message management
# ──────────────────────────────────────────────

def add_message(session_id: str, question: str, answer: str, citations: list | None = None) -> bool:
    """
    Append a Q&A message pair to the session.
    Returns True on success.
    """
    return db_manager.add_message_to_session(session_id, question, answer, citations=citations)


def get_messages(session_id: str, limit: int = None) -> list:
    """
    Retrieve messages from a session, optionally limited to the last *limit* entries.
    Each message is a dict with keys: question, answer, timestamp.
    """
    return db_manager.get_session_messages(session_id, limit)


def get_context(session_id: str, limit: int = 5) -> list:
    """Return the most recent *limit* messages for LLM context building."""
    return db_manager.get_session_context(session_id, limit)


# ──────────────────────────────────────────────
# History formatting for LLM prompts
# ──────────────────────────────────────────────

def format_history(session_id: str) -> str:
    """
    Format the last 5 session messages into a human-readable string
    suitable for inclusion in an LLM prompt.

    Returns an empty string if there are no messages or if MongoDB is unavailable.
    """
    if not db_manager.use_mongodb:
        return ""

    try:
        messages = get_context(session_id, limit=5)
        if not messages:
            return ""
        txt = "\nPrevious conversation history (last 5 exchanges):\n"
        for i, msg in enumerate(messages, 1):
            txt += f"[{i}] Q: {msg['question']}\n   A: {msg['answer']}\n\n"
        return txt
    except Exception as exc:
        print(f"[session_service] Error formatting history: {exc}")
        return ""
