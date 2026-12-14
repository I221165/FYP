# EasyLearnAI — Bilingual (English & Urdu) AI Tutoring Platform

EasyLearnAI is a full-stack, multi-tenant RAG (Retrieval-Augmented Generation) and multimodal voice tutoring platform that allows students to upload course PDFs, query personal or global study corpora in English and Urdu via text or voice, receive grounded answers with source provenance, and generate interactive quizzes via real-time streaming.

---

## Key Features & Engineering Architecture

### 1. Two-Stage Retrieval-Augmented Generation (RAG)
Instead of relying on single-stage dense vector search alone, EasyLearnAI separates retrieval speed from ranking precision:
- **Document Ingestion & Chunking (`pdf_processor.py`):** PDFs (up to 16 MB) are parsed via `pdfplumber` and split using a character sliding-window chunker (`1,000` characters with `200`-character overlap) that snaps boundaries to nearby whitespace to avoid cutting words mid-token.
- **Stage 1 — Fast Dense Retrieval (Bi-Encoder):** Queries and document chunks are embedded into 384-dimensional dense vectors using `sentence-transformers/all-MiniLM-L6-v2` and searched via cosine similarity in ChromaDB (HNSW index) to retrieve the top 12 candidate chunks.
- **Stage 2 — Cross-Attention Reranking (Cross-Encoder):** The top 12 candidates are paired directly with the query and scored using `cross-encoder/ms-marco-MiniLM-L-6-v2`. By computing full token-level cross-attention across each `(query, chunk)` pair, the reranker reorders candidates by relevance and selects the top 4 passages for answer generation.

### 2. Multi-Tenant Isolation, Global Corpus & Session Scoping
- **Per-User Vector Isolation (`database.py`):** Each user account gets an isolated local ChromaDB store (`users/<username>/chroma_db`) and sanitized collection (`user_collection_<username>`), preventing cross-account document leakage.
- **Global Corpus Support (`global_corpus/`):** Supports platform-wide indexed reference documents (`global_collection`) alongside private user collections.
- **Session-Level Document Scoping:** Users can attach specific PDFs (`attached_docs`) to individual chat sessions in MongoDB (`chat_sessions`). Metadata filtering restricts vector search strictly to the active session's scoped files.
- **Graceful Storage Fallback:** Automatically falls back to local JSON persistence (`user_collections.json`, `conversation_history.json`) if MongoDB is unreachable.

### 3. Conversational Memory & Coreference Augmentation
- **Persistent Session State:** Chat history is stored in MongoDB (`chat_sessions` and `conversations`), maintaining a rolling 5-turn conversational window per session.
- **Query Rewriting (`services/retrieval_service.py`):** Before vector retrieval, follow-up questions containing pronouns or demonstratives (e.g., *"it"*, *"they"*, *"explain that again"*) are resolved against prior session turns into standalone queries.

### 4. Grounded Generation & Anti-Hallucination Guardrails
- **Answer Synthesis (`services/generation_service.py`):** Powered by **Llama 3.3 70B** (`llama-3.3-70b-versatile`) via Groq's LPU inference API under strict context-bound instructions (`Answer using ONLY the provided PDF content`).
- **Relevance Cutoff:** If retrieved chunks fail to meet the minimum relevance threshold, the pipeline short-circuits and informs the learner rather than guessing.
- **Source Provenance (`schemas/answer.py`):** Responses return structured `GroundedAnswer` metadata tracing claims back to supporting chunk IDs and source document names.

### 5. Bilingual Voice Q&A (STT + Local Neural TTS)
- **Speech-to-Text (`transcriber.py`):** Accepts browser-recorded `.webm` audio, validates payload size, transcribes speech via **OpenAI Whisper (`whisper-large-v3-turbo`)** on Groq, and strips English and transliterated Urdu filler words (*"um"*, *"uh"*, *"yaani"*, *"matlab"*) via regex post-processing.
- **Automatic Language Detection & Neural TTS (`tts_engine.py`, `tts_service.py`):** Detects Urdu-dominant responses via Unicode script analysis (`\u0600`–`\u06FF` $\ge 50\%$) and synthesizes 16kHz WAV speech locally on CPU using Meta's Massively Multilingual Speech (MMS) VITS models:
  - **English:** `facebook/mms-tts-eng`
  - **Urdu:** `facebook/mms-tts-urd-script_arabic`
- **In-Memory WAV Caching:** Synthesized audio is cached in RAM using an MD5 hash key (`normalized_text|language`) with a bounded FIFO eviction policy (`MAX_CACHE_SIZE = 100`), eliminating redundant neural synthesis latency on repeated phrases.

