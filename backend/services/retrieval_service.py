"""
Retrieval Service
-----------------
Handles semantic retrieval from the user's ChromaDB vector collection.
All query-side operations that interact with ChromaDB live here.
"""
import sys as _sys
import os as _os
_BACKEND_DIR = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
if _BACKEND_DIR not in _sys.path:
    _sys.path.insert(0, _BACKEND_DIR)

import re
from database import db_manager


# ──────────────────────────────────────────────
# Language detection helpers
# ──────────────────────────────────────────────

def is_urdu_dominant(text: str) -> bool:
    """Return True if ≥50 % of the alphabetic characters in *text* are Urdu/Arabic."""
    urdu_chars = 0
    total_letters = 0
    for ch in text:
        code = ord(ch)
        if (
            (0x0600 <= code <= 0x06FF)   # Arabic block
            or (0x0750 <= code <= 0x077F) # Arabic Supplement
            or (0x08A0 <= code <= 0x08FF) # Arabic Extended-A
            or (0xFB50 <= code <= 0xFDFF) # Arabic Presentation Forms-A
            or (0xFE70 <= code <= 0xFEFF) # Arabic Presentation Forms-B
        ):
            urdu_chars += 1
            total_letters += 1
        elif ch.isalpha():
            total_letters += 1
    if total_letters == 0:
        return False
    return (urdu_chars / total_letters) >= 0.5


# ──────────────────────────────────────────────
# Question context helpers
# ──────────────────────────────────────────────

PRONOUN_SET = {'it', 'its', 'they', 'their', 'them', 'this', 'that', 'these', 'those'}
STOP_WORDS  = {'what', 'who', 'where', 'when', 'why', 'how', 'is', 'are', 'was', 'were'}


def uses_pronouns(text: str) -> bool:
    """Return True if the question contains context-dependent pronouns."""
    return any(word in PRONOUN_SET for word in text.lower().split())


def extract_topic(question: str) -> str:
    """Extract a short topic phrase (up to 3 words) from *question*."""
    q = question.lower()
    for word in STOP_WORDS:
        q = q.replace(word, '').strip()
    words = q.split()
    return ' '.join(words[:3]) if len(words) > 3 else ' '.join(words)


def augment_question_with_context(question: str, session_context: list) -> str:
    """
    If the question uses pronouns and there is prior session context,
    append `(about <last_topic>)` to help the retriever.
    """
    if not uses_pronouns(question) or not session_context:
        return question
    last_question = session_context[-1].get('question', '')
    last_topic = extract_topic(last_question)
    if last_topic:
        return f"{question} (about {last_topic})"
    return question


# ──────────────────────────────────────────────
# Core retrieval
# ──────────────────────────────────────────────

def query_chunks(username: str, question: str, n_results: int = 4) -> dict:
    """
    Query the user's ChromaDB collection for the most relevant chunks.

    Returns a dict with keys:
        documents  – list of matching text chunks
        metadatas  – list of chunk metadata dicts
        distances  – list of cosine distances (lower = more similar)
    Raises ValueError if no documents were found at all.
    """
    collection = db_manager.get_user_collection(username)
    results = collection.query(
        query_texts=[question],
        n_results=n_results,
        include=['metadatas', 'distances', 'documents'],
    )
    documents = results['documents'][0]
    metadatas = results['metadatas'][0]
    distances = results['distances'][0]

    if not documents:
        raise ValueError("No relevant information found in your PDFs.")

    return {
        'documents': documents,
        'metadatas': metadatas,
        'distances': distances,
    }
