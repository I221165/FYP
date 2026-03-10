import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from auth import get_current_user, register_user, login_user, get_user_stats, update_user_stats, get_all_users

router = APIRouter()

@router.options('/register')
async def register_options():
    return JSONResponse(content={}, status_code=200)

@router.options('/login')
async def login_options():
    return JSONResponse(content={}, status_code=200)

@router.options('/verify-token')
async def verify_token_options():
    return JSONResponse(content={}, status_code=200)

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
