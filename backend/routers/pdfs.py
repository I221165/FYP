import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import JSONResponse
from auth import get_current_user, update_user_stats
from pdf_processor import PDFProcessor
from database import db_manager

router = APIRouter()

@router.options('/upload')
async def upload_options():
    return JSONResponse(content={}, status_code=200)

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
