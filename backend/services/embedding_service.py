import sys
import os
import threading

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

class EmbeddingService:
    """
    Lazily loads the SentenceTransformer model for generating explicit embeddings.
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
            from sentence_transformers import SentenceTransformer
            # Force stable CPU load and avoid meta-tensor initialization path.
            cls._model = SentenceTransformer(
                "sentence-transformers/all-MiniLM-L6-v2",
                device="cpu",
                model_kwargs={"low_cpu_mem_usage": False},
            )
        return cls._model

    @classmethod
    def embed_query(cls, text: str) -> list[float]:
        """Generate embedding for a single query."""
        model = cls._get_model()
        # Fallback safely: use encode_queries if applicable, otherwise encode
        if hasattr(model, 'encode_queries'):
            return model.encode_queries([text])[0].tolist()
        if hasattr(model, 'encode_query'):
            return model.encode_query(text).tolist()
        return model.encode(text).tolist()

    @classmethod
    def embed_documents(cls, texts: list[str], batch_size: int = 64) -> list[list[float]]:
        """Generate embeddings for a list of document chunks in memory-safe batches."""
        if not texts:
            return []
        model = cls._get_model()
        all_embeddings: list[list[float]] = []
        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]
            embs = model.encode(batch).tolist()
            all_embeddings.extend(embs)
        return all_embeddings
