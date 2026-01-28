# EasyLearn AI - Implementation Chapter Quick Reference

## 🎯 Project Summary

**EasyLearn AI** is an intelligent PDF-based learning assistant using RAG (Retrieval-Augmented Generation) architecture with LLMs to answer questions from uploaded documents.

---

## 🔧 Core Technologies Stack

### Backend
- **Framework**: FastAPI (Python 3.x)
- **AI/ML**: Groq API (Llama 3.3 70B)
- **Vector DB**: ChromaDB v1.0.13
- **Database**: MongoDB Atlas
- **Authentication**: JWT + bcrypt
- **PDF Processing**: PDFPlumber v0.10.3

### Frontend
- **Framework**: React 18.3 + TypeScript
- **Routing**: React Router v6
- **HTTP Client**: Axios
- **Styling**: Tailwind CSS + Framer Motion

---

## 🔌 External APIs Used

| API | Purpose | Model/Version |
|-----|---------|---------------|
| **Groq Chat API** | AI question answering | llama-3.3-70b-versatile |
| **Groq Audio API** | Speech-to-text | whisper-large-v3-turbo |
| **Hugging Face** | Urdu↔English translation | Helsinki-NLP/opus-mt |
| **MongoDB Atlas** | User & session storage | pymongo 4.6.1 |
| **ChromaDB** | Vector embeddings | v1.0.13 |

---

## 📐 Key Algorithms Implemented

### 1. PDF Text Chunking
```
Input: PDF file → Output: Overlapping text chunks
- Chunk size: 1000 characters
- Overlap: 200 characters
- Word-boundary splitting
- Page number preservation
```

### 2. RAG Question Answering
```
Input: User question → Output: AI-generated answer
1. Generate query embedding
2. Semantic search in ChromaDB (top 4 chunks)
3. Check relevance score (threshold: 0.95)
4. Combine chunks + conversation history
5. Send to Groq Llama 3.3 70B
6. Return answer with metadata
```

### 3. Audio Transcription
```
Input: Audio bytes → Output: Cleaned text
1. Validate audio size (min 1KB)
2. Call Groq Whisper API
3. Remove filler words (um, uh, like)
4. Remove repeated words (stuttering)
5. Validate transcription quality
```

### 4. JWT Authentication
```
Input: Username + Password → Output: JWT token
1. Lookup user in MongoDB
2. Verify password (bcrypt)
3. Generate JWT (60min expiry)
4. Return token
```

---

## 🧪 Testing Coverage

### Unit Tests (45+ test cases)

#### PDF Processing Module
- ✅ Text chunking with overlap
- ✅ Word boundary preservation
- ✅ File type validation
- ✅ Empty PDF handling

#### Authentication Module
- ✅ Password hashing (bcrypt)
- ✅ Password verification
- ✅ JWT generation
- ✅ Token validation
- ✅ Token expiration

#### Chatbot Module
- ✅ Pronoun detection
- ✅ Topic extraction
- ✅ Context enhancement
- ✅ Urdu text detection
- ✅ Vector retrieval

#### Transcriber Module
- ✅ Noise filtering
- ✅ Filler word removal
- ✅ Repeated word handling
- ✅ Transcription validation
- ✅ Minimum audio size check

### Integration Tests (12 scenarios)
- 🔗 PDF upload → Query → Answer
- 🔗 Register → Login → Authenticated query
- 🔗 Voice input → Transcribe → Query
- 🔗 Session-based conversation context

---

## 📊 System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    React Frontend                        │
│  (Chat UI, PDF Upload, Authentication, Voice Input)     │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP/REST API (Axios)
                     ▼
┌─────────────────────────────────────────────────────────┐
│                   FastAPI Backend                        │
│  ┌─────────────┬──────────────┬──────────────────────┐  │
│  │   Routes    │   Chatbot    │    PDF Processor     │  │
│  │    Auth     │  Translator  │    Transcriber       │  │
│  └─────────────┴──────────────┴──────────────────────┘  │
└──────┬──────────────────┬────────────────────┬──────────┘
       │                  │                    │
       ▼                  ▼                    ▼
