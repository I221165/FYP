import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import JSONResponse

from auth import get_current_user
from services import ingestion_service, corpus_service

router = APIRouter()


# ──────────────────────────────── upload ─────────────────────────────────────

@router.options('/upload')
async def upload_options():
    return JSONResponse(content={}, status_code=200)


@router.post('/upload')
async def upload_file(
    file: UploadFile = File(...),
    username: str = Form(...),
    current_user: str = Depends(get_current_user),
):
    """Upload a PDF file. Embedding runs in the background; poll /status for progress."""
    uname = (username or '').strip()
    if not uname:
        raise HTTPException(status_code=400, detail='Username cannot be empty')
    if current_user != uname:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    try:
        return await ingestion_service.process_pdf_upload(file, uname)
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Failed to process PDF: {str(exc)}')


# ──────────────────────────────── ingestion status ─────────────────────────────

@router.get('/status/{username}/{filename}')
def get_ingestion_status(
    username: str,
    filename: str,
    current_user: str = Depends(get_current_user),
):
    """Poll background PDF ingestion status. Returns status and progress."""
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    status = ingestion_service.get_file_status(username, filename)
    if status is None:
        return {'status': 'unknown', 'detail': 'No background processing found for this file'}
    return status


# ──────────────────────────────── listing ────────────────────────────────────

@router.get('/list-pdfs/{username}')
def list_pdfs(username: str, current_user: str = Depends(get_current_user)):
    """List all PDF files present on the filesystem for a user."""
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    files = ingestion_service.list_user_pdfs(username)
    return {'files': files}


@router.get('/collections/{username}')
def get_user_collections(username: str, current_user: str = Depends(get_current_user)):
    """Get indexed PDF files from MongoDB for a user."""
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')
    files = corpus_service.get_user_files(username)
    return {'files': files}


@router.get('/all-pdfs/{username}')
def get_all_user_pdfs(username: str, current_user: str = Depends(get_current_user)):
    """
    Return all PDFs (filesystem + indexed) annotated with indexing status.
    Results are sorted newest-first.
    """
    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    filesystem_files    = ingestion_service.list_user_pdfs(username)
    indexed_files       = corpus_service.get_user_files(username)
    indexed_filenames   = {f.get('filename', '') for f in indexed_files if isinstance(f, dict)}

    all_files = []
    for file_info in filesystem_files:
        file_info['is_indexed'] = file_info['filename'] in indexed_filenames
        all_files.append(file_info)

    all_files.sort(key=lambda x: x.get('upload_time', ''), reverse=True)

    return {
        'files':         all_files,
        'total_count':   len(all_files),
        'indexed_count': len(indexed_filenames),
    }


# ──────────────────────────────── delete ─────────────────────────────────────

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
        corpus_service.delete_file(username, filename)
        return {'message': f'File {filename} deleted successfully'}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Failed to delete file: {str(exc)}')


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

    corpus_service.delete_collection(username)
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

    corpus_service.delete_user_data(username)
    return {'message': 'All user data deleted successfully'}


# ──────────────────────────────── global corpus admin ─────────────────────────

@router.post('/sync-global')
async def sync_global(current_user: str = Depends(get_current_user)):
    """Manually trigger a global corpus re-sync (indexes new/changed PDFs only)."""
    try:
        from services.global_corpus_service import sync_global_corpus
        result = sync_global_corpus()
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f'Global sync failed: {str(exc)}')
