"""
Generation Service
------------------
Responsible for building LLM prompts and calling the Groq API
to generate answers from retrieved PDF content.
"""
import sys as _sys
import os as _os
_BACKEND_DIR = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
if _BACKEND_DIR not in _sys.path:
    _sys.path.insert(0, _BACKEND_DIR)

import re
import requests
from config import Config
from auth import update_user_stats, get_user_stats
from services.retrieval_service import (
    is_urdu_dominant,
    query_chunks,
    augment_question_with_context,
)
from services.session_service import format_history as format_session_history
from database import db_manager
from schemas.answer import GroundedAnswer


# ──────────────────────────────────────────────
# Urdu post-processing
# ──────────────────────────────────────────────

def sanitize_urdu_answer(text: str) -> str:
    """
    When the LLM answer is Urdu-dominant, remove all residual Latin/English
    letters and digits that leaked through, keeping only Urdu script and
    safe punctuation.
    """
    if not text or not is_urdu_dominant(text):
        return text
    # Remove all Latin letters and digits
    cleaned = re.sub(r"[A-Za-z0-9]+", "", text)
    # Keep Urdu Unicode ranges + spaces + safe punctuation
    cleaned = re.sub(
        r"[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s.,،؛:;?؟!!]",
        "",
        cleaned,
    )
    # Collapse excess whitespace
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


# ──────────────────────────────────────────────
# Prompt construction
# ──────────────────────────────────────────────

def build_prompt(context: str, conversation_history: str, question: str, is_urdu: bool) -> str:
    """
    Build the system prompt sent to the Groq LLM.

    Args:
        context:              Combined text of the top-k retrieved PDF chunks.
        conversation_history: Pre-formatted string of recent Q&A pairs.
        question:             The (optionally augmented) user question.
        is_urdu:              Whether the question was asked in Urdu.
    """
    language_directive = (
        "Respond in Urdu only. Avoid English words unless they are part of names or unavoidable technical terms."
        if is_urdu
        else "Respond in English."
    )
    history_block = conversation_history if conversation_history else "No previous conversation history."
    return (
        f"Answer using ONLY the following content from the PDF:\n\n"
        f"{context}\n\n"
        f"{history_block}\n\n"
        f"Current Question: {question}\n\n"
        f"Language: {language_directive}\n\n"
        f"Please provide a clear and accurate answer based on the PDF content provided. "
        f"Use the conversation history as context to understand references to previous questions or topics."
    )


# ──────────────────────────────────────────────
# Groq API call
# ──────────────────────────────────────────────

def call_groq_llm(prompt: str, question: str) -> str:
    """
    Send *prompt* + *question* to the Groq chat-completions endpoint
    and return the raw text answer.

    Raises:
        requests.exceptions.RequestException on network/API failures.
    """
    response = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        json={
            "model": "llama-3.3-70b-versatile",
            "messages": [
                {"role": "system",  "content": prompt},
                {"role": "user",    "content": question},
            ],
        },
        headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
        timeout=30,
    )
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"]


# ──────────────────────────────────────────────
# High-level answer generation
# ──────────────────────────────────────────────

RELEVANCE_CUTOFF = 0.95  # cosine distance above which we consider the result irrelevant


def generate_answer(username: str, question: str, session_id: str = None, attached_docs: list = None) -> dict:
    """
    Full RAG pipeline: retrieve → prompt → generate.

    Args:
        username:   The authenticated user whose PDF collection to search.
        question:   The raw user question (English or Urdu).
        session_id: When provided, session-specific history is used for context
                    and the caller is responsible for persisting the message.
                    When None, the legacy per-user conversation history is used
                    and this function persists the Q&A pair automatically.

    Returns a dict with keys:
        answer         – string answer from the LLM
        metadata       – ChromaDB metadata of the best-matching chunk
        relevance_score – float in [0, 1] where 1 is most relevant
    """
    # 1. Language detection
    is_urdu = is_urdu_dominant(question)

    # 2. Obtain session or legacy context for pronoun augmentation
    if session_id and db_manager.use_mongodb:
        session_context = db_manager.get_session_context(session_id, limit=5)
    elif db_manager.use_mongodb:
        doc = db_manager.conversations_collection.find_one({"username": username})
        session_context = doc.get("conversations", []) if doc else []
    else:
        session_context = db_manager.conversation_history.get(username, [])

    # 3. Augment question if context-dependent pronouns detected
    augmented_question = augment_question_with_context(question, session_context)

    # 4. Semantic retrieval
    retrieval = query_chunks(username, augmented_question, active_doc_id=attached_docs)

    # 5. Relevance gate
    if not retrieval.final_chunks:
        return GroundedAnswer(
            answer_text="No sufficiently relevant information found in your PDFs.",
            source_origin="None",
            used_private_docs=False,
            used_global_corpus=retrieval.scope_plan.use_global if retrieval.scope_plan else False,
            not_found_in_user_docs=True,
            supporting_chunk_ids=[],
            active_source_name=None,
            confidence="low"
        ).model_dump() | {"metadata": None, "relevance_score": 0.0, "answer": "No sufficiently relevant information found in your PDFs."}

    best_chunk = retrieval.final_chunks[0]

    # 6. Build context string and conversation history  
    combined_context = "\n\n---\n\n".join([c.text for c in retrieval.final_chunks[:3]])

    if session_id:
        conversation_history = format_session_history(session_id)
    else:
        conversation_history = db_manager.format_conversation_history(username)

    # 7. Build prompt and call LLM
    prompt = build_prompt(combined_context, conversation_history, augmented_question, is_urdu)

    try:
        answer = call_groq_llm(prompt, augmented_question)
    except requests.exceptions.RequestException as exc:
        raise Exception(f"Failed to get AI response: {str(exc)}")

    # 8. Post-process Urdu answers
    if is_urdu:
        answer = sanitize_urdu_answer(answer)

    # 9. Persist conversation history when using legacy (non-session) mode
    if not session_id:
        db_manager.update_conversation_history(username, question, answer)

    # 10. Update user query stats
    user_stats = get_user_stats(username)
    if user_stats:
        update_user_stats(username, query_count=user_stats.get("total_queries", 0) + 1)

    # Build transparent provenance payload for frontend auditing.
    source_documents_used = []
    seen_sources = set()
    for c in retrieval.final_chunks:
        source_key = (c.source_scope, c.source_name)
        if source_key in seen_sources:
            continue
        seen_sources.add(source_key)
        source_documents_used.append({
            "name": c.source_name,
            "scope": c.source_scope,
        })

    grounded_answer = GroundedAnswer(
        answer_text=answer,
        source_origin=retrieval.retrieval_source_summary,
        used_private_docs=any(c.source_scope == "private" for c in retrieval.final_chunks),
        used_global_corpus=any(c.source_scope == "global" for c in retrieval.final_chunks),
        not_found_in_user_docs=not any(c.source_scope == "private" for c in retrieval.final_chunks),
        supporting_chunk_ids=[c.chunk_id for c in retrieval.final_chunks],
        active_source_name=best_chunk.source_name,
        confidence="high" if len(retrieval.final_chunks) > 0 else "low"
    )

    # Return dict with backward-compatible legacy keys injected
    return grounded_answer.model_dump() | {
        "answer": answer,
        "metadata": best_chunk.metadata,
        "relevance_score": best_chunk.rerank_score if best_chunk.rerank_score is not None else best_chunk.vector_score,
        "source_documents_used": source_documents_used,
    }
