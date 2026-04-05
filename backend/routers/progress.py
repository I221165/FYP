import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from auth import get_current_user
from services import (
    progress_service,
    gamification_service,
    ai_insights_service,
    concept_graph_service,
    learner_profile_service,
)
from services.spaced_repetition import get_due_reviews

router = APIRouter()


@router.get("/stats/{username}")
def get_stats(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return progress_service.get_user_stats(username)


@router.get("/topics/{username}")
def get_topics(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return {"topics": progress_service.get_topic_mastery(username)}


@router.get("/activity/{username}")
def get_activity(
    username: str,
    limit: int = 20,
    current_user: str = Depends(get_current_user),
):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return {"activity": progress_service.get_recent_activity(username, limit)}


@router.get("/score-history/{username}")
def get_score_history(
    username: str,
    days: int = 30,
    current_user: str = Depends(get_current_user),
):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return {"scores": progress_service.get_score_history(username, days)}


@router.get("/quiz-history/{username}")
def get_quiz_history(
    username: str,
    limit: int = 20,
    current_user: str = Depends(get_current_user),
):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return {"quizzes": progress_service.get_quiz_history(username, limit)}


@router.get("/due-reviews/{username}")
def due_reviews(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return {"due_reviews": get_due_reviews(username)}


@router.get("/insights/{username}")
def get_insights(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    stats = progress_service.get_user_stats(username)
    topics = progress_service.get_topic_mastery(username)
    return ai_insights_service.generate_insights(username, stats, topics)


@router.get("/topic-graph/{username}")
def get_topic_graph(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return concept_graph_service.get_topic_graph(username)


@router.post("/topic-graph/{username}/refresh")
def refresh_topic_graph(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return concept_graph_service.update_topic_graph(username)


@router.get("/badges/{username}")
def get_badges(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    stats = progress_service.get_user_stats(username)
    badges = gamification_service.evaluate_badges(username, stats)
    return {"badges": badges}


@router.get("/profile/{username}")
def get_learner_profile(username: str, current_user: str = Depends(get_current_user)):
    if current_user != username:
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return learner_profile_service.get_profile(username)
