"""
Gamification Service
--------------------
XP rewards, level calculation, badge evaluation, and streak management.
"""
import sys
import os
from datetime import datetime, timezone

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from database import db_manager

XP_PER_LEVEL = 500

XP_REWARDS = {
    "quiz_completed": 50,
    "perfect_quiz": 100,
    "pdf_uploaded": 20,
    "chat_question": 10,
    "daily_login": 15,
}

BADGE_DEFINITIONS = [
    {
        "id": "first_steps",
        "name": "First Steps",
        "description": "Complete your first quiz",
        "check": lambda stats, progress: stats.get("quizzes_completed", 0) >= 1,
    },
    {
        "id": "scholar",
        "name": "Scholar",
        "description": "Upload 10 documents",
        "check": lambda stats, progress: stats.get("documents_uploaded", 0) >= 10,
    },
    {
        "id": "on_fire",
        "name": "On Fire",
        "description": "Achieve a 7-day streak",
        "check": lambda stats, progress: progress.get("streak", {}).get("current", 0) >= 7,
    },
    {
        "id": "perfectionist",
        "name": "Perfectionist",
        "description": "Score 100% on a quiz",
        "check": lambda stats, progress: _has_perfect_quiz(progress["username"]),
    },
    {
        "id": "topic_master",
        "name": "Topic Master",
        "description": "Reach 90% mastery on any topic",
        "check": lambda stats, progress: any(
            t.get("mastery_level", 0) >= 90 for t in progress.get("topics", {}).values()
        ),
    },
    {
        "id": "polyglot",
        "name": "Polyglot",
        "description": "Take quizzes in both English and Urdu",
        "check": lambda stats, progress: _has_both_languages(progress["username"]),
    },
    {
        "id": "five_quizzes",
        "name": "Quiz Enthusiast",
        "description": "Complete 5 quizzes",
        "check": lambda stats, progress: stats.get("quizzes_completed", 0) >= 5,
    },
    {
        "id": "ten_quizzes",
        "name": "Quiz Veteran",
        "description": "Complete 10 quizzes",
        "check": lambda stats, progress: stats.get("quizzes_completed", 0) >= 10,
    },
    {
        "id": "streak_30",
        "name": "Unstoppable",
        "description": "Achieve a 30-day streak",
        "check": lambda stats, progress: progress.get("streak", {}).get("longest", 0) >= 30,
    },
    {
        "id": "bookworm",
        "name": "Bookworm",
        "description": "Upload 25 documents",
        "check": lambda stats, progress: stats.get("documents_uploaded", 0) >= 25,
    },
]


def _has_perfect_quiz(username: str) -> bool:
    return db_manager.db["quiz_results"].count_documents(
        {"username": username, "percentage": {"$gte": 100}}
    ) > 0


def _has_both_languages(username: str) -> bool:
    langs = db_manager.db["quiz_results"].distinct("language", {"username": username})
    return "en" in langs and "ur" in langs


def _progress_col():
    return db_manager.db["user_progress"]


def award_xp(username: str, action: str, bonus: int = 0) -> dict:
    """
    Award XP for an action.  Returns the updated xp dict {total, level}.
    """
    col = _progress_col()
    base = XP_REWARDS.get(action, 0)
    amount = base + bonus

    if amount <= 0:
        doc = col.find_one({"username": username})
        return (doc or {}).get("xp", {"total": 0, "level": 1})

    col.update_one(
        {"username": username},
        {"$inc": {"xp.total": amount}},
    )
    doc = col.find_one({"username": username})
    xp = doc.get("xp", {"total": 0, "level": 1})
    new_level = max(1, (xp["total"] // XP_PER_LEVEL) + 1)
    if new_level != xp.get("level"):
        col.update_one({"username": username}, {"$set": {"xp.level": new_level}})
        xp["level"] = new_level

    return xp


def evaluate_badges(username: str, stats: dict) -> list:
    """
    Check all badge conditions and award any newly earned badges.
    Returns the full list of earned badges.
    """
    col = _progress_col()
    doc = col.find_one({"username": username})
    if not doc:
        return []

    doc["username"] = username
    existing_ids = {b["id"] for b in doc.get("badges", [])}
    newly_earned = []

    for badge_def in BADGE_DEFINITIONS:
        if badge_def["id"] in existing_ids:
            continue
        try:
            if badge_def["check"](stats, doc):
                badge = {
                    "id": badge_def["id"],
                    "name": badge_def["name"],
                    "description": badge_def["description"],
                    "earned_at": datetime.now(timezone.utc).isoformat(),
                }
                newly_earned.append(badge)
        except Exception:
            continue

    if newly_earned:
        col.update_one(
            {"username": username},
            {"$push": {"badges": {"$each": newly_earned}}},
        )

    return (doc.get("badges", []) or []) + newly_earned


def process_quiz_rewards(username: str, percentage: float, stats: dict) -> dict:
    """
    One-stop call after a quiz is graded: awards XP, checks for perfect
    score bonus, updates streak, evaluates badges.  Returns a summary.
    """
    from services.progress_service import update_streak

    bonus = XP_REWARDS["perfect_quiz"] if percentage >= 100 else 0
    xp = award_xp(username, "quiz_completed", bonus=bonus)
    streak = update_streak(username)
    badges = evaluate_badges(username, stats)

    return {
        "xp": xp,
        "streak": streak,
        "badges": badges,
        "xp_earned": XP_REWARDS["quiz_completed"] + bonus,
    }
