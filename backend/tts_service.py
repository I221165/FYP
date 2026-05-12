import io
import base64
import scipy.io.wavfile as wav
import numpy as np
import hashlib
import re
from typing import Optional, Dict, Tuple
from tts_engine import BilingualTTSEngine
from chatbot import ChatbotProcessor

# Initialize TTS engine (singleton pattern)
_tts_engine: Optional[BilingualTTSEngine] = None

# TTS Audio Cache: stores generated audio to avoid regeneration
# Key: hash(text + language), Value: cached audio result
_tts_cache: Dict[str, dict] = {}
MAX_CACHE_SIZE = 100  # Maximum number of cached audio files
_URDU_CHAR_RE = re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]')

def get_tts_engine() -> BilingualTTSEngine:
    """Get or initialize TTS engine singleton"""
    global _tts_engine
    if _tts_engine is None:
        print("🎙️ Initializing TTS Engine...")
        _tts_engine = BilingualTTSEngine(device="cpu")
    return _tts_engine

def _get_cache_key(text: str, language: str) -> str:
    """Generate a cache key from text and language"""
    # Normalize text (strip whitespace, lowercase for consistency)
    normalized_text = text.strip().lower()
    cache_string = f"{normalized_text}|{language}"
    return hashlib.md5(cache_string.encode('utf-8')).hexdigest()

TTS_MAX_CHARS = 500  # hard limit for VITS model — keeps CPU time under ~10 s


def _truncate_for_tts(text: str, limit: int = TTS_MAX_CHARS) -> str:
    """Truncate *text* to roughly *limit* characters on a sentence boundary."""
    text = text.strip()
    if len(text) <= limit:
        return text
    # Try to cut at the last sentence-ending punctuation before the limit
    candidate = text[:limit]
    for sep in ('.', '۔', '؟', '?', '!', '।', '\n'):
        idx = candidate.rfind(sep)
        if idx > limit // 3:
            return candidate[: idx + 1].strip()
    # Fallback: cut at last space
    space = candidate.rfind(' ')
    if space > limit // 3:
        return candidate[:space].rstrip() + ' …'
    return candidate.rstrip() + ' …'


def _normalize_tts_text(text: str, language: str) -> Tuple[str, str]:
    """
    Clean markdown/noise that often breaks TTS models on mixed responses.
    """
    t = text.strip()
    # Remove markdown/code wrappers and URLs
    t = re.sub(r"```[\s\S]*?```", " ", t)
    t = re.sub(r"`([^`]*)`", r"\1", t)
    t = re.sub(r"https?://\S+", " ", t)
    t = re.sub(r"\[[^\]]*\]\([^)]+\)", " ", t)
    t = re.sub(r"[*#>|~_]", " ", t)
    # Remove most control symbols / emoji-like characters
    t = re.sub(r"[^\w\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF.,،؛:;!?؟()\-+/=%]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()

    # If caller requested Urdu but cleaned text has no Urdu letters, use English.
    if language == "ur" and not _URDU_CHAR_RE.search(t):
        return t, "en"
    return t, language


def text_to_speech(text: str, language: Optional[str] = None) -> dict:
    """
    Convert text to speech audio with caching.
    
    Args:
        text: Text to convert to speech
        language: 'ur' for Urdu, 'en' for English, or None for auto-detect
        
    Returns:
        dict with 'audio_base64', 'sample_rate', and 'language' keys
    """
    if not text or not text.strip():
        raise ValueError("Text cannot be empty")
    
    # Detect language if not provided
    if language is None:
        is_urdu = ChatbotProcessor._is_urdu_dominant(text)
        language = 'ur' if is_urdu else 'en'
    
    if language not in ['ur', 'en']:
        raise ValueError("Language must be 'ur' or 'en'")
    
    # Normalize + truncate to keep synthesis robust and fast
    normalized, language = _normalize_tts_text(text, language)
    tts_text = _truncate_for_tts(normalized)
    
    # Check cache first
    cache_key = _get_cache_key(tts_text, language)
    if cache_key in _tts_cache:
        print(f"Using cached audio for: {tts_text[:50]}...")
        return _tts_cache[cache_key]
    
    print(f"Generating audio ({len(tts_text)} chars, {language}): {tts_text[:60]}...")
    
    engine = get_tts_engine()
    try:
        sample_rate, waveform = engine.synthesize(tts_text, language)
    except Exception as exc:
        # Urdu model can fail on very mixed script/symbol-heavy chunks.
        if language == 'ur':
            print(f"[tts_service] Urdu synth failed; retrying with stricter cleanup: {exc}")
            strict = re.sub(
                r"[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFA-Za-z0-9\s.,،؛:;!?؟()\-+/=%]",
                " ",
                tts_text,
            )
            strict = re.sub(r"\s+", " ", strict).strip()
            if strict:
                try:
                    sample_rate, waveform = engine.synthesize(strict, 'ur')
                except Exception as ur_exc:
                    print(f"[tts_service] Urdu retry failed; falling back to English model: {ur_exc}")
                    sample_rate, waveform = engine.synthesize(strict, 'en')
                    language = 'en'
            else:
                raise
        else:
            raise
    
    # Convert to WAV format in memory
    wav_buffer = io.BytesIO()
    wav.write(wav_buffer, sample_rate, waveform)
    wav_buffer.seek(0)
    
    # Convert to base64 for JSON response
    audio_base64 = base64.b64encode(wav_buffer.read()).decode('utf-8')
    
    result = {
        'audio_base64': audio_base64,
        'sample_rate': int(sample_rate),
        'language': language,
        'format': 'wav'
    }
    
    # Store in cache (with size limit)
    if len(_tts_cache) >= MAX_CACHE_SIZE:
        # Remove oldest entry (simple FIFO - remove first key)
        oldest_key = next(iter(_tts_cache))
        del _tts_cache[oldest_key]
        print(f"🗑️ Cache full, removed oldest entry")
    
    _tts_cache[cache_key] = result
    print(f"✅ Cached audio (cache size: {len(_tts_cache)}/{MAX_CACHE_SIZE})")
    
    return result

def get_audio_url(text: str, language: Optional[str] = None) -> str:
    """
    Generate audio and return as data URL for direct use in HTML audio tag.
    
    Returns:
        Data URL string (e.g., "data:audio/wav;base64,...")
    """
    result = text_to_speech(text, language)
    return f"data:audio/wav;base64,{result['audio_base64']}"

