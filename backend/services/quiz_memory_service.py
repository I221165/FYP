"""
Lightweight per-user quiz repetition memory: rolling list of recent question
stems keyed by topic (document set + optional custom topic).
"""
from __future__ import annotations

import hashlib
import re
from typing import List, Optional

from database import db_manager

_COLLECTION = "quiz_question_memory"
_MAX_STEMS = 40
_MAX_STEM_CHARS = 160
_PROMPT_MAX_STEMS = 22


def _col():
    return db_manager.db[_COLLECTION]


def ensure_indexes():
    if not db_manager.use_mongodb:
        return
    try:
        _col().create_index([("username", 1), ("topic_key", 1)], unique=True)
    except Exception:
        pass


def compute_topic_key(doc_ids: Optional[List[str]], custom_topic: Optional[str]) -> str:
    """
    Stable key for "same quiz configuration": sorted filenames + normalized topic.
    """
    docs = sorted({str(d).strip() for d in (doc_ids or []) if str(d).strip()})
    topic = (custom_topic or "").strip().lower()[:_MAX_STEM_CHARS]
    raw = "||".join(docs) + "@@" + (topic if topic else "__auto__")
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _normalize_stem(q: str) -> str:
    t = re.sub(r"\s+", " ", (q or "").strip().lower())
    return t[:_MAX_STEM_CHARS] if t else ""


def record_quiz_stems(
    username: str,
    topic_key: str,
    question_texts: List[str],
) -> None:
    """Append normalized stems (deduped) after a quiz is submitted."""
    if not db_manager.use_mongodb or not username:
        return
    stems_in = [_normalize_stem(q) for q in question_texts if _normalize_stem(q)]
    if not stems_in:
        return

    ensure_indexes()
    doc = _col().find_one({"username": username, "topic_key": topic_key})
    existing: List[str] = (doc or {}).get("stems") or []

    for stem in stems_in:
        if stem not in existing:
            existing.append(stem)

    if len(existing) > _MAX_STEMS:
        existing = existing[-_MAX_STEMS:]

    _col().update_one(
        {"username": username, "topic_key": topic_key},
        {"$set": {"stems": existing}},
        upsert=True,
    )


def get_avoid_stems_for_prompt(username: str, topic_key: str) -> List[str]:
    """Return recent stems to pass into the LLM (newest-heavy)."""
    if not db_manager.use_mongodb or not username:
        return []
    ensure_indexes()
    doc = _col().find_one({"username": username, "topic_key": topic_key})
    stems: List[str] = (doc or {}).get("stems") or []
    if not stems:
        return []
    return stems[-_PROMPT_MAX_STEMS:]


def format_avoid_repetition_block(stems: List[str]) -> str:
    if not stems:
        return ""
    lines = "\n".join(f"  - {s}" for s in stems)
    return (
        "IMPORTANT — AVOID REPEATING PRIOR QUESTIONS:\n"
        "The learner has already seen questions similar to the following stems "
        f"for this same document/topic scope. Generate NEW questions that do not "
        "repeat or closely paraphrase these (test different facts, angles, or wording):\n"
        f"{lines}\n"
    )
