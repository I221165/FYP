import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from auth import get_current_user
from services import quiz_service

router = APIRouter()

@router.options('/generate')
async def generate_options():
    from fastapi.responses import JSONResponse
    return JSONResponse(content={}, status_code=200)

@router.post('/generate')
async def generate_quiz(request: Request, current_user: str = Depends(get_current_user)):
    """
    Stream a generated quiz using Langchain. 
    Accepts doc_id (optional) to focus the quiz on a specific document or global corpus.
    """
    data = None
    try:
        data = await request.json()
    except Exception:
        pass
    if not data:
        raise HTTPException(status_code=400, detail='Request data required')

    username = (data.get('username') or '').strip()
    doc_ids = data.get('doc_ids', [])
    mcq_count = int(data.get('mcq_count', 5))
    include_short = bool(data.get('include_short', False))

    if current_user != username:
        raise HTTPException(status_code=403, detail='Unauthorized access')

    return StreamingResponse(
        quiz_service.generate_quiz_stream(username, doc_ids, mcq_count, include_short),
        media_type="text/event-stream"
    )