### 6. Real-Time Quiz Streaming (SSE)
- Dynamically generates multiple-choice quizzes (`routers/quiz.py`, `services/quiz_service.py`) from scoped documents using LangChain + `ChatGroq` streaming wrapped in FastAPI `StreamingResponse` (`text/event-stream`), progressively rendering quiz questions on the frontend as tokens arrive.

---

## API Modules

| Prefix | Router Module | Responsibility |
|---|---|---|
| `/auth` | `routers/auth.py` | User authentication & account isolation |
| `/pdfs` | `routers/pdfs.py` | PDF upload, chunking, indexing & document deletion |
| `/chat` | `routers/chat.py` | Grounded RAG Q&A & chat session management |
| `/audio` | `routers/audio.py` | Speech-to-text transcription & neural TTS synthesis |
| `/quiz` | `routers/quiz.py` | Real-time SSE streaming quiz generation |

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Backend Framework** | Python, FastAPI, Uvicorn |
| **LLM & Speech Inference (Cloud)** | Groq API (`llama-3.3-70b-versatile`, `whisper-large-v3-turbo`) |
| **Embeddings & Reranking (Local)** | Hugging Face `sentence-transformers` (`all-MiniLM-L6-v2`, `ms-marco-MiniLM-L-6-v2`) |
| **Text-to-Speech (Local)** | PyTorch, Hugging Face `transformers` (`facebook/mms-tts-eng`, `facebook/mms-tts-urd-script_arabic`), SciPy |
| **Vector Database** | ChromaDB (Isolated per-user + global persistent collections) |
| **Primary Database** | MongoDB (with local JSON fallback) |
| **PDF Parsing** | `pdfplumber` |
| **Streaming** | Server-Sent Events (`text/event-stream`) |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Axios |

---

## System Pipeline

```
[PDF Upload (≤16MB)] ──> pdfplumber ──> Sliding-Window Chunker (1000/200) ──> all-MiniLM-L6-v2 ──> User / Global ChromaDB

[User Voice (.webm)] ──> Whisper-large-v3-turbo (Groq) ──> Filler Cleanup ──┐
                                                                           ├──> Coreference Rewriter (MongoDB History)
[User Text Query] ─────────────────────────────────────────────────────────┘              │
                                                                                          ▼
[16kHz WAV Playback] <── MD5 RAM Cache <── Meta MMS VITS (Eng/Urd) <── Llama 3.3 70B <── Top-4 Chunks <── ms-marco Cross-Encoder (Top-12)
```

---

## Project Structure

```
├── backend/
│   ├── server.py                # FastAPI application entrypoint & router registration
│   ├── config.py                # Environment, CORS, file limits (16MB) & port (5050) settings
│   ├── database.py              # MongoDB manager, JSON fallback & ChromaDB collection isolation
│   ├── auth.py                  # User authentication & account helpers
│   ├── chatbot.py               # Core RAG chat orchestration
│   ├── pdf_processor.py         # pdfplumber extraction & word-boundary sliding-window chunking
│   ├── transcriber.py           # Groq Whisper-large-v3-turbo STT & regex filler cleanup
│   ├── translator.py            # Bilingual text/language utilities
│   ├── tts_engine.py            # Meta MMS VITS English & Urdu neural TTS models
│   ├── tts_service.py           # Language detection & MD5-keyed in-memory WAV cache
│   ├── routers/                 # FastAPI route handlers (auth, pdfs, chat, audio, quiz)
│   ├── services/                # Two-stage retrieval, grounded generation & quiz streaming services
│   ├── schemas/                 # Pydantic request/response & GroundedAnswer provenance schemas
│   ├── scripts/                 # Corpus indexing & maintenance utilities
│   ├── global_corpus/           # Shared platform-wide reference PDFs
│   └── requirements.txt         # Backend Python dependencies
└── frontend/                    # React + TypeScript + Vite web application
```

---

## Prerequisites & Setup

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm
- MongoDB (local instance or MongoDB Atlas URI; falls back to local JSON files if unavailable)
- A valid `GROQ_API_KEY`

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd EasyLearnAI
```

### 2. Backend Setup
```bash
cd backend
python -m venv venv
# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
```

Create a `.env` file inside `backend/`:
```env
GROQ_API_KEY=your_groq_api_key_here
MONGO_URI=mongodb://localhost:27017/
```

*(Note: On first startup, Hugging Face `transformers` and `sentence-transformers` will automatically download and cache the local embedding, reranker, and Meta MMS VITS weights.)*

Start the FastAPI server from inside `backend/` on port `5050`:
```bash
uvicorn server:app --reload --port 5050
```

### 3. Frontend Setup
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
The frontend will start at `http://localhost:5173`.