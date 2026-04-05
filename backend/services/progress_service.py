"""
Progress Service
----------------
Manages user_progress and activity_log collections in MongoDB.
Provides stats aggregation, per-topic mastery calculation, and
activity timeline retrieval.
"""
import sys
import os
from datetime import datetime, timezone, timedelta
from typing import Optional

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from database import db_manager

MASTERY_HISTORY_LIMIT = 10


def _to_iso_utc(value) -> str:
    """Serialize datetime as timezone-aware UTC ISO string."""
    if not isinstance(value, datetime):
        return value
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    else:
        value = value.astimezone(timezone.utc)
    return value.isoformat()


def _progress_col():
    return db_manager.db["user_progress"]


def _activity_col():
    return db_manager.db["activity_log"]


def _quiz_col():
    return db_manager.db["quiz_results"]


def _ensure_progress_doc(username: str) -> dict:
    """Return the user_progress doc, creating a blank one if absent."""
    col = _progress_col()
    doc = col.find_one({"username": username})
    if doc:
        return doc
    blank = {
        "username": username,
        "topics": {},
        "xp": {"total": 0, "level": 1},
        "streak": {"current": 0, "longest": 0, "last_active_date": None},
        "badges": [],
        "study_time_minutes": 0,
    }
    col.insert_one(blank)
    return blank


# ── Activity Logging ─────────────────────────────────────────────

def log_activity(
    username: str,
    action_type: str,
    title: str,
    description: str = "",
    details: dict = None,
    score: float = None,
):
    _activity_col().insert_one({
        "username": username,
        "action_type": action_type,
        "title": title,
        "description": description,
        "details": details or {},
        "score": score,
        "timestamp": datetime.now(timezone.utc),
    })


def get_recent_activity(username: str, limit: int = 20) -> list:
    cursor = (
        _activity_col()
        .find({"username": username}, {"_id": 0})
        .sort("timestamp", -1)
        .limit(limit)
    )
    results = []
    for doc in cursor:
        if "timestamp" in doc:
            doc["timestamp"] = _to_iso_utc(doc["timestamp"])
        results.append(doc)
    return results


# ── Topic Mastery ────────────────────────────────────────────────

def update_topic_mastery(username: str, topic: str, score: float, next_review_date: str = None):
    """
    Record a new score for *topic* and recompute mastery as a weighted
    moving average of the last MASTERY_HISTORY_LIMIT scores.
    """
    col = _progress_col()
    _ensure_progress_doc(username)

    key = f"topics.{topic}"
    doc = col.find_one({"username": username})
    topic_data = (doc.get("topics") or {}).get(topic, {
        "mastery_level": 0,
        "attempts": 0,
        "correct": 0,
        "last_tested": None,
        "score_history": [],
        "next_review_date": None,
    })

    topic_data["attempts"] = topic_data.get("attempts", 0) + 1
    if score >= 0.6:
        topic_data["correct"] = topic_data.get("correct", 0) + 1
    topic_data["last_tested"] = datetime.now(timezone.utc).isoformat()

    history = topic_data.get("score_history", [])
    history.append({"score": round(score * 100, 1), "date": datetime.now(timezone.utc).isoformat()})
    if len(history) > MASTERY_HISTORY_LIMIT:
        history = history[-MASTERY_HISTORY_LIMIT:]
    topic_data["score_history"] = history

    # Weighted average: more recent scores count more
    if history:
        weights = list(range(1, len(history) + 1))
        total_w = sum(weights)
        mastery = sum(w * h["score"] for w, h in zip(weights, history)) / total_w
        topic_data["mastery_level"] = round(mastery, 1)

    if next_review_date:
        topic_data["next_review_date"] = next_review_date

    col.update_one(
        {"username": username},
        {"$set": {key: topic_data}},
    )


def get_topic_mastery(username: str) -> list:
    """Return a list of topic mastery dicts sorted by mastery descending."""
    doc = _ensure_progress_doc(username)
    topics = doc.get("topics", {})
    result = []
    for name, data in topics.items():
        result.append({
            "topic": name,
            "mastery_level": data.get("mastery_level", 0),
            "attempts": data.get("attempts", 0),
            "correct": data.get("correct", 0),
            "average_score": data.get("mastery_level", 0),
            "last_tested": data.get("last_tested"),
            "next_review_date": data.get("next_review_date"),
        })
    result.sort(key=lambda x: x["mastery_level"], reverse=True)
    return result


# ── Aggregate Stats ──────────────────────────────────────────────

