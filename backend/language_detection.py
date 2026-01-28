import re

# Arabic script range (covers Urdu in Arabic script)
_urdu_regex = re.compile(r"[\u0600-\u06FF]")

def detect_lang(text: str) -> str:
    """
    Very simple heuristic:
    - If there's any Arabic script, treat as Urdu ('ur')
    - Otherwise default to English ('en')
    """
    if _urdu_regex.search(text):
        return "ur"
    return "en"








