import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from datetime import datetime

from auth import get_current_user
from services import generation_service, session_service
from tts_service import text_to_speech
from services.retrieval_service import is_urdu_dominant

router = APIRouter()


# ──────────────────────────────── helpers ────────────────────────────────────

def _maybe_add_audio(result: dict, include_audio: bool) -> None:
    """Optionally generate TTS audio for the answer and attach it to *result*."""
    if not include_audio or not result.get('answer'):
        return
    try:
        language = 'ur' if is_urdu_dominant(result['answer']) else 'en'
        tts = text_to_speech(result['answer'], language)
        result['audio'] = {
            'audio_base64': tts['audio_base64'],
            'audio_url': f"data:audio/wav;base64,{tts['audio_base64']}",
            'sample_rate': tts['sample_rate'],
            'language': tts['language'],
            'format': tts['format'],
        }
    except Exception as exc:
        print(f"[chat router] TTS generation failed: {exc}")
        result['audio'] = None


# ──────────────────────────────── legacy query ───────────────────────────────

@router.options('/query')
async def query_options():
    return JSONResponse(content={}, status_code=200)


@router.post('/query')
async def query_pdf(request: Request, current_user: str = Depends(get_current_user)):
    """Legacy single-turn query (no session context)."""
    data = None
    try:
        data = await request.json()
    except Exception:
        pass
    if not data:
        raise HTTPException(status_code=400, detail='Question and username required')

    username      = (data.get('username') or '').strip()
    question      = data.get('question') or ''
    include_audio = data.get('include_audio', False)

    if not username or not question:
        raise HTTPException(status_code=400, detail='Question and username required')
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    try:
        result = generation_service.generate_answer(username, question)
        _maybe_add_audio(result, include_audio)
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Failed to query PDF: {str(exc)}')


# ──────────────────────────────── session CRUD ───────────────────────────────

@router.post('/chat-sessions')
def create_chat_session(request_data: dict, current_user: str = Depends(get_current_user)):
    """Create a new named chat session."""
    session_name = request_data.get('session_name', 'New Chat')
    session = session_service.create_session(current_user, session_name)
    if session:
        return {
            'session_id':    session['session_id'],
            'session_name':  session['session_name'],
            'created_at':    session['created_at'].isoformat(),
            'message_count': 0,
        }
    raise HTTPException(status_code=500, detail='Failed to create chat session')


@router.get('/chat-sessions')
def get_chat_sessions(current_user: str = Depends(get_current_user)):
    """List all sessions for the current user."""
    sessions = session_service.get_user_sessions(current_user)
    return {'sessions': sessions}


@router.get('/chat-sessions/{session_id}')
def get_chat_session(session_id: str, current_user: str = Depends(get_current_user)):
    """Return a session's full details including its messages."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    return {
        'session_id':    session['session_id'],
        'session_name':  session['session_name'],
        'created_at':    session['created_at'].isoformat(),
        'updated_at':    session['updated_at'].isoformat(),
        'message_count': session.get('message_count', 0),
        'messages': [
            {
                'question':  msg['question'],
                'answer':    msg['answer'],
                'timestamp': msg['timestamp'].isoformat(),
            }
            for msg in session.get('messages', [])
        ],
    }


@router.put('/chat-sessions/{session_id}')
def update_chat_session(
    session_id: str,
    request_data: dict,
    current_user: str = Depends(get_current_user),
):
    """Rename a chat session."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    new_name = request_data.get('session_name')
    if not new_name:
        raise HTTPException(status_code=400, detail='Session name is required')

    if session_service.rename_session(session_id, new_name):
        return {'message': 'Chat session updated successfully'}
    raise HTTPException(status_code=500, detail='Failed to update chat session')


@router.delete('/chat-sessions/{session_id}')
def delete_chat_session(session_id: str, current_user: str = Depends(get_current_user)):
    """Delete a chat session."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    if session_service.delete_session(session_id):
        return {'message': 'Chat session deleted successfully'}
    raise HTTPException(status_code=500, detail='Failed to delete chat session')


# ──────────────────────────────── session messages ───────────────────────────

@router.post('/chat-sessions/{session_id}/messages')
async def send_message_to_session(
    session_id: str,
    request: Request,
    current_user: str = Depends(get_current_user),
):
    """Send a message within a specific session (session context is used)."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    data          = await request.json()
    question      = (data.get('message') or data.get('question', '')).strip()
    include_audio = data.get('include_audio', False)

    if not question:
        raise HTTPException(status_code=400, detail='Message is required')

    try:
        result = generation_service.generate_answer(current_user, question, session_id=session_id)
        _maybe_add_audio(result, include_audio)

        # Persist the message to the session
        session_service.add_message(session_id, question, result['answer'])

        response_data = {
            'question':       question,
            'answer':         result['answer'],
            'metadata':       result.get('metadata'),
            'audio':          result.get('audio'),
            'relevance_score': result.get('relevance_score'),
            'timestamp':      datetime.now().isoformat(),
        }

        for key in ['source_origin', 'used_private_docs', 'used_global_corpus', 
                   'not_found_in_user_docs', 'supporting_chunk_ids', 
                   'active_source_name', 'confidence']:
            if key in result:
                response_data[key] = result[key]

        return response_data
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Failed to process message: {str(exc)}')


@router.get('/chat-sessions/{session_id}/messages')
def get_session_messages(
    session_id: str,
    limit: int = None,
    current_user: str = Depends(get_current_user),
):
    """Return the messages for a session (optionally limited)."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    messages = session_service.get_messages(session_id, limit)
    return {
        'messages': [
            {
                'question':  msg['question'],
                'answer':    msg['answer'],
                'timestamp': msg['timestamp'].isoformat(),
            }
            for msg in messages
        ]
    }
