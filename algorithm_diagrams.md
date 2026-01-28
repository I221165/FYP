# Algorithm Flow Diagrams for LaTeX

These are text representations that you can convert to images or TikZ diagrams for your LaTeX document.

---

## 1. RAG Question Answering Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                      USER QUERY INPUT                            │
│               "What is machine learning?"                        │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 1: Query Enhancement                              │
│  • Check for pronouns (it, this, that)                          │
│  • Get last topic from session history                          │
│  • Enhance: "What is machine learning?"                         │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 2: Vector Similarity Search                       │
│  • Generate query embedding                                      │
│  • Search ChromaDB for top 4 similar chunks                     │
│  • Return: chunks, distances, metadata                          │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 3: Relevance Filtering                           │
│  • Calculate: relevance_score = 1 - distance                   │
│  • Check: if distance > 0.95 → "No relevant info"              │
│  • Else: continue to next step                                 │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 4: Context Preparation                           │
│  • Combine top 3 document chunks                                │
│  • Format conversation history (last 5 messages)                │
│  • Build AI prompt with context + history + question            │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 5: LLM Inference (Groq API)                      │
│  • Model: llama-3.3-70b-versatile                               │
│  • Timeout: 30 seconds                                          │
│  • Temperature: default                                         │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 6: Store & Return                                │
│  • Save question + answer to session                            │
│  • Update user query statistics                                │
│  • Return: {answer, metadata, relevance_score}                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. PDF Processing and Chunking Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    PDF FILE UPLOAD                               │
│              document.pdf (5 pages, 2MB)                         │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 1: Validation                                     │
│  • Check file extension: .pdf ✓                                 │
│  • Check file size: < 16MB ✓                                    │
│  • Secure filename sanitization                                 │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 2: Text Extraction (PDFPlumber)                  │
│  • For each page:                                               │
│    - Extract text content                                       │
│    - Add page marker: "[Page 1] ..."                           │
│  • Combine all pages into single text                          │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 3: Text Normalization                            │
│  • Remove extra whitespace: \s+ → single space                  │
│  • Strip leading/trailing spaces                               │
│  • Preserve sentence structure                                 │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 4: Chunking with Overlap                         │
│  ┌───────────────────────────────────┐                         │
│  │  Chunk 1: [0:1000]                │                         │
│  │  "Machine learning is..."         │                         │
│  └─────────────┬─────────────────────┘                         │
│                │ 200 char overlap                               │
│  ┌─────────────▼─────────────────────┐                         │
│  │  Chunk 2: [800:1800]              │                         │
│  │  "...algorithms that improve..."  │                         │
│  └─────────────┬─────────────────────┘                         │
│                │ 200 char overlap                               │
│  ┌─────────────▼─────────────────────┐                         │
│  │  Chunk 3: [1600:2600]             │                         │
│  │  "...through experience and..."   │                         │
│  └───────────────────────────────────┘                         │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 5: Word Boundary Adjustment                      │
│  • For each chunk end position:                                 │
│    - Find last space before chunk_size limit                   │
│    - Adjust end to complete word                               │
│  • Prevents cutting words mid-character                        │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 6: Generate Embeddings                           │
│  • For each chunk:                                              │
│    - Generate vector embedding (ChromaDB default)              │
│    - Store with metadata: {filename, page, timestamp}         │
│  • Add to user's collection in ChromaDB                        │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 7: Update User Stats                             │
│  • Increment user's PDF count                                   │
│  • Store metadata in MongoDB                                    │
│  • Return success with chunk count                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Authentication Flow (JWT)

