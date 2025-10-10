from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import JSONResponse
from .auth import get_current_user, register_user, login_user, get_user_stats, update_user_stats, get_all_users
from .pdf_processor import PDFProcessor
from .chatbot import ChatbotProcessor
from .database import db_manager
from .transcriber import Transcriber
from .translator import Translator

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
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        files = PDFProcessor.list_user_pdfs(username)
        return {'files': files}

    @router.get('/collections/{username}')
    def get_user_collections(username: str, current_user: str = Depends(get_current_user)):
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        files = db_manager.get_user_files(username)
        return {'files': files}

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
        if not username or not question:
            raise HTTPException(status_code=400, detail='Question and username required')
        if current_user != username:
            raise HTTPException(status_code=403, detail='Unauthorized access')
        try:
            result = ChatbotProcessor.query_pdf(username, question)
            return result
        except Exception as e:
            raise HTTPException(status_code=500, detail=f'Failed to query PDF: {str(e)}')

    # ======= Speech-to-Text Route =======
    @router.post('/transcribe')
    async def transcribe_audio(
        file: UploadFile = File(...),
        current_user: str = Depends(get_current_user)
    ):
        try:
            audio_bytes = await file.read()
            if not audio_bytes:
                raise HTTPException(status_code=400, detail='Empty audio file')
            
            # Check if audio file is too small (likely just noise)
            if len(audio_bytes) < 1000:
                return {'text': '', 'error': 'Audio too short or empty', 'success': False}
            
            # Enhanced transcription with noise filtering
            text = Transcriber.transcribe_audio_bytes(
                audio_bytes,
                filename=file.filename or 'audio.webm',
                mime_type=file.content_type or 'audio/webm',
                language_hint=None,  # Auto-detect language
                temperature=0.0      # More consistent results
            )
            
            if not text:
                return {'text': '', 'error': 'No speech detected or transcription failed', 'success': False}
            
            return {'text': text, 'success': True}
            
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f'Failed to transcribe audio: {str(e)}')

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
            current_pdf_count = len(db_manager.user_collections[username]['files'])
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

    return router