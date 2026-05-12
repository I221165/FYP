import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  ArrowLeft, 
  Upload, 
  Send, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX,
  FileText,
  Languages,
  Bot,
  User,
  Paperclip,
  X,
  Loader2,
  Plus,
  MessageSquare,
  MoreVertical,
  Edit3,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Download
} from 'lucide-react'
import TutorialOverlay from '../components/TutorialOverlay'
import CitationBlock from '../components/CitationBlock'
import ChatMessageMarkdown from '../components/ChatMessageMarkdown'
import { pdfAPI, chatAPI } from '../services/api'
import { downloadBlob } from '../utils/downloadBlob'
import { documentsFromSessionAttachments } from '../utils/chatSessionDocuments'

interface Citation {
  source: string
  scope: string
  page: number | null
  quote: string
}

interface Message {
  id: string
  text: string
  isUser: boolean
  timestamp: Date
  language: 'en' | 'ur'
  hasVoice?: boolean
  audioUrl?: string
  citations?: Citation[]
}

interface Document {
  id: string
  name: string
  backendName?: string
  size: number
  type: string
  isIndexed?: boolean
  uploadTime?: string
}

interface ChatSession {
  session_id: string
  session_name: string
  created_at: string
  updated_at: string
  message_count: number
}

interface ChatPageProps {
  onBackToMain?: () => void
  isTutorialMode?: boolean
}

