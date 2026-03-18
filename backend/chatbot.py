"""
chatbot.py  — Backward-compatibility shim
------------------------------------------
Business logic has moved into the services package:
  - services/retrieval_service.py   (language detection, ChromaDB querying)
  - services/generation_service.py  (LLM call, prompt building, Urdu sanitisation)

This module re-exports a ChatbotProcessor class whose static methods delegate
to those services so that existing callers (e.g. test_unit_examples.py) continue
to work without modification.
"""
import sys
import os
# Ensure backend/ is on sys.path so `services` resolves in both
# uvicorn (backend/ already in path) and pytest (project root) contexts.
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from services.retrieval_service import (
    is_urdu_dominant     as _is_urdu_dominant,
    uses_pronouns        as _uses_pronouns,
    extract_topic        as _extract_topic,
    augment_question_with_context,
    query_chunks,
)
from services.generation_service import (
    sanitize_urdu_answer as _sanitize_urdu_answer,
    build_prompt,
    call_groq_llm,
    generate_answer,
)


class ChatbotProcessor:
    """
    Thin compatibility wrapper — delegates to services.retrieval_service
    and services.generation_service.

    All business logic lives in those service modules. This class exists
    only so legacy imports such as:
        from backend.chatbot import ChatbotProcessor
    continue to resolve correctly.
    """

    # ── language detection ───────────────────────────────────────────────────
    @staticmethod
    def _is_urdu_dominant(text: str) -> bool:
        return _is_urdu_dominant(text)

    @staticmethod
    def sanitize_urdu_dominant_answer(text: str) -> str:
        return _sanitize_urdu_answer(text)

    # ── question helpers ─────────────────────────────────────────────────────
    @staticmethod
    def extract_topic(question: str) -> str:
        return _extract_topic(question)

    @staticmethod
    def uses_pronouns(text: str) -> bool:
        return _uses_pronouns(text)

    # ── session history formatting ───────────────────────────────────────────
    @staticmethod
    def format_session_history(session_id: str) -> str:
        from services.session_service import format_history
        return format_history(session_id)

    # ── query methods ────────────────────────────────────────────────────────
    @staticmethod
    def query_pdf(username: str, question: str) -> dict:
        """Legacy single-turn query (no session).  Uses global conversation history."""
        return generate_answer(username, question, session_id=None)

    @staticmethod
    def query_pdf_with_session(username: str, question: str, session_id: str) -> dict:
        """Session-aware query.  Caller is responsible for persisting the message."""
        return generate_answer(username, question, session_id=session_id)
