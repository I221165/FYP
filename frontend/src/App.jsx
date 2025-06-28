// src/App.jsx
import { useState, useEffect, useRef } from 'react'
import { ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline'
import axios from 'axios'
import Register from './Register'
import Login from './Login'

const API_BASE = 'http://localhost:5050'

// Main App Component (PDF Chatbot)
function PDFChatbot({ username, token, onLogout }) {
  const [files, setFiles] = useState([])
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const answerRef = useRef()

  // Configure axios to include auth token
  useEffect(() => {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
  }, [token])

  // Debounced fetch of disk PDFs
  useEffect(() => {
    if (!username.trim()) {
      setUploadedFiles([])
      return
    }

    const handle = setTimeout(() => {
      axios
        .get(`${API_BASE}/list-pdfs/${username.trim()}`)
        .then(res => setUploadedFiles(res.data.files))
        .catch(() => {
          /* optionally setError('Could not load files') */
        })
    }, 300)

    return () => clearTimeout(handle)
  }, [username, loading])

  // File selection & removal
  const handleFileChange = e => {
    setFiles(f => [...f, ...Array.from(e.target.files)])
    setError('')
  }
  
  const handleRemoveFile = idx =>
    setFiles(f => f.filter((_, i) => i !== idx))

  // Upload PDFs
  const handleUpload = async () => {
    if (files.length === 0) return setError('Select at least one PDF')

    setLoading(true)
    setError('')
    try {
      await Promise.all(
        files.map(file => {
          const fd = new FormData()
          fd.append('username', username.trim())
          fd.append('file', file)
          return axios.post(`${API_BASE}/upload`, fd)
        })
      )
      setFiles([])
    } catch {
      setError('Upload failed')
    } finally {
      setLoading(false)
    }
  }

  // Query PDFs
  const handleQuery = async () => {
    if (!question.trim()) return setError('Enter a question')

    setLoading(true)
    setError('')
    try {
      const res = await axios.post(`${API_BASE}/query`, {
        username: username.trim(),
        question
      })
      setAnswer(res.data.answer)
      setTimeout(() => answerRef.current?.scrollIntoView({ behavior: 'smooth' }), 10)
    } catch {
      setError('Query failed')
    } finally {
      setLoading(false)
    }
  }

  // Delete one PDF (disk + embeddings)
  const handleDeleteFile = async filename => {
    if (!confirm(`Delete "${filename}"?`)) return

    try {
      await axios.post(`${API_BASE}/delete-file`, {
        username: username.trim(),
        filename
      })
      setUploadedFiles(f => f.filter(x => x.filename !== filename))
    } catch (err) {
      setError(err.response?.data?.error || 'Could not delete file')
    }
  }

  // Delete all data (PDFs + DB + history)
  const handleDeleteAll = async () => {
    if (!confirm('Delete ALL your data?')) return

    setLoading(true)
    setError('')
    try {
      await axios.post(`${API_BASE}/delete-user-data`, {
        username: username.trim()
      })
      setUploadedFiles([])
      setFiles([])
      setAnswer('')
    } catch {
      setError('Could not delete all data')
    } finally {
      setLoading(false)
    }
  }

  // Delete only the ChromaDB collection
  const handleDeleteCollection = async () => {
    if (!confirm('Delete your entire collection?')) return

    setLoading(true)
    setError('')
    try {
      await axios.post(`${API_BASE}/delete-collection`, {
        username: username.trim()
      })
      setAnswer('')  // clear any existing answer
    } catch {
      setError('Could not delete collection')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50">
      <div className="w-full bg-white shadow-sm">
        <div className="flex justify-between items-center px-4 py-4">
          <h1 className="text-3xl font-bold text-gray-900">
            PDF Parser Chatbot
          </h1>
          <div className="flex items-center space-x-4">
            <span className="text-gray-600">Welcome, {username}!</span>
            <button
              onClick={onLogout}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
      
      <div className="flex-1 flex flex-col items-center justify-center space-y-6 px-4">
        {/* Upload */}
        <div className="w-full max-w-2xl flex space-x-4">
          <div className="flex-1">
            <button
              onClick={() => setIsDropdownOpen(o => !o)}
              className="w-full text-left px-4 py-2 bg-white border rounded-lg"
            >
              Selected Files ({files.length})
            </button>
            {isDropdownOpen && (
              <div className="mt-2 bg-white border rounded-lg shadow max-h-48 overflow-auto">
                {files.length === 0
                  ? <div className="p-3 text-gray-500">No files selected</div>
                  : files.map((f,i) => (
                      <div key={i} className="flex justify-between px-4 py-2 border-b">
                        <span className="truncate">{f.name}</span>
                        <button onClick={()=>handleRemoveFile(i)} className="text-red-500">Remove</button>
                      </div>
                    ))
                }
              </div>
            )}
          </div>
          <div className="flex flex-col space-y-2">
            <label className="px-4 py-2 bg-white border rounded-lg cursor-pointer">
              Choose Files
              <input type="file" accept=".pdf" multiple className="hidden" onChange={handleFileChange} />
            </label>
            <button
              onClick={handleUpload}
              disabled={loading || files.length === 0}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </div>

        {/* Uploaded Files */}
        {uploadedFiles.length > 0 && (
          <div className="w-full max-w-2xl">
            <h3 className="text-lg font-semibold mb-2">Your PDFs</h3>
            <div className="bg-white rounded-lg shadow p-4 space-y-2">
              {uploadedFiles.map((file, i) => (
                <div key={i} className="flex justify-between items-center p-2 border rounded">
                  <span>{file.filename}</span>
                  <button
                    onClick={() => handleDeleteFile(file.filename)}
                    className="text-red-500 hover:text-red-700"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Query */}
        <div className="w-full max-w-2xl space-y-4">
          <div className="flex space-x-2">
            <input
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Ask a question about your PDFs..."
              className="flex-1 px-3 py-2 border rounded-md"
              onKeyPress={e => e.key === 'Enter' && handleQuery()}
            />
            <button
              onClick={handleQuery}
              disabled={loading || !question.trim()}
              className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? 'Thinking...' : 'Ask'}
            </button>
          </div>
          
          {error && (
            <div className="text-red-600 text-center">{error}</div>
          )}
          
          {answer && (
            <div ref={answerRef} className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center mb-2">
                <ChatBubbleLeftRightIcon className="h-5 w-5 text-blue-600 mr-2" />
                <span className="font-semibold">Answer:</span>
              </div>
              <p className="text-gray-700 whitespace-pre-wrap">{answer}</p>
            </div>
          )}
        </div>

        {/* Management Buttons */}
        <div className="w-full max-w-2xl flex justify-center space-x-4">
          <button
            onClick={handleDeleteCollection}
            className="px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700"
          >
            Delete Collection
          </button>
          <button
            onClick={handleDeleteAll}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
          >
            Delete All Data
          </button>
        </div>
      </div>
    </div>
  )
}

// Main App Component with Authentication
export default function App() {
  const [authState, setAuthState] = useState('login') // 'login', 'register', 'authenticated'
  const [username, setUsername] = useState('')
  const [token, setToken] = useState('')

  // Check for existing token on app load
  useEffect(() => {
    const savedToken = localStorage.getItem('token')
    const savedUsername = localStorage.getItem('username')
    
    if (savedToken && savedUsername) {
      // Verify token is still valid
      axios.defaults.headers.common['Authorization'] = `Bearer ${savedToken}`
      axios.post(`${API_BASE}/verify-token`)
        .then(() => {
          setToken(savedToken)
          setUsername(savedUsername)
          setAuthState('authenticated')
        })
        .catch(() => {
          // Token is invalid, clear storage
          localStorage.removeItem('token')
          localStorage.removeItem('username')
        })
    }
  }, [])

  const handleLoginSuccess = (user, authToken) => {
    setUsername(user)
    setToken(authToken)
    setAuthState('authenticated')
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    setToken('')
    setUsername('')
    setAuthState('login')
    delete axios.defaults.headers.common['Authorization']
  }

  const switchToRegister = () => setAuthState('register')
  const switchToLogin = () => setAuthState('login')

  if (authState === 'register') {
    return <Register onSwitchToLogin={switchToLogin} />
  }

  if (authState === 'login') {
    return <Login onSwitchToRegister={switchToRegister} onLoginSuccess={handleLoginSuccess} />
  }

  if (authState === 'authenticated') {
    return <PDFChatbot username={username} token={token} onLogout={handleLogout} />
  }

  return null
}
