"""
Concept Graph Service
---------------------
Extracts prerequisite relationships between topics using Groq and
stores them as an adjacency list.  Provides the graph data for
frontend visualisation.
"""
import sys
import os
import json
import requests
from datetime import datetime, timezone

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from config import Config
from database import db_manager


def _progress_col():
    return db_manager.db["user_progress"]


def _call_groq(system_prompt: str, user_prompt: str) -> str:
    resp = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        json={
            "model": "llama-3.3-70b-versatile",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.2,
        },
        headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"]


def extract_dependencies(topics: list) -> list:
    """
    Given a list of topic name strings, call Groq to extract prerequisite
    relationships.  Returns a list of edges: [{source, target}].
    """
    if len(topics) < 2:
        return []

    system_prompt = (
        "You are an academic curriculum designer. Given these topic names, "
        "identify prerequisite relationships: which topic should be studied BEFORE "
        "another.  Return ONLY a JSON array of objects with keys "
        '"source" (prerequisite) and "target" (dependent topic). '
        "Only include strong, clear prerequisite relationships. "
        'Example: [{"source": "Linear Algebra", "target": "Neural Networks"}]\n'
        "Return ONLY the JSON array."
    )

    user_prompt = "Topics:\n" + "\n".join(f"- {t}" for t in topics)

    try:
        raw = _call_groq(system_prompt, user_prompt)
        start = raw.find("[")
        end = raw.rfind("]")
        if start == -1 or end == -1:
            return []
        edges = json.loads(raw[start : end + 1])
        valid = []
        for e in edges:
            if isinstance(e, dict) and "source" in e and "target" in e:
                if e["source"] in topics and e["target"] in topics:
                    valid.append({"source": e["source"], "target": e["target"]})
        return valid
    except Exception:
        return []


def update_topic_graph(username: str):
    """
    Re-compute the concept dependency graph for a user based on their
    studied topics and persist it in user_progress.
    """
    doc = _progress_col().find_one({"username": username})
    if not doc:
        return {"nodes": [], "edges": []}

    topic_names = list((doc.get("topics") or {}).keys())
    if len(topic_names) < 2:
        graph = {"nodes": topic_names, "edges": []}
        _progress_col().update_one(
            {"username": username},
            {"$set": {"topic_graph": graph}},
        )
        return graph

    edges = extract_dependencies(topic_names)
    graph = {"nodes": topic_names, "edges": edges}

    _progress_col().update_one(
        {"username": username},
        {"$set": {"topic_graph": graph, "topic_graph_updated_at": datetime.now(timezone.utc).isoformat()}},
    )
    return graph


def get_topic_graph(username: str) -> dict:
    """Return the stored concept dependency graph, enriched with mastery data."""
    doc = _progress_col().find_one({"username": username})
    if not doc:
        return {"nodes": [], "edges": []}

    stored = doc.get("topic_graph")
    topics = doc.get("topics", {})

    if not stored or not stored.get("nodes"):
        topic_names = list(topics.keys())
        if len(topic_names) < 2:
            return {"nodes": [{"id": n, "mastery": topics.get(n, {}).get("mastery_level", 0)} for n in topic_names], "edges": []}
        stored = update_topic_graph(username)

    nodes = []
    for name in stored.get("nodes", []):
        t_data = topics.get(name, {})
        nodes.append({
            "id": name,
            "mastery": t_data.get("mastery_level", 0),
            "attempts": t_data.get("attempts", 0),
        })

    return {"nodes": nodes, "edges": stored.get("edges", [])}
