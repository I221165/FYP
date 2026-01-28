import io
import base64
import scipy.io.wavfile as wav
import numpy as np
import hashlib
from typing import Optional, Dict
from .tts_engine import BilingualTTSEngine
from .chatbot import ChatbotProcessor

# Initialize TTS engine (singleton pattern)
_tts_engine: Optional[BilingualTTSEngine] = None

# TTS Audio Cache: stores generated audio to avoid regeneration
# Key: hash(text + language), Value: cached audio result
_tts_cache: Dict[str, dict] = {}
MAX_CACHE_SIZE = 100  # Maximum number of cached audio files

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
        # Use existing chatbot language detection
        is_urdu = ChatbotProcessor._is_urdu_dominant(text)
        language = 'ur' if is_urdu else 'en'
    
    if language not in ['ur', 'en']:
        raise ValueError("Language must be 'ur' or 'en'")
    
    # Check cache first
    cache_key = _get_cache_key(text, language)
    if cache_key in _tts_cache:
        print(f"🎵 Using cached audio for: {text[:50]}...")
        return _tts_cache[cache_key]
    
    # Cache miss - generate new audio
    print(f"🎙️ Generating new audio for: {text[:50]}...")
    
    # Get TTS engine and synthesize
    engine = get_tts_engine()
    sample_rate, waveform = engine.synthesize(text, language)
    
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

