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

import json
import re
import requests
from typing import Optional
from urllib.parse import unquote
from config import Config
from auth import update_user_stats, get_user_stats
from services.retrieval_service import (
    is_urdu_dominant,
    query_chunks,
    augment_question_with_context,
)
from services.session_service import format_history as format_session_history
from services.learner_profile_service import get_profile
from database import db_manager
from schemas.answer import GroundedAnswer


import re as _re_mod

_PAGE_RE = _re_mod.compile(r"\[Page\s+(\d+)\]")
_CITATION_QUOTE_LEN = 150
_FIGURE_JUNK_RE = _re_mod.compile(
    r"^[\d\s\*\.\-\+\|\\/\(\)\[\]{}:;,<>=#@&^~]+$"
)


def _clean_quote(text: str) -> str:
    """Extract a readable prose snippet, skipping diagram/figure label noise."""
    raw = _PAGE_RE.sub("", text).strip()
    lines = raw.split(". ")
    prose_parts: list[str] = []
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        if _FIGURE_JUNK_RE.match(stripped):
            continue
        if len(stripped) < 8 and not any(ch.isalpha() for ch in stripped):
            continue
        # Skip tiny fragments and all-numeric noise lines (common in PDF extraction)
        word_count = len(stripped.replace("-", " ").split())
        if word_count < 3 and len(stripped) < 25:
            continue
        prose_parts.append(stripped)
        if sum(len(p) for p in prose_parts) >= _CITATION_QUOTE_LEN:
            break

    joined = ". ".join(prose_parts)
    if not joined:
        joined = raw

    quote = joined[:_CITATION_QUOTE_LEN].rstrip()
    if len(joined) > _CITATION_QUOTE_LEN:
        last_space = quote.rfind(" ")
        if last_space > _CITATION_QUOTE_LEN // 2:
            quote = quote[:last_space]
        quote += " …"
    return quote


def _pretty_source_name(name: str) -> str:
    """Human-readable document title from chunk source (paths / URL-encoded names)."""
    if not name:
        return "Unknown"
    s = str(name).strip()
    if s in ("Unknown", "Global Document"):
        return s
    try:
        s = unquote(s)
    except Exception:
        pass
    s = s.replace("\\", "/").split("/")[-1]
    return s.replace("_", " ").strip() or "Unknown"


def _translate_urdu_query_to_english(question: str) -> str | None:
    """
    Quick Groq call to translate an Urdu question into English for embedding search.
    Returns None on any failure so the caller falls back to the original text.
    """
    try:
        response = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "Translate the following Urdu question into English. "
                            "Return ONLY the English translation, nothing else."
                        ),
                    },
                    {"role": "user", "content": question},
                ],
                "temperature": 0.0,
            },
            headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
            timeout=12,
        )
        response.raise_for_status()
        translated = response.json()["choices"][0]["message"]["content"].strip()
        if translated and len(translated) > 3:
            return translated
    except Exception as exc:
        print(f"[generation_service] Urdu→English query translation failed: {exc}")
    return None


def _translate_citation_quotes_to_urdu(quotes: list[str]) -> list[str]:
    """
    Translate English PDF excerpt lines to Urdu for citation cards (answers are already Urdu).
    One Groq call; falls back to English on any failure.
    """
    if not quotes:
        return quotes
    cleaned_in = [q.strip() for q in quotes]
    if not any(cleaned_in):
        return quotes
    try:
        payload = json.dumps({"excerpts": cleaned_in}, ensure_ascii=False)
        response = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "You translate English textbook or notes excerpts into clear Urdu for students. "
                            "Keep chemical formulas, units (kg, m, s), and standard Latin symbols. "
                            "Reply with ONLY valid JSON: {\"translations\": [\"...\", ...]} — same number of "
                            "strings as input excerpts, same order. No markdown, no extra keys."
                        ),
                    },
                    {"role": "user", "content": payload},
                ],
                "temperature": 0.15,
            },
            headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
            timeout=35,
        )
        response.raise_for_status()
        raw = response.json()["choices"][0]["message"]["content"].strip()
        if raw.startswith("```"):
            raw = re.sub(r"^```[a-zA-Z]*\s*", "", raw)
            raw = re.sub(r"\s*```\s*$", "", raw)
        data = json.loads(raw)
        out = data.get("translations")
        if isinstance(out, list) and len(out) == len(quotes):
            merged: list[str] = []
            for i, orig in enumerate(quotes):
                t = out[i] if i < len(out) else None
                if t is not None and str(t).strip():
                    merged.append(str(t).strip())
                else:
                    merged.append(orig)
            return merged
    except Exception as exc:
        print(f"[generation_service] citation translation to Urdu failed: {exc}")
    return quotes


