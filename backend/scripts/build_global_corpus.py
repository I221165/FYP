import sys
import os

# Ensure backend root is in sys.path
_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from services.global_corpus_service import sync_global_corpus

def build_global_corpus():
    report = sync_global_corpus()
    print("Global corpus synchronized:")
    print(f"- PDFs on disk: {report['pdfs_on_disk']}")
    print(f"- Indexed docs: {report['indexed_docs']}")
    print(f"- Removed stale chunks: {report['removed_chunks']}")
    print(f"- Empty/invalid docs: {report['empty_or_invalid_docs']}")

if __name__ == "__main__":
    build_global_corpus()
    print("Global corpus build complete.")
