from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import JSONResponse
from .auth import get_current_user, register_user, login_user, get_user_stats, update_user_stats, get_all_users
from .pdf_processor import PDFProcessor
from .chatbot import ChatbotProcessor
from .database import db_manager
from .transcriber import Transcriber
from .translator import Translator
from .tts_service import text_to_speech, get_audio_url
from datetime import datetime
import uuid

# Initialize translator
translator_instance = Translator()


def get_router() -> APIRouter:
    router = APIRouter()

    # ======= CORS Preflight Handlers =======
    @router.options('/register')
    async def register_options():
        return JSONResponse(content={}, status_code=200)
    
    @router.options('/login')
    async def login_options():
        return JSONResponse(content={}, status_code=200)
    
    @router.options('/verify-token')
    async def verify_token_options():
        return JSONResponse(content={}, status_code=200)
    
    @router.options('/query')
    async def query_options():
        return JSONResponse(content={}, status_code=200)
    
    @router.options('/upload')
    async def upload_options():
        return JSONResponse(content={}, status_code=200)
    
    @router.options('/transcribe')
    async def transcribe_options():
        return JSONResponse(content={}, status_code=200)

    # ======= Authentication Routes =======
    @router.post('/register')
    async def register(request: Request):
        data = None
        try:
            data = await request.json()
        except Exception:
            pass
        if not data:
            raise HTTPException(status_code=400, detail='No data provided')
        username = (data.get('username') or '').strip()
        email = (data.get('email') or '').strip()
        password = data.get('password') or ''
        if not username or not email or not password:
            raise HTTPException(status_code=400, detail='Username, email and password are required')
        success, message = register_user(username, email, password)
        if success:
            return JSONResponse({'message': message}, status_code=201)
        raise HTTPException(status_code=400, detail=message)

    @router.post('/login')
    async def login(request: Request):
        data = None
        try:
            data = await request.json()
        except Exception:
            pass
        if not data:
            raise HTTPException(status_code=400, detail='No data provided')
        username = (data.get('username') or '').strip()
        password = data.get('password') or ''
        if not username or not password:
            raise HTTPException(status_code=400, detail='Username and password are required')
        success, result = login_user(username, password)
        if success:
            return {'message': 'Login successful', 'token': result, 'username': username}
        raise HTTPException(status_code=401, detail=result)

    @router.post('/verify-token')
    def verify_token_endpoint(current_user: str = Depends(get_current_user)):
        return {'message': 'Token is valid', 'username': current_user}

    @router.get('/user-stats')
    def get_user_statistics(current_user: str = Depends(get_current_user)):
        try:
            stats = get_user_stats(current_user)
            if stats:
                return stats
            raise HTTPException(status_code=404, detail='User not found')
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f'Failed to get user stats: {str(e)}')

    @router.get('/admin/users')
    def admin_get_users(current_user: str = Depends(get_current_user)):
        try:
            users = get_all_users()
            return {'users': users}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f'Failed to get users: {str(e)}')

    # ======= PDF Management Routes =======
    @router.post('/upload')
    def upload_file(
        file: UploadFile = File(...),
        username: str = Form(...),
        current_user: str = Depends(get_current_user)
    ):
        try:
            uname = (username or '').strip()
            if not uname:
                raise HTTPException(status_code=400, detail='Username cannot be empty')
            if current_user != uname:
                raise HTTPException(status_code=403, detail='Unauthorized access')

            result = PDFProcessor.process_pdf_upload(file, uname)
            return result
        except HTTPException:
            raise
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f'Failed to process PDF: {str(e)}')

    @router.get('/list-pdfs/{username}')
    def list_pdfs(username: str, current_user: str = Depends(get_current_user)):
        """List all PDF files for a user (from filesystem)"""
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        files = PDFProcessor.list_user_pdfs(username)
        return {'files': files}

    @router.get('/collections/{username}')
    def get_user_collections(username: str, current_user: str = Depends(get_current_user)):
        """Get indexed PDF files from database"""
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        files = db_manager.get_user_files(username)
        return {'files': files}
    
    @router.get('/all-pdfs/{username}')
    def get_all_user_pdfs(username: str, current_user: str = Depends(get_current_user)):
        """Get all PDFs (filesystem + indexed) with indexing status"""
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        
        # Get files from filesystem
        filesystem_files = PDFProcessor.list_user_pdfs(username)
        filesystem_filenames = {f['filename'] for f in filesystem_files}
        
        # Get indexed files from database
        indexed_files = db_manager.get_user_files(username)
        indexed_filenames = {f.get('filename', '') for f in indexed_files if isinstance(f, dict)}
        
        # Combine: mark which files are indexed
        all_files = []
        for file_info in filesystem_files:
            filename = file_info['filename']
            file_info['is_indexed'] = filename in indexed_filenames
            all_files.append(file_info)
        
        # Sort by upload time (newest first)
        all_files.sort(key=lambda x: x.get('upload_time', ''), reverse=True)
        
        return {
            'files': all_files,
            'total_count': len(all_files),
            'indexed_count': len(indexed_filenames)
        }

    # ======= Chatbot Routes =======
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

    # ======= Speech-to-Text Route =======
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

    # ======= Text-to-Speech Route =======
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

    # ======= File Management Routes =======
    @router.post('/delete-file')
    async def delete_file(request: Request, current_user: str = Depends(get_current_user)):
        data = None
        try:
            data = await request.json()
        except Exception:
            pass
        if not data or not data.get('username') or not data.get('filename'):
            raise HTTPException(status_code=400, detail='Username and filename are required')

        username = (data['username'] or '').strip()
        filename = data['filename']

        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')

        try:
            db_manager.delete_file(username, filename)
            files = db_manager.get_user_files(username)
            current_pdf_count = len(files)
            update_user_stats(username, pdf_count=current_pdf_count)
            return {'message': f'File {filename} deleted successfully'}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f'Failed to delete file: {str(e)}')

    @router.post('/delete-collection')
    async def delete_collection(request: Request, current_user: str = Depends(get_current_user)):
        data = None
        try:
            data = await request.json()
        except Exception:
            pass
        if not data or not data.get('username'):
            raise HTTPException(status_code=400, detail='Username is required')

        username = (data['username'] or '').strip()
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        db_manager.delete_collection(username)
        return {'message': 'Collection deleted successfully'}

    @router.post('/delete-user-data')
    async def delete_user_data(request: Request, current_user: str = Depends(get_current_user)):
        data = None
        try:
            data = await request.json()
        except Exception:
            pass
        if not data or not data.get('username'):
            raise HTTPException(status_code=400, detail='Username is required')

        username = (data['username'] or '').strip()
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        db_manager.delete_user_data(username)
        return {'message': 'All user data deleted successfully'}

    @router.post('/logout')
    def logout(request: Request, current_user: str = Depends(get_current_user)):
        # Extract token again from header for blacklist
        auth_header = request.headers.get('authorization', '')
        token = None
        if auth_header.lower().startswith('bearer '):
            token = auth_header.split(' ')[1]
        if token:
            from auth import blacklist_token
            blacklist_token(token)
        return {'message': 'Logged out successfully'}

    # ======= CHAT SESSION ENDPOINTS =======
    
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

    return router