def _get_page(chunk) -> int | None:
    """
    Resolve page number for a chunk.
    Priority: metadata start_page > [Page N] marker in text.
    """
    meta_page = chunk.metadata.get("start_page") if chunk.metadata else None
    if meta_page is not None:
        return int(meta_page)

    matches = _PAGE_RE.findall(chunk.text)
    if matches:
        return int(matches[0])

    return None


def _extract_citations(chunks, answer_is_urdu: bool = False) -> list[dict]:
    """
    Build a list of citation dicts from retrieved chunks.
    Each citation has: source, page (if found), quote (English excerpt), optional quote_ur.
    Deduplicates by (source, page).
    """
    seen: set[tuple] = set()
    citations: list[dict] = []
    for c in chunks:
        page = _get_page(c)

        dedup_key = (c.source_name, page)
        if dedup_key in seen:
            continue
        seen.add(dedup_key)

        quote = _clean_quote(c.text)
        src = _pretty_source_name(c.source_name)
        if (c.source_scope or "") == "global" and src in ("Global Document", "Unknown"):
            src = "Global corpus"

        entry: dict = {
            "source": src,
            "scope": c.source_scope,
            "page": page,
            "quote": quote,
        }
        citations.append(entry)

    if answer_is_urdu and citations:
        qs = [c["quote"] for c in citations]
        translated = _translate_citation_quotes_to_urdu(qs)
        for i, c in enumerate(citations):
            if i < len(translated) and translated[i]:
                c["quote_ur"] = translated[i]

    return citations


_STYLE_DIRECTIVES = {
    "detailed": (
        "Adapt your answer for a beginner learner: explain concepts in simple, "
        "clear language. Include practical examples and analogies. Break down "
        "complex ideas step by step."
    ),
    "moderate": (
        "Provide balanced explanations. Include an example when a concept is "
        "non-trivial, but avoid over-explaining basics."
    ),
    "concise": (
        "Be concise and direct. Assume the reader has strong foundational "
        "knowledge. Skip introductory explanations and focus on specifics."
    ),
}


# ──────────────────────────────────────────────
# Urdu post-processing
# ──────────────────────────────────────────────

def sanitize_urdu_answer(text: str) -> str:
    """
    Light cleanup for Urdu-dominant answers.

    Previous version stripped ALL Latin letters, digits, and symbols — that
    destroyed code blocks, formulas (H2O, O(n)), numbers (1947, 3.14),
    variable names, URLs, and anything technical.

    New behaviour: only remove isolated single Latin letters that look like
    LLM artefacts (e.g. a stray "s" or "t"), but keep anything that is part
    of a meaningful token (code, numbers, formulas, abbreviations, etc.).
    """
    if not text or not is_urdu_dominant(text):
        return text

    # Remove isolated single Latin letters surrounded by whitespace/punctuation
    # that are clearly LLM leakage (e.g. " s " or " t "), but NOT things like
    # "C++" or "H2O" or "n = 5".
    cleaned = re.sub(r'(?<!\w)([A-Za-z])(?!\w)', '', text)

    # Collapse excess whitespace
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    return cleaned if cleaned else text


# ──────────────────────────────────────────────
# Prompt construction
# ──────────────────────────────────────────────

