import sys
import os

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

class EmbeddingService:
    """
    Lazily loads the SentenceTransformer model for generating explicit embeddings.
    """
    _model = None

    @classmethod
    def _get_model(cls):
        if cls._model is None:
            from sentence_transformers import SentenceTransformer
            # Using the exact locking choice from Phase 2
            cls._model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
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
    def embed_documents(cls, texts: list[str]) -> list[list[float]]:
        """Generate embeddings for a list of document chunks."""
        if not texts:
            return []
        model = cls._get_model()
        # Fallback safely: use encode_corpus if applicable, otherwise encode
        if hasattr(model, 'encode_corpus'):
            return model.encode_corpus(texts).tolist()
        if hasattr(model, 'encode_documents'):
            return model.encode_documents(texts).tolist()
        return model.encode(texts).tolist()
