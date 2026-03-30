import sys
import os
import json
from typing import AsyncGenerator, List, Optional

# Add backend directory to path
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from langchain_groq import ChatGroq
from langchain_core.prompts import PromptTemplate
from config import Config
from services.retrieval_service import query_chunks
from services.corpus_service import get_user_files
from database import db_manager
from services.global_corpus_service import sync_global_corpus

# Langchain ChatGroq Setup for Streaming
# We use the versatile Llama 3 instance through Groq
llm = ChatGroq(
    groq_api_key=Config.GROQ_API_KEY,
    model_name="llama-3.3-70b-versatile",
    streaming=True,
    temperature=0.3
)

QUIZ_PROMPT = """You are an expert tutor. Create a quiz based ONLY on the following context.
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

async def _generate_for_context(
    context: str,
    mcq_count: int,
    short_count: int
) -> List[dict]:
    if mcq_count <= 0 and short_count <= 0:
        return []

    short_instructions = (
        f"Also generate exactly {short_count} short-answer questions."
        if short_count > 0
        else "Do not generate any short questions."
    )
    distribution_instructions = ""

    result = await chain.ainvoke({
        "context": context,
        "mcq_count": mcq_count,
        "short_instructions": short_instructions,
        "distribution_instructions": distribution_instructions
    })

    parsed = _extract_quiz_json(result.content if hasattr(result, "content") else str(result))
    quiz_items = parsed.get("quiz", [])
    if not isinstance(quiz_items, list):
        raise ValueError("Model returned malformed quiz payload.")
    return quiz_items

def _build_context_from_chunks(chunks) -> str:
    seen_texts = set()
    combined_context_parts = []
    for c in chunks:
        if c.text in seen_texts:
            continue
        seen_texts.add(c.text)
        source_info = c.source_name if hasattr(c, 'source_name') else "Unknown Document"
        combined_context_parts.append(f"[Source Document: {source_info}]\n{c.text}")
        if len(combined_context_parts) >= 20:
            break
    return "\n\n---\n\n".join(combined_context_parts)

async def generate_quiz_stream(username: str, doc_ids: list, mcq_count: int, include_short: bool) -> AsyncGenerator[str, None]:
    """
    Retrieves broad context for the provided documents and streams a generated quiz 
    using Langchain. Yields Server-Sent Events (SSE).
    """
    try:
        # Normalize and dedupe doc names from client.
        requested_docs = []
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

        broad_query = "key concepts, definitions, and main ideas"
        source_targets: List[Optional[str]]
        is_global_mode = len(requested_docs) == 0

        if not is_global_mode:
            unknown_docs = [d for d in requested_docs if d not in user_file_names]
            if unknown_docs:
                error_data = {
                    "error": (
                        "Some selected documents are not available in your indexed uploads: "
                        + ", ".join(unknown_docs)
                    )
                }
                yield f"data: {json.dumps(error_data)}\n\n"
                return
            source_targets = requested_docs
        else:
            # Keep global vectors in sync with backend/global_corpus before use.
            sync_global_corpus()
            global_collection = db_manager.get_global_collection()
            if global_collection.count() == 0:
                error_data = {
                    "error": (
                        "No documents are available. Upload documents first or add files to the global corpus."
                    )
                }
                yield f"data: {json.dumps(error_data)}\n\n"
                return
            source_targets = [None]

        mcq_distribution = _distribute(mcq_count, len(source_targets))
        total_short = 2 if include_short else 0
        short_distribution = _distribute(total_short, len(source_targets))

        merged_quiz_items: List[dict] = []
        for idx, source_doc in enumerate(source_targets):
            target_mcq = mcq_distribution[idx]
            target_short = short_distribution[idx]
            if target_mcq == 0 and target_short == 0:
                continue

            if source_doc is None:
                retrieval = query_chunks(
                    username=username,
                    question=broad_query,
                    n_results=16,
                    top_k=8,
                    active_doc_id=[]
                )
                source_label = "global corpus"
            else:
                retrieval = query_chunks(
                    username=username,
                    question=broad_query,
                    n_results=16,
                    top_k=8,
                    active_doc_id=source_doc,
                    strict_private_only=True
                )
                source_label = f"document '{source_doc}'"

            if not retrieval.final_chunks:
                error_data = {
                    "error": (
                        f"No content found for {source_label}. "
                        "Please re-upload or index the document before generating quiz."
                    )
                }
                yield f"data: {json.dumps(error_data)}\n\n"
                return

            context = _build_context_from_chunks(retrieval.final_chunks)
            quiz_items = await _generate_for_context(context, target_mcq, target_short)
            merged_quiz_items.extend(quiz_items)

        final_payload = {"quiz": merged_quiz_items}
        yield f"data: {json.dumps({'content': json.dumps(final_payload)})}\n\n"
        yield "data: [DONE]\n\n"

    except Exception as e:
        error_data = {"error": str(e)}
        yield f"data: {json.dumps(error_data)}\n\n"
