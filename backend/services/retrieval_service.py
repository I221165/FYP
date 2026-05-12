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
from services.embedding_service import EmbeddingService
from services.reranker_service import RerankerService
from services.corpus_service import plan_query_scope
from schemas.retrieval import RetrievedChunk, RetrievalResult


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

PRONOUN_SET = {
    'it', 'its', 'they', 'their', 'them', 'this', 'that', 'these', 'those',
    # Urdu pronouns / demonstratives that signal coreference
    'اس', 'یہ', 'وہ', 'ان', 'اسے', 'اسکا', 'اسکی', 'انکا', 'انکی',
    'اسکے', 'انکے', 'اسی', 'انہوں', 'انہیں', 'اسنے',
}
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

from typing import Union, List

def query_chunks(
    username: str,
    question: str,
    n_results: int = 12,
    top_k: int = 4,
    active_doc_id: Union[str, List[str]] = None,
    strict_private_only: bool = False
) -> RetrievalResult:
    """
    1. Plan scope (private/global)
    2. Retrieve raw chunks
    3. Convert to RetrievedChunk
    4. Rerank
    5. Return structured RetrievalResult
    """
    scope_plan = plan_query_scope(username, active_doc_id)
    candidates = []
    
    query_embeddings = [EmbeddingService.embed_query(question)]

    # 1. Private Retrieval
    if scope_plan.use_private:
        try:
            collection = db_manager.get_user_collection(username)
            query_kwargs = {
                "query_embeddings": query_embeddings,
                "n_results": n_results,
                "include": ['metadatas', 'distances', 'documents']
            }
            if scope_plan.selected_doc_ids:
                if len(scope_plan.selected_doc_ids) == 1:
                    query_kwargs["where"] = {"filename": scope_plan.selected_doc_ids[0]}
                else:
                    query_kwargs["where"] = {"filename": {"$in": scope_plan.selected_doc_ids}}

            results = collection.query(**query_kwargs)
            
            if results and results['documents'] and results['documents'][0]:
                for i in range(len(results['documents'][0])):
                    meta = results['metadatas'][0][i]
                    filename = meta.get('filename')
                    
                    if scope_plan.selected_doc_ids and filename not in scope_plan.selected_doc_ids:
                        continue
                    
                    chunk = RetrievedChunk(
                        chunk_id=results['ids'][0][i],
                        text=results['documents'][0][i],
                        metadata=meta,
                        source_name=meta.get('filename', 'Unknown'),
                        source_scope="private",
                        vector_score=1.0 - results['distances'][0][i]
                    )
                    candidates.append(chunk)
        except Exception:
            pass

    # 2. Global Retrieval Fallback/Addition
    if (
        not strict_private_only
        and scope_plan.use_global
        and (not candidates or scope_plan.fallback_allowed)
    ):
        try:
            global_collection = db_manager.get_global_collection()
            g_results = global_collection.query(
                query_embeddings=query_embeddings,
                n_results=n_results,
                include=['metadatas', 'distances', 'documents'],
            )
            if g_results and g_results['documents'] and g_results['documents'][0]:
                for i in range(len(g_results['documents'][0])):
                    meta = g_results['metadatas'][0][i]
                    chunk = RetrievedChunk(
                        chunk_id=g_results['ids'][0][i],
                        text=g_results['documents'][0][i],
                        metadata=meta,
                        source_name=meta.get('filename', 'Global Document'),
                        source_scope="global",
                        vector_score=1.0 - g_results['distances'][0][i]
                    )
                    candidates.append(chunk)
        except Exception:
            pass
            
    # 3. Reranking
    if candidates:
        final_chunks = RerankerService.rerank(question, candidates, top_k=top_k)
        used_reranker = True
    else:
        final_chunks = []
        used_reranker = False
        
    source_summary = "Private docs"
    if not candidates:
        source_summary = "None"
    elif any(c.source_scope == "global" for c in final_chunks):
        source_summary = "Hybrid (Private + Global)" if any(c.source_scope == "private" for c in final_chunks) else "Global corpus"
        
    return RetrievalResult(
        query=question,
        scope_plan=scope_plan,
        candidates=candidates,
        final_chunks=final_chunks,
        used_reranker=used_reranker,
        retrieval_source_summary=source_summary
    )