def get_user_stats(username: str) -> dict:
    """Compute aggregate statistics for the progress dashboard."""
    progress = _ensure_progress_doc(username)
    topics = progress.get("topics", {})

    quiz_col = _quiz_col()
    total_quizzes = quiz_col.count_documents({"username": username})

    pipeline = [
        {"$match": {"username": username}},
        {"$group": {
            "_id": None,
            "avg_score": {"$avg": "$percentage"},
            "total_questions": {"$sum": {"$size": "$questions"}},
            "total_correct": {
                "$sum": {
                    "$size": {
                        "$filter": {
                            "input": "$questions",
                            "as": "q",
                            "cond": {"$eq": ["$$q.is_correct", True]},
                        }
                    }
                }
            },
            "total_duration": {"$sum": "$duration_seconds"},
        }},
    ]
    agg = list(quiz_col.aggregate(pipeline))
    agg_data = agg[0] if agg else {}

    from auth import get_user_stats as get_auth_stats
    auth_stats = get_auth_stats(username) or {}

    topics_mastered = sum(1 for t in topics.values() if t.get("mastery_level", 0) >= 90)

    return {
        "documents_uploaded": auth_stats.get("pdf_count", 0),
        "quizzes_completed": total_quizzes,
        "average_score": round(agg_data.get("avg_score", 0) or 0, 1),
        "topics_mastered": topics_mastered,
        "total_topics": len(topics),
        "total_time_spent_hours": round((agg_data.get("total_duration", 0) or 0) / 3600, 1),
        "total_questions": agg_data.get("total_questions", 0) or 0,
        "correct_answers": agg_data.get("total_correct", 0) or 0,
        "total_queries": auth_stats.get("total_queries", 0),
        "streak_days": progress.get("streak", {}).get("current", 0),
        "longest_streak": progress.get("streak", {}).get("longest", 0),
        "xp": progress.get("xp", {"total": 0, "level": 1}),
        "badges": progress.get("badges", []),
        "study_time_minutes": progress.get("study_time_minutes", 0),
    }


# ── Streak ───────────────────────────────────────────────────────

def update_streak(username: str):
    """Call once per meaningful user action to maintain the daily streak."""
    col = _progress_col()
    _ensure_progress_doc(username)
    doc = col.find_one({"username": username})
    streak = doc.get("streak", {"current": 0, "longest": 0, "last_active_date": None})

    today = datetime.now(timezone.utc).date().isoformat()
    last = streak.get("last_active_date")

    if last == today:
        return streak

    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    if last == yesterday:
        streak["current"] = streak.get("current", 0) + 1
    else:
        streak["current"] = 1

    streak["longest"] = max(streak.get("longest", 0), streak["current"])
    streak["last_active_date"] = today

    col.update_one({"username": username}, {"$set": {"streak": streak}})
    return streak


# ── Quiz Result Storage ──────────────────────────────────────────

def store_quiz_result(graded_result: dict) -> str:
    """Insert a graded quiz into quiz_results, refresh the learner
    profile, and return the inserted _id as string."""
    result = _quiz_col().insert_one(graded_result)

    username = graded_result.get("username")
    if username:
        try:
            from services.learner_profile_service import update_profile
            update_profile(username)
        except Exception:
            pass
        try:
            from services.quiz_memory_service import compute_topic_key, record_quiz_stems

            topic_key = compute_topic_key(
                graded_result.get("source_documents") or [],
                graded_result.get("custom_topic"),
            )
            stems = [
                q.get("question_text", "")
                for q in graded_result.get("questions", [])
                if isinstance(q, dict)
            ]
            record_quiz_stems(username, topic_key, stems)
        except Exception:
            pass

    return str(result.inserted_id)


def get_quiz_history(username: str, limit: int = 20) -> list:
    cursor = (
        _quiz_col()
        .find({"username": username})
        .sort("created_at", -1)
        .limit(limit)
    )
    results = []
    for doc in cursor:
        doc["quiz_id"] = str(doc.pop("_id"))
        for key in ("created_at", "started_at", "completed_at"):
            if key in doc:
                doc[key] = _to_iso_utc(doc[key])
        results.append(doc)
    return results


def get_score_history(username: str, days: int = 30) -> list:
    """Return daily averages and per-quiz score points for the last N days."""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    pipeline = [
        {"$match": {"username": username, "created_at": {"$gte": since}}},
        {"$sort": {"created_at": 1}},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}},
            "avg_score": {"$avg": "$percentage"},
            "count": {"$sum": 1},
        }},
        {"$sort": {"_id": 1}},
    ]
    daily = [
        {"date": r["_id"], "score": round(r["avg_score"], 1), "quizzes": r["count"]}
        for r in _quiz_col().aggregate(pipeline)
    ]

    quiz_points = []
    cursor = (
        _quiz_col()
        .find(
            {"username": username, "created_at": {"$gte": since}},
            {"_id": 1, "created_at": 1, "percentage": 1, "source_documents": 1},
        )
        .sort("created_at", 1)
    )
    for item in cursor:
        created_at = item.get("created_at")
        if not created_at:
            continue
        if not isinstance(created_at, datetime):
            continue
        if created_at.tzinfo is None:
            dt = created_at.replace(tzinfo=timezone.utc)
        else:
            dt = created_at.astimezone(timezone.utc)
        quiz_points.append({
            "quiz_id": str(item.get("_id")),
            "datetime": dt.isoformat(),
            "date": dt.strftime("%Y-%m-%d"),
            "score": round(float(item.get("percentage", 0) or 0), 1),
            "source_documents": item.get("source_documents", []),
        })

    return {
        "daily_scores": daily,
        "quiz_points": quiz_points,
    }
