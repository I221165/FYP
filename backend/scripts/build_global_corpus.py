import sys
import os
import glob

# Ensure backend root is in sys.path
_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from database import db_manager
from services.embedding_service import EmbeddingService
from services.ingestion_service import extract_text_from_pdf, split_text_into_chunks

GLOBAL_CORPUS_DIR = os.path.join(_BACKEND_DIR, "global_corpus")

def build_global_corpus():
    if not os.path.exists(GLOBAL_CORPUS_DIR):
        os.makedirs(GLOBAL_CORPUS_DIR)
        print(f"Created {GLOBAL_CORPUS_DIR}. Please add PDFs and run again.")
        return

    pdf_files = glob.glob(os.path.join(GLOBAL_CORPUS_DIR, "*.pdf"))
    if not pdf_files:
        print(f"No PDFs found in {GLOBAL_CORPUS_DIR}.")
        return

    collection = db_manager.get_global_collection()
    
    for filepath in pdf_files:
        filename = os.path.basename(filepath)
        print(f"Processing global document: {filename}")
        
        text, page_count = extract_text_from_pdf(filepath)
        if not text.strip():
            print(f"Warning: No text found in {filename}")
            continue
            
        chunks = split_text_into_chunks(text)
        embeddings = EmbeddingService.embed_documents(chunks)
        
        ids = [f"global_{filename}_chunk_{i}" for i in range(len(chunks))]
        metadatas = [{
            'filename': filename,
            'source_scope': 'global',
            'page_count': page_count,
            'chunk_index': i
        } for i in range(len(chunks))]
        
        collection.add(
            documents=chunks,
            embeddings=embeddings,
            ids=ids,
            metadatas=metadatas
        )
        print(f"Added {len(chunks)} chunks to global corpus for {filename}")

if __name__ == "__main__":
    build_global_corpus()
    print("Global corpus build complete.")
