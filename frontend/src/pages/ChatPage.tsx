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
  Paperclip,
  X,
  Loader2,
  PlusCircle,
  MessageSquare,
  User,
  Edit3,
  Download
} from 'lucide-react'
import TutorialOverlay from '../components/TutorialOverlay'
import CitationBlock from '../components/CitationBlock'
import ChatMessageMarkdown from '../components/ChatMessageMarkdown'
import { pdfAPI, chatAPI } from '../services/api'
import { downloadBlob } from '../utils/downloadBlob'
import { documentsFromSessionAttachments } from '../utils/chatSessionDocuments'

interface ChatSession {
  session_id: string
  session_name: string
  updated_at: string
}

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
  isIndexed?: boolean  // Whether PDF is indexed and queryable
  uploadTime?: string
}

interface ChatPageProps {
  onBackToMain?: () => void
  isTutorialMode?: boolean
}

const ChatPage: React.FC<ChatPageProps> = ({ onBackToMain, isTutorialMode = false }) => {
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
  const [showTutorial, setShowTutorial] = useState(true) // Force tutorial to show for testing
  const [error, setError] = useState('')
  const [username, setUsername] = useState('')

  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)

  // Renaming State
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState("")

  // Get username from localStorage
  useEffect(() => {
    const storedUsername = localStorage.getItem('username')
    if (storedUsername) {
      setUsername(storedUsername)
      fetchSessions()
    }
  }, [])

  // Fetch user chat sessions
  const fetchSessions = async () => {
    try {
      const data = await chatAPI.getChatSessions()
      // Make sure the items match ChatSession interface
      const validSessions = data.map((d: any) => ({
        session_id: d.session_id,
        session_name: d.session_name,
        updated_at: d.updated_at
      }))
      setSessions(validSessions)
      if (validSessions.length > 0) {
        loadSession(validSessions[0].session_id)
      } else {
        createNewSession()
      }
    } catch (err) {
      console.error('Failed to load chat sessions:', err)
    }
  }

  const createNewSession = async () => {
    try {
      const name = `Chat ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      const newSess = await chatAPI.createChatSession(name)
      setSessions(prev => [newSess, ...prev])
      setCurrentSessionId(newSess.session_id)
      setMessages([])
      setUploadedDocs([]) // Empty slate!
    } catch (e) {
      console.error('Failed to create session:', e)
    }
  }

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

  const refreshSessionDocuments = async (sessionId: string) => {
    const user = localStorage.getItem('username') || username
    if (!user) return
    const [sessionData, listRes] = await Promise.all([
      chatAPI.getChatSession(sessionId),
      pdfAPI.listPDFs(user),
    ])
    setUploadedDocs(
      documentsFromSessionAttachments(sessionId, sessionData.attached_docs, listRes.files || []),
    )
  }

  const loadSession = async (sessionId: string) => {
    try {
      setCurrentSessionId(sessionId)
      const user = localStorage.getItem('username') || username
      const [sessionData, listRes] = await Promise.all([
        chatAPI.getChatSession(sessionId),
        user ? pdfAPI.listPDFs(user) : Promise.resolve({ files: [] as any[] }),
      ])

      const sessionMessages = sessionData.messages || []
      const formattedMsgs: Message[] = []

      sessionMessages.forEach((m: any, i: number) => {
        formattedMsgs.push({
          id: `usr_${i}`,
          text: m.question,
          isUser: true,
          timestamp: new Date(m.timestamp),
          language: detectLanguage(m.question)
        })
        formattedMsgs.push({
          id: `bot_${i}`,
          text: m.answer,
          isUser: false,
          timestamp: new Date(m.timestamp),
          language: detectLanguage(m.answer),
          citations: m.citations || [],
        })
      })

      setMessages(formattedMsgs)

      setUploadedDocs(
        documentsFromSessionAttachments(sessionId, sessionData.attached_docs, listRes.files || []),
      )

      if (window.innerWidth < 768) {
        setIsSidebarOpen(false)
      }
    } catch (e) {
      console.error('Failed to load session details:', e)
    }
  }

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const welcomeMessage: Message = {
    id: '1',
    text: selectedLanguage === 'en'
      ? "Hello! I'm your AI learning assistant. You can upload documents, ask questions in English or Urdu, and I'll help you learn!"
      : "سلام! میں آپ کا AI تعلیمی معاون ہوں۔ آپ دستاویزات اپ لوڈ کر سکتے ہیں، انگریزی یا اردو میں سوالات پوچھ سکتے ہیں، اور میں آپ کو سیکھنے میں مدد کروں گا!",
    isUser: false,
    timestamp: new Date(),
    language: selectedLanguage
  }

  const handleTutorialComplete = () => {
    setShowTutorial(false)
    // Store tutorial completion in localStorage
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

        if (currentSessionId) {
          await chatAPI.attachDocsToSession(currentSessionId, [canonicalName])

          setSessions(prev => {
            const currentSession = prev.find(s => s.session_id === currentSessionId)
            if (currentSession && currentSession.session_name.startsWith('Chat ')) {
              const newName = canonicalName.replace(/\.[^/.]+$/, '').slice(0, 30)
              chatAPI.updateChatSession(currentSessionId, newName).catch(console.error)
              return prev.map(s => (s.session_id === currentSessionId ? { ...s, session_name: newName } : s))
            }
            return prev
          })
        }
      }

      if (currentSessionId) {
        await refreshSessionDocuments(currentSessionId)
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

    // Remove from everywhere so it cannot be answered again unless re-uploaded.
    if (currentSessionId) {
      if (!window.confirm(`Are you sure you want to delete "${doc.name}" completely? It will be removed from all chats and search index.`)) {
        return
      }
      try {
        try {
          await chatAPI.detachDocFromSession(currentSessionId, doc.backendName || doc.name)
        } catch {
          /* ignore */
        }
        await pdfAPI.deleteFile(username, doc.backendName || doc.name)
        if (currentSessionId) {
          await refreshSessionDocuments(currentSessionId)
        } else {
          setUploadedDocs(prev => prev.filter(d => d.id !== docId))
        }
        console.log(`✅ successfully deleted everywhere: ${doc.name}`)
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to delete file')
      }
    } else {
      // Fallback: Global hard deletion if not inside an active explicit session
      if (!window.confirm(`Are you sure you want to permanently delete "${doc.name}" from all your systems and search indices?`)) {
        return
      }
      try {
        await pdfAPI.deleteFile(username, doc.name)
        setUploadedDocs(prev => prev.filter(d => d.id !== docId))
        console.log(`✅ Successfully deleted: ${doc.name}`)
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to delete file')
        console.error('Delete error:', err)
      }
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
            // Only add text if transcription was successful and meaningful
            const transcribedText = response.text.trim()
            if (transcribedText.length > 0) {
              setInputText(prev => prev ? `${prev} ${transcribedText}` : transcribedText)
            } else {
              setError('No speech detected. Please try speaking clearly.')
            }
          } else {
            // Handle transcription errors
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
    if (!currentSessionId) return
    setIsExportingPdf(true)
    setError('')
    try {
      const blob = await chatAPI.exportSessionPdf(currentSessionId)
      downloadBlob(blob, `chat-session-${currentSessionId.slice(-8)}.pdf`)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to export PDF')
    } finally {
      setIsExportingPdf(false)
    }
  }

  const sendMessage = async () => {
    if (!inputText.trim() || !username) return

    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputText,
      isUser: true,
      timestamp: new Date(),
      language: detectLanguage(inputText)
    }

    const isFirstQuestion = messages.length === 0;

    setMessages(prev => [...prev, userMessage])
    const question = inputText
    setInputText('')
    setIsLoading(true)
    setError('')

    try {
      // Auto-rename if first question
      if (isFirstQuestion && currentSessionId) {
        setSessions(prev => {
          const currentSession = prev.find(s => s.session_id === currentSessionId);
          if (currentSession && currentSession.session_name.startsWith('Chat ')) {
            const newName = question.slice(0, 30) + (question.length > 30 ? '...' : '');
            chatAPI.updateChatSession(currentSessionId, newName).catch(console.error);
            return prev.map(s => s.session_id === currentSessionId ? { ...s, session_name: newName } : s);
          }
          return prev;
        });
      }

      // Query backend AI chatbot specifically linked to this session
      let response;
      if (currentSessionId) {
        response = await chatAPI.sendMessageToSession(currentSessionId, question, false, selectedLanguage)
      } else {
        response = await chatAPI.queryPDF(username, question, false, selectedLanguage)
      }

      const botText = response.answer || 'No response from AI'
      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: botText,
        isUser: false,
        timestamp: new Date(),
        language: (response.answer_language === 'ur' || response.answer_language === 'en')
          ? response.answer_language
          : detectLanguage(botText),
        hasVoice: !!response.audio,
        audioUrl: response.audio?.audio_url,
        citations: response.citations || [],
      }

      setMessages(prev => [...prev, botResponse])
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to get response from AI')

      // Add error message as bot response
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

  return (
    <div className="min-h-screen bg-[#FBFCFF]">
      {/* Tutorial Welcome Element */}
      <div
        className="absolute top-20 left-1/2 transform -translate-x-1/2 z-10"
        data-tutorial="tutorial-welcome"
      >
        {isTutorialMode && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#4D69B1] text-white px-6 py-3 rounded-lg shadow-lg"
          >
            <p className="text-sm font-medium">
              {selectedLanguage === 'en'
                ? 'Welcome! Let\'s explore the features together'
                : 'خوش آمدید! آئیے ایک ساتھ فیچرز کو دیکھتے ہیں'
              }
            </p>
          </motion.div>
        )}
      </div>

      {/* Tutorial Completion Element */}
      <div
        className="absolute bottom-20 right-6 z-10"
        data-tutorial="tutorial-completion"
      />

      {/* Language Selection Element for Tutorial */}
      <div
        className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-10"
        data-tutorial="language-selection"
      />

      {/* Header with Back Button */}
      <header className="bg-white/95 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50 h-16">
        {/* Left Section - Back Button and Logo - Full Window Left */}
        <div className="absolute left-6 top-1/2 transform -translate-y-1/2 flex items-center space-x-4">
          {/* Back Button */}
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
            <span className="text-xl font-bold text-[#272727]">AI Chat Assistant</span>
          </div>
        </div>

        {/* Right Section - Language Toggle - Full Window Right */}
        <div className="absolute right-6 top-1/2 transform -translate-y-1/2 flex items-center gap-4">
          {currentSessionId && (
            <motion.button
              type="button"
              onClick={handleExportSessionPdf}
              disabled={isExportingPdf}
              className="flex items-center space-x-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200 disabled:opacity-50"
              whileHover={{ scale: isExportingPdf ? 1 : 1.02 }}
              whileTap={{ scale: isExportingPdf ? 1 : 0.98 }}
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
          {/* Language Toggle */}
          <motion.button
            onClick={() => setSelectedLanguage(prev => prev === 'en' ? 'ur' : 'en')}
            className="flex items-center space-x-2 px-4 py-2 bg-[#4D69B1]/10 hover:bg-[#4D69B1]/20 rounded-lg transition-colors border border-[#4D69B1]/20"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            data-tutorial="language-toggle"
          >
            <Languages className="w-4 h-4 text-[#4D69B1]" />
            <span className="text-sm font-medium text-[#4D69B1]">
              {selectedLanguage === 'en' ? 'English' : 'اردو'}
            </span>
          </motion.button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        {isSidebarOpen && (
          <div className="w-64 bg-white border-r border-gray-200 flex flex-col flex-shrink-0 z-40 transition-all shadow-sm">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold text-gray-700">Chat History</h3>
              <button
                onClick={createNewSession}
                className="text-[#4D69B1] hover:bg-[#4D69B1]/10 p-1.5 rounded-lg transition-colors"
                title="New Chat"
              >
                <PlusCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {sessions.map((session) => (
                <div key={session.session_id} className="relative group">
                  <button
                    onClick={() => loadSession(session.session_id)}
                    className={`w-full text-left px-3 py-3 rounded-lg flex items-center justify-between transition-colors ${currentSessionId === session.session_id
                      ? 'bg-[#4D69B1]/10 text-[#4D69B1] font-medium'
                      : 'text-gray-600 hover:bg-gray-50'
                      }`}
                  >
                    <div className="flex items-center space-x-3 overflow-hidden w-full">
                      <MessageSquare className={`flex-shrink-0 w-4 h-4 ${currentSessionId === session.session_id ? 'text-[#4D69B1]' : 'text-gray-400'}`} />

                      {editingSessionId === session.session_id ? (
                        <input
                          autoFocus
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onBlur={() => {
                            if (editingName.trim()) {
                              chatAPI.updateChatSession(editingSessionId, editingName.trim()).catch(console.error);
                              setSessions(prev => prev.map(s => s.session_id === editingSessionId ? { ...s, session_name: editingName.trim() } : s));
                            }
                            setEditingSessionId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (editingName.trim()) {
                                chatAPI.updateChatSession(editingSessionId, editingName.trim()).catch(console.error);
                                setSessions(prev => prev.map(s => s.session_id === editingSessionId ? { ...s, session_name: editingName.trim() } : s));
                              }
                              setEditingSessionId(null);
                            }
                            if (e.key === 'Escape') {
                              setEditingSessionId(null);
                            }
                          }}
                          className="w-[120px] bg-white border border-gray-300 rounded px-1 py-0.5 text-sm outline-none text-gray-900"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <span className="truncate text-sm pr-6">{session.session_name}</span>
                      )}
                    </div>
                  </button>

                  {editingSessionId !== session.session_id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingSessionId(session.session_id);
                        setEditingName(session.session_name);
                      }}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1.5 text-gray-400 hover:text-[#4D69B1] opacity-0 group-hover:opacity-100 transition-opacity rounded-md hover:bg-[#4D69B1]/10"
                      title="Rename Chat"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {sessions.length === 0 && (
                <div className="text-center p-4 text-gray-400 text-sm">
                  No previous chats found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto bg-[#FBFCFF]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {/* Error Display */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 flex items-center justify-between"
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
              className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6"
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
                  data-tutorial="upload-area"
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

              {/* Uploaded Documents */}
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
                            <div className="flex items-center space-x-2">
                              <p className="text-xs text-gray-500">
                                {(doc.size / 1024).toFixed(1)} KB
                              </p>
                              {doc.isIndexed !== false && (
                                <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded">
                                  ✓ Indexed
                                </span>
                              )}
                              {doc.isIndexed === false && (
                                <span className="text-xs px-1.5 py-0.5 bg-yellow-100 text-yellow-700 rounded">
                                  ⚠ Not indexed
                                </span>
                              )}
                            </div>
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
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 h-[600px] flex flex-col">
              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {messages.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-start"
                  >
                    <div className="flex items-start space-x-3 max-w-[80%]">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A]">
                        <Bot className="w-4 h-4 text-white" />
                      </div>
                      <div className="bg-gray-100 text-gray-900 rounded-2xl px-4 py-3">
                        <p className="text-sm leading-relaxed" dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}>
                          {welcomeMessage.text}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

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
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${message.isUser
                          ? 'bg-[#4D69B1]'
                          : 'bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A]'
                          }`}>
                          {message.isUser ? (
                            <User className="w-4 h-4 text-white" />
                          ) : (
                            <Bot className="w-4 h-4 text-white" />
                          )}
                        </div>

                        <div className={`rounded-2xl px-4 py-3 ${message.isUser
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
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${isRecording && recordingLanguage === 'ur'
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
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${isRecording && recordingLanguage === 'en'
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

                  {/* Text Input */}
                  <div className="flex-1 relative" data-tutorial="question-input-container">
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
                      data-tutorial="question-input"
                    />
                  </div>

                  {/* Send Button */}
                  <motion.button
                    onClick={sendMessage}
                    disabled={!inputText.trim() || isLoading}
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

export default ChatPage