```
┌─────────────────────────────────────────────────────────────────┐
│                  LOGIN REQUEST                                   │
│         username: "john_doe"                                     │
│         password: "SecurePass123"                                │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 1: User Lookup (MongoDB)                         │
│  • Query: db.users.find_one({username: "john_doe"})            │
│  • If not found → Return 401 Unauthorized                      │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 2: Password Verification (bcrypt)                │
│  • Hash input password with stored salt                         │
│  • Compare: bcrypt.checkpw(password, stored_hash)              │
│  • If mismatch → Return 401 Unauthorized                       │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 3: JWT Token Generation                          │
│  • Payload:                                                     │
│    {                                                            │
│      "username": "john_doe",                                    │
│      "exp": current_time + 60 minutes,                          │
│      "iat": current_time                                        │
│    }                                                            │
│  • Sign with SECRET_KEY using HS256                            │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 4: Update Last Login                             │
│  • db.users.update_one(                                         │
│      {username: "john_doe"},                                    │
│      {$set: {last_login: current_timestamp}}                    │
│    )                                                            │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 5: Return Token                                  │
│  • Response:                                                    │
│    {                                                            │
│      "token": "eyJhbGciOiJIUzI1NiIs...",                        │
│      "username": "john_doe",                                    │
│      "message": "Login successful"                              │
│    }                                                            │
└─────────────────────────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│        SUBSEQUENT REQUESTS (Token Verification)                 │
│                                                                 │
│  Request Header: Authorization: Bearer eyJhbGciOiJ...          │
│                                                                 │
│  1. Extract token from header                                  │
│  2. Check if token in blacklist → Reject if yes                │
│  3. Decode token with SECRET_KEY                               │
│  4. Verify signature                                           │
│  5. Check expiration                                           │
│  6. Extract username from payload                              │
│  7. Attach username to request context                         │
│                                                                 │
│  ✓ Request proceeds with authenticated user                    │
└─────────────────────────────────────────────────────────────────┘
```

---

## 4. Audio Transcription with Noise Filtering

```
┌─────────────────────────────────────────────────────────────────┐
│                  AUDIO RECORDING INPUT                           │
│              recording.webm (15 seconds, 45KB)                   │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 1: Size Validation                               │
│  • Check: audio_bytes.length >= 1000 bytes                     │
│  • If too small → Return empty string                          │
│  • Prevents processing of noise/silence                        │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 2: Groq Whisper API Call                         │
│  • Endpoint: /v1/audio/transcriptions                           │
│  • Model: whisper-large-v3-turbo                                │
│  • Parameters:                                                  │
│    - temperature: 0.0 (consistent results)                     │
│    - language: auto-detect                                     │
│    - response_format: json                                     │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           RAW TRANSCRIPTION OUTPUT                              │
│  "Um, so like, the the answer is, uh, machine machine           │
│   learning is is basically, you know, um, algorithms"           │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 3: Filler Word Removal                           │
│  • Remove: um, uh, ah, hmm, like, you know                     │
│  • Result: "so the the answer is machine machine                │
│             learning is is basically algorithms"                │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 4: Repeated Word Removal (Stuttering)            │
│  • Track previous word                                          │
│  • Skip if current_word == previous_word                       │
│  • Result: "so the answer is machine learning                   │
│             is basically algorithms"                            │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 5: Short Word Filtering                          │
│  • Remove words with length < 2                                 │
│  • Except: "a", "i", "is", "an"                                │
│  • Result: "so the answer is machine learning                   │
│             is basically algorithms"                            │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 6: Whitespace Normalization                      │
│  • Replace multiple spaces with single space                    │
│  • Strip leading/trailing whitespace                           │
│  • Result: "so the answer is machine learning is basically      │
│             algorithms"                                         │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           STEP 7: Quality Validation                            │
│  • Check: length >= 2 characters                               │
│  • Check: contains actual letters (not just punctuation)       │
│  • Check: word count >= 1                                      │
│  • If invalid → Return empty string                            │
│  • Else → Return cleaned transcription                         │
└────────────────────────────┬────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│           CLEANED TRANSCRIPTION OUTPUT                          │
│  "the answer is machine learning is basically algorithms"       │
│                                                                 │
│  ✓ Ready for chatbot processing                                │
└─────────────────────────────────────────────────────────────────┘
```

---

## How to Use These Diagrams in LaTeX

### Option 1: Include as Pre-made Images

1. Take screenshots of these diagrams
2. Save as PNG/PDF in your `images/` folder
3. Include in LaTeX:

