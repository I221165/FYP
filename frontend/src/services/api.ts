import axios from 'axios'

// API Base URL - Update this to match your backend
const API_BASE_URL = 'http://localhost:5050'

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
      // Token expired or invalid
      localStorage.removeItem('token')
      localStorage.removeItem('username')
      window.location.href = '/login'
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
  // Query PDF with a question
  queryPDF: async (username: string, question: string, includeAudio: boolean = false) => {
    const response = await apiClient.post('/chat/query', {
      username,
      question,
      include_audio: includeAudio,
    })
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

  // Create new chat session
  createChatSession: async (sessionName: string) => {
    const response = await apiClient.post('/chat/chat-sessions', {
      session_name: sessionName,
    })
    return response.data
  },

  // Get all chat sessions
  getChatSessions: async () => {
    const response = await apiClient.get('/chat/chat-sessions')
    return response.data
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

  // Send message to specific session
  sendMessageToSession: async (sessionId: string, message: string, includeAudio: boolean = false) => {
    const response = await apiClient.post(`/chat/chat-sessions/${sessionId}/messages`, {
      message,
      include_audio: includeAudio,
    })
    return response.data
  },

  // Get messages from specific session
  getSessionMessages: async (sessionId: string, limit?: number) => {
    const params = limit ? { limit } : {}
    const response = await apiClient.get(`/chat/chat-sessions/${sessionId}/messages`, { params })
    return response.data
  },
}

export default apiClient

