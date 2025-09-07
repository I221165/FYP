import os
from faster_whisper import WhisperModel
import tempfile
import io

class FasterTranscriber:
    def __init__(self, model_size="large-v3", device="cpu"):
        """
        Initialize Faster-Whisper model
        
        Args:
            model_size: "tiny", "base", "small", "medium", "large", "large-v2", "large-v3"
            device: "cpu" or "cuda" (if GPU available)
        """
        self.model = WhisperModel(model_size, device=device)
    
    @staticmethod
    def transcribe_audio_bytes(audio_bytes: bytes, filename: str = "audio.webm") -> str:
        """
        Transcribe audio bytes using Faster-Whisper
        
        Args:
            audio_bytes: Raw audio data
            filename: Audio file name
            
        Returns:
            Transcribed text
        """
        # Create temporary file
        with tempfile.NamedTemporaryFile(suffix=os.path.splitext(filename)[1], delete=False) as temp_file:
            temp_file.write(audio_bytes)
            temp_file_path = temp_file.name
        
        try:
            # Initialize model (you might want to make this a class instance)
            model = WhisperModel("large-v3", device="cpu")
            
            # Transcribe
            segments, info = model.transcribe(temp_file_path, language=None)  # Auto-detect language
            
            # Combine all segments
            text = " ".join([segment.text for segment in segments])
            
            return text.strip()
            
        finally:
            # Clean up temporary file
            os.unlink(temp_file_path)

# Alternative: Class-based approach for better performance
class FasterTranscriberInstance:
    def __init__(self, model_size="large-v3", device="cpu"):
        self.model = WhisperModel(model_size, device=device)
    
    def transcribe_audio_bytes(self, audio_bytes: bytes, filename: str = "audio.webm") -> str:
        """Transcribe audio bytes using pre-loaded model"""
        with tempfile.NamedTemporaryFile(suffix=os.path.splitext(filename)[1], delete=False) as temp_file:
            temp_file.write(audio_bytes)
            temp_file_path = temp_file.name
        
        try:
            segments, info = self.model.transcribe(temp_file_path, language=None)
            text = " ".join([segment.text for segment in segments])
            return text.strip()
        finally:
            os.unlink(temp_file_path)

# Usage example:
# transcriber = FasterTranscriberInstance()
# text = transcriber.transcribe_audio_bytes(audio_bytes, "recording.webm")


