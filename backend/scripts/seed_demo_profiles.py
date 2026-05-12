"""
Seed demo users with distinct learner profiles for presentation/testing.

Usage:
    python scripts/seed_demo_profiles.py
    python scripts/seed_demo_profiles.py --password "Demo123!"
"""

import argparse
import os
import sys
from datetime import datetime, timezone

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from auth import register_user  # noqa: E402
from database import db_manager  # noqa: E402


DEMO_USERS = [
    {
        "username": "demo_beginner",
        "email": "demo_beginner@easylearn.local",
        "signals": {
            "avg_score": 38.0,
            "score_trend": -0.8,
            "avg_time_per_question": 58.0,
            "total_quizzes": 9,
            "correct_rate": 0.39,
        },
        "traits": {
            "knowledge_level": "beginner",
            "learning_pace": "slow",
            "needs_examples": True,
            "preferred_detail_level": "detailed",
            "quiz_difficulty": "easy",
        },
        "note": "Should produce step-by-step chat answers and easy quizzes.",
    },
    {
        "username": "demo_intermediate",
        "email": "demo_intermediate@easylearn.local",
        "signals": {
            "avg_score": 64.0,
            "score_trend": 0.7,
            "avg_time_per_question": 31.0,
            "total_quizzes": 14,
            "correct_rate": 0.65,
        },
        "traits": {
            "knowledge_level": "intermediate",
            "learning_pace": "moderate",
            "needs_examples": False,
            "preferred_detail_level": "moderate",
            "quiz_difficulty": "medium",
        },
        "note": "Should produce balanced chat answers and medium quizzes.",
    },
    {
        "username": "demo_advanced",
        "email": "demo_advanced@easylearn.local",
        "signals": {
            "avg_score": 89.0,
            "score_trend": 2.4,
            "avg_time_per_question": 14.0,
            "total_quizzes": 21,
            "correct_rate": 0.9,
        },
        "traits": {
            "knowledge_level": "advanced",
            "learning_pace": "fast",
            "needs_examples": False,
            "preferred_detail_level": "concise",
            "quiz_difficulty": "hard",
        },
        "note": "Should produce concise chat answers and hard quizzes.",
    },
    {
        "username": "demo_urdu",
        "email": "demo_urdu@easylearn.local",
        "signals": {
            "avg_score": 56.0,
            "score_trend": 1.1,
            "avg_time_per_question": 33.0,
            "total_quizzes": 12,
            "correct_rate": 0.58,
        },
        "traits": {
            "knowledge_level": "intermediate",
            "learning_pace": "moderate",
            "needs_examples": False,
            "preferred_detail_level": "moderate",
            "quiz_difficulty": "medium",
        },
        "note": "Use Urdu UI/questions to show bilingual + personalized behavior.",
    },
]


def ensure_user(username: str, email: str, password: str) -> None:
    ok, message = register_user(username, email, password)
    # Registration can fail for already-existing user/email; that's fine in reseeding.
    if ok:
        print(f"[created] {username}: {message}")
    else:
        print(f"[exists/skip] {username}: {message}")


def seed_profile(username: str, signals: dict, traits: dict) -> None:
    if not db_manager.use_mongodb:
        raise RuntimeError("MongoDB is not connected. Cannot seed learner profiles.")

    doc = {
        "username": username,
        "signals": signals,
        **traits,
        "updated_at": datetime.now(timezone.utc),
    }
    db_manager.db["learner_profiles"].update_one(
        {"username": username},
        {"$set": doc},
        upsert=True,
    )
    print(f"[profile] {username}: {traits}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed demo users and learner profiles.")
    parser.add_argument(
        "--password",
        default="Demo123!",
        help="Password to set for all demo users (default: Demo123!)",
    )
    args = parser.parse_args()

    print("Seeding demo users with profile variants...\n")
    for u in DEMO_USERS:
        ensure_user(u["username"], u["email"], args.password)
        seed_profile(u["username"], u["signals"], u["traits"])
        print(f"  note: {u['note']}\n")

    print("Done.")
    print(f"Demo password for all users: {args.password}")
    print("Users: " + ", ".join([u["username"] for u in DEMO_USERS]))


if __name__ == "__main__":
    main()
