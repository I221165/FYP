// src/App.jsx
import { useState, useEffect, useRef } from 'react'
import { ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline'
import axios from 'axios'
import Register from './Register'
import Login from './Login'
import './App.css'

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
  const mediaRecorderRef = useRef(null)
  const [isRecording, setIsRecording] = useState(false)
  const recordedChunksRef = useRef([])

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

  // Record & Transcribe
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      recordedChunksRef.current = []
      mr.ondataavailable = e => {
        if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data)
      }
      mr.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' })
        const fd = new FormData()
        fd.append('file', blob, 'recording.webm')
        try {
          const res = await axios.post(`${API_BASE}/transcribe`, fd)
          const text = (res.data && res.data.text) || ''
          if (text) {
            setQuestion(prev => prev ? `${prev} ${text}` : text)
          }
        } catch (err) {
          setError('Transcription failed')
        }
      }
      mr.start(250)
      mediaRecorderRef.current = mr
      setIsRecording(true)
    } catch (err) {
      setError('Microphone access denied')
    }
  }

  const stopRecording = () => {
    const mr = mediaRecorderRef.current
    if (mr && mr.state !== 'inactive') {
      mr.stop()
      mr.stream.getTracks().forEach(t => t.stop())
    }
    setIsRecording(false)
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

  // Add a logout handler that calls the backend
  const handleLogoutClick = async () => {
    try {
      await axios.post(`${API_BASE}/logout`)
    } catch (err) {
      // Optionally handle error
    }
    onLogout()
  }

  return (
    <div style={{ minHeight: '100vh', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 20, left: 20, cursor: 'pointer', fontSize: '2rem', color: '#4f46e5' }} onClick={handleLogoutClick} title="Back to Login">
        &#8592;
      </div>
      <button
        onClick={handleLogoutClick}
        style={{ position: 'absolute', top: 20, right: 20, background: '#e11d48', color: 'white', border: 'none', borderRadius: '6px', padding: '0.75em 1.5em', fontWeight: 'bold', cursor: 'pointer' }}
      >
        Logout
      </button>
      <div style={{ width: '100%', textAlign: 'center', marginTop: '32px' }}>
        <h1 style={{ fontWeight: 'bold', fontSize: '2rem', margin: 0, textAlign: 'center' }}>
          PDF Parser Chatbot
        </h1>
      </div>
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '2em', gap: '1em' }}>
        {/* Upload */}
        <div style={{ width: '100%', maxWidth: '600px', background: '#fff', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.07)', padding: '1.5em', marginBottom: '1em' }}>
          <div style={{ display: 'flex', gap: '1em' }}>
            <div style={{ flex: 1 }}>
              <button
                onClick={() => setIsDropdownOpen(o => !o)}
                style={{ width: '100%', textAlign: 'left', padding: '0.75em 1em', background: '#f9f9f9', border: '1px solid #ddd', borderRadius: '6px', marginBottom: '0.5em' }}
              >
                Selected Files ({files.length})
              </button>
              {isDropdownOpen && (
                <div style={{ marginTop: '0.5em', background: '#fff', border: '1px solid #eee', borderRadius: '6px', boxShadow: '0 2px 8px rgba(0,0,0,0.07)', maxHeight: '180px', overflow: 'auto' }}>
                  {files.length === 0
                    ? <div style={{ padding: '1em', color: '#888' }}>No files selected</div>
                    : files.map((f,i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5em 1em', borderBottom: '1px solid #f0f0f0' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>{f.name}</span>
                          <button onClick={()=>handleRemoveFile(i)} style={{ color: '#e11d48', background: 'none', border: 'none', cursor: 'pointer' }}>Remove</button>
                        </div>
                      ))
                  }
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5em' }}>
              <label style={{ padding: '0.75em 1em', background: '#f9f9f9', border: '1px solid #ddd', borderRadius: '6px', cursor: 'pointer', textAlign: 'center' }}>
                Choose Files
                <input type="file" accept=".pdf" multiple style={{ display: 'none' }} onChange={handleFileChange} />
              </label>
              <button
                onClick={handleUpload}
                disabled={loading || files.length === 0}
                className="glow-btn"
                style={{ padding: '0.75em 1em', background: '#2563eb', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: loading || files.length === 0 ? 'not-allowed' : 'pointer', opacity: loading || files.length === 0 ? 0.6 : 1 }}
              >
                {loading ? 'Uploading...' : 'Upload'}
              </button>
            </div>
          </div>
        </div>

        {/* Uploaded Files */}
        {uploadedFiles.length > 0 && (
          <div style={{ width: '100%', maxWidth: '600px', background: '#fff', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.07)', padding: '1.5em', marginBottom: '1em' }}>
            <h3 style={{ fontSize: '1.1em', fontWeight: '600', marginBottom: '0.5em' }}>Your PDFs</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5em' }}>
              {uploadedFiles.map((file, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5em 1em', border: '1px solid #f0f0f0', borderRadius: '4px' }}>
                  <span>{file.filename}</span>
                  <button
                    onClick={() => handleDeleteFile(file.filename)}
                    style={{ color: '#e11d48', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Query */}
        <div style={{ width: '100%', maxWidth: '600px', background: '#fff', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.07)', padding: '1.5em', marginBottom: '1em' }}>
          <div style={{ display: 'flex', gap: '0.5em', alignItems: 'center' }}>
            <input
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Ask a question about your PDFs..."
              style={{ flex: 1, padding: '0.75em 1em', border: '1px solid #ccc', borderRadius: '6px', fontSize: '1em' }}
              onKeyPress={e => e.key === 'Enter' && handleQuery()}
            />
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className="glow-btn"
              title={isRecording ? 'Stop recording' : 'Start recording'}
              style={{ padding: '0.75em 1em', background: isRecording ? '#ef4444' : '#0ea5e9', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
            >
              {isRecording ? 'Stop' : 'Record'}
            </button>
            <button
              onClick={handleQuery}
              disabled={loading || !question.trim()}
              className="glow-btn"
              style={{ padding: '0.75em 1.5em', background: '#16a34a', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: loading || !question.trim() ? 'not-allowed' : 'pointer', opacity: loading || !question.trim() ? 0.6 : 1 }}
            >
              {loading ? 'Thinking...' : 'Ask'}
            </button>
          </div>
          {error && (
            <div style={{ color: '#e11d48', textAlign: 'center', marginTop: '0.5em' }}>{error}</div>
          )}
          {answer && (
            <div ref={answerRef} style={{ background: '#f9f9f9', borderRadius: '6px', boxShadow: '0 1px 4px rgba(0,0,0,0.04)', padding: '1em', marginTop: '1em' }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5em' }}>
                <ChatBubbleLeftRightIcon className="h-5 w-5" style={{ color: '#2563eb', marginRight: '0.5em' }} />
                <span style={{ fontWeight: '600' }}>Answer:</span>
              </div>
              <p style={{ color: '#222', whiteSpace: 'pre-wrap', margin: 0 }}>{answer}</p>
            </div>
          )}
        </div>

        {/* Management Buttons */}
        <div style={{ width: '100%', maxWidth: '600px', display: 'flex', justifyContent: 'center', gap: '1em', marginBottom: '1em' }}>
          <button
            onClick={handleDeleteCollection}
            className="glow-btn"
            style={{ padding: '0.75em 1.5em', background: '#eab308', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            Delete Collection
          </button>
          <button
            onClick={handleDeleteAll}
            className="glow-btn"
            style={{ padding: '0.75em 1.5em', background: '#e11d48', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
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
