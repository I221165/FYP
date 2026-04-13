"""
Spaced Repetition Service
-------------------------
Simplified SM-2 variant that schedules topic reviews based on quiz
performance.  Integrates with the user_progress collection.
"""
import sys
import os
from datetime import datetime, timezone, timedelta

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from database import db_manager

INTERVALS = {
    "mastered": 7,
    "good": 3,
    "learning": 1,
    "weak": 0,
}


def _progress_col():
    return db_manager.db["user_progress"]


def compute_next_review(score_percent: float) -> str:
    """
    Given a quiz score percentage for a topic, return an ISO date string
    for when the student should review it next.
    """
    now = datetime.now(timezone.utc)
    if score_percent >= 90:
        delta = timedelta(days=INTERVALS["mastered"])
    elif score_percent >= 75:
        delta = timedelta(days=INTERVALS["good"])
    elif score_percent >= 60:
        delta = timedelta(days=INTERVALS["learning"])
    else:
        delta = timedelta(days=INTERVALS["weak"])
    return (now + delta).date().isoformat()


def update_review_schedule(username: str, topic: str, score_percent: float):
    """Set next_review_date for a specific topic after a quiz."""
    next_date = compute_next_review(score_percent)
    key = f"topics.{topic}.next_review_date"
    _progress_col().update_one(
        {"username": username},
        {"$set": {key: next_date}},
    )
    return next_date


def get_due_reviews(username: str) -> list:
    """
    Return topics whose next_review_date is today or earlier.
    """
    doc = _progress_col().find_one({"username": username})
    if not doc:
        return []

    today = datetime.now(timezone.utc).date().isoformat()
    due = []
    for topic_name, data in (doc.get("topics") or {}).items():
        review_date = data.get("next_review_date")
        if review_date and review_date <= today:
            due.append({
                "topic": topic_name,
                "mastery_level": data.get("mastery_level", 0),
                "last_tested": data.get("last_tested"),
                "next_review_date": review_date,
                "overdue_days": (
                    datetime.now(timezone.utc).date()
                    - datetime.fromisoformat(review_date).date()
                ).days,
            })
    due.sort(key=lambda x: x["overdue_days"], reverse=True)
    return due
