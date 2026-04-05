"""
Generate PDF bytes for quiz exports (with optional answer key) and chat session summaries.
Uses fpdf2; optional DejaVuSans.ttf in backend/fonts/ for full Unicode (Urdu, etc.).
"""
from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, List

from fpdf import FPDF
from fpdf.enums import XPos, YPos

BACKEND_ROOT = Path(__file__).resolve().parent.parent
FONT_PATH = BACKEND_ROOT / "fonts" / "DejaVuSans.ttf"


def _mc(pdf: FPDF, w: float, line_height: float, text: str) -> None:
    """
    Left-aligned multi-line cell that returns the cursor to the left margin
    after wrapping. (fpdf2 defaults to new_x=RIGHT which caused text to
    stack on the right side of the page.)
    """
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(
        w,
        line_height,
        text=text,
        align="L",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )


class _Doc(FPDF):
    def footer(self) -> None:
        self.set_y(-12)
        ff = getattr(self, "_font_family", "Helvetica")
        self.set_font(ff, "", 8)
        self.set_text_color(100, 100, 100)
        self.cell(self.epw, 8, text=f"Page {self.page_no()}", align="C")


def _init_pdf(title: str) -> _Doc:
    pdf = _Doc()
    pdf.set_auto_page_break(auto=True, margin=14)
    if FONT_PATH.is_file():
        pdf.add_font("DejaVu", "", str(FONT_PATH))
        pdf.set_font("DejaVu", "", 11)
        pdf._font_family = "DejaVu"
        pdf._bold = False
    else:
        pdf.set_font("Helvetica", "", 11)
        pdf._font_family = "Helvetica"
        pdf._bold = True

    pdf.add_page()
    epw = pdf.epw
    if pdf._bold:
        pdf.set_font(pdf._font_family, "B", 15)
    else:
        pdf.set_font(pdf._font_family, "", 15)
    pdf.set_text_color(30, 30, 30)
    safe_title = _sanitize_one_line(title)
    _mc(pdf, epw, 8, safe_title)
    pdf.ln(2)
    pdf.set_font(pdf._font_family, "", 9)
    pdf.set_text_color(100, 100, 100)
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    _mc(pdf, epw, 5, f"Generated: {ts}")
    pdf.ln(4)
    pdf.set_font(pdf._font_family, "", 11)
    pdf.set_text_color(20, 20, 20)
    pdf._body_w = epw
    return pdf


def _sanitize_one_line(s: str) -> str:
    t = (s or "").replace("\r", " ").replace("\n", " ")
    return re.sub(r"\s+", " ", t).strip() or "(untitled)"


def _sanitize_block(s: str) -> str:
    if not s:
        return ""
    t = str(s).replace("\r\n", "\n").replace("\r", "\n")
    if FONT_PATH.is_file():
        return t
    return t.encode("ascii", "replace").decode("ascii")


def _normalize_quiz_question(q: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": (q.get("type") or "mcq").lower(),
        "question": q.get("question") or q.get("question_text") or "",
        "options": q.get("options") or [],
        "correct_answer": q.get("correct_answer") or q.get("correctAnswer") or "",
    }


def build_quiz_pdf_bytes(
    title: str,
    questions: List[dict[str, Any]],
    include_answer_key: bool,
    subtitle: str = "",
) -> bytes:
    """Build a PDF for a quiz; optional answer key section."""
    pdf = _init_pdf(title)
    w = getattr(pdf, "_body_w", pdf.epw)
    if subtitle:
        pdf.set_font(pdf._font_family, "", 10)
        pdf.set_text_color(80, 80, 80)
        _mc(pdf, w, 5, _sanitize_block(subtitle))
        pdf.ln(2)
        pdf.set_text_color(20, 20, 20)
        pdf.set_font(pdf._font_family, "", 11)

    for i, raw in enumerate(questions, start=1):
        q = _normalize_quiz_question(raw if isinstance(raw, dict) else {})
        pdf.set_font(pdf._font_family, "B" if getattr(pdf, "_bold", False) else "", 12)
        _mc(pdf, w, 6, f"Q{i}. ({q['type']})")
        pdf.set_font(pdf._font_family, "", 11)
        _mc(pdf, w, 6, _sanitize_block(q["question"]))
        if q["type"] == "mcq" and q["options"]:
            for j, opt in enumerate(q["options"], start=1):
                _mc(pdf, w, 6, f"   {chr(64 + j)}. {_sanitize_block(str(opt))}")
        pdf.ln(2)

    if include_answer_key:
        pdf.add_page()
        w = pdf.epw
        pdf.set_font(
            pdf._font_family,
            "B" if getattr(pdf, "_bold", False) else "",
            13,
        )
        _mc(pdf, w, 8, "Answer key")
        pdf.ln(2)
        pdf.set_font(pdf._font_family, "", 11)
        for i, raw in enumerate(questions, start=1):
            q = _normalize_quiz_question(raw if isinstance(raw, dict) else {})
            ans = _sanitize_block(str(q.get("correct_answer", "")))
            _mc(pdf, w, 6, f"Q{i}: {ans}")
            pdf.ln(1)

    out = pdf.output()
    return bytes(out) if out else b""


def build_session_summary_pdf_bytes(session_name: str, messages: List[dict[str, Any]]) -> bytes:
    """Q/A transcript for a chat session."""
    title = f"Chat session: {session_name}"
    pdf = _init_pdf(title)
    w = getattr(pdf, "_body_w", pdf.epw)
    pdf.set_font(pdf._font_family, "", 10)

    for block in messages:
        q = _sanitize_block(str(block.get("question", "")))
        a = _sanitize_block(str(block.get("answer", "")))
        pdf.set_font(pdf._font_family, "B" if getattr(pdf, "_bold", False) else "", 10)
        _mc(pdf, w, 5, "Question:")
        pdf.set_font(pdf._font_family, "", 10)
        _mc(pdf, w, 5, q)
        pdf.ln(1)
        pdf.set_font(pdf._font_family, "B" if getattr(pdf, "_bold", False) else "", 10)
        _mc(pdf, w, 5, "Answer:")
        pdf.set_font(pdf._font_family, "", 10)
        _mc(pdf, w, 5, a)
        pdf.ln(4)

    out = pdf.output()
    return bytes(out) if out else b""


def pdf_response_headers(filename: str) -> dict[str, str]:
    safe = re.sub(r'[^a-zA-Z0-9._-]+', "_", filename)[:80] or "export.pdf"
    return {
        "Content-Disposition": f'attachment; filename="{safe}"',
    }
