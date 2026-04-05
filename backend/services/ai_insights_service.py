"""
AI Insights Service
-------------------
Calls Groq LLM with the user's progress data to generate personalised
study recommendations, weak-area alerts, and encouragement.
Results are cached in MongoDB for 24 hours.
"""
import sys
import os
import json
import requests
from datetime import datetime, timezone, timedelta

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from config import Config
from database import db_manager

CACHE_TTL_HOURS = 24


def _insights_cache_col():
    return db_manager.db["insights_cache"]


def _to_utc_aware(dt: datetime) -> datetime:
    """Normalize datetime to timezone-aware UTC for safe arithmetic."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _call_groq(system_prompt: str, user_prompt: str) -> str:
    resp = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        json={
            "model": "llama-3.3-70b-versatile",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.5,
        },
        headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"]


def generate_insights(username: str, stats: dict, topics: list) -> dict:
    """
    Generate AI study insights.  Returns cached version if fresh enough.
    """
    cache_col = _insights_cache_col()
    cached = cache_col.find_one({"username": username})
    if cached:
        expires = cached.get("generated_at", datetime.min.replace(tzinfo=timezone.utc))
        if isinstance(expires, datetime):
            expires = _to_utc_aware(expires)
            if datetime.now(timezone.utc) - expires < timedelta(hours=CACHE_TTL_HOURS):
                cached.pop("_id", None)
                if hasattr(cached.get("generated_at"), "isoformat"):
                    cached["generated_at"] = cached["generated_at"].isoformat()
                return cached

    topic_summary = ""
    if topics:
        lines = []
        for t in topics[:15]:
            lines.append(
                f"- {t['topic']}: mastery {t['mastery_level']}%, "
                f"{t['attempts']} attempts, last tested {t.get('last_tested', 'never')}"
            )
        topic_summary = "\n".join(lines)
    else:
        topic_summary = "No topics studied yet."

    system_prompt = (
        "You are a supportive and insightful academic tutor AI. "
        "Analyse the student's learning data and return a JSON object with:\n"
        '  "weak_areas": [top 3 topics needing improvement with brief advice],\n'
        '  "strong_areas": [top 2 topics the student excels at],\n'
        '  "recommendations": [3 actionable study suggestions],\n'
        '  "encouragement": "a short motivational message based on their streak and progress",\n'
        '  "weekly_summary": "a 2-3 sentence summary of their learning week"\n\n'
        "Return ONLY valid JSON."
    )

    user_prompt = (
        f"Student: {username}\n"
        f"Quizzes completed: {stats.get('quizzes_completed', 0)}\n"
        f"Average score: {stats.get('average_score', 0)}%\n"
        f"Documents uploaded: {stats.get('documents_uploaded', 0)}\n"
        f"Current streak: {stats.get('streak_days', 0)} days\n"
        f"Total study time: {stats.get('total_time_spent_hours', 0)} hours\n"
        f"XP: {stats.get('xp', {}).get('total', 0)} (Level {stats.get('xp', {}).get('level', 1)})\n\n"
        f"Topic mastery:\n{topic_summary}"
    )

    try:
        raw = _call_groq(system_prompt, user_prompt)
        start = raw.find("{")
        end = raw.rfind("}")
        if start == -1 or end == -1:
            raise ValueError("No JSON")
        insights = json.loads(raw[start : end + 1])
    except Exception:
        insights = {
            "weak_areas": [],
            "strong_areas": [],
            "recommendations": ["Complete more quizzes to get personalised insights."],
            "encouragement": "Keep going! Every quiz makes you stronger.",
            "weekly_summary": "Not enough data yet for a weekly summary.",
        }

    doc = {
        "username": username,
        "generated_at": datetime.now(timezone.utc),
        **insights,
    }
    cache_col.update_one(
        {"username": username},
        {"$set": doc},
        upsert=True,
    )

    doc.pop("_id", None)
    doc["generated_at"] = doc["generated_at"].isoformat()
    return doc
