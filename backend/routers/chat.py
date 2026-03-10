import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from auth import get_current_user
from chatbot import ChatbotProcessor
from database import db_manager
from tts_service import text_to_speech
from datetime import datetime

router = APIRouter()

@router.options('/query')
async def query_options():
    return JSONResponse(content={}, status_code=200)

@router.post('/query')
async def query_pdf(request: Request, current_user: str = Depends(get_current_user)):
    data = None
    try:
        data = await request.json()
    except Exception:
        pass
    if not data:
        raise HTTPException(status_code=400, detail='Question and username required')
    username = (data.get('username') or '').strip()
    question = data.get('question') or ''
    include_audio = data.get('include_audio', False)  # Optional: generate TTS audio for response
    if not username or not question:
        raise HTTPException(status_code=400, detail='Question and username required')
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    try:
        result = ChatbotProcessor.query_pdf(username, question)
        
        # Optionally generate TTS audio for the answer
        if include_audio and result.get('answer'):
            try:
                # Detect language from answer
                is_urdu = ChatbotProcessor._is_urdu_dominant(result['answer'])
                language = 'ur' if is_urdu else 'en'
                
                # Generate audio
                tts_result = text_to_speech(result['answer'], language)
                result['audio'] = {
                    'audio_base64': tts_result['audio_base64'],
                    'audio_url': f"data:audio/wav;base64,{tts_result['audio_base64']}",
                    'sample_rate': tts_result['sample_rate'],
                    'language': tts_result['language'],
                    'format': tts_result['format']
                }
            except Exception as e:
                # If TTS fails, continue without audio
                print(f"TTS generation failed: {e}")
                result['audio'] = None
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Failed to query PDF: {str(e)}')

@router.post('/chat-sessions')
def create_chat_session(
    request_data: dict,
    current_user: str = Depends(get_current_user)
):
    """Create a new chat session"""
    session_name = request_data.get('session_name', 'New Chat')
    session = db_manager.create_chat_session(current_user, session_name)
    if session:
        return {
            'session_id': session['session_id'],
            'session_name': session['session_name'],
            'created_at': session['created_at'].isoformat(),
            'message_count': 0
        }
    raise HTTPException(status_code=500, detail='Failed to create chat session')

@router.get('/chat-sessions')
def get_chat_sessions(current_user: str = Depends(get_current_user)):
    """Get all chat sessions for the current user"""
    sessions = db_manager.get_user_chat_sessions(current_user)
    return {'sessions': sessions}

@router.get('/chat-sessions/{session_id}')
def get_chat_session(
    session_id: str,
    current_user: str = Depends(get_current_user)
):
    """Get a specific chat session"""
    session = db_manager.get_chat_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    return {
        'session_id': session['session_id'],
        'session_name': session['session_name'],
        'created_at': session['created_at'].isoformat(),
        'updated_at': session['updated_at'].isoformat(),
        'message_count': session.get('message_count', 0),
        'messages': [
            {
                'question': msg['question'],
                'answer': msg['answer'],
                'timestamp': msg['timestamp'].isoformat()
            }
            for msg in session.get('messages', [])
        ]
    }

@router.put('/chat-sessions/{session_id}')
def update_chat_session(
    session_id: str,
    request_data: dict,
    current_user: str = Depends(get_current_user)
):
    """Update chat session name"""
    session = db_manager.get_chat_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    
    new_name = request_data.get('session_name')
    if not new_name:
        raise HTTPException(status_code=400, detail='Session name is required')
    
    success = db_manager.update_chat_session_name(session_id, new_name)
    if success:
        return {'message': 'Chat session updated successfully'}
    raise HTTPException(status_code=500, detail='Failed to update chat session')

@router.delete('/chat-sessions/{session_id}')
def delete_chat_session(
    session_id: str,
    current_user: str = Depends(get_current_user)
):
    """Delete a chat session"""
    session = db_manager.get_chat_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    
    success = db_manager.delete_chat_session(session_id)
    if success:
        return {'message': 'Chat session deleted successfully'}
    raise HTTPException(status_code=500, detail='Failed to delete chat session')

@router.post('/chat-sessions/{session_id}/messages')
async def send_message_to_session(
    session_id: str,
    request: Request,
    current_user: str = Depends(get_current_user)
):
    """Send a message to a specific chat session"""
    session = db_manager.get_chat_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    
    data = await request.json()
    question = data.get('message') or data.get('question', '').strip()
    include_audio = data.get('include_audio', False)  # Optional: generate TTS audio
    if not question:
        raise HTTPException(status_code=400, detail='Message is required')
    
    try:
        # Process the question using chatbot with session context
        result = ChatbotProcessor.query_pdf_with_session(current_user, question, session_id)
        
        # Optionally generate TTS audio for the answer
        if include_audio and result.get('answer'):
            try:
                # Detect language from answer
                is_urdu = ChatbotProcessor._is_urdu_dominant(result['answer'])
                language = 'ur' if is_urdu else 'en'
                
                # Generate audio
                tts_result = text_to_speech(result['answer'], language)
                result['audio'] = {
                    'audio_base64': tts_result['audio_base64'],
                    'audio_url': f"data:audio/wav;base64,{tts_result['audio_base64']}",
                    'sample_rate': tts_result['sample_rate'],
                    'language': tts_result['language'],
                    'format': tts_result['format']
                }
            except Exception as e:
                # If TTS fails, continue without audio
                print(f"TTS generation failed: {e}")
                result['audio'] = None
        
        # Add message to session
        db_manager.add_message_to_session(session_id, question, result['answer'])
        
        return {
            'question': question,
            'answer': result['answer'],
            'metadata': result.get('metadata'),
            'audio': result.get('audio'),  # Include audio if generated
            'relevance_score': result.get('relevance_score'),
            'timestamp': datetime.now().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Failed to process message: {str(e)}')

@router.get('/chat-sessions/{session_id}/messages')
def get_session_messages(
    session_id: str,
    limit: int = None,
    current_user: str = Depends(get_current_user)
):
    """Get messages from a chat session"""
    session = db_manager.get_chat_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    
    messages = db_manager.get_session_messages(session_id, limit)
    formatted_messages = [
        {
            'question': msg['question'],
            'answer': msg['answer'],
            'timestamp': msg['timestamp'].isoformat()
        }
        for msg in messages
    ]
    return {'messages': formatted_messages}
