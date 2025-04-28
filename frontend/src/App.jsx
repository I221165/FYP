
// src/App.jsx
import { useState, useEffect, useRef } from 'react'
import { ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline'
import axios from 'axios'

const API_BASE = 'http://localhost:5050'

export default function App() {
  const [username, setUsername] = useState('')
  const [files, setFiles] = useState([])
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const answerRef = useRef()

  // ======= Debounced fetch of disk PDFs =======
useEffect(() => {
  // clear out if blank
  if (!username.trim()) {
    setUploadedFiles([])
    return
  }

  // wait 300ms after the last keystroke
  const handle = setTimeout(() => {
    axios
      .get(`${API_BASE}/list-pdfs/${username.trim()}`)
      .then(res => setUploadedFiles(res.data.files))
      .catch(() => {
        /* optionally setError('Could not load files') */
      })
  }, 300)

  // if username changes again within 300ms, cancel the previous fetch
  return () => clearTimeout(handle)
}, [username, loading])


  // File selection & removal
  const handleFileChange = e => {
    if (!username.trim()) return setError('Enter your name first')
    setFiles(f => [...f, ...Array.from(e.target.files)])
    setError('')
  }
  const handleRemoveFile = idx =>
    setFiles(f => f.filter((_, i) => i !== idx))

  // Upload PDFs
  const handleUpload = async () => {
    if (!username.trim()) return setError('Enter your name')
    if (files.length === 0) return setError('Select at least one PDF')

    setLoading(true); setError('')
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
    if (!username.trim()) return setError('Enter your name')
    if (!question.trim())  return setError('Enter a question')

    setLoading(true); setError('')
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
    if (!username.trim()) return setError('Enter your name first')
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
    if (!username.trim()) return setError('Enter your name first')
    if (!confirm('Delete ALL your data?')) return

    setLoading(true); setError('')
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
    if (!username.trim()) return setError('Enter your name first')
    if (!confirm('Delete your entire collection?')) return

    setLoading(true); setError('')
    try {
      await axios.post(`${API_BASE}/delete-collection`, {
        username: username.trim()
      })
      // Collection gone—but PDFs remain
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
        <h1 className="text-3xl font-bold text-center text-gray-900 py-4">
          PDF Parser Chatbot
        </h1>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center space-y-6 px-4">

        {/* Username */}
        <div className="w-full max-w-2xl">
          <label className="block mb-2 font-medium">Enter Your Name</label>
          <input
            type="text"
            value={username}
            onChange={e => setUsername(e.target.value)}
            className="w-full px-3 py-2 border rounded-md"
            placeholder="e.g. hamza"
          />
        </div>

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
              disabled={loading||!username.trim()||files.length===0}
              className={`px-4 py-2 rounded-lg text-white ${
                (loading||!username.trim()||files.length===0)
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-indigo-500 to-purple-600'
              }`}
            >
              {loading ? 'Uploading…' : 'Upload'}
            </button>
          </div>
        </div>

        {/* Your Uploaded PDFs */}
        <div className="w-full max-w-2xl bg-white rounded-lg shadow p-4">
          <h2 className="font-semibold mb-2">Your Uploaded PDFs</h2>
          {uploadedFiles.length === 0
            ? <p className="text-gray-500">No files uploaded yet.</p>
            : uploadedFiles.map(({filename, upload_time}) => (
                <div key={filename} className="flex justify-between py-2 border-b">
                  <span>
                    {filename}{' '}
                    <small className="text-xs text-gray-400">
                      ({new Date(upload_time).toLocaleString()})
                    </small>
                  </span>
                  <button onClick={()=>handleDeleteFile(filename)} className="text-red-500 hover:underline">
                    Delete
                  </button>
                </div>
              ))
          }
          <div className="mt-4 flex space-x-2">
            {uploadedFiles.length > 0 && (
              <>
                <button
                  onClick={handleDeleteAll}
                  disabled={loading}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg"
                >
                  {loading ? '…Working' : 'Delete All My Data'}
                </button>
                <button
                  onClick={handleDeleteCollection}
                  disabled={loading}
                  className="px-4 py-2 bg-yellow-600 text-white rounded-lg"
                >
                  {loading ? '…Working' : 'Delete Collection'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Q&A */}
        <div className="w-full max-w-2xl bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-2">Ask a Question</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="What would you like to know?"
              className="flex-1 rounded-lg border-gray-300 shadow-sm px-3 py-2"
            />
            <button
              onClick={handleQuery}
              disabled={loading||!username.trim()}
              className={`inline-flex items-center px-4 py-2 rounded-lg text-white ${
                (loading||!username.trim())
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-indigo-500 to-purple-600'
              }`}
            >
              <ChatBubbleLeftRightIcon className="w-5 h-5 mr-1" />
              Ask
            </button>
          </div>
          {answer && (
            <div ref={answerRef} className="mt-6 p-4 bg-indigo-50 rounded-lg">
              <h3 className="text-indigo-700 font-medium mb-1">Answer:</h3>
              <p>{answer}</p>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mt-4 p-4 bg-red-50 rounded-lg">
            <p className="text-red-600">{error}</p>
          </div>
        )}
      </div>
    </div>
)
}
