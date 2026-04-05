import sys
import os
import threading

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from typing import List, Optional
from schemas.retrieval import RetrievedChunk

class RerankerService:
    """
    Lazily loads the CrossEncoder model for reranking retrieval results.
    """
    _model = None
    _model_lock = threading.Lock()

    @classmethod
    def _get_model(cls):
        if cls._model is not None:
            return cls._model
        with cls._model_lock:
            if cls._model is not None:
                return cls._model
            from sentence_transformers import CrossEncoder
            cls._model = CrossEncoder(
                "cross-encoder/ms-marco-MiniLM-L-6-v2",
                device="cpu",
                model_kwargs={"low_cpu_mem_usage": False},
            )
        return cls._model

    @classmethod
    def rerank(cls, query: str, candidates: List[RetrievedChunk], top_k: Optional[int] = None) -> List[RetrievedChunk]:
        if not candidates:
            return []
            
        model = cls._get_model()
        pairs = [[query, chunk.text] for chunk in candidates]
        
        # predict() returns an array of scores corresponding to each pair
        scores = model.predict(pairs)
        
        for chunk, score in zip(candidates, scores):
            chunk.rerank_score = float(score)
            
        # Sort by rerank score descending
        sorted_candidates = sorted(candidates, key=lambda x: x.rerank_score or 0.0, reverse=True)
        
        for i, chunk in enumerate(sorted_candidates):
            chunk.rank = i + 1
            
        if top_k is not None:
            return sorted_candidates[:top_k]
        return sorted_candidates