┌────────────┐    ┌─────────────┐     ┌──────────────┐
│  MongoDB   │    │  ChromaDB   │     │  Groq API    │
│  (Users,   │    │  (Vector    │     │  (LLM +      │
│  Sessions) │    │  Embeddings)│     │  Whisper)    │
└────────────┘    └─────────────┘     └──────────────┘
```

---

## 🔒 Security Features

1. **Password Security**: bcrypt hashing with salt
2. **JWT Authentication**: 60-minute token expiry
3. **Token Blacklisting**: Logout invalidates tokens
4. **User Isolation**: Each user has separate document storage
5. **API Key Protection**: Environment variables (.env)
6. **CORS Configuration**: Restricted to localhost:5173
7. **Input Validation**: File type, size, and content checks

---

## 📈 Performance Optimizations

1. **Chunking Strategy**: 
   - Overlap prevents context loss
   - Word boundaries maintain semantic meaning

2. **Vector Search**:
   - ChromaDB handles millions of embeddings
   - Top-K search (K=4) for speed

3. **Conversation Context**:
   - Limited to last 5 messages
   - Prevents token limit overflow

4. **Caching**:
   - Vector embeddings cached in ChromaDB
   - Session history cached in MongoDB

---

## 📝 API Endpoints Overview

### Authentication
- `POST /register` - Create new user account
- `POST /login` - Get JWT token
- `POST /verify-token` - Validate token
- `GET /user-stats` - Get user activity stats

### PDF Management
- `POST /upload` - Upload PDF document
- `GET /list-pdfs/{username}` - List user's PDFs
- `POST /delete-file` - Delete specific PDF
- `POST /delete-collection` - Delete all PDFs

### Chat & Query
- `POST /query` - Ask question about PDFs
- `POST /transcribe` - Convert audio to text

### Session Management
- `POST /chat-sessions` - Create new chat session
- `GET /chat-sessions` - List all sessions
- `GET /chat-sessions/{id}` - Get session details
- `POST /chat-sessions/{id}/messages` - Send message
- `DELETE /chat-sessions/{id}` - Delete session

---

## 🎓 Key Features for FYP Defense

### Innovation Points
1. **RAG Architecture**: Grounds AI responses in user documents
2. **Multi-language Support**: Urdu + English with translation
3. **Voice Interface**: Hands-free querying with Whisper
4. **Session Management**: Organized conversation tracking
5. **Context Awareness**: Pronoun resolution in follow-up questions

### Technical Complexity
1. **Vector Embeddings**: Semantic search vs keyword search
2. **Chunking Strategy**: Overlap to preserve context
3. **Noise Filtering**: Clean transcriptions from audio
4. **Relevance Scoring**: Distance-based quality metrics
5. **Security**: JWT + bcrypt + user isolation

### Real-world Application
- **Students**: Study materials Q&A
- **Researchers**: Paper analysis
- **Professionals**: Documentation assistance
- **Multi-lingual**: Urdu-speaking users

---

## 📚 References for LaTeX Citations

```latex
% Groq API
@misc{groq2024,
  title={Groq LPU Inference Engine},
  url={https://groq.com},
  year={2024}
}

% ChromaDB
@misc{chromadb2023,
  title={Chroma: The AI-native open-source embedding database},
  url={https://www.trychroma.com},
  year={2023}
}

% Whisper
@article{radford2022whisper,
  title={Robust Speech Recognition via Large-Scale Weak Supervision},
  author={Radford, Alec and others},
  journal={arXiv preprint arXiv:2212.04356},
  year={2022}
}

% RAG
@article{lewis2020retrieval,
  title={Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks},
  author={Lewis, Patrick and others},
  journal={Advances in Neural Information Processing Systems},
  year={2020}
}
```

---

## 🎯 Defense Presentation Tips

### Demonstration Flow
1. **Show Login/Registration** → Security features
2. **Upload Sample PDF** → Text extraction + chunking
3. **Ask Questions** → RAG in action
4. **Show Voice Input** → Whisper transcription
5. **Ask Follow-up** → Context awareness
6. **Show Sessions** → Conversation management

### Key Metrics to Mention
- Response time: ~2-3 seconds per query
- Chunk overlap: 200 characters (20%)
- Relevance threshold: 0.95 (cosine distance)
- Token expiry: 60 minutes
- Supported languages: 2 (English, Urdu)

### Questions to Prepare For
1. **Why RAG over fine-tuning?**
   - Dynamic content without retraining
   - Lower computational cost
   - Fact-grounded responses

2. **Why Groq instead of OpenAI?**
   - Faster inference (LPU vs GPU)
   - Cost-effective for students
   - Open-source model options

3. **How do you handle hallucinations?**
   - RAG grounds responses in documents
   - Relevance score filtering
   - Context-only prompting

4. **Scalability concerns?**
   - MongoDB horizontal scaling
   - ChromaDB supports millions of vectors
   - Stateless FastAPI (easy to replicate)

---

## ✅ Final Checklist

Before FYP defense:
- [ ] All tests passing (pytest)
- [ ] LaTeX document compiled
- [ ] API documentation complete
- [ ] Live demo prepared
- [ ] Screenshots captured
- [ ] Sample PDFs ready
- [ ] Voice input tested
- [ ] Session management working
- [ ] Code commented
- [ ] GitHub repository clean

---

**Good luck with your FYP defense! 🎓🚀**