```latex
\begin{figure}[H]
    \centering
    \includegraphics[width=0.9\textwidth]{images/rag_flow.png}
    \caption{RAG-based Question Answering Algorithm Flow}
    \label{fig:rag-flow}
\end{figure}
```

### Option 2: Create with TikZ

```latex
\usepackage{tikz}
\usetikzlibrary{shapes.geometric, arrows}

\tikzstyle{startstop} = [rectangle, rounded corners, 
    minimum width=3cm, minimum height=1cm,
    text centered, draw=black, fill=red!30]
    
\tikzstyle{process} = [rectangle, 
    minimum width=3cm, minimum height=1cm, 
    text centered, draw=black, fill=orange!30]
    
\tikzstyle{decision} = [diamond, 
    minimum width=3cm, minimum height=1cm, 
    text centered, draw=black, fill=green!30]
    
\tikzstyle{arrow} = [thick,->,>=stealth]

\begin{figure}[H]
\centering
\begin{tikzpicture}[node distance=2cm]

\node (start) [startstop] {User Query};
\node (enhance) [process, below of=start] {Enhance Query};
\node (search) [process, below of=enhance] {Vector Search};
\node (filter) [decision, below of=search] {Relevant?};
\node (llm) [process, below of=filter] {LLM Inference};
\node (return) [startstop, below of=llm] {Return Answer};

\draw [arrow] (start) -- (enhance);
\draw [arrow] (enhance) -- (search);
\draw [arrow] (search) -- (filter);
\draw [arrow] (filter) -- node[anchor=west] {yes} (llm);
\draw [arrow] (filter) -- node[anchor=south] {no} ++(3,0) |- (return);
\draw [arrow] (llm) -- (return);

\end{tikzpicture}
\caption{Simplified RAG Flow}
\label{fig:rag-simple}
\end{figure}
```

### Option 3: Use Online Tools

1. **Draw.io** (https://app.diagrams.net/)
   - Create professional flowcharts
   - Export as PDF/PNG
   - Include in LaTeX

2. **Lucidchart** (https://www.lucidchart.com/)
   - Collaborative diagramming
   - Export to LaTeX-compatible formats

3. **PlantUML** (https://plantuml.com/)
   - Text-based diagram generation
   - Can be embedded in LaTeX with plantuml package

---

## Complexity Analysis for Algorithms

Include these in your LaTeX document:

### RAG Algorithm Complexity

```latex
\begin{itemize}
    \item \textbf{Time Complexity}:
    \begin{itemize}
        \item Query embedding: $O(d)$ where $d$ is embedding dimension
        \item Vector search: $O(n \log k)$ where $n$ is \# chunks, $k$ is top results
        \item LLM inference: $O(1)$ (API call with constant timeout)
        \item \textbf{Total}: $O(n \log k + d)$
    \end{itemize}
    
    \item \textbf{Space Complexity}:
    \begin{itemize}
        \item Embeddings storage: $O(n \times d)$
        \item Conversation history: $O(m)$ where $m$ is message count (limited to 5)
        \item \textbf{Total}: $O(nd + m)$
    \end{itemize}
\end{itemize}
```

### PDF Chunking Complexity

```latex
\begin{itemize}
    \item \textbf{Time Complexity}:
    \begin{itemize}
        \item Text extraction: $O(p)$ where $p$ is \# pages
        \item Chunking: $O(t)$ where $t$ is total text length
        \item Embedding generation: $O(c \times d)$ where $c$ is \# chunks
        \item \textbf{Total}: $O(p + t + cd)$
    \end{itemize}
    
    \item \textbf{Space Complexity}:
    \begin{itemize}
        \item Original text: $O(t)$
        \item Chunks with overlap: $O(t \times 1.2)$ (20\% overlap factor)
        \item Embeddings: $O(c \times d)$
        \item \textbf{Total}: $O(t + cd)$
    \end{itemize}
\end{itemize}
```

---

Good luck with your FYP documentation! 🎓

