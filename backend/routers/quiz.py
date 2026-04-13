import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from bson import ObjectId
from bson.errors import InvalidId
from auth import get_current_user
from services import quiz_service
from services.quiz_grading_service import grade_full_quiz
from services.progress_service import (
    store_quiz_result,
    log_activity,
    update_topic_mastery,
    get_user_stats,
)
from services.gamification_service import process_quiz_rewards
from services.spaced_repetition import update_review_schedule
from database import db_manager

router = APIRouter()

@router.options('/generate')
async def generate_options():
    return JSONResponse(content={}, status_code=200)

@router.post('/generate')
async def generate_quiz(request: Request, current_user: str = Depends(get_current_user)):
    """
    Generate a quiz using Langchain and return as JSON.
    Accepts doc_ids (optional) to focus the quiz on specific documents or global corpus.
    """
    data = None
    try:
        data = await request.json()
    except Exception:
        pass
    if not data:
        raise HTTPException(status_code=400, detail='Request data required')

    username = (data.get('username') or '').strip()
    doc_ids = data.get('doc_ids', [])
    mcq_count = int(data.get('mcq_count', 5))
    include_short = bool(data.get('include_short', False))
    raw_topic = data.get('custom_topic')
    custom_topic = (str(raw_topic).strip() if raw_topic is not None else '') or None
    raw_lang = data.get('language') or data.get('response_language') or 'en'
    language = str(raw_lang).strip().lower() if raw_lang is not None else 'en'
    if language not in ('en', 'ur'):
        language = 'en'

    # Auto-detect: if the custom topic is written in Urdu, force Urdu output
    if custom_topic:
        from services.retrieval_service import is_urdu_dominant
        if is_urdu_dominant(custom_topic):
            language = 'ur'

    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    try:
        result = await quiz_service.generate_quiz(
            username, doc_ids, mcq_count, include_short, custom_topic=custom_topic, language=language
        )
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Failed to generate quiz: {str(exc)}')


@router.get('/export/{quiz_id}')
async def export_quiz_from_history(
    quiz_id: str,
    current_user: str = Depends(get_current_user),
):
    """Download a PDF of a past quiz (questions + answer key)."""
    from services.pdf_export_service import build_quiz_pdf_bytes, pdf_response_headers

    try:
        oid = ObjectId(quiz_id)
    except InvalidId:
        raise HTTPException(status_code=400, detail='Invalid quiz id')

    doc = db_manager.db['quiz_results'].find_one({'_id': oid})
    if not doc or doc.get('username') != current_user:
        raise HTTPException(status_code=404, detail='Quiz not found')

    title = f"Quiz — {doc.get('percentage', 0)}%"
    subs = ', '.join(doc.get('source_documents') or []) or 'Global / mixed sources'
    if doc.get('custom_topic'):
        subs = f"{subs} | Topic: {doc['custom_topic']}"

    raw_questions = doc.get('questions') or []
    pdf_bytes = build_quiz_pdf_bytes(
        title,
        raw_questions,
        include_answer_key=True,
        subtitle=subs,
    )
    fname = f"quiz_{quiz_id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type='application/pdf',
        headers=pdf_response_headers(fname),
    )


@router.post('/export-preview')
async def export_quiz_preview(
    request: Request,
    current_user: str = Depends(get_current_user),
):
    """Download current quiz as PDF (optionally without answer key)."""
    from services.pdf_export_service import build_quiz_pdf_bytes, pdf_response_headers

    data = await request.json()
    username = (data.get('username') or '').strip()
    if username != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    questions = data.get('questions') or []
    include_key = bool(data.get('include_answer_key', True))
    title = (data.get('title') or 'Quiz').strip() or 'Quiz'
    subtitle = (data.get('subtitle') or '').strip()

    pdf_bytes = build_quiz_pdf_bytes(title, questions, include_key, subtitle=subtitle)
    return Response(
        content=pdf_bytes,
        media_type='application/pdf',
        headers=pdf_response_headers('quiz_export.pdf'),
    )


@router.options('/submit')
async def submit_options():
    return JSONResponse(content={}, status_code=200)

@router.post('/submit')
async def submit_quiz(request: Request, current_user: str = Depends(get_current_user)):
    """
    Receive quiz answers, grade them server-side (MCQ exact match +
    LLM short-answer grading), extract topics, store results, update
    mastery, award XP/badges, and schedule spaced repetition.
    """
    data = None
    try:
        data = await request.json()
    except Exception:
        pass
    if not data:
        raise HTTPException(status_code=400, detail='Quiz submission data required')

    username = (data.get('username') or '').strip()
    if not username:
        raise HTTPException(status_code=400, detail='Username required')
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    data["username"] = username

    try:
        graded = grade_full_quiz(data)
        quiz_id = store_quiz_result(graded)

        log_activity(
            username=username,
            action_type="quiz_completed",
            title=f"Quiz completed ({graded['percentage']}%)",
            description=(
                f"{graded['breakdown']['mcq']['correct']}/{graded['breakdown']['mcq']['total']} MCQ, "
                f"{graded['breakdown']['short']['correct']}/{graded['breakdown']['short']['total']} short"
            ),
            score=graded["percentage"],
            details={"quiz_id": quiz_id, "source_documents": graded.get("source_documents", [])},
        )

        seen_topics = set()
        for q in graded["questions"]:
            for topic in q.get("topic_tags", []):
                if topic not in seen_topics:
                    seen_topics.add(topic)
                    update_topic_mastery(username, topic, q["score"])
                    update_review_schedule(username, topic, q["score"] * 100)

        stats = get_user_stats(username)
        rewards = process_quiz_rewards(username, graded["percentage"], stats)

        return {
            "quiz_id": quiz_id,
            "percentage": graded["percentage"],
            "total_marks": graded["total_marks"],
            "obtained_marks": graded["obtained_marks"],
            "breakdown": graded["breakdown"],
            "questions": graded["questions"],
            "rewards": rewards,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Failed to grade quiz: {str(exc)}')
