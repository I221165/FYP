import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from datetime import datetime

from auth import get_current_user
from services import generation_service, session_service, corpus_service
from services.ingestion_service import sanitize_filename
from tts_service import text_to_speech
from services.retrieval_service import is_urdu_dominant
from database import db_manager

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

def _resolve_attached_docs(username: str, requested_docs: list) -> list:
    """
    Resolve user-provided filenames to canonical indexed filenames.
    Handles previously stored unsanitized names by matching sanitized form.
    """
    indexed_files = corpus_service.get_user_files(username)
    indexed_names = [
        str(f.get('filename', '')).strip()
        for f in indexed_files
        if isinstance(f, dict) and f.get('filename')
    ]
    indexed_set = set(indexed_names)

    resolved = []
    for raw in requested_docs or []:
        raw_name = str(raw).strip()
        if not raw_name:
            continue
        if raw_name in indexed_set:
            if raw_name not in resolved:
                resolved.append(raw_name)
            continue

        normalized = sanitize_filename(raw_name)
        if normalized in indexed_set and normalized not in resolved:
            resolved.append(normalized)
            continue

        # Fuzzy fallback for historical naming drift.
        target = normalized.lower().replace(" ", "")
        for name in indexed_names:
            probe = name.lower().replace(" ", "")
            if probe == target and name not in resolved:
                resolved.append(name)
                break
    return resolved


# ──────────────────────────── public (guest) query ─────────────────────────

@router.options('/query-public')
async def query_public_options():
    return JSONResponse(content={}, status_code=200)


@router.post('/query-public')
async def query_public(request: Request):
    """Unauthenticated Q&A against the global corpus only."""
    data = None
    try:
        data = await request.json()
    except Exception:
        pass
    if not data or not (data.get('question') or '').strip():
        raise HTTPException(status_code=400, detail='Question is required')

    question = data['question'].strip()
    rl = data.get('response_language') or data.get('language')
    if isinstance(rl, str):
        rl = rl.strip().lower()
        if rl not in ('en', 'ur'):
            rl = None
    else:
        rl = None
    try:
        result = generation_service.generate_answer('__guest__', question, response_language=rl)
        result.pop('audio', None)
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Failed to answer: {str(exc)}')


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
    rl = data.get('response_language') or data.get('language')
    if isinstance(rl, str):
        rl = rl.strip().lower()
        if rl not in ('en', 'ur'):
            rl = None
    else:
        rl = None

    if not username or not question:
        raise HTTPException(status_code=400, detail='Question and username required')
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    try:
        result = generation_service.generate_answer(username, question, response_language=rl)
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
        'attached_docs': session.get('attached_docs', []),
        'messages': [
            {
                'question':  msg['question'],
                'answer':    msg['answer'],
                'timestamp': msg['timestamp'].isoformat(),
                'citations': msg.get('citations', []),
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

@router.post('/chat-sessions/{session_id}/attach-docs')
async def attach_docs_to_session(
    session_id: str,
    request: Request,
    current_user: str = Depends(get_current_user),
):
    """Attach a list of uploaded document filenames to a specific session."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    data = await request.json()
    docs = data.get('docs', [])
    if not isinstance(docs, list):
        raise HTTPException(status_code=400, detail="'docs' must be a list of filenames")
    resolved_docs = _resolve_attached_docs(current_user, docs)
    if not resolved_docs:
        raise HTTPException(status_code=400, detail='None of the selected documents are indexed for this user')

    if session_service.attach_docs(session_id, resolved_docs):
        # Return full session attachment list so the client never drops earlier files
        updated = session_service.get_session(session_id) or {}
        full_attached = updated.get('attached_docs') or []
        return {
            'message': 'Documents attached to session successfully',
            'attached_docs': full_attached,
            'newly_attached': resolved_docs,
        }
    raise HTTPException(status_code=500, detail='Failed to attach documents')

@router.delete('/chat-sessions/{session_id}/docs/{filename:path}')
def detach_doc_from_session(
    session_id: str,
    filename: str,
    current_user: str = Depends(get_current_user),
):
    """Detach a specific explicitly attached document from a session."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    resolved = _resolve_attached_docs(current_user, [filename])
    candidates = [filename] + [d for d in resolved if d != filename]
    detached = False
    for doc_name in candidates:
        if session_service.detach_doc(session_id, doc_name):
            detached = True
    if detached:
        return {'message': 'Document detached successfully'}
    raise HTTPException(status_code=500, detail='Failed to detach document')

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

@router.put('/chat-sessions/{session_id}')
def rename_chat_session(
    session_id: str,
    update_data: dict,
    current_user: str = Depends(get_current_user),
):
    """Rename a specific chat session."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    new_name = update_data.get('session_name')
    if not new_name:
        raise HTTPException(status_code=400, detail='session_name is required')

    success = db_manager.rename_chat_session(session_id, new_name)
    if not success:
        raise HTTPException(status_code=500, detail='Failed to rename chat session')
    
    return {'message': 'Chat session renamed successfully'}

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
    rl = data.get('response_language') or data.get('language')
    if isinstance(rl, str):
        rl = rl.strip().lower()
        if rl not in ('en', 'ur'):
            rl = None
    else:
        rl = None

    if not question:
        raise HTTPException(status_code=400, detail='Message is required')

    try:
        attached_docs = session.get('attached_docs', [])
        resolved_attached_docs = _resolve_attached_docs(current_user, attached_docs)
        result = generation_service.generate_answer(
            current_user,
            question,
            session_id=session_id,
            attached_docs=resolved_attached_docs,
            response_language=rl,
        )
        _maybe_add_audio(result, include_audio)

        # Persist the message (with citations) to the session
        session_service.add_message(session_id, question, result['answer'], citations=result.get('citations'))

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
                   'active_source_name', 'confidence', 'source_documents_used',
                   'citations', 'answer_language']:
            if key in result:
                response_data[key] = result[key]
        response_data['session_attached_docs'] = resolved_attached_docs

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
                'citations': msg.get('citations', []),
            }
            for msg in messages
        ]
    }


@router.get('/chat-sessions/{session_id}/export-pdf')
def export_chat_session_pdf(
    session_id: str,
    current_user: str = Depends(get_current_user),
):
    """Download a PDF summary (Q&A transcript) for a chat session."""
    session = session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail='Chat session not found')
    if session['username'] != current_user:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    from services.pdf_export_service import build_session_summary_pdf_bytes, pdf_response_headers

    messages = session.get('messages') or []
    blocks = [{'question': m['question'], 'answer': m['answer']} for m in messages]
    name = session.get('session_name') or 'Chat'
    pdf_bytes = build_session_summary_pdf_bytes(name, blocks)
    return Response(
        content=pdf_bytes,
        media_type='application/pdf',
        headers=pdf_response_headers(f'session_{session_id}.pdf'),
    )