const ChatPageWithSessions: React.FC<ChatPageProps> = ({ onBackToMain, isTutorialMode = false }) => {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputText, setInputText] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [recordingLanguage, setRecordingLanguage] = useState<'ur' | 'en' | null>(null) // Track which language mic is active
  const [isPlaying, setIsPlaying] = useState<string | null>(null)
  const [isGeneratingAudio, setIsGeneratingAudio] = useState<string | null>(null) // Track which message is generating audio
  const [uploadedDocs, setUploadedDocs] = useState<Document[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ur'>('en')
  const [showTutorial, setShowTutorial] = useState(true)
  const [error, setError] = useState('')
  const [username, setUsername] = useState('')
  
  // Chat session states
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [isCreatingSession, setIsCreatingSession] = useState(false)
  const [newSessionName, setNewSessionName] = useState('')
  const [showSessionSidebar, setShowSessionSidebar] = useState(true)
  
  // Get username from localStorage
  useEffect(() => {
    const storedUsername = localStorage.getItem('username')
    if (storedUsername) {
      setUsername(storedUsername)
      fetchChatSessions(storedUsername, true)
    }
  }, [])

  const detectLanguage = (text: string): 'en' | 'ur' => {
    let urdu = 0, latin = 0
    for (const ch of text) {
      const c = ch.codePointAt(0)!
      if ((c >= 0x0600 && c <= 0x06FF) || (c >= 0x0750 && c <= 0x077F) ||
          (c >= 0x08A0 && c <= 0x08FF) || (c >= 0xFB50 && c <= 0xFDFF) ||
          (c >= 0xFE70 && c <= 0xFEFF)) urdu++
      else if ((c >= 0x41 && c <= 0x5A) || (c >= 0x61 && c <= 0x7A)) latin++
    }
    const total = urdu + latin
    return total > 0 && urdu / total >= 0.4 ? 'ur' : 'en'
  }

  /** Load messages + session-attached documents (with real file sizes from list-pdfs). */
  const loadFullSession = async (sessionId: string, userOverride?: string) => {
    const user = userOverride || username || localStorage.getItem('username') || ''
    try {
      const [msgRes, sessionData, listRes] = await Promise.all([
        chatAPI.getSessionMessages(sessionId),
        chatAPI.getChatSession(sessionId),
        user ? pdfAPI.listPDFs(user) : Promise.resolve({ files: [] as any[] }),
      ])

      const rawMessages = msgRes.messages || []
      const formattedMessages: Message[] = rawMessages
        .map((msg: any, index: number) => [
          {
            id: `${sessionId}_${index}`,
            text: msg.question,
            isUser: true,
            timestamp: new Date(msg.timestamp),
            language: detectLanguage(msg.question),
          },
          {
            id: `${sessionId}_${index}_answer`,
            text: msg.answer,
            isUser: false,
            timestamp: new Date(msg.timestamp),
            language: detectLanguage(msg.answer),
            citations: msg.citations || [],
          },
        ])
        .flat() as Message[]

      formattedMessages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      setMessages(formattedMessages)

      const attached = sessionData.attached_docs
      setUploadedDocs(documentsFromSessionAttachments(sessionId, attached, listRes.files || []))
    } catch (err) {
      console.error('Failed to load session:', err)
    }
  }

  // Fetch chat sessions (API returns an array of sessions).
  // initFirst: only true on first load — selects first session and loads it (does not run on refresh after send).
  const fetchChatSessions = async (user: string, initFirst = false) => {
    try {
      const response = await chatAPI.getChatSessions()
      const sessionsList = Array.isArray(response) ? response : (response as any)?.sessions || []
      setChatSessions(sessionsList)

      if (initFirst && sessionsList.length > 0) {
        const firstId = sessionsList[0].session_id
        setActiveSessionId(firstId)
        loadFullSession(firstId, user)
      }
    } catch (err) {
      console.error('Failed to fetch chat sessions:', err)
    }
  }

  const loadSessionMessages = async (sessionId: string) => {
    const user = username || localStorage.getItem('username') || ''
    await loadFullSession(sessionId, user)
  }

  // Create new chat session
  const createNewSession = async () => {
    if (!newSessionName.trim()) return
    
    try {
      const response = await chatAPI.createChatSession(newSessionName.trim())
      setChatSessions(prev => [response, ...prev])
      setActiveSessionId(response.session_id)
      setMessages([])
      setUploadedDocs([])
      setNewSessionName('')
      setIsCreatingSession(false)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create chat session')
    }
  }

  // Delete chat session
  const deleteSession = async (sessionId: string) => {
    try {
      await chatAPI.deleteChatSession(sessionId)
      setChatSessions(prev => prev.filter(s => s.session_id !== sessionId))
      
      // If deleted session was active, switch to another session
      if (activeSessionId === sessionId) {
        const remainingSessions = chatSessions.filter(s => s.session_id !== sessionId)
        if (remainingSessions.length > 0) {
          const nextId = remainingSessions[0].session_id
          setActiveSessionId(nextId)
          loadSessionMessages(nextId)
        } else {
          setActiveSessionId(null)
          setMessages([])
          setUploadedDocs([])
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete chat session')
    }
  }

  // Switch to a different session
  const switchToSession = (sessionId: string) => {
    setActiveSessionId(sessionId)
    loadSessionMessages(sessionId)
  }

  /** Refresh only the active session's attachment strip (sizes from disk). */
  const refreshActiveSessionDocuments = async () => {
    if (!activeSessionId) return
    const user = username || localStorage.getItem('username') || ''
    if (!user) return
    await loadFullSession(activeSessionId, user)
  }
  
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Welcome message for new sessions
  useEffect(() => {
    if (activeSessionId && messages.length === 0) {
      const welcomeMessage: Message = {
        id: 'welcome',
        text: selectedLanguage === 'en' 
          ? "Hello! I'm your AI learning assistant. You can upload documents, ask questions in English or Urdu, and I'll help you learn!"
          : "سلام! میں آپ کا AI تعلیمی معاون ہوں۔ آپ دستاویزات اپ لوڈ کر سکتے ہیں، انگریزی یا اردو میں سوالات پوچھ سکتے ہیں، اور میں آپ کو سیکھنے میں مدد کروں گا!",
        isUser: false,
        timestamp: new Date(),
        language: selectedLanguage
      }
      setMessages([welcomeMessage])
    }
  }, [activeSessionId, selectedLanguage])

  const handleTutorialComplete = () => {
    setShowTutorial(false)
    localStorage.setItem('tutorialCompleted', 'true')
  }

  const handleTutorialSkip = () => {
    setShowTutorial(false)
    localStorage.setItem('tutorialCompleted', 'true')
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files || !username) return

    setIsUploading(true)
    setError('')
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const uploadResult = await pdfAPI.uploadPDF(file, username)
        const canonicalName = uploadResult?.metadata?.filename || file.name

        if (activeSessionId) {
          await chatAPI.attachDocsToSession(activeSessionId, [canonicalName])
        }
      }

      if (activeSessionId) {
        await refreshActiveSessionDocuments()
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to upload file')
    } finally {
      setIsUploading(false)
    }
  }

  const removeDocument = async (docId: string) => {
    if (!username) return
    
    const doc = uploadedDocs.find(d => d.id === docId)
    if (!doc) return
    
    // Confirm deletion
    if (!window.confirm(`Are you sure you want to delete "${doc.name}"? This will permanently remove it from all systems (filesystem, database, and search index).`)) {
      return
    }
    
    try {
      if (activeSessionId) {
        try {
          await chatAPI.detachDocFromSession(activeSessionId, doc.backendName || doc.name)
        } catch {
          /* ignore detach errors */
        }
      }
      await pdfAPI.deleteFile(username, doc.backendName || doc.name)

      setUploadedDocs(prev => prev.filter(d => d.id !== docId))
      if (activeSessionId) {
        await refreshActiveSessionDocuments()
      }
      
      console.log(`✅ Successfully deleted: ${doc.name}`)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete file')
      console.error('Delete error:', err)
    }
  }

  const startRecording = async (language: 'ur' | 'en') => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      mediaRecorderRef.current = mediaRecorder
      setRecordingLanguage(language)

      const audioChunks: Blob[] = []
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunks.push(event.data)
        }
      }

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' })
        
        try {
          // Send audio to backend for enhanced transcription with language hint
          const response = await chatAPI.transcribeAudio(audioBlob, recordingLanguage || language)
          
          if (response.success && response.text) {
            const transcribedText = response.text.trim()
            if (transcribedText.length > 0) {
              setInputText(prev => prev ? `${prev} ${transcribedText}` : transcribedText)
            } else {
              setError('No speech detected. Please try speaking clearly.')
            }
          } else {
            const errorMsg = response.error || 'Transcription failed. Please try again.'
            setError(errorMsg)
          }
        } catch (err: any) {
          setError(err.response?.data?.detail || 'Transcription failed')
        }
        
        setIsRecording(false)
        setRecordingLanguage(null)
        stream.getTracks().forEach(track => track.stop())
      }

      mediaRecorder.start(250)
      setIsRecording(true)
    } catch (error) {
      console.error('Error starting recording:', error)
      setError('Microphone access denied')
      setRecordingLanguage(null)
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
    }
  }

  const playAudio = (message: Message) => {
    if (isPlaying === message.id) {
      setIsPlaying(null)
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.currentTime = 0
      }
    } else {
      if (message.audioUrl) {
        setIsPlaying(message.id)
        // Create audio element and play
        const audio = new Audio(message.audioUrl)
        audio.play()
        audio.onended = () => setIsPlaying(null)
        audio.onerror = () => {
          console.error('Audio playback failed')
          setIsPlaying(null)
        }
        // Store reference for pause functionality
        audioRef.current = audio
      } else {
        // If no audio URL, generate TTS on-demand and cache it
        if (message.text) {
          setIsGeneratingAudio(message.id)
          chatAPI.textToSpeech(message.text, message.language)
            .then((ttsResponse) => {
              setIsGeneratingAudio(null)
              
              // Cache the audio URL in the message for future use
              setMessages(prev => prev.map(msg => 
                msg.id === message.id 
                  ? { ...msg, audioUrl: ttsResponse.audio_url, hasVoice: true }
                  : msg
              ))
              
              setIsPlaying(message.id)
              const audio = new Audio(ttsResponse.audio_url)
              audio.play()
              audio.onended = () => setIsPlaying(null)
              audio.onerror = () => {
                console.error('TTS audio playback failed')
                setIsPlaying(null)
              }
              audioRef.current = audio
            })
            .catch((err) => {
              console.error('TTS generation failed:', err)
              setIsGeneratingAudio(null)
              setIsPlaying(null)
            })
        }
      }
    }
  }

  const handleExportSessionPdf = async () => {
    if (!activeSessionId) return
    setIsExportingPdf(true)
    setError('')
    try {
      const blob = await chatAPI.exportSessionPdf(activeSessionId)
      downloadBlob(blob, `chat-session-${activeSessionId.slice(-8)}.pdf`)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to export PDF')
    } finally {
      setIsExportingPdf(false)
    }
  }

  const sendMessage = async () => {
    if (!inputText.trim() || !username || !activeSessionId) return

    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputText,
      isUser: true,
      timestamp: new Date(),
      language: detectLanguage(inputText)
    }

    setMessages(prev => [...prev, userMessage])
    const question = inputText
    setInputText('')
    setIsLoading(true)
    setError('')

    try {
      // Send message (audio generated on-demand when user clicks speaker)
      const response = await chatAPI.sendMessageToSession(activeSessionId, question, false, selectedLanguage)
      
      const botText = response.answer || 'No response from AI'
      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: botText,
        isUser: false,
        timestamp: new Date(),
        language: (response.answer_language === 'ur' || response.answer_language === 'en')
          ? response.answer_language
          : detectLanguage(botText),
        citations: response.citations || [],
      }
      
      setMessages(prev => [...prev, botResponse])
      
      // Refresh chat sessions to update message count
      fetchChatSessions(username)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to get response from AI')
      
      const errorResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: 'Sorry, I encountered an error processing your question. Please try again.',
        isUser: false,
        timestamp: new Date(),
        language: 'en'
      }
      setMessages(prev => [...prev, errorResponse])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const activeSession = chatSessions.find(s => s.session_id === activeSessionId)

  return (
    <div className="min-h-screen bg-[#FBFCFF] flex">
      {/* Chat Session Sidebar */}
      <AnimatePresence>
        {showSessionSidebar && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 300, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="bg-white border-r border-gray-200 flex flex-col"
          >
            {/* Sidebar Header */}
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-[#272727]">Chat Sessions</h2>
                <button
                  onClick={() => setShowSessionSidebar(false)}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
              
              {/* New Chat Button */}
              <motion.button
                onClick={() => setIsCreatingSession(true)}
                className="w-full flex items-center space-x-2 px-4 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Plus className="w-4 h-4" />
                <span className="font-medium">New Chat</span>
              </motion.button>
            </div>

            {/* Session List */}
            <div className="flex-1 overflow-y-auto p-2">
              <AnimatePresence>
                {isCreatingSession && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-3 bg-gray-50 rounded-lg mb-2"
                  >
                    <input
                      type="text"
                      value={newSessionName}
                      onChange={(e) => setNewSessionName(e.target.value)}
                      placeholder="Enter chat name..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D69B1]"
                      onKeyPress={(e) => e.key === 'Enter' && createNewSession()}
                      autoFocus
                    />
                    <div className="flex space-x-2 mt-2">
                      <button
                        onClick={createNewSession}
                        className="px-3 py-1 bg-[#4D69B1] text-white rounded text-sm hover:bg-[#3A5A9A]"
                      >
                        Create
                      </button>
                      <button
                        onClick={() => {
                          setIsCreatingSession(false)
                          setNewSessionName('')
                        }}
                        className="px-3 py-1 bg-gray-300 text-gray-700 rounded text-sm hover:bg-gray-400"
                      >
                        Cancel
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {chatSessions.map((session) => (
                <motion.div
                  key={session.session_id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-3 rounded-lg mb-2 cursor-pointer transition-colors ${
                    activeSessionId === session.session_id
                      ? 'bg-[#4D69B1] text-white'
                      : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                  onClick={() => switchToSession(session.session_id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <MessageSquare className="w-4 h-4 flex-shrink-0" />
                        <p className="font-medium truncate">{session.session_name}</p>
                      </div>
                      <p className={`text-xs mt-1 ${
                        activeSessionId === session.session_id ? 'text-white/70' : 'text-gray-500'
                      }`}>
                        {session.message_count} messages
                      </p>
                    </div>
                    
                    {activeSessionId === session.session_id && (
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteSession(session.session_id)
                          }}
                          className="p-1 hover:bg-white/20 rounded"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="bg-white/95 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50 h-16">
          <div className="flex items-center justify-between h-full px-6">
            <div className="flex items-center space-x-4">
              {!showSessionSidebar && (
                <button
                  onClick={() => setShowSessionSidebar(true)}
                  className="p-2 hover:bg-gray-100 rounded"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              
              <motion.button
                onClick={onBackToMain}
                className="flex items-center space-x-2 px-4 py-2 text-gray-600 hover:text-[#4D69B1] hover:bg-[#4D69B1]/10 rounded-lg transition-colors"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="font-medium text-sm">Back to Home</span>
              </motion.button>
              
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-lg flex items-center justify-center">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold text-[#272727]">
                  {activeSession?.session_name || 'AI Chat Assistant'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {activeSessionId && (
                <motion.button
                  type="button"
                  onClick={handleExportSessionPdf}
                  disabled={isExportingPdf}
                  className="flex items-center space-x-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200 disabled:opacity-50"
                  whileHover={{ scale: isExportingPdf ? 1 : 1.02 }}
                  whileTap={{ scale: isExportingPdf ? 1 : 0.98 }}
                  title={selectedLanguage === 'en' ? 'Download session as PDF' : 'سیشن پی ڈی ایف'}
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span className="text-sm font-medium">
                    {selectedLanguage === 'en' ? 'PDF' : 'پی ڈی ایف'}
                  </span>
                </motion.button>
              )}
              <motion.button
                onClick={() => setSelectedLanguage(prev => prev === 'en' ? 'ur' : 'en')}
                className="flex items-center space-x-2 px-4 py-2 bg-[#4D69B1]/10 hover:bg-[#4D69B1]/20 rounded-lg transition-colors border border-[#4D69B1]/20"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Languages className="w-4 h-4 text-[#4D69B1]" />
                <span className="text-sm font-medium text-[#4D69B1]">
                  {selectedLanguage === 'en' ? 'English' : 'اردو'}
                </span>
              </motion.button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-hidden flex flex-col">
          {/* Error Display */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 mx-6 mt-4 rounded-lg flex items-center justify-between"
            >
              <span>{error}</span>
              <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {/* Document Upload Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white mx-6 mt-4 rounded-2xl shadow-sm border border-gray-200 p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
                <FileText className="w-5 h-5 text-[#4D69B1]" />
                <span>
                  {selectedLanguage === 'en' ? 'Upload Documents' : 'دستاویزات اپ لوڈ کریں'}
                </span>
              </h2>
              <motion.button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="flex items-center space-x-2 px-4 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors disabled:opacity-50"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span className="text-sm font-medium">
                  {selectedLanguage === 'en' ? 'Upload' : 'اپ لوڈ'}
                </span>
              </motion.button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.txt,.md"
              onChange={handleFileUpload}
              className="hidden"
            />

            <AnimatePresence>
              {uploadedDocs.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-2"
                >
                  <p className="text-sm text-gray-600">
                    {selectedLanguage === 'en' ? 'Uploaded Documents:' : 'اپ لوڈ شدہ دستاویزات:'}
                  </p>
                  {uploadedDocs.map((doc) => (
                    <motion.div
                      key={doc.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        <Paperclip className="w-4 h-4 text-gray-500" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{doc.name}</p>
                          <p className="text-xs text-gray-500">
                            {(doc.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>
                      <motion.button
                        onClick={() => removeDocument(doc.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                      >
                        <X className="w-4 h-4" />
                      </motion.button>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Chat Messages */}
          <div className="bg-white mx-6 mt-4 rounded-2xl shadow-sm border border-gray-200 flex-1 flex flex-col">
            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <AnimatePresence>
                {messages.map((message) => (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className={`flex ${message.isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex items-start space-x-3 max-w-[80%] ${message.isUser ? 'flex-row-reverse space-x-reverse' : ''}`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        message.isUser 
                          ? 'bg-[#4D69B1]' 
                          : 'bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A]'
                      }`}>
                        {message.isUser ? (
                          <User className="w-4 h-4 text-white" />
                        ) : (
                          <Bot className="w-4 h-4 text-white" />
                        )}
                      </div>
                      
                      <div className={`rounded-2xl px-4 py-3 ${
                        message.isUser
                          ? 'bg-[#4D69B1] text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}>
                        <ChatMessageMarkdown
                          content={message.text}
                          variant={message.isUser ? 'user' : 'assistant'}
                          dir={message.language === 'ur' ? 'rtl' : 'ltr'}
                        />

                        {!message.isUser && message.citations && message.citations.length > 0 && (
                          <CitationBlock citations={message.citations} locale={message.language === 'ur' ? 'ur' : 'en'} />
                        )}
                        
                        <div className="flex items-center space-x-2 mt-2">
                          <span className="text-xs opacity-70">
                            {message.timestamp.toLocaleTimeString()}
                          </span>
                          {(message.hasVoice || message.text) && (
                            <motion.button
                              onClick={() => playAudio(message)}
                              disabled={isGeneratingAudio === message.id}
                              className="text-xs opacity-70 hover:opacity-100 transition-opacity disabled:opacity-50 disabled:cursor-wait"
                              whileHover={{ scale: isGeneratingAudio === message.id ? 1 : 1.1 }}
                              whileTap={{ scale: isGeneratingAudio === message.id ? 1 : 0.9 }}
                              title={isGeneratingAudio === message.id ? "Generating audio..." : "Play audio"}
                            >
                              {isGeneratingAudio === message.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : isPlaying === message.id ? (
                                <VolumeX className="w-3 h-3" />
                              ) : (
                                <Volume2 className="w-3 h-3" />
                              )}
                            </motion.button>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-start"
                >
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] flex items-center justify-center">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                    <div className="bg-gray-100 rounded-2xl px-4 py-3">
                      <div className="flex items-center space-x-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#4D69B1]" />
                        <span className="text-sm text-gray-600">
                          {selectedLanguage === 'en' ? 'Thinking...' : 'سوچ رہا ہوں...'}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t border-gray-200 p-4">
              <div className="flex items-end space-x-3">
                {/* Urdu Mic Button */}
                <motion.button
                  onClick={isRecording && recordingLanguage === 'ur' ? stopRecording : () => startRecording('ur')}
                  disabled={isRecording && recordingLanguage !== 'ur'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                    isRecording && recordingLanguage === 'ur'
                      ? 'bg-red-500 hover:bg-red-600 text-white shadow-lg' 
                      : isRecording
                      ? 'bg-gray-300 text-gray-400 cursor-not-allowed'
                      : 'bg-green-100 hover:bg-green-200 text-green-700 hover:shadow-md'
                  }`}
                  whileHover={{ scale: isRecording && recordingLanguage !== 'ur' ? 1 : 1.05 }}
                  whileTap={{ scale: isRecording && recordingLanguage !== 'ur' ? 1 : 0.95 }}
                  title="Urdu Microphone"
                >
                  {isRecording && recordingLanguage === 'ur' ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </motion.button>

                {/* English Mic Button */}
                <motion.button
                  onClick={isRecording && recordingLanguage === 'en' ? stopRecording : () => startRecording('en')}
                  disabled={isRecording && recordingLanguage !== 'en'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                    isRecording && recordingLanguage === 'en'
                      ? 'bg-red-500 hover:bg-red-600 text-white shadow-lg' 
                      : isRecording
                      ? 'bg-gray-300 text-gray-400 cursor-not-allowed'
                      : 'bg-blue-100 hover:bg-blue-200 text-blue-700 hover:shadow-md'
                  }`}
                  whileHover={{ scale: isRecording && recordingLanguage !== 'en' ? 1 : 1.05 }}
                  whileTap={{ scale: isRecording && recordingLanguage !== 'en' ? 1 : 0.95 }}
                  title="English Microphone"
                >
                  {isRecording && recordingLanguage === 'en' ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </motion.button>

                <div className="flex-1 relative">
                  <textarea
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder={selectedLanguage === 'en' 
                      ? 'Ask a question about your documents or any topic...' 
                      : 'اپنے دستاویزات یا کسی بھی موضوع کے بارے میں سوال پوچھیں...'
                    }
                    className="w-full px-4 py-3 pr-12 border-2 border-gray-300 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-[#4D69B1] focus:border-[#4D69B1] transition-all duration-300 hover:border-gray-400"
                    rows={1}
                    style={{ minHeight: '48px', maxHeight: '120px' }}
                    dir={detectLanguage(inputText) === 'ur' ? 'rtl' : 'ltr'}
                    disabled={!activeSessionId}
                  />
                </div>

                <motion.button
                  onClick={sendMessage}
                  disabled={!inputText.trim() || isLoading || !activeSessionId}
                  className="w-10 h-10 bg-[#4D69B1] text-white rounded-full flex items-center justify-center hover:bg-[#3A5A9A] transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Send className="w-5 h-5" />
                </motion.button>
              </div>
              
              <p className="text-xs text-gray-500 mt-2">
                {selectedLanguage === 'en' 
                  ? 'Press Enter to send, Shift+Enter for new line. You can ask in English or Urdu!'
                  : 'بھیجنے کے لیے Enter دبائیں، نئی لائن کے لیے Shift+Enter۔ آپ انگریزی یا اردو میں پوچھ سکتے ہیں!'
                }
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tutorial Overlay */}
      <TutorialOverlay
        isActive={showTutorial}
        onComplete={handleTutorialComplete}
        onSkip={handleTutorialSkip}
        language={selectedLanguage}
        setSelectedLanguage={setSelectedLanguage}
      />
    </div>
  )
}

export default ChatPageWithSessions




