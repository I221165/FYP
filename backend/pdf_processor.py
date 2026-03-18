"""
pdf_processor.py  — Backward-compatibility shim
-------------------------------------------------
Business logic has moved into services/ingestion_service.py.

This module re-exports a PDFProcessor class whose static methods delegate
to that service so existing callers (e.g. test_unit_examples.py) continue
to work without modification.
"""
import sys
import os
# Ensure backend/ is on sys.path so `services` resolves in both
# uvicorn (backend/ already in path) and pytest (project root) contexts.
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from services.ingestion_service import (
    allowed_file          as _allowed_file,
    split_text_into_chunks as _split_text_into_chunks,
    extract_text_from_pdf  as _extract_text_from_pdf,
    process_pdf_upload    as _process_pdf_upload,
    list_user_pdfs        as _list_user_pdfs,
)


class PDFProcessor:
    """
    Thin compatibility wrapper — delegates to services.ingestion_service.

    All business logic lives in that service module. This class exists
    only so legacy imports such as:
        from backend.pdf_processor import PDFProcessor
    continue to resolve correctly.
    """

    @staticmethod
    def allowed_file(filename: str) -> bool:
        return _allowed_file(filename)

    @staticmethod
    def split_text_into_chunks(text: str, chunk_size: int = 1000, overlap: int = 200) -> list:
        return _split_text_into_chunks(text, chunk_size, overlap)

    @staticmethod
    def extract_text_from_pdf(filepath: str):
        return _extract_text_from_pdf(filepath)

    @staticmethod
    def process_pdf_upload(file, username: str) -> dict:
        return _process_pdf_upload(file, username)

    @staticmethod
    def list_user_pdfs(username: str) -> list:
        return _list_user_pdfs(username)