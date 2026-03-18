import sys
import os
from typing import List, Optional, Dict, Any
from pydantic import BaseModel

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

class QueryScopePlan(BaseModel):
    mode: str
    use_private: bool
    use_global: bool
    selected_doc_ids: Optional[List[str]] = None
    active_doc_id: Optional[str] = None
    fallback_allowed: bool = True
    reason: str = ""

class RetrievedChunk(BaseModel):
    chunk_id: str
    text: str
    metadata: Dict[str, Any]
    source_name: str
    source_scope: str = "private"
    vector_score: float = 0.0
    rerank_score: Optional[float] = None
    rank: Optional[int] = None

class RetrievalResult(BaseModel):
    query: str
    scope_plan: Optional[QueryScopePlan] = None
    candidates: List[RetrievedChunk]
    final_chunks: List[RetrievedChunk]
    used_reranker: bool = False
    retrieval_source_summary: str = ""
