import sys
import os
import json
import logging
import requests
from typing import List, Optional

MAX_CUSTOM_TOPIC_LEN = 500
TOPIC_RELEVANCE_THRESHOLD = 0.25  # min rerank/vector score to accept a chunk as relevant

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from langchain_groq import ChatGroq
from langchain_core.prompts import PromptTemplate
from config import Config
from services.retrieval_service import query_chunks, is_urdu_dominant
from services.corpus_service import get_user_files
from services.learner_profile_service import get_profile
from services.quiz_memory_service import (
    compute_topic_key,
    format_avoid_repetition_block,
    get_avoid_stems_for_prompt,
)
from database import db_manager

logger = logging.getLogger(__name__)

llm = ChatGroq(
    groq_api_key=Config.GROQ_API_KEY,
    model_name="llama-3.3-70b-versatile",
    streaming=False,
    temperature=0.3
)

QUIZ_PROMPT = """You are an expert tutor. Create a quiz based ONLY on the following context.
{difficulty_instructions}
{topic_focus_block}
{avoid_repetition_block}
{language_block}
Instructions:
1. {distribution_instructions}Generate exactly {mcq_count} multiple choice questions total. If the text does not contain enough information to create {mcq_count} unique and strictly non-repeating questions, generate as many unique ones as possible and stop. DO NOT repeat questions or topics.
2. {short_instructions}
Return the output strictly in the following JSON format and nothing else. Do not wrap it in markdown block quotes.

{{
  "quiz": [
    {{
      "type": "mcq",
      "question": "The question text",
      "options": ["First option exactly", "Second option exactly", "Third option exactly", "Fourth option exactly"],
      "answer": "MUST BE EXACTLY one of the strings from the options array, character for character"
    }},
    {{
      "type": "short",
      "question": "The short question text",
      "answer": "The suggested correct answer or key points"
    }}
  ]
}}

CONTEXT:
{context}
"""

prompt_template = PromptTemplate.from_template(QUIZ_PROMPT)
chain = prompt_template | llm

CONTEXT_CHAR_BUDGET = 6000

DIVERSE_SEED_QUERIES = [
    "key concepts, definitions, and main ideas",
    "important examples, applications, and case studies",
    "comparisons, differences, and relationships between topics",
]

DIVERSE_SEED_QUERIES_URDU = [
    "اہم تصورات، تعریفات، اور بنیادی خیالات",
    "اہم مثالیں، استعمالات، اور کیس اسٹڈیز",
    "موازنے، فرق، اور موضوعات کے درمیان تعلقات",
]


def _translate_urdu_to_english(text: str) -> str | None:
    """Quick Groq call to translate Urdu text to English for embedding search."""
    try:
        resp = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": [
                    {
                        "role": "system",
                        "content": "Translate the following Urdu text into English. Return ONLY the English translation.",
                    },
                    {"role": "user", "content": text},
                ],
                "temperature": 0.0,
            },
            headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
            timeout=12,
        )
        resp.raise_for_status()
        translated = resp.json()["choices"][0]["message"]["content"].strip()
        return translated if translated and len(translated) > 2 else None
    except Exception as exc:
        logger.warning("Urdu→English translation failed: %s", exc)
        return None


def _distribute(total: int, buckets: int) -> List[int]:
    if buckets <= 0:
        return []
    base = total // buckets
    rem = total % buckets
    return [base + (1 if i < rem else 0) for i in range(buckets)]


def _extract_quiz_json(raw_text: str) -> dict:
    start_idx = raw_text.find("{")
    end_idx = raw_text.rfind("}")
    if start_idx == -1 or end_idx == -1 or end_idx < start_idx:
        raise ValueError("Model returned invalid quiz format.")
    return json.loads(raw_text[start_idx:end_idx + 1])


_DIFFICULTY_INSTRUCTIONS = {
    "easy": (
        "Difficulty: EASY. Create straightforward recall-based questions. "
        "Use simple, clear language. Make incorrect options clearly "
        "distinguishable from the correct answer."
    ),
    "medium": "",
    "hard": (
        "Difficulty: HARD. Create application and analysis-level questions "
        "that test deeper understanding. Use nuanced distractors that "
        "require careful reasoning to eliminate."
    ),
}


def _topic_focus_block(topic_focus: str) -> str:
    t = (topic_focus or "").strip()
    if not t:
        return ""
    return (
        f'IMPORTANT TOPIC FOCUS: Every question must test understanding related to this focus: "{t}". '
        "Stay strictly within the CONTEXT below; do not invent facts not supported by it.\n\n"
    )


