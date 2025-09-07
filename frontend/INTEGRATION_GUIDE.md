# Backend Integration Guide

## Overview
This frontend application is now fully integrated with your FastAPI backend for the PDF Parser Chatbot.

## Backend API Configuration

The API base URL is configured in `src/services/api.ts`:
```typescript
const API_BASE_URL = 'http://localhost:5050'
```

## Features Integrated

### 1. Authentication System
- **Login**: Users can log in with username and password
- **Register**: New users can create accounts with email, username, and password
- **Token Management**: JWT tokens are stored in localStorage and automatically included in API requests
- **Auto-logout**: Expired tokens trigger automatic logout
- **Session Persistence**: Users remain logged in across browser sessions

### 2. PDF Management
- **Upload PDFs**: Upload multiple PDF files to the backend
- **List PDFs**: View all uploaded PDF files
- **Delete PDFs**: Remove individual PDF files
- **Delete Collection**: Clear entire PDF collection

### 3. AI Chatbot
- **Query PDFs**: Ask questions about uploaded PDFs
- **Multilingual Support**: Automatic language detection (English/Urdu)
- **Context-Aware**: Backend maintains conversation history
- **Real-time Responses**: Stream responses from Groq AI API

### 4. Voice Features
- **Speech-to-Text**: Record audio and convert to text using Groq Whisper API
- **Transcription**: Audio is transcribed on the backend

## API Endpoints Used

### Authentication
- `POST /register` - Register new user
- `POST /login` - User login
- `POST /verify-token` - Verify JWT token
- `POST /logout` - User logout
- `GET /user-stats` - Get user statistics

### PDF Management
- `POST /upload` - Upload PDF file
- `GET /list-pdfs/{username}` - List user's PDFs
- `GET /collections/{username}` - Get user collections
- `POST /delete-file` - Delete specific file
- `POST /delete-collection` - Delete collection
- `POST /delete-user-data` - Delete all user data

### Chatbot
- `POST /query` - Query PDF with question
- `POST /transcribe` - Transcribe audio to text

## Setup Instructions

### 1. Install Dependencies
```bash
cd fronmtend/FYP/FYP
npm install
```

### 2. Install Additional Package (axios)
```bash
npm install axios
```

### 3. Start the Backend Server
```bash
cd backend
uvicorn f_server:app --reload --port 5050
```

### 4. Start the Frontend
```bash
cd fronmtend/FYP/FYP
npm run dev
```

## File Structure

```
src/
├── services/
│   └── api.ts              # API client and all backend integrations
├── pages/
│   ├── LoginPage.tsx       # Integrated with backend auth
│   └── ChatPage.tsx        # Integrated with PDF upload and chatbot
└── App.tsx                 # Session management and routing
```

## Key Features

### Auto-Authentication
The app automatically checks for valid tokens on load and keeps users logged in.

### Error Handling
All API calls include comprehensive error handling with user-friendly messages.

### Token Refresh
Tokens are automatically included in all authenticated requests via axios interceptors.

### Logout Cleanup
Logout properly clears tokens and redirects to login page.

## Environment Variables

Make sure your backend has the following environment variables set:
- `GROQ_API_KEY` - For AI completions and transcription
- `MONGO_URI` - For MongoDB user database
- `JWT_SECRET` - For JWT token generation

## Testing the Integration

1. **Register**: Create a new account with username, email, and password
2. **Login**: Log in with your credentials
3. **Upload PDF**: Upload a PDF file from the chat page
4. **Ask Question**: Type or speak a question about your PDF
5. **Get Response**: Receive AI-powered response based on PDF content
6. **Logout**: Safely log out and verify session is cleared

## Troubleshooting

### CORS Issues
If you encounter CORS errors, verify that the backend `CORS_ORIGINS` includes your frontend URL:
```python
CORS_ORIGINS = ["http://localhost:5173"]
```

### 401 Unauthorized
- Check that JWT token is being stored in localStorage
- Verify backend is running on port 5050
- Check that JWT_SECRET matches between frontend/backend

### File Upload Fails
- Ensure backend has write permissions for user directories
- Check file size limits (16MB max by default)
- Verify PDF file format is valid

## API Response Examples

### Login Success
```json
{
  "message": "Login successful",
  "token": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "username": "john_doe"
}
```

### Query Response
```json
{
  "answer": "Based on the PDF content...",
  "metadata": {
    "filename": "document.pdf",
    "page_count": 10
  },
  "relevance_score": 0.95
}
```

### Upload Response
```json
{
  "message": "PDF processed successfully",
  "metadata": {
    "filename": "document.pdf",
    "page_count": 10,
    "upload_time": "2025-01-01T12:00:00"
  },
  "text_length": 5000,
  "chunks_count": 5
}
```

## Next Steps

- Implement progress indicators for long-running operations
- Add file size validation before upload
- Implement pagination for large file lists
- Add user profile management
- Implement file preview functionality


