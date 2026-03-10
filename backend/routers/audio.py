import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import JSONResponse
from auth import get_current_user
from transcriber import Transcriber
from tts_service import text_to_speech

router = APIRouter()

@router.options('/transcribe')
async def transcribe_options():
    return JSONResponse(content={}, status_code=200)

@router.post('/transcribe')
async def transcribe_audio(
    file: UploadFile = File(...),
    language: str = Form(None),  # Optional: 'ur' for Urdu, 'en' for English, None for auto-detect
    current_user: str = Depends(get_current_user)
):
    try:
        audio_bytes = await file.read()
        if not audio_bytes:
            raise HTTPException(status_code=400, detail='Empty audio file')
        
        # Check if audio file is too small (likely just noise)
        if len(audio_bytes) < 1000:
            return {'text': '', 'error': 'Audio too short or empty', 'success': False}
        
        # Map language parameter to language hint
        language_hint = None
        if language == 'ur':
            language_hint = 'ur'  # Urdu
        elif language == 'en':
            language_hint = 'en'  # English
        # If None, auto-detect (default behavior)
        
        # Enhanced transcription with noise filtering
        text = Transcriber.transcribe_audio_bytes(
            audio_bytes,
            filename=file.filename or 'audio.webm',
            mime_type=file.content_type or 'audio/webm',
            language_hint=language_hint,  # Use specified language or auto-detect
            temperature=0.0      # More consistent results
        )
        
        if not text:
            return {'text': '', 'error': 'No speech detected or transcription failed', 'success': False}
        
        return {'text': text, 'success': True}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Failed to transcribe audio: {str(e)}')

@router.post('/text-to-speech')
async def generate_speech(request: Request, current_user: str = Depends(get_current_user)):
    """Convert text to speech audio"""
    try:
        data = await request.json()
        text = data.get('text', '').strip()
        language = data.get('language')  # Optional: 'ur', 'en', or None for auto-detect
        
        if not text:
            raise HTTPException(status_code=400, detail='Text is required')
        
        # Generate speech
        result = text_to_speech(text, language)
        
        return {
            'success': True,
            'audio_base64': result['audio_base64'],
            'sample_rate': result['sample_rate'],
            'language': result['language'],
            'format': result['format'],
            'audio_url': f"data:audio/wav;base64,{result['audio_base64']}"  # For direct use in HTML
        }
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Failed to generate speech: {str(e)}')