def _language_block(language: str) -> str:
    lang = (language or "en").strip().lower()
    if lang == "ur":
        return (
            "LANGUAGE: Write the entire quiz in Urdu: every question, every MCQ option, and every short-answer "
            "key must use Urdu script. Stay faithful to the CONTEXT; do not invent facts.\n\n"
        )
    return ""


async def _generate_for_context(
    context: str,
    mcq_count: int,
    short_count: int,
    difficulty: str = "medium",
    topic_focus: str = "",
    avoid_repetition_block: str = "",
    language: str = "en",
) -> List[dict]:
    if mcq_count <= 0 and short_count <= 0:
        return []

    short_instructions = (
        f"Also generate exactly {short_count} short-answer questions."
        if short_count > 0
        else "Do not generate any short questions."
    )
    distribution_instructions = ""
    difficulty_instructions = _DIFFICULTY_INSTRUCTIONS.get(difficulty, "")

    result = await chain.ainvoke({
        "context": context,
        "mcq_count": mcq_count,
        "short_instructions": short_instructions,
        "distribution_instructions": distribution_instructions,
        "difficulty_instructions": difficulty_instructions,
        "topic_focus_block": _topic_focus_block(topic_focus),
        "avoid_repetition_block": avoid_repetition_block or "",
        "language_block": _language_block(language),
    })

    parsed = _extract_quiz_json(result.content if hasattr(result, "content") else str(result))
    quiz_items = parsed.get("quiz", [])
    if not isinstance(quiz_items, list):
        raise ValueError("Model returned malformed quiz payload.")
    return quiz_items


def _filter_relevant_chunks(chunks: list, threshold: float = TOPIC_RELEVANCE_THRESHOLD) -> list:
    """Keep only chunks whose best score (rerank or vector) meets the threshold."""
    relevant = []
    for c in chunks:
        best = c.rerank_score if c.rerank_score is not None else c.vector_score
        if best >= threshold:
            relevant.append(c)
    return relevant


def _build_context_from_chunks(chunks, char_budget: int = CONTEXT_CHAR_BUDGET) -> str:
    """Deduplicate chunks and concatenate up to *char_budget* characters."""
    seen_texts: set[str] = set()
    parts: list[str] = []
    total_chars = 0
    for c in chunks:
        if c.text in seen_texts:
            continue
        seen_texts.add(c.text)
        source_info = c.source_name if hasattr(c, 'source_name') else "Unknown Document"
        part = f"[Source Document: {source_info}]\n{c.text}"
        if total_chars + len(part) > char_budget and parts:
            break
        parts.append(part)
        total_chars += len(part)
    return "\n\n---\n\n".join(parts)


def _retrieve_global_for_topic(username: str, topic: str, n_results: int = 10, top_k: int = 4) -> list:
    """Retrieve chunks from global corpus using the learner's topic as the semantic query."""
    seen_ids: set[str] = set()
    merged: list = []
    topic = topic.strip()

    # If topic is Urdu, translate to English for the English embedding model
    search_topic = topic
    if is_urdu_dominant(topic):
        search_topic = _translate_urdu_to_english(topic) or topic

    queries = [
        search_topic,
        f"{search_topic} key concepts definitions and main ideas",
        f"{search_topic} examples applications and explanations",
    ]
    for seed_query in queries:
        retrieval = query_chunks(
            username=username,
            question=seed_query,
            n_results=n_results,
            top_k=top_k,
            active_doc_id=[],
        )
        for chunk in retrieval.final_chunks:
            if chunk.chunk_id not in seen_ids:
                seen_ids.add(chunk.chunk_id)
                merged.append(chunk)
    return merged


def _retrieve_doc_for_topic(username: str, topic: str, source_doc: str, n_results: int = 12, top_k: int = 4) -> list:
    search_topic = topic.strip()
    if is_urdu_dominant(search_topic):
        search_topic = _translate_urdu_to_english(search_topic) or search_topic
    q = f"{search_topic}. Key concepts, definitions, and explanations relevant to this topic."
    retrieval = query_chunks(
        username=username,
        question=q,
        n_results=n_results,
        top_k=top_k,
        active_doc_id=source_doc,
        strict_private_only=True,
    )
    return retrieval.final_chunks


def _retrieve_diverse_global(username: str, n_results: int = 10, top_k: int = 4, language: str = "en") -> list:
    """Run multiple diverse queries against the global corpus and merge unique chunks."""
    seen_ids: set[str] = set()
    merged: list = []
    seeds = DIVERSE_SEED_QUERIES
    if language == "ur":
        seeds = seeds + DIVERSE_SEED_QUERIES_URDU
    for seed_query in seeds:
        retrieval = query_chunks(
            username=username,
            question=seed_query,
            n_results=n_results,
            top_k=top_k,
            active_doc_id=[]
        )
        for chunk in retrieval.final_chunks:
            if chunk.chunk_id not in seen_ids:
                seen_ids.add(chunk.chunk_id)
                merged.append(chunk)
    return merged


