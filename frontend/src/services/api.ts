import axios from 'axios'

// API Base URL — uses env variable in production, localhost in dev
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050'

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor to handle errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('username')
    }
    return Promise.reject(error)
  }
)

// ==================== AUTH APIs ====================

export const authAPI = {
  // Register new user
  register: async (username: string, email: string, password: string) => {
    const response = await apiClient.post('/auth/register', {
      username,
      email,
      password,
    })
    return response.data
  },

  // Login user
  login: async (username: string, password: string) => {
    const response = await apiClient.post('/auth/login', {
      username,
      password,
    })
    return response.data
  },

  // Verify token
  verifyToken: async () => {
    const response = await apiClient.post('/auth/verify-token')
    return response.data
  },

  // Logout user
  logout: async () => {
    const response = await apiClient.post('/auth/logout')
    return response.data
  },

  // Get user stats
  getUserStats: async () => {
    const response = await apiClient.get('/auth/user-stats')
    return response.data
  },
}

// ==================== PDF APIs ====================

export const pdfAPI = {
  // Upload PDF file
  uploadPDF: async (file: File, username: string) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('username', username)

    const response = await apiClient.post('/pdfs/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },

  // List user PDFs (from filesystem)
  listPDFs: async (username: string) => {
    const response = await apiClient.get(`/pdfs/list-pdfs/${username}`)
    return response.data
  },

  // Get all user PDFs (filesystem + indexed with status)
  getAllPDFs: async (username: string) => {
    const response = await apiClient.get(`/pdfs/all-pdfs/${username}`)
    return response.data
  },

  // Get user collections
  getCollections: async (username: string) => {
    const response = await apiClient.get(`/pdfs/collections/${username}`)
    return response.data
  },

  // Delete a specific file
  deleteFile: async (username: string, filename: string) => {
    const response = await apiClient.post('/pdfs/delete-file', {
      username,
      filename,
    })
    return response.data
  },

  // Delete entire collection
  deleteCollection: async (username: string) => {
    const response = await apiClient.post('/pdfs/delete-collection', {
      username,
    })
    return response.data
  },

  // Delete all user data
  deleteUserData: async (username: string) => {
    const response = await apiClient.post('/pdfs/delete-user-data', {
      username,
    })
    return response.data
  },
}

// ==================== CHATBOT APIs ====================

export const chatAPI = {
  queryPublic: async (question: string, responseLanguage?: 'en' | 'ur') => {
    const body: Record<string, unknown> = { question }
    if (responseLanguage) body.response_language = responseLanguage
    const response = await apiClient.post('/chat/query-public', body)
    return response.data
  },

  queryPDF: async (
    username: string,
    question: string,
    includeAudio: boolean = false,
    responseLanguage?: 'en' | 'ur',
  ) => {
    const body: Record<string, unknown> = {
      username,
      question,
      include_audio: includeAudio,
    }
    if (responseLanguage) body.response_language = responseLanguage
    const response = await apiClient.post('/chat/query', body)
    return response.data
  },

  // Transcribe audio to text
  transcribeAudio: async (audioFile: Blob, language?: 'ur' | 'en') => {
    const formData = new FormData()
    formData.append('file', audioFile, 'recording.webm')

    // Add language as form data (FastAPI will accept it as a form field)
    if (language) {
      formData.append('language', language)
    }

    const response = await apiClient.post('/audio/transcribe', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },

  // Text-to-Speech: Convert text to audio
  textToSpeech: async (text: string, language?: 'ur' | 'en') => {
    const response = await apiClient.post('/audio/text-to-speech', {
      text,
      language, // Optional: 'ur', 'en', or undefined for auto-detect
    })
    return response.data
  },

  // ==================== CHAT SESSION APIs ====================

  createChatSession: async (sessionName: string) => {
    const response = await apiClient.post('/chat/chat-sessions', {
      session_name: sessionName,
    })
    return response.data
  },

  // Get all chat sessions
  getChatSessions: async () => {
    const response = await apiClient.get('/chat/chat-sessions')
    return response.data.sessions || []
  },

  // Get specific chat session
  getChatSession: async (sessionId: string) => {
    const response = await apiClient.get(`/chat/chat-sessions/${sessionId}`)
    return response.data
  },

  // Update chat session name
  updateChatSession: async (sessionId: string, sessionName: string) => {
    const response = await apiClient.put(`/chat/chat-sessions/${sessionId}`, {
      session_name: sessionName,
    })
    return response.data
  },

  // Delete chat session
  deleteChatSession: async (sessionId: string) => {
    const response = await apiClient.delete(`/chat/chat-sessions/${sessionId}`)
    return response.data
  },

  // Attach docs to session
  attachDocsToSession: async (sessionId: string, docs: string[]) => {
    const response = await apiClient.post(`/chat/chat-sessions/${sessionId}/attach-docs`, {
      docs,
    })
    return response.data
  },

  // Detach doc from session
  detachDocFromSession: async (sessionId: string, filename: string) => {
    const response = await apiClient.delete(`/chat/chat-sessions/${sessionId}/docs/${encodeURIComponent(filename)}`)
    return response.data
  },

  // Send message to specific session
  sendMessageToSession: async (
    sessionId: string,
    message: string,
    includeAudio: boolean = false,
    responseLanguage?: 'en' | 'ur',
  ) => {
    const body: Record<string, unknown> = {
      message,
      include_audio: includeAudio,
    }
    if (responseLanguage) body.response_language = responseLanguage
    const response = await apiClient.post(`/chat/chat-sessions/${sessionId}/messages`, body)
    return response.data
  },

  // Get messages from specific session
  getSessionMessages: async (sessionId: string, limit?: number) => {
    const params = limit ? { limit } : {}
    const response = await apiClient.get(`/chat/chat-sessions/${sessionId}/messages`, { params })
    return response.data
  },

  exportSessionPdf: async (sessionId: string): Promise<Blob> => {
    const response = await apiClient.get(
      `/chat/chat-sessions/${encodeURIComponent(sessionId)}/export-pdf`,
      { responseType: 'blob' },
    )
    return response.data as Blob
  },
}

// ==================== QUIZ APIs ====================

// ==================== PROGRESS APIs ====================

export const progressAPI = {
  getStats: async (username: string) => {
    const response = await apiClient.get(`/progress/stats/${username}`)
    return response.data
  },

  getTopics: async (username: string) => {
    const response = await apiClient.get(`/progress/topics/${username}`)
    return response.data
  },

  getActivity: async (username: string, limit: number = 20) => {
    const response = await apiClient.get(`/progress/activity/${username}`, { params: { limit } })
    return response.data
  },

  getScoreHistory: async (username: string, days: number = 30) => {
    const response = await apiClient.get(`/progress/score-history/${username}`, { params: { days } })
    return response.data
  },

  getQuizHistory: async (username: string, limit: number = 20) => {
    const response = await apiClient.get(`/progress/quiz-history/${username}`, { params: { limit } })
    return response.data
  },

  getDueReviews: async (username: string) => {
    const response = await apiClient.get(`/progress/due-reviews/${username}`)
    return response.data
  },

  getInsights: async (username: string) => {
    const response = await apiClient.get(`/progress/insights/${username}`)
    return response.data
  },

  getTopicGraph: async (username: string) => {
    const response = await apiClient.get(`/progress/topic-graph/${username}`)
    return response.data
  },

  refreshTopicGraph: async (username: string) => {
    const response = await apiClient.post(`/progress/topic-graph/${username}/refresh`)
    return response.data
  },

  getBadges: async (username: string) => {
    const response = await apiClient.get(`/progress/badges/${username}`)
    return response.data
  },

  getProfile: async (username: string) => {
    const response = await apiClient.get(`/progress/profile/${username}`)
    return response.data
  },
}

export const quizAPI = {
  submitQuiz: async (payload: {
    username: string
    source_documents: string[]
    language: string
    started_at: string
    completed_at: string
    questions: any[]
    custom_topic?: string
  }) => {
    const response = await apiClient.post('/quiz/submit', payload)
    return response.data
  },

  /** PDF of a saved quiz (questions + answer key). */
  downloadQuizPdf: async (quizId: string): Promise<Blob> => {
    const response = await apiClient.get(`/quiz/export/${encodeURIComponent(quizId)}`, {
      responseType: 'blob',
    })
    return response.data as Blob
  },

  /** PDF for the current on-screen quiz (before or after submit). */
  downloadQuizPreview: async (payload: {
    username: string
    title?: string
    subtitle?: string
    include_answer_key?: boolean
    questions: any[]
  }): Promise<Blob> => {
    const response = await apiClient.post('/quiz/export-preview', payload, {
      responseType: 'blob',
    })
    return response.data as Blob
  },

  generateQuiz: async (
    username: string,
    docIds: string[],
    mcqCount: number,
    includeShort: boolean,
    customTopic?: string,
    language?: 'en' | 'ur',
  ): Promise<any> => {
    const body: Record<string, unknown> = {
      username,
      doc_ids: docIds,
      mcq_count: mcqCount,
      include_short: includeShort,
    }
    if (customTopic && customTopic.trim()) {
      body.custom_topic = customTopic.trim()
    }
    if (language) body.language = language
    const response = await apiClient.post('/quiz/generate', body)
    return response.data
  },
}

export const pdfStatusAPI = {
  getIngestionStatus: async (username: string, filename: string) => {
    const response = await apiClient.get(`/pdfs/status/${username}/${encodeURIComponent(filename)}`)
    return response.data
  },

  syncGlobalCorpus: async () => {
    const response = await apiClient.post('/pdfs/sync-global')
    return response.data
  },
}

export default apiClient

