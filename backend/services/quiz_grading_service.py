"""
Quiz Grading Service
--------------------
Server-side grading for quizzes: exact-match for MCQs, LLM-based
similarity judgement for short answers, and automatic topic extraction
for every question.
"""
import sys
import os
import json
import requests
from datetime import datetime, timezone
from typing import List, Optional

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from config import Config


def _call_groq(system_prompt: str, user_prompt: str, temperature: float = 0.2) -> str:
    response = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        json={
            "model": "llama-3.3-70b-versatile",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
        },
        headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
        timeout=30,
    )
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"]


def grade_mcq(user_answer: str, correct_answer: str) -> dict:
    """Grade a single MCQ by normalised string comparison."""
    is_correct = user_answer.strip().lower() == correct_answer.strip().lower()
    return {"is_correct": is_correct, "score": 1.0 if is_correct else 0.0}


def grade_short_answer(question: str, user_answer: str, correct_answer: str) -> dict:
    """Use Groq LLM to judge how close a short answer is to the expected one."""
    if not user_answer or not user_answer.strip():
        return {"is_correct": False, "score": 0.0, "feedback": "No answer provided."}

    system_prompt = (
        "You are an academic grading assistant. Compare the student's answer "
        "to the reference answer and return ONLY a JSON object with these keys:\n"
        '  "score": a float 0.0-1.0 (1.0 = perfect match in meaning),\n'
        '  "feedback": a one-sentence explanation of the grade.\n'
        "Be lenient with phrasing differences but strict on factual accuracy."
    )
    user_prompt = (
        f"Question: {question}\n"
        f"Reference answer: {correct_answer}\n"
        f"Student answer: {user_answer}\n\n"
        "Return JSON only."
    )

    try:
        raw = _call_groq(system_prompt, user_prompt)
        start = raw.find("{")
        end = raw.rfind("}")
        if start == -1 or end == -1:
            raise ValueError("No JSON in response")
        result = json.loads(raw[start : end + 1])
        score = float(result.get("score", 0))
        feedback = result.get("feedback", "")
        return {
            "is_correct": score >= 0.6,
            "score": round(score, 2),
            "feedback": feedback,
        }
    except Exception:
        return {"is_correct": False, "score": 0.0, "feedback": "Grading failed."}


def extract_topics(questions: list) -> list:
    """
    Given a list of question dicts, call Groq once to extract a topic tag
    for every question.  Returns a list of topic strings in the same order.
    """
    if not questions:
        return []

    numbered = "\n".join(
        f"{i+1}. {q.get('question', q.get('question_text', ''))}"
        for i, q in enumerate(questions)
    )
    system_prompt = (
        "You are an academic topic classifier. For each numbered question below, "
        "return a JSON array of short topic names (2-4 words each), one per question, "
        "in the same order.  Example: [\"Neural Networks\", \"Binary Search\", \"Photosynthesis\"].\n"
        "Return ONLY the JSON array."
    )

    try:
        raw = _call_groq(system_prompt, numbered)
        start = raw.find("[")
        end = raw.rfind("]")
        if start == -1 or end == -1:
            raise ValueError("No JSON array")
        topics = json.loads(raw[start : end + 1])
        if len(topics) < len(questions):
            topics.extend(["General"] * (len(questions) - len(topics)))
        return [str(t) for t in topics[: len(questions)]]
    except Exception:
        return ["General"] * len(questions)


def grade_full_quiz(quiz_payload: dict) -> dict:
    """
    Grade an entire quiz submission.

    Expected payload::

        {
            "username": "...",
            "source_documents": ["file1.pdf", ...],
            "language": "en",
            "started_at": "ISO timestamp",
            "completed_at": "ISO timestamp",
            "questions": [
                {
                    "type": "mcq" | "short",
                    "question": "...",
                    "options": [...],           # MCQ only
                    "correct_answer": "...",
                    "user_answer": "..."
                }, ...
            ]
        }

    Returns a fully graded result dict ready for MongoDB insertion.
    """
    questions = quiz_payload.get("questions", [])
    username = quiz_payload["username"]
    source_documents = quiz_payload.get("source_documents", [])
    language = quiz_payload.get("language", "en")

    topics = extract_topics(questions)

    graded_questions = []
    total_marks = 0
    obtained_marks = 0.0

    for i, q in enumerate(questions):
        q_type = q.get("type", "mcq")
        correct_answer = q.get("correct_answer", q.get("answer", ""))
        user_answer = q.get("user_answer", "")
        marks = q.get("marks", 1)
        total_marks += marks

        if q_type == "mcq":
            result = grade_mcq(user_answer, correct_answer)
        else:
            result = grade_short_answer(q["question"], user_answer, correct_answer)

        obtained = marks * result["score"]
        obtained_marks += obtained

        graded_questions.append({
            "question_text": q["question"],
            "type": q_type,
            "options": q.get("options", []),
            "correct_answer": correct_answer,
            "user_answer": user_answer,
            "is_correct": result["is_correct"],
            "score": result["score"],
            "feedback": result.get("feedback", ""),
            "topic_tags": [topics[i]] if i < len(topics) else ["General"],
            "marks": marks,
            "obtained_marks": round(obtained, 2),
        })

    percentage = round((obtained_marks / total_marks) * 100, 1) if total_marks > 0 else 0.0

    started_at = quiz_payload.get("started_at", datetime.now(timezone.utc).isoformat())
    completed_at = quiz_payload.get("completed_at", datetime.now(timezone.utc).isoformat())
    try:
        t_start = datetime.fromisoformat(started_at.replace("Z", "+00:00"))
        t_end = datetime.fromisoformat(completed_at.replace("Z", "+00:00"))
        duration_seconds = max(int((t_end - t_start).total_seconds()), 0)
    except Exception:
        duration_seconds = 0

    mcq_qs = [q for q in graded_questions if q["type"] == "mcq"]
    short_qs = [q for q in graded_questions if q["type"] == "short"]

    custom_topic = quiz_payload.get("custom_topic")
    if isinstance(custom_topic, str):
        custom_topic = custom_topic.strip() or None
    else:
        custom_topic = None

    return {
        "username": username,
        "source_documents": source_documents,
        "custom_topic": custom_topic,
        "language": language,
        "questions": graded_questions,
        "total_marks": total_marks,
        "obtained_marks": round(obtained_marks, 2),
        "percentage": percentage,
        "started_at": started_at,
        "completed_at": completed_at,
        "duration_seconds": duration_seconds,
        "breakdown": {
            "mcq": {
                "total": len(mcq_qs),
                "correct": sum(1 for q in mcq_qs if q["is_correct"]),
                "marks": sum(q["obtained_marks"] for q in mcq_qs),
            },
            "short": {
                "total": len(short_qs),
                "correct": sum(1 for q in short_qs if q["is_correct"]),
                "marks": round(sum(q["obtained_marks"] for q in short_qs), 2),
            },
        },
        "created_at": datetime.now(timezone.utc),
    }
