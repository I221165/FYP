import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Flask Configuration
class Config:
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB max
    ALLOWED_EXTENSIONS = {'pdf'}
    
    # API Keys
    GROQ_API_KEY = os.getenv('GROQ_API_KEY')
    if not GROQ_API_KEY:
        raise ValueError("GROQ_API_KEY not found in environment variables")
    
    # File Paths
    BASE_USER_DIR = 'users'
    USER_DATA_FILE = 'user_collections.json'
    CONVERSATION_HISTORY_FILE = 'conversation_history.json'
    
    # CORS Settings
    CORS_ORIGINS = ["http://localhost:5173"]
    CORS_METHODS = ["GET", "POST", "OPTIONS"]
    CORS_HEADERS = ["Content-Type", "Authorization"]
    
    # Server Settings
    PORT = 5050
    DEBUG = True

# Create base directories
os.makedirs(Config.BASE_USER_DIR, exist_ok=True) 