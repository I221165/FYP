import os
from qdrant_client import QdrantClient
from qdrant_client.http import models as qdrant_models
from sentence_transformers import SentenceTransformer
from config import Config

class QdrantManager:
    def __init__(self):
        self.client = QdrantClient(
            url=Config.QDRANT_URL,
            api_key=Config.QDRANT_API_KEY
        )
        self.model = SentenceTransformer('all-MiniLM-L6-v2')
        self.vector_size = self.model.get_sentence_embedding_dimension()

    def get_collection_name(self, username):
        return f"user_collection_{username}"

    def ensure_collection(self, username):
        collection_name = self.get_collection_name(username)
        if collection_name not in [c.name for c in self.client.get_collections().collections]:
            self.client.create_collection(
                collection_name=collection_name,
                vectors_config=qdrant_models.VectorParams(
                    size=self.vector_size,
                    distance=qdrant_models.Distance.COSINE
                )
            )
        return collection_name

    def add_documents(self, username, documents, metadatas=None, ids=None):
        collection_name = self.ensure_collection(username)
        vectors = self.model.encode(documents).tolist()
        payload = metadatas if metadatas else [{} for _ in documents]
        points = [
            qdrant_models.PointStruct(
                id=ids[i] if ids else None,
                vector=vectors[i],
                payload=payload[i]
            ) for i in range(len(documents))
        ]
        self.client.upsert(collection_name=collection_name, points=points)

    def query(self, username, query_text, top_k=4):
        collection_name = self.ensure_collection(username)
        query_vector = self.model.encode([query_text])[0].tolist()
        search_result = self.client.search(
            collection_name=collection_name,
            query_vector=query_vector,
            limit=top_k,
            with_payload=True
        )
        return search_result

    def delete_collection(self, username):
        collection_name = self.get_collection_name(username)
        self.client.delete_collection(collection_name=collection_name) 