def build_prompt(
    context: str,
    conversation_history: str,
    question: str,
    is_urdu: bool,
    style_directive: str = "",
) -> str:
    """
    Build the system prompt sent to the Groq LLM.

    Args:
        context:              Combined text of the top-k retrieved PDF chunks.
        conversation_history: Pre-formatted string of recent Q&A pairs.
        question:             The (optionally augmented) user question.
        is_urdu:              Whether the question was asked in Urdu.
        style_directive:      Personalization instruction derived from the
                              learner profile (detail level, examples, etc.).
    """
    language_directive = (
        "Respond in Urdu. IMPORTANT: Keep ALL code snippets, programming keywords, "
        "variable names, function names, mathematical formulas, chemical formulas, "
        "numbers, units (kg, m, Hz), file names, URLs, and technical symbols in "
        "their original English/Latin form — do NOT transliterate or translate them. "
        "Only the explanatory prose around them should be in Urdu."
        if is_urdu
        else "Respond in English."
    )
    history_block = conversation_history if conversation_history else "No previous conversation history."

    style_block = f"\n{style_directive}\n" if style_directive else ""

    return (
        f"Answer using ONLY the following content from the PDF:\n\n"
        f"{context}\n\n"
        f"{history_block}\n\n"
        f"Current Question: {question}\n\n"
        f"Language: {language_directive}\n"
        f"{style_block}\n"
        f"Please provide a clear and accurate answer based on the PDF content provided. "
        f"The conversation history may contain messages in both English and Urdu — "
        f"treat them as a single continuous conversation. When the user refers to "
        f"something discussed earlier (with pronouns like 'it', 'this', 'اس', 'یہ', 'وہ' etc.), "
        f"resolve the reference from the full conversation history regardless of which language "
        f"the earlier message was in."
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


def generate_answer(
    username: str,
    question: str,
    session_id: str = None,
    attached_docs: list = None,
    response_language: Optional[str] = None,
) -> dict:
    """
    Full RAG pipeline: retrieve → prompt → generate.

    Args:
        username:   The authenticated user whose PDF collection to search.
        question:   The raw user question (English or Urdu).
        response_language: Optional UI hint ('en' | 'ur'). Urdu-dominant questions always
                    get Urdu answers; otherwise 'ur' prefers Urdu and 'en' prefers English.
        session_id: When provided, session-specific history is used for context
                    and the caller is responsible for persisting the message.
                    When None, the legacy per-user conversation history is used
                    and this function persists the Q&A pair automatically.

    Returns a dict with keys:
        answer         – string answer from the LLM
        metadata       – ChromaDB metadata of the best-matching chunk
        relevance_score – float in [0, 1] where 1 is most relevant
    """
    # 1. Response language: match the language the user is writing in first, then UI hint.
    #    (Sending response_language='en' must NOT force English when the question is Urdu-dominant.)
    detected_urdu = is_urdu_dominant(question)
    rl = (response_language or "").strip().lower()
    if rl not in ("en", "ur"):
        rl = None
    if detected_urdu:
        is_urdu = True
    elif rl == "ur":
        is_urdu = True
    elif rl == "en":
        is_urdu = False
    else:
        is_urdu = False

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

    # 3b. Translate Urdu question to English for vector search.
    #     The embedding model (all-MiniLM-L6-v2) is English-only; Urdu text
    #     produces poor embeddings and retrieves irrelevant chunks.
    search_question = augmented_question
    if is_urdu:
        search_question = _translate_urdu_query_to_english(augmented_question) or augmented_question

    # 4. Semantic retrieval
    retrieval = query_chunks(username, search_question, active_doc_id=attached_docs)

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

    # 7. Fetch learner profile for personalized answer style
    profile = get_profile(username)
    detail_level = profile.get("preferred_detail_level", "moderate")
    style_directive = _STYLE_DIRECTIVES.get(detail_level, "")

    # 8. Build prompt and call LLM
    prompt = build_prompt(combined_context, conversation_history, augmented_question, is_urdu, style_directive=style_directive)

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

    # 11. Log activity and award XP for the chat question
    try:
        from services.progress_service import log_activity, _ensure_progress_doc, update_streak
        from services.gamification_service import award_xp
        _ensure_progress_doc(username)
        log_activity(
            username=username,
            action_type="chat_question",
            title="Asked a question",
            description=question[:80],
        )
        award_xp(username, "chat_question")
        update_streak(username)
    except Exception:
        pass

    # Build transparent provenance payload for frontend auditing.
    citations = _extract_citations(retrieval.final_chunks[:3], answer_is_urdu=is_urdu)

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

    return grounded_answer.model_dump() | {
        "answer": answer,
        "answer_language": "ur" if is_urdu else "en",
        "metadata": best_chunk.metadata,
        "relevance_score": best_chunk.rerank_score if best_chunk.rerank_score is not None else best_chunk.vector_score,
        "source_documents_used": source_documents_used,
        "citations": citations,
    }
