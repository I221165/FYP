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

// ==================== QUIZ APIs ====================

export const quizAPI = {
  // Generate Quiz using SSE Stream
  generateQuizStream: async (
    username: string,
    docIds: string[],
    mcqCount: number,
    includeShort: boolean,
    onChunk?: (text: string) => void
  ): Promise<any> => {
    const token = localStorage.getItem('token')

    // We use native fetch for SSE streaming
    const response = await fetch(`${API_BASE_URL}/quiz/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify({
        username,
        doc_ids: docIds,
        mcq_count: mcqCount,
        include_short: includeShort
      })
    })

    if (!response.body) throw new Error('No response body')

    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let fullText = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunk = decoder.decode(value, { stream: true })
      const lines = chunk.split('\n')

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const dataStr = line.slice(6)
          if (dataStr === '[DONE]') {
            break
          }
          let parsed: any = null
          try {
            parsed = JSON.parse(dataStr)
          } catch (e) {
            // Ignore parse errors on incomplete chunks
          }
          if (parsed) {
            if (parsed.error) {
              throw new Error(parsed.error)
            }
            if (parsed.content) {
              fullText += parsed.content
              if (onChunk) onChunk(fullText)
            }
          }
        }
      }
    }

    // Try to parse the final accumulated text as JSON
    try {
      // Find the first { and last }
      const startIdx = fullText.indexOf('{')
      const endIdx = fullText.lastIndexOf('}')
      if (startIdx !== -1 && endIdx !== -1) {
        const jsonStr = fullText.substring(startIdx, endIdx + 1)
        return JSON.parse(jsonStr)
      }
      throw new Error("Invalid output format")
    } catch (error) {
      console.error("Failed to parse quiz JSON", fullText)
      throw new Error("The AI generated an invalid format. Please try again.")
    }
  }
}

export default apiClient

