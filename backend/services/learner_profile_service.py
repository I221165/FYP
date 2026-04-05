"""
Learner Profile Service
-----------------------
Computes raw learning signals from quiz history, derives a learner
profile (knowledge level, pace, difficulty, answer style), and
persists it in the ``learner_profiles`` MongoDB collection.

The profile is updated after every quiz submission and consumed by
quiz_service (difficulty) and generation_service (answer style).
"""
import sys
import os
from datetime import datetime, timezone
from typing import Optional

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from database import db_manager

RECENT_QUIZ_WINDOW = 20

_DEFAULT_SIGNALS = {
    "avg_score": 0.0,
    "score_trend": 0.0,
    "avg_time_per_question": 0.0,
    "total_quizzes": 0,
    "correct_rate": 0.0,
}

_DEFAULT_PROFILE = {
    "knowledge_level": "beginner",
    "learning_pace": "moderate",
    "needs_examples": True,
    "preferred_detail_level": "detailed",
    "quiz_difficulty": "easy",
}


def _profile_col():
    return db_manager.db["learner_profiles"]


def _quiz_col():
    return db_manager.db["quiz_results"]


# ── Signal computation ──────────────────────────────────────────

def compute_signals(username: str) -> dict:
    """Query the last RECENT_QUIZ_WINDOW quizzes and derive raw signals."""
    cursor = (
        _quiz_col()
        .find({"username": username})
        .sort("created_at", -1)
        .limit(RECENT_QUIZ_WINDOW)
    )
    quizzes = list(cursor)

    if not quizzes:
        return dict(_DEFAULT_SIGNALS)

    total_quizzes = len(quizzes)

    scores = []
    timestamps = []
    total_questions = 0
    total_correct = 0
    total_duration = 0.0

    for q in quizzes:
        pct = float(q.get("percentage", 0) or 0)
        scores.append(pct)

        created = q.get("created_at")
        if isinstance(created, datetime):
            timestamps.append(created.timestamp())

        questions = q.get("questions", [])
        n_q = len(questions)
        total_questions += n_q
        total_correct += sum(1 for qq in questions if qq.get("is_correct"))
        total_duration += float(q.get("duration_seconds", 0) or 0)

    avg_score = sum(scores) / len(scores) if scores else 0.0

    # Linear trend over timestamps (positive = improving)
    score_trend = 0.0
    if len(timestamps) >= 3 and len(timestamps) == len(scores):
        ordered_scores = list(reversed(scores))
        ordered_ts = list(reversed(timestamps))
        n = len(ordered_ts)
        t_mean = sum(ordered_ts) / n
        s_mean = sum(ordered_scores) / n
        num = sum((ordered_ts[i] - t_mean) * (ordered_scores[i] - s_mean) for i in range(n))
        den = sum((ordered_ts[i] - t_mean) ** 2 for i in range(n))
        if den > 0:
            slope = num / den
            # Normalize to a human-readable scale: change per day
            score_trend = round(slope * 86400, 2)

    avg_time_per_question = (
        round(total_duration / total_questions, 1) if total_questions > 0 else 0.0
    )
    correct_rate = round(total_correct / total_questions, 3) if total_questions > 0 else 0.0

    return {
        "avg_score": round(avg_score, 1),
        "score_trend": score_trend,
        "avg_time_per_question": avg_time_per_question,
        "total_quizzes": total_quizzes,
        "correct_rate": correct_rate,
    }


# ── Profile derivation ─────────────────────────────────────────

def derive_profile(signals: dict) -> dict:
    """Map raw signals to the 5 derived learner traits."""
    avg = signals.get("avg_score", 0)
    trend = signals.get("score_trend", 0)
    avg_time = signals.get("avg_time_per_question", 0)
    total = signals.get("total_quizzes", 0)

    # Knowledge level
    if avg >= 75:
        knowledge_level = "advanced"
    elif avg >= 50:
        knowledge_level = "intermediate"
    else:
        knowledge_level = "beginner"

    # Learning pace
    is_fast_answerer = avg_time > 0 and avg_time < 20
    is_slow_answerer = avg_time > 45
    if trend > 1 and is_fast_answerer:
        learning_pace = "fast"
    elif trend < -1 or is_slow_answerer:
        learning_pace = "slow"
    else:
        learning_pace = "moderate"

    # Needs examples
    needs_examples = knowledge_level == "beginner" or learning_pace == "slow"

    # Preferred detail level
    if knowledge_level == "advanced" and learning_pace == "fast":
        preferred_detail_level = "concise"
    elif knowledge_level == "beginner" or learning_pace == "slow":
        preferred_detail_level = "detailed"
    else:
        preferred_detail_level = "moderate"

    # Quiz difficulty
    base_difficulty = {
        "beginner": "easy",
        "intermediate": "medium",
        "advanced": "hard",
    }[knowledge_level]
    if learning_pace == "slow" and base_difficulty != "easy":
        difficulty_order = ["easy", "medium", "hard"]
        idx = difficulty_order.index(base_difficulty)
        base_difficulty = difficulty_order[max(0, idx - 1)]
    quiz_difficulty = base_difficulty

    return {
        "knowledge_level": knowledge_level,
        "learning_pace": learning_pace,
        "needs_examples": needs_examples,
        "preferred_detail_level": preferred_detail_level,
        "quiz_difficulty": quiz_difficulty,
    }


# ── Persistence ─────────────────────────────────────────────────

def update_profile(username: str) -> dict:
    """Recompute signals + traits and upsert into MongoDB."""
    signals = compute_signals(username)
    traits = derive_profile(signals)

    doc = {
        "username": username,
        "signals": signals,
        **traits,
        "updated_at": datetime.now(timezone.utc),
    }
    _profile_col().update_one(
        {"username": username},
        {"$set": doc},
        upsert=True,
    )
    return doc


def get_profile(username: str) -> dict:
    """Read the stored profile, returning sensible defaults for new users."""
    doc = _profile_col().find_one({"username": username}, {"_id": 0})
    if doc:
        return doc
    return {
        "username": username,
        "signals": dict(_DEFAULT_SIGNALS),
        **dict(_DEFAULT_PROFILE),
        "updated_at": None,
    }
