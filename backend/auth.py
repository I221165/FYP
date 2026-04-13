import jwt
import bcrypt
import json
import os
import re
from datetime import datetime, timedelta
from functools import wraps
from flask import request, jsonify
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pymongo import MongoClient

# JWT Configuration
JWT_SECRET = os.getenv('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_MINUTES = 15

# MongoDB Configuration
MONGO_URI = os.getenv('MONGO_URI', 'mongodb+srv://hamza:j31ZUjWLAvYW0xa6@cluster0.qtwdupq.mongodb.net/FYP?retryWrites=true&w=majority&appName=Cluster0')

# Simple Authentication Configuration
# No email verification required - users get access immediately after registration

# Initialize MongoDB connection
try:
    mongo_client = MongoClient(MONGO_URI)
    db = mongo_client['FYP']
    users_collection = db['FYP']
    # Test the connection
    mongo_client.admin.command('ping')
    print("[OK] MongoDB connected successfully!")
except Exception as e:
    print(f"[ERROR] MongoDB connection failed: {e}")
    mongo_client = None
    db = None
    users_collection = None

# In-memory JWT blacklist (for demo; use persistent store in production)
JWT_BLACKLIST = set()

def validate_email(email):
    """Validate email format (optional for simple auth)"""
    if not email or '@' not in email:
        return False
    return True

def validate_password(password):
    """Validate password strength"""
    if len(password) < 8:
        return False, "Password must be at least 8 characters long"
    if not re.search(r'[A-Z]', password):
        return False, "Password must contain at least one uppercase letter"
    if not re.search(r'[a-z]', password):
        return False, "Password must contain at least one lowercase letter"
    if not re.search(r'\d', password):
        return False, "Password must contain at least one number"
    return True, "Password is valid"

def hash_password(password):
    """Hash password using bcrypt"""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password, hashed_password):
    """Verify password against hash"""
    return bcrypt.checkpw(password.encode('utf-8'), hashed_password.encode('utf-8'))

def generate_token(username):
    """Generate JWT token for user"""
    payload = {
        'username': username,
        'exp': datetime.utcnow() + timedelta(minutes=JWT_EXPIRATION_MINUTES),
        'iat': datetime.utcnow()
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def blacklist_token(token):
    JWT_BLACKLIST.add(token)

def verify_token(token):
    """Verify JWT token and return username"""
    if token in JWT_BLACKLIST:
        return None
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload['username']
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

def token_required(f):
    """Decorator to require JWT token"""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        # Get token from header
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            try:
                token = auth_header.split(" ")[1]  # Bearer <token>
            except IndexError:
                return jsonify({'error': 'Invalid token format'}), 401
        
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
        
        username = verify_token(token)
        if not username:
            return jsonify({'error': 'Invalid or expired token'}), 401
        
        # Add username to request context
        request.current_user = username
        return f(*args, **kwargs)
    
    return decorated

# ===== FastAPI auth dependency =====
bearer_scheme = HTTPBearer(auto_error=False)

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    """FastAPI dependency to extract and validate JWT from Authorization header."""
    if not credentials or credentials.scheme.lower() != 'bearer':
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Token is missing')
    token = credentials.credentials
    username = verify_token(token)
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid or expired token')
    return username

def send_verification_email(email, username, verification_token):
    """Placeholder function - no email verification needed"""
    return True

def register_user(username, email, password):
    """Register a new user in MongoDB (no email verification required)"""
    if not mongo_client:
        return False, "Database connection failed"
    
    # Validate email format
    if not validate_email(email):
        return False, "Invalid email format"
    
    # Validate password strength
    password_valid, password_message = validate_password(password)
    if not password_valid:
        return False, password_message
    
    # Check if username already exists
    existing_user = users_collection.find_one({'username': username})
    if existing_user:
        return False, "Username already exists"
    
    # Check if email already exists
    existing_email = users_collection.find_one({'email': email})
    if existing_email:
        return False, "Email already registered"
    
    hashed_password = hash_password(password)
    
    # Create new user document (email verified by default)
    user_doc = {
        'username': username,
        'email': email,
        'password': hashed_password,
        'email_verified': True,  # Auto-verified
        'created_at': datetime.now().isoformat(),
        'last_login': None,
        'pdf_count': 0,
        'total_queries': 0
    }
    
    try:
        users_collection.insert_one(user_doc)
        return True, "Registration successful! You can now login."
            
    except Exception as e:
        return False, f"Registration failed: {str(e)}"

def login_user(username, password):
    """Login user and return token (no email verification required)"""
    if not mongo_client:
        return False, "Database connection failed"
    
    # Find user in MongoDB
    user = users_collection.find_one({'username': username})
    if not user:
        return False, "Invalid username or password"
    
    if not verify_password(password, user['password']):
        return False, "Invalid username or password"
    
    # Update last login time
    users_collection.update_one(
        {'username': username},
        {'$set': {'last_login': datetime.now().isoformat()}}
    )
    
    token = generate_token(username)
    return True, token

def resend_verification_email(username):
    """Placeholder function - no email verification needed"""
    return True, "Email verification not required"

def get_user_stats(username):
    """Get user statistics from MongoDB"""
    if not mongo_client:
        return None
    
    user = users_collection.find_one({'username': username})
    if user:
        return {
            'username': user['username'],
            'email': user['email'],
            'email_verified': user.get('email_verified', False),
            'created_at': user['created_at'],
            'last_login': user.get('last_login'),
            'pdf_count': user.get('pdf_count', 0),
            'total_queries': user.get('total_queries', 0)
        }
    return None

def update_user_stats(username, pdf_count=None, query_count=None):
    """Update user statistics in MongoDB"""
    if not mongo_client:
        return False
    
    update_data = {}
    if pdf_count is not None:
        update_data['pdf_count'] = pdf_count
    if query_count is not None:
        update_data['total_queries'] = query_count
    
    if update_data:
        users_collection.update_one(
            {'username': username},
            {'$set': update_data}
        )
    return True

def get_all_users():
    """Get all users (for admin purposes)"""
    if not mongo_client:
        return []
    
    users = list(users_collection.find({}, {'password': 0, 'verification_token': 0}))  # Exclude sensitive data
    return users 