async def generate_quiz(
    username: str,
    doc_ids: list,
    mcq_count: int,
    include_short: bool,
    custom_topic: Optional[str] = None,
    language: str = "en",
) -> dict:
    """
    Retrieve context for the provided documents and generate a quiz.
    If *custom_topic* is set, retrieval and questions focus on that topic (still grounded in context).
    Difficulty is automatically adapted from the user's learner profile.
    Returns the quiz payload as a dict (no streaming).
    """
    topic_focus = ""
    if custom_topic is not None:
        topic_focus = str(custom_topic).strip()[:MAX_CUSTOM_TOPIC_LEN]

    profile = get_profile(username)
    quiz_difficulty = profile.get("quiz_difficulty", "medium")

    requested_docs: list[str] = []
    for d in (doc_ids or []):
        name = str(d).strip()
        if name and name not in requested_docs:
            requested_docs.append(name)

    user_files = get_user_files(username)
    user_file_names = {
        str(f.get("filename", "")).strip()
        for f in user_files
        if isinstance(f, dict)
    }

    source_targets: List[Optional[str]]
    is_global_mode = len(requested_docs) == 0

    if not is_global_mode:
        unknown_docs = [d for d in requested_docs if d not in user_file_names]
        if unknown_docs:
            raise ValueError(
                "Some selected documents are not available in your indexed uploads: "
                + ", ".join(unknown_docs)
            )
        source_targets = requested_docs
    else:
        global_collection = db_manager.get_global_collection()
        if global_collection.count() == 0:
            raise ValueError(
                "No documents are available. Upload documents first or add files to the global corpus."
            )
        source_targets = [None]

    mcq_distribution = _distribute(mcq_count, len(source_targets))
    total_short = 2 if include_short else 0
    short_distribution = _distribute(total_short, len(source_targets))

    topic_key = compute_topic_key(requested_docs if not is_global_mode else [], topic_focus or None)
    avoid_stems = get_avoid_stems_for_prompt(username, topic_key)
    avoid_block = format_avoid_repetition_block(avoid_stems)

    merged_quiz_items: List[dict] = []
    for idx, source_doc in enumerate(source_targets):
        target_mcq = mcq_distribution[idx]
        target_short = short_distribution[idx]
        if target_mcq == 0 and target_short == 0:
            continue

        if source_doc is None:
            if topic_focus:
                chunks = _retrieve_global_for_topic(username, topic_focus)
            else:
                chunks = _retrieve_diverse_global(username, language=language)
            source_label = "global corpus"
        else:
            if topic_focus:
                chunks = _retrieve_doc_for_topic(username, topic_focus, source_doc)
            else:
                seed_queries = ["key concepts, definitions, and main ideas"]
                if language == "ur":
                    seed_queries.append("اہم تصورات، تعریفات، اور بنیادی خیالات")
                all_chunks = []
                seen_ids: set[str] = set()
                for sq in seed_queries:
                    retrieval = query_chunks(
                        username=username,
                        question=sq,
                        n_results=10,
                        top_k=4,
                        active_doc_id=source_doc,
                        strict_private_only=True
                    )
                    for c in retrieval.final_chunks:
                        if c.chunk_id not in seen_ids:
                            seen_ids.add(c.chunk_id)
                            all_chunks.append(c)
                chunks = all_chunks
            source_label = f"document '{source_doc}'"

        if not chunks:
            if topic_focus:
                raise ValueError(
                    f'No material related to "{topic_focus}" was found in {source_label}. '
                    "Try a different topic, upload a relevant document, or use auto-generate."
                )
            raise ValueError(
                f"No content found for {source_label}. "
                "Please re-upload or index the document before generating quiz."
            )

        if topic_focus:
            chunks = _filter_relevant_chunks(chunks)
            if not chunks:
                raise ValueError(
                    f'The topic "{topic_focus}" does not appear to be covered in {source_label}. '
                    "No sufficiently relevant passages were found. "
                    "Try a different topic, upload a document that covers it, or use auto-generate."
                )

        context = _build_context_from_chunks(chunks)
        quiz_items = await _generate_for_context(
            context,
            target_mcq,
            target_short,
            difficulty=quiz_difficulty,
            topic_focus=topic_focus,
            avoid_repetition_block=avoid_block,
            language=language,
        )
        merged_quiz_items.extend(quiz_items)

    return {"quiz": merged_quiz_items}
