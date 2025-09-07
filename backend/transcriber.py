import requests
import re
from .config import Config


class Transcriber:
    @staticmethod
    def clean_transcription(text: str) -> str:
        """Clean and filter transcription to remove noise and unwanted content"""
        if not text:
            return ""
        
        # Remove common filler words and noise
        filler_words = [
            # English fillers
            "um", "uh", "ah", "er", "hmm", "like", "you know", "actually", "basically",
            "literally", "sort of", "kind of", "I mean", "well", "so", "right",
            # Urdu fillers (transliterated)
            "umm", "uhh", "aap", "toh", "yaani", "matlab", "bas", "phir", "aur"
        ]
        
        # Remove repeated words (stuttering)
        words = text.split()
        cleaned_words = []
        prev_word = ""
        
        for word in words:
            word_lower = word.lower().strip(".,!?;:")
            
            # Skip if it's a filler word
            if word_lower in filler_words:
                continue
                
            # Skip if it's the same word repeated
            if word_lower == prev_word.lower():
                continue
                
            # Skip very short words that are likely noise (except important ones)
            if len(word_lower) < 2 and word_lower not in ["a", "i", "o", "is", "an"]:
                continue
                
            cleaned_words.append(word)
            prev_word = word
        
        # Join and clean up
        cleaned_text = " ".join(cleaned_words)
        
        # Remove extra spaces and punctuation
        cleaned_text = re.sub(r'\s+', ' ', cleaned_text)
        cleaned_text = re.sub(r'[^\w\s.,!?]', '', cleaned_text)
        
        return cleaned_text.strip()
    
    @staticmethod
    def is_valid_transcription(text: str) -> bool:
        """Check if transcription is valid and meaningful"""
        if not text or len(text.strip()) < 2:
            return False
            
        # Check if it's mostly punctuation or numbers
        if len(re.sub(r'[^\w\s]', '', text)) < 2:
            return False
            
        # Check if it has reasonable word count
        words = text.split()
        if len(words) < 1:
            return False
            
        return True
    
    @staticmethod
    def transcribe_audio_bytes(audio_bytes: bytes, filename: str = "audio.webm", mime_type: str = "audio/webm", 
                              language_hint: str = None, temperature: float = 0.0) -> str:
        """Send raw audio bytes to Groq Whisper and return cleaned transcribed text."""
        
        # Check if audio is too small (likely empty or just noise)
        if len(audio_bytes) < 1000:  # Less than 1KB
            return ""
        
        url = "https://api.groq.com/openai/v1/audio/transcriptions"
        files = {
            "file": (filename, audio_bytes, mime_type),
        }
        
        # Enhanced parameters for better transcription
        data = {
            "model": "whisper-large-v3-turbo",
            "temperature": temperature,  # Lower = more consistent, Higher = more creative
            "language": language_hint,  # Optional language hint
            "response_format": "json",
        }
        
        # Remove None values
        data = {k: v for k, v in data.items() if v is not None}
        
        headers = {
            "Authorization": f"Bearer {Config.GROQ_API_KEY}",
        }
        
        try:
            resp = requests.post(url, headers=headers, files=files, data=data, timeout=60)
            resp.raise_for_status()
            
            # Parse response
            payload = resp.json()
            
            # Extract text
            raw_text = ""
            if isinstance(payload, dict) and payload.get("text"):
                raw_text = payload["text"].strip()
            else:
                # Fallback for different response formats
                try:
                    raw_text = (payload.get("results") or [{}])[0].get("text", "").strip()
                except Exception:
                    return ""
            
            # Clean and validate transcription
            cleaned_text = Transcriber.clean_transcription(raw_text)
            
            # Return only if valid
            if Transcriber.is_valid_transcription(cleaned_text):
                return cleaned_text
            else:
                return ""
                
        except requests.exceptions.Timeout:
            return ""
        except requests.exceptions.RequestException as e:
            print(f"Transcription error: {e}")
            return ""
        except Exception as e:
            print(f"Unexpected transcription error: {e}")
            return ""



