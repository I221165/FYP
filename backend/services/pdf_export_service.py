"""
Generate PDF bytes for quiz exports (with optional answer key) and chat session summaries.
Uses fpdf2 with arabic-reshaper + python-bidi for proper Urdu/Arabic rendering.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, List

from fpdf import FPDF
from fpdf.enums import XPos, YPos

try:
    import arabic_reshaper
    from bidi.algorithm import get_display
    _HAS_BIDI = True
except ImportError:
    _HAS_BIDI = False

BACKEND_ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = BACKEND_ROOT / "fonts"
FONT_LATIN = FONT_DIR / "DejaVuSans.ttf"
FONT_ARABIC = FONT_DIR / "NotoNaskhArabic-Regular.ttf"

_URDU_RE = re.compile(
    r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]'
)


def _has_urdu(text: str) -> bool:
    return bool(_URDU_RE.search(text))


def _reshape(text: str) -> str:
    """Apply Arabic reshaping + bidi reordering so fpdf2 renders Urdu correctly."""
    if not _HAS_BIDI or not _has_urdu(text):
        return text
    reshaped = arabic_reshaper.reshape(text)
    return get_display(reshaped)


def _mc(pdf: FPDF, w: float, lh: float, text: str, *, rtl: bool = False) -> None:
    """Multi-line cell with optional RTL alignment."""
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(
        w, lh,
        text=text,
        align="R" if rtl else "L",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )


class _Doc(FPDF):
    def footer(self) -> None:
        self.set_y(-12)
        ff = getattr(self, "_latin_font", "Helvetica")
        self.set_font(ff, "", 8)
        self.set_text_color(100, 100, 100)
        self.cell(self.epw, 8, text=f"Page {self.page_no()}", align="C")


def _init_pdf(title: str) -> _Doc:
    pdf = _Doc()
    pdf.set_auto_page_break(auto=True, margin=14)

    # Latin font (for English text, labels, page numbers)
    if FONT_LATIN.is_file():
        pdf.add_font("DejaVu", "", str(FONT_LATIN))
        pdf._latin_font = "DejaVu"
        pdf._bold = False
    else:
        pdf._latin_font = "Helvetica"
        pdf._bold = True

    # Arabic/Urdu font
    pdf._has_arabic_font = False
    if FONT_ARABIC.is_file():
        pdf.add_font("NotoNaskh", "", str(FONT_ARABIC))
        pdf._has_arabic_font = True

    pdf.set_font(pdf._latin_font, "", 11)
    pdf.add_page()
    epw = pdf.epw

    if pdf._bold:
        pdf.set_font(pdf._latin_font, "B", 15)
    else:
        pdf.set_font(pdf._latin_font, "", 15)
    pdf.set_text_color(30, 30, 30)
    _write_text(pdf, epw, 8, _sanitize_one_line(title))
    pdf.ln(2)
    pdf.set_font(pdf._latin_font, "", 9)
    pdf.set_text_color(100, 100, 100)
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    _mc(pdf, epw, 5, f"Generated: {ts}")
    pdf.ln(4)
    pdf.set_font(pdf._latin_font, "", 11)
    pdf.set_text_color(20, 20, 20)
    pdf._body_w = epw
    return pdf


def _set_font_for(pdf: _Doc, text: str, size: float) -> None:
    """Pick the Arabic font if text contains Urdu, otherwise Latin."""
    if _has_urdu(text) and getattr(pdf, "_has_arabic_font", False):
        pdf.set_font("NotoNaskh", "", size)
    else:
        if getattr(pdf, "_bold", False):
            pdf.set_font(pdf._latin_font, "B", size)
        else:
            pdf.set_font(pdf._latin_font, "", size)


def _write_text(pdf: _Doc, w: float, lh: float, text: str) -> None:
    """Write text, automatically choosing font and direction."""
    is_rtl = _has_urdu(text)
    _set_font_for(pdf, text, pdf.font_size_pt)
    display_text = _reshape(text) if is_rtl else text
    _mc(pdf, w, lh, display_text, rtl=is_rtl)


def _sanitize_one_line(s: str) -> str:
    t = (s or "").replace("\r", " ").replace("\n", " ")
    return re.sub(r"\s+", " ", t).strip() or "(untitled)"


def _sanitize_block(s: str) -> str:
    if not s:
        return ""
    t = str(s).replace("\r\n", "\n").replace("\r", "\n")
    if FONT_LATIN.is_file() or FONT_ARABIC.is_file():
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
        _set_font_for(pdf, subtitle, 10)
        pdf.set_text_color(80, 80, 80)
        _write_text(pdf, w, 5, _sanitize_block(subtitle))
        pdf.ln(2)
        pdf.set_text_color(20, 20, 20)

    for i, raw in enumerate(questions, start=1):
        q = _normalize_quiz_question(raw if isinstance(raw, dict) else {})
        q_text = _sanitize_block(q["question"])
        label = f"Q{i}. ({q['type']})"

        # Question label (always Latin)
        pdf.set_font(pdf._latin_font, "B" if pdf._bold else "", 12)
        _mc(pdf, w, 6, label)

        # Question text
        _set_font_for(pdf, q_text, 11)
        _write_text(pdf, w, 6, q_text)

        if q["type"] == "mcq" and q["options"]:
            for j, opt in enumerate(q["options"], start=1):
                opt_text = _sanitize_block(str(opt))
                prefix = f"   {chr(64 + j)}. "
                if _has_urdu(opt_text):
                    _set_font_for(pdf, opt_text, 11)
                    display = _reshape(opt_text)
                    _mc(pdf, w, 6, f"{display}  .{chr(64 + j)}", rtl=True)
                else:
                    pdf.set_font(pdf._latin_font, "", 11)
                    _mc(pdf, w, 6, f"{prefix}{opt_text}")
        pdf.ln(2)

    if include_answer_key:
        pdf.add_page()
        w = pdf.epw
        pdf.set_font(pdf._latin_font, "B" if pdf._bold else "", 13)
        _mc(pdf, w, 8, "Answer Key")
        pdf.ln(2)
        for i, raw in enumerate(questions, start=1):
            q = _normalize_quiz_question(raw if isinstance(raw, dict) else {})
            ans = _sanitize_block(str(q.get("correct_answer", "")))
            label = f"Q{i}: "
            if _has_urdu(ans):
                _set_font_for(pdf, ans, 11)
                display = _reshape(ans)
                _mc(pdf, w, 6, f"{display}  :Q{i}", rtl=True)
            else:
                pdf.set_font(pdf._latin_font, "", 11)
                _mc(pdf, w, 6, f"{label}{ans}")
            pdf.ln(1)

    out = pdf.output()
    return bytes(out) if out else b""


def build_session_summary_pdf_bytes(session_name: str, messages: List[dict[str, Any]]) -> bytes:
    """Q/A transcript for a chat session."""
    title = f"Chat session: {session_name}"
    pdf = _init_pdf(title)
    w = getattr(pdf, "_body_w", pdf.epw)

    for block in messages:
        q = _sanitize_block(str(block.get("question", "")))
        a = _sanitize_block(str(block.get("answer", "")))

        # "Question:" label
        pdf.set_font(pdf._latin_font, "B" if pdf._bold else "", 10)
        _mc(pdf, w, 5, "Question:")
        _set_font_for(pdf, q, 10)
        _write_text(pdf, w, 5, q)
        pdf.ln(1)

        # "Answer:" label
        pdf.set_font(pdf._latin_font, "B" if pdf._bold else "", 10)
        _mc(pdf, w, 5, "Answer:")
        _set_font_for(pdf, a, 10)
        _write_text(pdf, w, 5, a)
        pdf.ln(4)

    out = pdf.output()
    return bytes(out) if out else b""


def pdf_response_headers(filename: str) -> dict[str, str]:
    safe = re.sub(r'[^a-zA-Z0-9._-]+', "_", filename)[:80] or "export.pdf"
    return {
        "Content-Disposition": f'attachment; filename="{safe}"',
    }
