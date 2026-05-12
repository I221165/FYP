import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import {
  Send, Mic, MicOff, Volume2, VolumeX, Upload,
  Loader2, PlusCircle, MessageSquare, Edit3, Download,
  Paperclip, X, Lock,
} from 'lucide-react'
import SideNav from '../components/SideNav'
import BookLayout from '../components/book/BookLayout'
import CitationBlock from '../components/CitationBlock'
import ChatMessageMarkdown from '../components/ChatMessageMarkdown'
import TutorialOverlay from '../components/TutorialOverlay'
import { useAuth } from '../contexts/AuthContext'
import { pdfAPI, chatAPI } from '../services/api'
import { downloadBlob } from '../utils/downloadBlob'
import { documentsFromSessionAttachments } from '../utils/chatSessionDocuments'

const ENTRANCE_PAGES = 4
const ENTRANCE_DURATION = ENTRANCE_PAGES * 250 + 400

const VoiceOrb: React.FC<{ active: boolean; label: string; tone: 'ur' | 'en'; onClick: () => void; disabled?: boolean; tutorialId?: string }> = ({
  active, label, tone, onClick, disabled, tutorialId,
}) => (
  <motion.button
    onClick={onClick}
    disabled={disabled}
    className={`relative w-9 h-9 rounded-full overflow-hidden flex items-center justify-center border transition-colors
      ${active
        ? 'bg-red-500 text-white border-red-400'
        : tone === 'ur'
          ? 'bg-book-gold/20 text-book-leather border-book-gold/35 hover:bg-book-gold/30'
          : 'bg-book-leather/15 text-book-leather-dark border-book-leather/30 hover:bg-book-leather/25'}
      ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    whileHover={!disabled ? { scale: 1.06 } : {}}
    whileTap={!disabled ? { scale: 0.94 } : {}}
    title={label}
    data-tutorial={tutorialId}
  >
    {active && (
      <motion.div
        className="absolute inset-0"
        animate={{ opacity: [0.2, 0.5, 0.2] }}
        transition={{ duration: 1.2, repeat: Infinity }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(255,255,255,0.45),transparent_65%)]" />
      </motion.div>
    )}
    <motion.div
      className="relative z-10"
      animate={active ? { scale: [1, 1.15, 1] } : { scale: 1 }}
      transition={{ duration: 0.9, repeat: active ? Infinity : 0 }}
    >
      {active ? <MicOff size={14} /> : <Mic size={14} />}
    </motion.div>
  </motion.button>
)

interface ChatSession { session_id: string; session_name: string; updated_at: string }
interface Citation { source: string; scope: string; page: number | null; quote: string }
interface Message {
  id: string; text: string; isUser: boolean; timestamp: Date
  language: 'en' | 'ur'; hasVoice?: boolean; audioUrl?: string; citations?: Citation[]
}
interface Document {
  id: string; name: string; backendName?: string; size: number; type: string
  isIndexed?: boolean; uploadTime?: string
}

const detectLang = (t: string): 'en' | 'ur' => {
  let urdu = 0, latin = 0
  for (const ch of t) {
    const c = ch.codePointAt(0)!
    if ((c >= 0x0600 && c <= 0x06FF) || (c >= 0x0750 && c <= 0x077F) ||
        (c >= 0x08A0 && c <= 0x08FF) || (c >= 0xFB50 && c <= 0xFDFF) ||
        (c >= 0xFE70 && c <= 0xFEFF)) urdu++
    else if ((c >= 0x41 && c <= 0x5A) || (c >= 0x61 && c <= 0x7A)) latin++
  }
  const total = urdu + latin
  return total > 0 && urdu / total >= 0.4 ? 'ur' : 'en'
}

const BookChatPage: React.FC = () => {
  const { isAuthenticated, username, showLoginModal } = useAuth()
  const location = useLocation()

  const [entranceDone, setEntranceDone] = useState(false)
  useEffect(() => { const t = setTimeout(() => setEntranceDone(true), ENTRANCE_DURATION); return () => clearTimeout(t) }, [])
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ur'>('en')
  const [showTutorial, setShowTutorial] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const tutorialRequested = params.get('tutorial') === '1'
    const forceTutorial = params.get('force') === '1'
    const completed = localStorage.getItem('tutorialCompleted') === 'true'
    if (tutorialRequested && (forceTutorial || !completed)) {
      if (forceTutorial) localStorage.removeItem('tutorialCompleted')
      setShowTutorial(true)
    }
  }, [location.search])

  const [messages, setMessages] = useState<Message[]>([])
  const [inputText, setInputText] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [recordingLanguage, setRecordingLanguage] = useState<'ur' | 'en' | null>(null)
  const [isPlaying, setIsPlaying] = useState<string | null>(null)
  const [isGeneratingAudio, setIsGeneratingAudio] = useState<string | null>(null)
  const [uploadedDocs, setUploadedDocs] = useState<Document[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const [error, setError] = useState('')

  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const rightEndRef = useRef<HTMLDivElement>(null)
  const botRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (isAuthenticated && username) fetchSessions()
  }, [isAuthenticated, username])

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])
  useEffect(() => { rightEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  /* ─── session helpers ─── */
  const fetchSessions = async () => {
    try {
      const data = await chatAPI.getChatSessions()
      const valid = data.map((d: any) => ({ session_id: d.session_id, session_name: d.session_name, updated_at: d.updated_at }))
      setSessions(valid)
      if (valid.length > 0) loadSession(valid[0].session_id)
      else createNewSession()
    } catch { /* ignore */ }
  }

  const createNewSession = async () => {
    try {
      const name = `Chat ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      const s = await chatAPI.createChatSession(name)
      setSessions(prev => [s, ...prev])
      setCurrentSessionId(s.session_id)
      setMessages([]); setUploadedDocs([])
    } catch { /* ignore */ }
  }

  const refreshSessionDocuments = async (sid: string) => {
    const u = localStorage.getItem('username') || username
    if (!u) return
    const [sd, lr] = await Promise.all([chatAPI.getChatSession(sid), pdfAPI.listPDFs(u)])
    setUploadedDocs(documentsFromSessionAttachments(sid, sd.attached_docs, lr.files || []))
  }

  const loadSession = async (sid: string) => {
    try {
      setCurrentSessionId(sid)
      const u = localStorage.getItem('username') || username
      const [sd, lr] = await Promise.all([
        chatAPI.getChatSession(sid),
        u ? pdfAPI.listPDFs(u) : Promise.resolve({ files: [] as any[] }),
      ])
      const msgs: Message[] = []
      ;(sd.messages || []).forEach((m: any, i: number) => {
        msgs.push({ id: `usr_${i}`, text: m.question, isUser: true, timestamp: new Date(m.timestamp), language: detectLang(m.question) })
        msgs.push({ id: `bot_${i}`, text: m.answer, isUser: false, timestamp: new Date(m.timestamp), language: detectLang(m.answer), citations: m.citations || [] })
      })
      setMessages(msgs)
      setUploadedDocs(documentsFromSessionAttachments(sid, sd.attached_docs, lr.files || []))
    } catch { /* ignore */ }
  }

  /* ─── file upload ─── */
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || !username) return
    setIsUploading(true); setError('')
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const res = await pdfAPI.uploadPDF(f, username)
        const cn = res?.metadata?.filename || f.name
        if (currentSessionId) {
          await chatAPI.attachDocsToSession(currentSessionId, [cn])
          setSessions(prev => {
            const cur = prev.find(s => s.session_id === currentSessionId)
            if (cur && cur.session_name.startsWith('Chat ')) {
              const nn = cn.replace(/\.[^/.]+$/, '').slice(0, 30)
              chatAPI.updateChatSession(currentSessionId, nn).catch(() => {})
              return prev.map(s => s.session_id === currentSessionId ? { ...s, session_name: nn } : s)
            }
            return prev
          })
        }
      }
      if (currentSessionId) await refreshSessionDocuments(currentSessionId)
    } catch (err: any) { setError(err.response?.data?.detail || 'Upload failed') }
    finally { setIsUploading(false) }
  }

  const removeDocument = async (docId: string) => {
    if (!username) return
    const doc = uploadedDocs.find(d => d.id === docId)
    if (!doc) return
    if (!window.confirm(`Delete "${doc.name}"?`)) return
    try {
      if (currentSessionId) {
        try { await chatAPI.detachDocFromSession(currentSessionId, doc.backendName || doc.name) } catch { /* */ }
        await pdfAPI.deleteFile(username, doc.backendName || doc.name)
        await refreshSessionDocuments(currentSessionId)
      } else {
        await pdfAPI.deleteFile(username, doc.name)
        setUploadedDocs(prev => prev.filter(d => d.id !== docId))
      }
    } catch (err: any) { setError(err.response?.data?.detail || 'Delete failed') }
  }

  /* ─── voice ─── */
  const startRecording = async (lang: 'ur' | 'en') => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      mediaRecorderRef.current = mr; setRecordingLanguage(lang)
      const chunks: Blob[] = []
      mr.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data) }
      mr.onstop = async () => {
        const blob = new Blob(chunks, { type: 'audio/webm' })
        try {
          const r = await chatAPI.transcribeAudio(blob, lang)
          if (r.success && r.text?.trim()) setInputText(prev => prev ? `${prev} ${r.text.trim()}` : r.text.trim())
          else setError('No speech detected.')
        } catch (err: any) { setError(err.response?.data?.detail || 'Transcription failed') }
        setIsRecording(false); setRecordingLanguage(null)
        stream.getTracks().forEach(t => t.stop())
      }
      mr.start(250); setIsRecording(true)
    } catch { setError('Microphone access denied'); setRecordingLanguage(null) }
  }
  const stopRecording = () => { if (mediaRecorderRef.current && isRecording) mediaRecorderRef.current.stop() }

  const playAudio = (msg: Message) => {
    if (isPlaying === msg.id) {
      setIsPlaying(null); audioRef.current?.pause(); return
    }
    if (msg.audioUrl) {
      setIsPlaying(msg.id)
      const a = new Audio(msg.audioUrl); a.play()
      a.onended = () => setIsPlaying(null); a.onerror = () => setIsPlaying(null)
      audioRef.current = a
    } else if (msg.text) {
      setIsGeneratingAudio(msg.id)
      chatAPI.textToSpeech(msg.text, msg.language).then(r => {
        setIsGeneratingAudio(null)
        setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, audioUrl: r.audio_url, hasVoice: true } : m))
        setIsPlaying(msg.id)
        const a = new Audio(r.audio_url); a.play()
        a.onended = () => setIsPlaying(null); a.onerror = () => setIsPlaying(null)
        audioRef.current = a
      }).catch(() => { setIsGeneratingAudio(null); setIsPlaying(null) })
    }
  }

  const handleExportPdf = async () => {
    if (!currentSessionId) return
    setIsExportingPdf(true); setError('')
    try { const b = await chatAPI.exportSessionPdf(currentSessionId); downloadBlob(b, `chat-${currentSessionId.slice(-8)}.pdf`) }
    catch (err: any) { setError(err.response?.data?.detail || 'Export failed') }
    finally { setIsExportingPdf(false) }
  }

  /* ─── send message ─── */
  const sendMessage = async () => {
    if (!inputText.trim()) return
    const q = inputText.trim()
    const userMsg: Message = { id: Date.now().toString(), text: q, isUser: true, timestamp: new Date(), language: detectLang(q) }
    const isFirst = messages.length === 0
    setMessages(prev => [...prev, userMsg]); setInputText(''); setIsLoading(true); setError('')

    try {
      let response: any
      if (isAuthenticated && username) {
        if (isFirst && currentSessionId) {
          setSessions(prev => {
            const cur = prev.find(s => s.session_id === currentSessionId)
            if (cur && cur.session_name.startsWith('Chat ')) {
              const nn = q.slice(0, 30) + (q.length > 30 ? '...' : '')
              chatAPI.updateChatSession(currentSessionId, nn).catch(() => {})
              return prev.map(s => s.session_id === currentSessionId ? { ...s, session_name: nn } : s)
            }
            return prev
          })
        }
        response = currentSessionId
          ? await chatAPI.sendMessageToSession(currentSessionId, q, false, selectedLanguage)
          : await chatAPI.queryPDF(username, q, false, selectedLanguage)
      } else {
        response = await chatAPI.queryPublic(q, selectedLanguage)
      }

      const answerText = response.answer || 'No response from AI'
      const bot: Message = {
        id: (Date.now() + 1).toString(),
        text: answerText,
        isUser: false, timestamp: new Date(),
        language: (response.answer_language === 'ur' || response.answer_language === 'en')
          ? response.answer_language
          : detectLang(answerText),
        hasVoice: !!response.audio, audioUrl: response.audio?.audio_url,
        citations: response.citations || [],
      }
      setMessages(prev => [...prev, bot])
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to get response')
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), text: 'Sorry, an error occurred. Please try again.', isUser: false, timestamp: new Date(), language: 'en' }])
    } finally { setIsLoading(false) }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }

  const [highlightedBot, setHighlightedBot] = useState<string | null>(null)

  const scrollToAnswer = (userIdx: number) => {
    const bm = messages.filter(m => !m.isUser)[userIdx]
    if (!bm) return
    const el = botRefs.current.get(bm.id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setHighlightedBot(bm.id)
      setTimeout(() => setHighlightedBot(null), 1500)
    }
  }

  const userMessages = messages.filter(m => m.isUser)
  const botMessages = messages.filter(m => !m.isUser)
  const handleTutorialComplete = () => {
    setShowTutorial(false)
    localStorage.setItem('tutorialCompleted', 'true')
  }
  const handleTutorialSkip = () => {
    setShowTutorial(false)
    localStorage.setItem('tutorialCompleted', 'true')
  }

  /* ─── Left page: user messages + input ─── */
  const leftContent = (
    <div className="flex flex-col h-full">
      {/* Session sidebar (mini) */}
      {isAuthenticated && (
        <div className="flex items-center gap-2 px-4 py-3 border-b border-book-parchment-dark/30">
          <button onClick={createNewSession} className="text-book-leather hover:bg-book-gold/10 p-1 rounded" title="New Chat">
            <PlusCircle size={16} />
          </button>
          <div className="flex-1 overflow-x-auto flex gap-1 scrollbar-none">
            {sessions.slice(0, 6).map(s => (
              <button key={s.session_id}
                onClick={() => loadSession(s.session_id)}
                className={`text-xs px-2 py-1 rounded whitespace-nowrap transition-colors
                  ${currentSessionId === s.session_id ? 'bg-book-gold/15 text-book-leather-dark font-semibold' : 'text-book-ink-light/50 hover:bg-book-gold/10'}`}
              >
                {editingSessionId === s.session_id ? (
                  <input autoFocus value={editingName} onChange={e => setEditingName(e.target.value)}
                    onBlur={() => { if (editingName.trim()) { chatAPI.updateChatSession(s.session_id, editingName.trim()); setSessions(p => p.map(x => x.session_id === s.session_id ? { ...x, session_name: editingName.trim() } : x)) } setEditingSessionId(null) }}
                    onKeyDown={e => { if (e.key === 'Enter') { if (editingName.trim()) { chatAPI.updateChatSession(s.session_id, editingName.trim()); setSessions(p => p.map(x => x.session_id === s.session_id ? { ...x, session_name: editingName.trim() } : x)) } setEditingSessionId(null) } if (e.key === 'Escape') setEditingSessionId(null) }}
                    className="w-20 bg-white border rounded px-1 text-xs"
                    onClick={e => e.stopPropagation()}
                  />
                ) : (
                  <span className="flex items-center gap-1">
                    <MessageSquare size={10} />
                    {s.session_name.slice(0, 15)}{s.session_name.length > 15 ? '...' : ''}
                    {currentSessionId === s.session_id && (
                      <Edit3 size={9} className="opacity-50 hover:opacity-100 cursor-pointer ml-1"
                        onClick={e => { e.stopPropagation(); setEditingSessionId(s.session_id); setEditingName(s.session_name) }} />
                    )}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* User messages list */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {userMessages.length === 0 && (
          <div className="text-center py-12 opacity-50">
            <p
              className={`font-caveat text-2xl text-book-ink/40 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}
              dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}
            >
              {selectedLanguage === 'en' ? 'Write your question here...' : 'اپنا سوال یہاں لکھیں...'}
            </p>
          </div>
        )}
        <AnimatePresence>
          {userMessages.map((m, idx) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="font-caveat text-xl leading-relaxed text-book-ink cursor-pointer
                rounded-md px-2 py-1 -mx-2 transition-colors hover:bg-book-gold/10"
              dir={m.language === 'ur' ? 'rtl' : 'ltr'}
              onClick={() => scrollToAnswer(idx)}
              title={selectedLanguage === 'en' ? 'Click to see answer' : 'جواب دیکھنے کے لیے کلک کریں'}
            >
              <motion.span
                className={m.language === 'ur' ? 'urdu-flow' : ''}
                initial={{ clipPath: 'inset(0 100% 0 0)', opacity: 0.75 }}
                animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              >
                {m.text}
              </motion.span>
              <div className="text-xs font-sans text-gray-400 mt-1">{m.timestamp.toLocaleTimeString()}</div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Input area at bottom of left page */}
      <div className="border-t border-book-parchment-dark/30 p-3 bg-book-parchment/80">
        {error && (
          <div className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded mb-2 flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')}><X size={12} /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          {/* Mic buttons (auth only) */}
          {isAuthenticated && (
            <div className="flex items-center gap-1.5">
              <VoiceOrb
                active={isRecording && recordingLanguage === 'ur'}
                tone="ur"
                label="Urdu mic"
                onClick={isRecording && recordingLanguage === 'ur' ? stopRecording : () => startRecording('ur')}
                disabled={isRecording && recordingLanguage !== 'ur'}
                tutorialId="voice-button"
              />
              <VoiceOrb
                active={isRecording && recordingLanguage === 'en'}
                tone="en"
                label="English mic"
                onClick={isRecording && recordingLanguage === 'en' ? stopRecording : () => startRecording('en')}
                disabled={isRecording && recordingLanguage !== 'en'}
              />
            </div>
          )}

          <div className="flex-1" data-tutorial="question-input-container">
            <textarea
              value={inputText} onChange={e => setInputText(e.target.value)} onKeyPress={handleKeyPress}
              placeholder={selectedLanguage === 'en' ? 'Ask a question...' : 'سوال پوچھیں...'}
              className="w-full px-3 py-2 bg-white/60 border border-book-parchment-dark/40 rounded-lg text-sm
                resize-none focus:outline-none focus:ring-1 focus:ring-book-gold font-caveat text-lg"
              rows={1} style={{ minHeight: 40, maxHeight: 100 }}
              dir={detectLang(inputText) === 'ur' ? 'rtl' : 'ltr'}
            />
          </div>
          <motion.button onClick={sendMessage} disabled={!inputText.trim() || isLoading}
            className="w-8 h-8 bg-book-leather text-book-gold rounded-full flex items-center justify-center
              hover:bg-book-leather-dark disabled:opacity-40 transition-all"
            whileTap={{ scale: 0.9 }}
          >
            <Send size={14} />
          </motion.button>
        </div>
      </div>
    </div>
  )

  /* ─── Right page: AI responses + doc upload ─── */
  const rightContent = (
    <div className="flex flex-col h-full">
      {/* Top bar: docs + export */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-book-parchment-dark/30">
        {isAuthenticated ? (
          <>
            <button onClick={() => fileInputRef.current?.click()} disabled={isUploading}
              data-tutorial="upload-area"
              className="flex items-center gap-1 text-xs px-2 py-1 bg-book-gold/15 text-book-leather-dark rounded hover:bg-book-gold/25 transition-colors">
              {isUploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              {selectedLanguage === 'en' ? 'Upload PDF' : 'PDF اپ لوڈ'}
            </button>
            <input ref={fileInputRef} type="file" multiple accept=".pdf,.doc,.docx,.txt,.md" onChange={handleFileUpload} className="hidden" />
            {uploadedDocs.length > 0 && (
              <div className="flex-1 flex gap-1 overflow-x-auto">
                {uploadedDocs.map(d => (
                  <span key={d.id} className="flex items-center gap-1 text-[10px] bg-white/60 px-1.5 py-0.5 rounded text-gray-600 whitespace-nowrap">
                    <Paperclip size={8} />{d.name.slice(0, 15)}
                    <button onClick={() => removeDocument(d.id)} className="text-red-400 hover:text-red-600"><X size={8} /></button>
                  </span>
                ))}
              </div>
            )}
            {currentSessionId && (
              <button onClick={handleExportPdf} disabled={isExportingPdf}
                className="flex items-center gap-1 text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded hover:bg-gray-200 ml-auto">
                {isExportingPdf ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                {selectedLanguage === 'en' ? 'PDF' : 'پی ڈی ایف'}
              </button>
            )}
          </>
        ) : (
          <button onClick={showLoginModal} className="flex items-center gap-1 text-xs px-2 py-1 bg-gray-100 text-gray-500 rounded hover:bg-gray-200">
            <Lock size={12} />{' '}
            {selectedLanguage === 'en' ? 'Sign in to upload files' : 'فائلیں اپ لوڈ کرنے کے لیے سائن ان کریں'}
          </button>
        )}
      </div>

      {/* AI responses list */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {botMessages.length === 0 && (
          <div className="text-center py-12">
            <p
              className={`text-sm text-gray-400 italic ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}
              dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}
            >
              {isAuthenticated
                ? (selectedLanguage === 'en'
                  ? "Hello! I'm your AI learning assistant. Upload documents and ask questions!"
                  : 'سلام! میں آپ کا AI معاون ہوں۔ دستاویز اپ لوڈ کریں اور سوالات پوچھیں!')
                : (selectedLanguage === 'en'
                  ? "Hello! Ask me anything — I'll answer from our knowledge base. Sign in for more features!"
                  : 'سلام! کچھ بھی پوچھیں — علم کے ذخیرے سے جواب دوں گا۔ مزید فیچرز کے لیے سائن ان کریں۔')}
            </p>
          </div>
        )}
        <AnimatePresence>
          {botMessages.map(m => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              ref={(el) => { if (el) botRefs.current.set(m.id, el); else botRefs.current.delete(m.id) }}
              className={`text-sm leading-relaxed text-book-ink rounded-md px-2 py-1 -mx-2 transition-all duration-500 overflow-hidden
                ${highlightedBot === m.id ? 'bg-book-gold/20 ring-1 ring-book-gold/40' : ''}`}
              dir={m.language === 'ur' ? 'rtl' : 'ltr'}
            >
              <ChatMessageMarkdown content={m.text} variant="assistant" dir={m.language === 'ur' ? 'rtl' : 'ltr'} />
              {m.citations && m.citations.length > 0 && (
                <CitationBlock citations={m.citations} locale={m.language === 'ur' ? 'ur' : 'en'} />
              )}
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] text-gray-400">{m.timestamp.toLocaleTimeString()}</span>
                {isPlaying === m.id && (
                  <div className="flex items-end gap-0.5 h-3 px-1 py-0.5 rounded bg-book-gold/10 border border-book-gold/20">
                    {[0, 1, 2, 3].map((bar) => (
                      <motion.span
                        key={bar}
                        className="w-0.5 bg-book-leather rounded-full"
                        animate={{ height: [3, 10, 4, 8, 3] }}
                        transition={{
                          duration: 0.9,
                          repeat: Infinity,
                          delay: bar * 0.1,
                          ease: 'easeInOut',
                        }}
                      />
                    ))}
                  </div>
                )}
                {(m.hasVoice || m.text) && isAuthenticated && (
                  <button onClick={() => playAudio(m)} disabled={isGeneratingAudio === m.id}
                    className="text-gray-400 hover:text-book-leather transition-colors disabled:opacity-40">
                    {isGeneratingAudio === m.id ? <Loader2 size={12} className="animate-spin" />
                      : isPlaying === m.id ? <VolumeX size={12} /> : <Volume2 size={12} />}
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {isLoading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 size={14} className="animate-spin text-book-leather" />
            <span className={`italic ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`} dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}>
              {selectedLanguage === 'en' ? 'Writing response...' : 'جواب لکھا جا رہا ہے...'}
            </span>
          </motion.div>
        )}
        <div ref={rightEndRef} />
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-[#f8f4ef]">
      <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10" data-tutorial="tutorial-welcome" />
      <div className="absolute top-3 right-3 z-20" data-tutorial="language-toggle">
        <button
          onClick={() => setSelectedLanguage(prev => prev === 'en' ? 'ur' : 'en')}
          className="text-[11px] px-2 py-1 rounded-md border border-book-gold/30 bg-book-parchment/90 text-book-leather"
        >
          {selectedLanguage === 'en' ? 'English' : 'اردو'}
        </button>
      </div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" data-tutorial="language-selection" />
      <div className="absolute bottom-20 right-6 z-10" data-tutorial="tutorial-completion" />
      <SideNav />
      <main className="pt-14 lg:pt-0 lg:ml-64 flex-1 p-2 sm:p-3 lg:p-4 flex flex-col min-h-0 relative" style={{ perspective: 1600 }}>
        {/* Page-flip entrance animation */}
        <AnimatePresence>
          {!entranceDone && Array.from({ length: ENTRANCE_PAGES }).map((_, i) => (
            <motion.div
              key={`entrance-${i}`}
              className="absolute inset-4 rounded-lg origin-left z-30"
              style={{ transformStyle: 'preserve-3d', transformOrigin: 'left center' }}
              initial={{ rotateY: 0, rotateZ: 0, x: 0, y: 0, opacity: 1 }}
              animate={{ rotateY: [-4, -45, -120, -180], rotateZ: [0, -1, 1, 0], x: [0, 4, 10, 12], y: [0, -2, 5, 1], opacity: [1, 1, 0.92, 0] }}
              transition={{ duration: 0.85, delay: i * 0.18, times: [0, 0.26, 0.78, 1], ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="absolute inset-0 rounded-lg overflow-hidden"
                style={{
                  background: `linear-gradient(${135 + i * 10}deg, #F8F2E9 0%, #EFE3CF 42%, #E5D4BC 100%)`,
                  boxShadow: 'inset -14px 0 26px rgba(0,0,0,0.12), 8px 0 18px rgba(0,0,0,0.10)',
                  backfaceVisibility: 'hidden',
                }}>
                <div className="absolute inset-0 opacity-[0.07]"
                  style={{
                    backgroundImage: 'repeating-linear-gradient(transparent, transparent 28px, #8B7355 28px, #8B7355 29px)',
                  }} />
                <div className="absolute inset-0 opacity-[0.08]"
                  style={{
                    backgroundImage: 'radial-gradient(#c4b5a0 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                  }} />
                <motion.div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                  animate={{ x: ['-120%', '220%'] }}
                  transition={{ duration: 0.7, delay: i * 0.18 + 0.06, ease: 'easeOut' }} />
              </div>
              <div className="absolute inset-0 rounded-lg overflow-hidden"
                style={{
                  background: 'linear-gradient(135deg, #E7D5B9 0%, #D9C2A1 100%)',
                  transform: 'rotateY(180deg)',
                  boxShadow: 'inset 12px 0 24px rgba(0,0,0,0.1)',
                  backfaceVisibility: 'hidden',
                }}>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        <motion.div
          className="flex-1 rounded-lg overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.12)]
            border border-book-parchment-dark/20 min-h-0"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: ENTRANCE_PAGES * 0.22 + 0.1, duration: 0.4 }}
        >
          <BookLayout leftContent={leftContent} rightContent={rightContent} mode="chat" />
        </motion.div>
      </main>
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

export default BookChatPage
