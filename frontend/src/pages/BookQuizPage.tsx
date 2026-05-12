import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, FileText, Play, CheckCircle, XCircle, Clock, Trophy,
  Languages, BookOpen, Eye, EyeOff, Download, Loader2, ArrowLeft,
} from 'lucide-react'
import SideNav from '../components/SideNav'
import TornPageLayout from '../components/book/TornPageLayout'
import { useAuth } from '../contexts/AuthContext'
import { quizAPI, pdfAPI, progressAPI, pdfStatusAPI } from '../services/api'
import { downloadBlob } from '../utils/downloadBlob'

interface Document { id: string; name: string; size: number; type: string; status?: 'processing' | 'ready' | 'error'; statusDetail?: string }
interface QuizQuestion { id: string; type: 'mcq' | 'short'; question: string; options?: string[]; correctAnswer?: string; userAnswer?: string; marks: number }
interface QuizResult {
  totalQuestions: number; correctAnswers: number; totalMarks: number; obtainedMarks: number; percentage: number
  breakdown: { mcq: { correct: number; total: number; marks: number }; short: { correct: number; total: number; marks: number } }
}
interface QuizHistoryItem {
  quiz_id: string; source_documents: string[]; language: string
  questions: Array<{ question_text: string; type: 'mcq' | 'short'; options?: string[]; correct_answer: string; user_answer: string; is_correct: boolean; marks: number; obtained_marks: number; feedback?: string }>
  total_marks: number; obtained_marks: number; percentage: number
  breakdown: { mcq: { correct: number; total: number; marks: number }; short: { correct: number; total: number; marks: number } }
  created_at: string; started_at?: string; completed_at?: string
}

const fmt = (s: number) => { const m = Math.floor(s / 60); return `${m.toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}` }

const BookQuizPage: React.FC = () => {
  const { username } = useAuth()

  const [uploadedDocs, setUploadedDocs] = useState<Document[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ur'>('en')
  const [mcqCount, setMcqCount] = useState(5)
  const [includeShort, setIncludeShort] = useState(false)
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [quizStarted, setQuizStarted] = useState(false)
  const [quizCompleted, setQuizCompleted] = useState(false)
  const [showAnswers, setShowAnswers] = useState(false)
  const [result, setResult] = useState<QuizResult | null>(null)
  const [timeLeft, setTimeLeft] = useState(1800)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [quizStartedAt, setQuizStartedAt] = useState('')
  const [serverRewards, setServerRewards] = useState<any>(null)
  const [quizHistory, setQuizHistory] = useState<QuizHistoryItem[]>([])
  const [isHistoryLoading, setIsHistoryLoading] = useState(false)
  const [isReviewMode, setIsReviewMode] = useState(false)
  const [reviewedQuizId, setReviewedQuizId] = useState<string | null>(null)
  const [lastQuizId, setLastQuizId] = useState<string | null>(null)
  const [customTopic, setCustomTopic] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const t = (en: string, ur: string) => (selectedLanguage === 'en' ? en : ur)

  useEffect(() => {
    if (quizStarted && !quizCompleted && !isReviewMode && timeLeft > 0) {
      const t = setTimeout(() => setTimeLeft(timeLeft - 1), 1000); return () => clearTimeout(t)
    } else if (quizStarted && !isReviewMode && timeLeft === 0) { submitQuiz() }
  }, [quizStarted, quizCompleted, timeLeft, isReviewMode])

  useEffect(() => { loadQuizHistory() }, [])

  const pollDocumentStatus = async (docId: string, filename: string) => {
    const u = username || localStorage.getItem('username') || ''
    for (let i = 0; i < 120; i++) {
      try {
        const r = await pdfStatusAPI.getIngestionStatus(u, filename)
        if (r?.status === 'ready') { setUploadedDocs(p => p.map(d => d.id === docId ? { ...d, status: 'ready', statusDetail: '' } : d)); return }
        if (r?.status === 'error') { setUploadedDocs(p => p.map(d => d.id === docId ? { ...d, status: 'error', statusDetail: r?.detail || 'Failed' } : d)); return }
      } catch { /* retry */ }
      await new Promise(r => setTimeout(r, 1000))
    }
    setUploadedDocs(p => p.map(d => d.id === docId ? { ...d, status: 'error', statusDetail: 'Timeout' } : d))
  }

  const loadQuizHistory = async () => {
    const u = username || localStorage.getItem('username') || ''
    if (!u) return
    setIsHistoryLoading(true)
    try { const r = await progressAPI.getQuizHistory(u, 20); setQuizHistory(r?.quizzes || []) }
    catch { setQuizHistory([]) }
    finally { setIsHistoryLoading(false) }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files; if (!files) return
    setIsUploading(true)
    const u = username || localStorage.getItem('username') || ''
    for (let i = 0; i < files.length; i++) {
      const f = files[i]
      try {
        await pdfAPI.uploadPDF(f, u)
        const id = Date.now().toString() + i
        setUploadedDocs(p => [...p, { id, name: f.name, size: f.size, type: f.type, status: 'processing' }])
        pollDocumentStatus(id, f.name)
      } catch { /* skip */ }
    }
    setIsUploading(false)
  }

  const removeDocument = (id: string) => setUploadedDocs(p => p.filter(d => d.id !== id))

  const runGenerateQuiz = async (mode: 'auto' | 'topic') => {
    const u = username || localStorage.getItem('username') || ''; if (!u) return
    if (mode === 'topic' && !customTopic.trim()) { alert(t('Enter a topic first.', 'براہ کرم پہلے موضوع درج کریں۔')); return }
    setIsGenerating(true)
    try {
      if (uploadedDocs.some(d => d.status === 'processing')) throw new Error(t('Documents still indexing.', 'دستاویزات ابھی انڈیکس ہو رہی ہیں۔'))
      if (uploadedDocs.some(d => d.status === 'error')) throw new Error(t('Some documents failed indexing.', 'کچھ دستاویزات انڈیکس نہیں ہو سکیں۔'))
      const docIds = uploadedDocs.map(d => d.name)
      const data = await quizAPI.generateQuiz(
        u,
        docIds,
        mcqCount,
        includeShort,
        mode === 'topic' ? customTopic.trim() : undefined,
        selectedLanguage,
      )
      if (data?.quiz) {
        setQuestions(data.quiz.map((q: any, i: number) => ({ id: i.toString(), type: q.options ? 'mcq' : 'short', question: q.question, options: q.options, correctAnswer: q.answer, marks: 5 })))
        setQuizStarted(true); setQuizStartedAt(new Date().toISOString()); setTimeLeft(1800)
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || err?.message || t('Failed to generate quiz.', 'کوئز بنانے میں خرابی۔'))
    }
    finally { setIsGenerating(false) }
  }

  const handleAnswerChange = (qid: string, ans: string) => setQuestions(p => p.map(q => q.id === qid ? { ...q, userAnswer: ans } : q))
  const nextQuestion = () => { if (currentQuestion < questions.length - 1) setCurrentQuestion(currentQuestion + 1) }
  const previousQuestion = () => { if (currentQuestion > 0) setCurrentQuestion(currentQuestion - 1) }

  const submitQuiz = async () => {
    const u = username || localStorage.getItem('username') || ''; if (!u) return
    setIsSubmitting(true)
    const payload = {
      username: u, source_documents: uploadedDocs.map(d => d.name), language: selectedLanguage,
      started_at: quizStartedAt || new Date().toISOString(), completed_at: new Date().toISOString(),
      custom_topic: customTopic.trim() || undefined,
      questions: questions.map(q => ({ type: q.type, question: q.question, options: q.options || [], correct_answer: q.correctAnswer || '', user_answer: q.userAnswer || '', marks: q.marks })),
    }
    try {
      const sr = await quizAPI.submitQuiz(payload)
      setQuestions(questions.map((q, i) => { const sq = sr.questions?.[i]; return sq ? { ...q, correctAnswer: sq.correct_answer } : q }))
      setResult({
        totalQuestions: sr.questions?.length || questions.length,
        correctAnswers: (sr.breakdown?.mcq?.correct || 0) + (sr.breakdown?.short?.correct || 0),
        totalMarks: sr.total_marks || 0, obtainedMarks: sr.obtained_marks || 0, percentage: sr.percentage || 0,
        breakdown: { mcq: { correct: sr.breakdown?.mcq?.correct || 0, total: sr.breakdown?.mcq?.total || 0, marks: sr.breakdown?.mcq?.marks || 0 }, short: { correct: sr.breakdown?.short?.correct || 0, total: sr.breakdown?.short?.total || 0, marks: sr.breakdown?.short?.marks || 0 } },
      })
      setServerRewards(sr.rewards || null); setLastQuizId(sr.quiz_id || null); setQuizCompleted(true); setQuizStarted(false)
      await loadQuizHistory()
    } catch {
      let c = 0, t = 0, o = 0, mc = 0, mt = 0, sc = 0, st = 0
      questions.forEach(q => { t += q.marks; if (q.userAnswer) { if (q.type === 'mcq') { mt++; if (q.userAnswer.trim().toLowerCase() === (q.correctAnswer?.trim().toLowerCase() || '')) { c++; o += q.marks; mc++ } } else { st++; if (q.userAnswer.trim().length > 10) { c++; o += q.marks; sc++ } } } })
      setResult({ totalQuestions: questions.length, correctAnswers: c, totalMarks: t, obtainedMarks: o, percentage: t > 0 ? (o / t) * 100 : 0, breakdown: { mcq: { correct: mc, total: mt, marks: mc * 5 }, short: { correct: sc, total: st, marks: sc * 5 } } })
      setQuizCompleted(true); setQuizStarted(false)
    } finally { setIsSubmitting(false) }
  }

  const resetQuiz = () => {
    if (isReviewMode) setUploadedDocs([])
    setQuestions([]); setCurrentQuestion(0); setQuizStarted(false); setQuizCompleted(false); setShowAnswers(false)
    setResult(null); setTimeLeft(1800); setQuizStartedAt(''); setServerRewards(null); setIsSubmitting(false)
    setIsReviewMode(false); setReviewedQuizId(null); setLastQuizId(null)
  }

  const handleDownloadPdfById = async (id: string) => {
    try { const b = await quizAPI.downloadQuizPdf(id); downloadBlob(b, `quiz_${id.slice(-10)}.pdf`) }
    catch { alert(t('Failed to download PDF.', 'پی ڈی ایف ڈاؤن لوڈ نہیں ہو سکی۔')) }
  }

  const handleDownloadCurrentPdf = async () => {
    const u = username || localStorage.getItem('username') || ''; if (!u || !questions.length) return
    try {
      const sub = uploadedDocs.length ? uploadedDocs.map(d => d.name).join(', ') : 'Global corpus'
      const b = await quizAPI.downloadQuizPreview({ username: u, title: 'EasyLearnAI Quiz', subtitle: customTopic.trim() ? `${sub} | Topic: ${customTopic.trim()}` : sub, include_answer_key: true, questions: questions.map(q => ({ type: q.type, question: q.question, options: q.options || [], correct_answer: q.correctAnswer || '' })) })
      downloadBlob(b, 'quiz_with_answer_key.pdf')
    } catch { alert(t('Failed to download PDF.', 'پی ڈی ایف ڈاؤن لوڈ نہیں ہو سکی۔')) }
  }

  const reviewQuiz = (quiz: QuizHistoryItem) => {
    setSelectedLanguage(quiz.language === 'ur' ? 'ur' : 'en')
    setUploadedDocs((quiz.source_documents || []).map((n, i) => ({ id: `${quiz.quiz_id}-${i}`, name: n, size: 0, type: 'application/pdf' })))
    setQuestions((quiz.questions || []).map((q, i) => ({ id: `${quiz.quiz_id}-${i}`, type: q.type, question: q.question_text, options: q.options || [], correctAnswer: q.correct_answer, userAnswer: q.user_answer, marks: q.marks })))
    setResult({ totalQuestions: quiz.questions?.length || 0, correctAnswers: (quiz.breakdown?.mcq?.correct || 0) + (quiz.breakdown?.short?.correct || 0), totalMarks: quiz.total_marks || 0, obtainedMarks: quiz.obtained_marks || 0, percentage: quiz.percentage || 0, breakdown: { mcq: { correct: quiz.breakdown?.mcq?.correct || 0, total: quiz.breakdown?.mcq?.total || 0, marks: quiz.breakdown?.mcq?.marks || 0 }, short: { correct: quiz.breakdown?.short?.correct || 0, total: quiz.breakdown?.short?.total || 0, marks: quiz.breakdown?.short?.marks || 0 } } })
    setCurrentQuestion(0); setQuizStarted(false); setQuizCompleted(false); setIsReviewMode(true); setReviewedQuizId(quiz.quiz_id); setShowAnswers(true); setServerRewards(null); setTimeLeft(1800)
  }

  const isSetup = !quizStarted && !quizCompleted && !isReviewMode
  const isActive = (quizStarted || isReviewMode) && !quizCompleted && questions.length > 0
  const q = questions[currentQuestion]

  return (
    <div className="flex h-screen overflow-hidden bg-[#f8f4ef]">
      <SideNav />
      <main className="pt-14 lg:pt-0 lg:ml-64 flex-1 flex flex-col min-h-0 relative">
        <div className="absolute top-3 right-4 z-30">
          <button
            type="button"
            onClick={() => setSelectedLanguage(p => (p === 'en' ? 'ur' : 'en'))}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full
              bg-book-parchment/95 text-book-leather-dark border border-book-gold/30 shadow-sm
              hover:bg-book-gold/10 transition-colors"
          >
            <Languages size={13} /> {selectedLanguage === 'en' ? 'English' : 'اردو'}
          </button>
        </div>
        <TornPageLayout>
          <div className="h-full flex flex-col" dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}>
            {/* ─── SETUP VIEW ─── */}
            <AnimatePresence mode="wait">
              {isSetup && (
                <motion.div
                  key="setup"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.4 }}
                  className="flex-1 flex flex-col overflow-y-auto"
                >
                  {/* Header — language toggle is fixed top-right on main */}
                  <div className="flex items-center justify-start px-8 pt-10 pb-4 pr-36">
                    <div>
                      <h1 className={`text-2xl font-bold font-manrope text-book-ink ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        {t('Quiz Studio', 'کوئز اسٹوڈیو')}
                      </h1>
                      <p className={`text-sm text-book-ink-light/50 mt-0.5 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        {t('Generate quizzes from your documents', 'اپنے دستاویزات سے کوئز بنائیں')}
                      </p>
                    </div>
                  </div>

                  <div className="flex-1 px-8 pb-8 overflow-y-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                      {/* Left column: Upload & Config */}
                      <div className="space-y-5">
                        {/* Upload section */}
                        <div>
                          <h3 className={`text-sm font-bold text-book-ink/80 mb-3 flex items-center gap-2 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                            <FileText size={14} /> {t('Documents', 'دستاویزات')}
                          </h3>
                          <motion.button onClick={() => fileInputRef.current?.click()} disabled={isUploading}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3
                              bg-book-leather text-book-gold rounded-xl text-sm font-semibold
                              hover:bg-book-leather-dark disabled:opacity-50 transition-all
                              border border-book-gold/20 shadow-sm"
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.98 }}
                          >
                            {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                            {t('Upload Documents', 'دستاویزات اپ لوڈ کریں')}
                          </motion.button>
                          <input ref={fileInputRef} type="file" multiple accept=".pdf,.doc,.docx,.txt,.md" onChange={handleFileUpload} className="hidden" />

                          <AnimatePresence>
                            {uploadedDocs.map(d => (
                              <motion.div key={d.id}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="flex items-center justify-between mt-2 text-xs
                                  bg-white/50 p-3 rounded-lg border border-book-parchment-dark/20"
                              >
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-book-ink truncate">{d.name}</p>
                                  <p className={`text-[10px] mt-0.5
                                    ${d.status === 'ready' ? 'text-green-600' : d.status === 'error' ? 'text-red-600' : 'text-amber-600'}`}>
                                    {d.status === 'ready'
                                      ? t('Ready', 'تیار')
                                      : d.status === 'error'
                                        ? (d.statusDetail || t('Error', 'خرابی'))
                                        : t('Indexing...', 'انڈیکسنگ...')}
                                  </p>
                                </div>
                                <button onClick={() => removeDocument(d.id)} className="text-gray-400 hover:text-red-500 ml-2">
                                  <XCircle size={14} />
                                </button>
                              </motion.div>
                            ))}
                          </AnimatePresence>
                        </div>

                        {/* Config */}
                        <div className="space-y-3">
                          <div>
                            <label className={`text-xs font-semibold text-book-ink/60 block mb-1 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>{t('Number of MCQs', 'MCQs کی تعداد')}</label>
                            <input type="number" min={1} max={50} value={mcqCount}
                              onChange={e => setMcqCount(parseInt(e.target.value) || 5)}
                              className="w-full px-3 py-2 bg-white/50 border border-book-parchment-dark/30 rounded-lg text-sm
                                focus:ring-1 focus:ring-book-gold focus:border-book-gold focus:outline-none" />
                          </div>
                          <label className="flex items-center gap-2 text-xs text-book-ink/70 cursor-pointer">
                            <input type="checkbox" checked={includeShort} onChange={e => setIncludeShort(e.target.checked)}
                              className="rounded text-book-leather border-book-parchment-dark/40
                                focus:ring-book-gold" />
                            {t('Include short-answer questions', 'مختصر جواب کے سوالات شامل کریں')}
                          </label>
                          <div>
                            <label className={`text-xs font-semibold text-book-ink/60 block mb-1 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>{t('Custom Topic (optional)', 'مخصوص موضوع (اختیاری)')}</label>
                            <textarea value={customTopic} onChange={e => setCustomTopic(e.target.value)} rows={2} maxLength={500}
                              placeholder={t('e.g. Binary search trees, Chapter 5...', 'مثلاً: بائنری سرچ، باب 5...')}
                              className="w-full px-3 py-2 bg-white/50 border border-book-parchment-dark/30 rounded-lg text-xs resize-y
                                focus:ring-1 focus:ring-book-gold focus:border-book-gold focus:outline-none" />
                          </div>
                        </div>

                        {/* Generate buttons */}
                        {!isGenerating ? (
                          <div className="flex flex-col gap-2 pt-2">
                            <motion.button onClick={() => runGenerateQuiz('auto')}
                              disabled={uploadedDocs.some(d => d.status === 'processing')}
                              className="flex items-center justify-center gap-2 px-4 py-3
                                bg-book-leather text-book-gold rounded-xl text-sm font-bold
                                hover:bg-book-leather-dark disabled:opacity-50 transition-all
                                border border-book-gold/20 shadow-md"
                              whileHover={{ scale: 1.01, boxShadow: '0 4px 20px rgba(92,58,30,0.2)' }}
                              whileTap={{ scale: 0.98 }}
                            >
                              <Play size={14} /> {t('Generate Quiz', 'کوئز بنائیں')}
                            </motion.button>
                            <motion.button onClick={() => runGenerateQuiz('topic')}
                              disabled={uploadedDocs.some(d => d.status === 'processing')}
                              className="flex items-center justify-center gap-2 px-4 py-3
                                border-2 border-book-leather text-book-leather-dark rounded-xl text-sm font-bold
                                hover:bg-book-leather/5 disabled:opacity-50 transition-all"
                              whileHover={{ scale: 1.01 }}
                              whileTap={{ scale: 0.98 }}
                            >
                              <BookOpen size={14} /> {t('Generate from Topic', 'موضوع سے کوئز')}
                            </motion.button>
                          </div>
                        ) : (
                          <motion.div
                            className="flex items-center justify-center gap-3 py-6 text-book-leather"
                            animate={{ opacity: [0.5, 1, 0.5] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                          >
                            <Loader2 size={18} className="animate-spin" />
                            <span className={`text-sm font-semibold ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>{t('Generating quiz...', 'کوئز بنایا جا رہا ہے...')}</span>
                          </motion.div>
                        )}
                      </div>

                      {/* Right column: History */}
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h3 className={`text-sm font-bold text-book-ink/80 flex items-center gap-2 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                            <Clock size={14} /> {t('Quiz History', 'کوئز ہسٹری')}
                          </h3>
                          <button onClick={loadQuizHistory}
                            className={`text-[10px] text-book-leather hover:text-book-leather-dark font-semibold ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                            {t('Refresh', 'ریفریش')}
                          </button>
                        </div>
                        {isHistoryLoading ? (
                          <div className="flex items-center justify-center py-8">
                            <Loader2 size={16} className="animate-spin text-book-leather-light" />
                          </div>
                        ) : quizHistory.length === 0 ? (
                          <div className="text-center py-8">
                            <div className="w-12 h-12 rounded-full bg-book-leather/5 mx-auto mb-3
                              flex items-center justify-center">
                              <BookOpen size={20} className="text-book-leather-light/50" />
                            </div>
                            <p className={`text-xs text-book-ink-light/40 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>{t('No quiz history yet.', 'ابھی کوئی کوئز ہسٹری نہیں۔')}</p>
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                            {quizHistory.map(h => (
                              <motion.div key={h.quiz_id}
                                className="bg-white/40 rounded-lg p-3 border border-book-parchment-dark/15
                                  hover:bg-white/60 transition-colors"
                                whileHover={{ y: -1 }}
                              >
                                <p className="font-medium text-book-ink text-xs truncate">
                                  {h.source_documents?.join(', ') || t('Global', 'گلوبل')}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] text-book-ink-light/50">
                                    {new Date(h.created_at).toLocaleDateString()}
                                  </span>
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full
                                    ${h.percentage >= 70 ? 'bg-green-100 text-green-700' : h.percentage >= 40 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                                    {h.percentage?.toFixed?.(1) ?? h.percentage}%
                                  </span>
                                </div>
                                <div className="flex gap-1.5 mt-2">
                                  <button onClick={() => handleDownloadPdfById(h.quiz_id)}
                                    className="px-2 py-1 border border-book-leather/30 text-book-leather-dark rounded text-[10px]
                                      hover:bg-book-leather/5 flex items-center gap-1 transition-colors">
                                    <Download size={9} /> {t('PDF', 'پی ڈی ایف')}
                                  </button>
                                  <button onClick={() => reviewQuiz(h)}
                                    className="px-2 py-1 bg-book-leather text-book-gold rounded text-[10px]
                                      hover:bg-book-leather-dark flex items-center gap-1 transition-colors">
                                    <Eye size={9} /> {t('Review', 'جائزہ')}
                                  </button>
                                </div>
                              </motion.div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ─── ACTIVE QUIZ VIEW ─── */}
              {isActive && q && (
                <motion.div
                  key="active"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.4 }}
                  className="flex-1 flex flex-col overflow-hidden"
                >
                  {/* Top bar */}
                  <div className="flex items-center justify-between px-8 py-4 border-b border-book-parchment-dark/20">
                    <div className="flex items-center gap-4">
                      {isReviewMode && result && (
                        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200">
                          <Eye size={12} className="text-blue-600" />
                          <span className={`text-xs font-semibold text-blue-800 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>{t('Reviewing', 'جائزہ')}</span>
                          <span className="text-xs font-bold text-blue-600">{result.percentage.toFixed(0)}%</span>
                        </div>
                      )}
                      {!isReviewMode && (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full
                          bg-book-leather/10 border border-book-gold/20">
                          <Clock size={13} className="text-book-leather" />
                          <span className="font-mono font-bold text-sm text-book-leather-dark">{fmt(timeLeft)}</span>
                        </div>
                      )}
                      <span className={`text-xs text-book-ink-light/50 font-medium ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        {t('Question', 'سوال')} {currentQuestion + 1} / {questions.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button onClick={handleDownloadCurrentPdf}
                        className="text-xs text-book-ink-light/50 hover:text-book-leather flex items-center gap-1 transition-colors">
                        <Download size={12} /> {t('PDF', 'پی ڈی ایف')}
                      </button>
                      <button onClick={() => setShowAnswers(!showAnswers)}
                        className={`text-xs text-book-leather hover:text-book-leather-dark flex items-center gap-1 font-medium transition-colors ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        {showAnswers ? <EyeOff size={12} /> : <Eye size={12} />}
                        {showAnswers ? t('Hide answers', 'جوابات چھپائیں') : t('Show answers', 'جوابات دکھائیں')}
                      </button>
                    </div>
                  </div>
                  <div className="px-8 py-2 border-b border-book-parchment-dark/15 bg-book-parchment/30">
                    <div className="h-1.5 w-full rounded-full bg-book-parchment-dark/25 overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-book-gold to-book-leather rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${((currentQuestion + 1) / Math.max(questions.length, 1)) * 100}%` }}
                        transition={{ duration: 0.35, ease: 'easeOut' }}
                      />
                    </div>
                  </div>

                  {/* Question content */}
                  <div className="flex-1 overflow-y-auto px-8 py-6">
                    {/* Question number badge */}
                    <div className="flex items-center gap-3 mb-5">
                      <motion.div
                        key={currentQuestion}
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="w-10 h-10 rounded-full bg-book-leather flex items-center justify-center
                          text-book-gold font-bold text-sm shadow-md border border-book-gold/20"
                      >
                        {String(currentQuestion + 1).padStart(2, '0')}
                      </motion.div>
                      <div className="h-px flex-1 bg-book-parchment-dark/30" />
                      <span className={`text-xs text-book-ink-light/40 font-medium ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        {q.type === 'mcq' ? t('Multiple Choice', 'بہترین انتخاب') : t('Short Answer', 'مختصر جواب')}
                        {' '}&middot; {q.marks} {q.marks > 1 ? t('marks', 'نمبر') : t('mark', 'نمبر')}
                      </span>
                    </div>

                    {/* Question text */}
                    <AnimatePresence mode="wait">
                      <motion.h3
                        key={`q-${currentQuestion}`}
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -30 }}
                        transition={{ duration: 0.3 }}
                        className={`text-lg font-bold font-manrope text-book-ink mb-6 leading-relaxed ${/[\u0600-\u06FF]/.test(q.question) ? 'urdu-flow' : ''}`}
                        dir={/[\u0600-\u06FF]/.test(q.question) ? 'rtl' : 'ltr'}
                      >
                        {q.question}
                      </motion.h3>
                    </AnimatePresence>

                    {/* Answer options */}
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`opts-${currentQuestion}`}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -15 }}
                        transition={{ duration: 0.3, delay: 0.05 }}
                      >
                        {q.type === 'mcq' ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                            {q.options?.map((opt, i) => {
                              const selected = q.userAnswer === opt
                              const isCorrect = isReviewMode && showAnswers && opt === q.correctAnswer
                              const isWrong = isReviewMode && showAnswers && selected && opt !== q.correctAnswer
                              return (
                                <motion.button key={i} onClick={() => !isReviewMode && handleAnswerChange(q.id, opt)}
                                  className={`flex items-start gap-3 p-4 rounded-xl text-left transition-all border
                                    ${isCorrect ? 'bg-green-50 border-green-400' : isWrong ? 'bg-red-50 border-red-300' : selected ? 'bg-book-gold/10 border-book-gold/50' : 'bg-white/40 hover:bg-white/60 border-book-parchment-dark/20'}
                                    ${isReviewMode ? 'cursor-default' : 'cursor-pointer'}`}
                                  whileHover={!isReviewMode ? { scale: 1.01, y: -1 } : {}}
                                  whileTap={!isReviewMode ? { scale: 0.99 } : {}}
                                >
                                  <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0
                                    ${isCorrect ? 'border-green-500 bg-green-500' : isWrong ? 'border-red-400 bg-red-400' : selected ? 'border-book-gold bg-book-gold' : 'border-book-parchment-dark/40'}`}>
                                    {(selected || isCorrect) && <div className="w-2 h-2 rounded-full bg-white" />}
                                  </div>
                                  <span className={`text-sm font-medium text-book-ink ${/[\u0600-\u06FF]/.test(opt) ? 'urdu-flow' : ''}`} dir={/[\u0600-\u06FF]/.test(opt) ? 'rtl' : 'ltr'}>{opt}</span>
                                </motion.button>
                              )
                            })}
                          </div>
                        ) : (
                          <textarea value={q.userAnswer || ''} disabled={isReviewMode}
                            onChange={e => handleAnswerChange(q.id, e.target.value)}
                            placeholder={t('Write your answer...', 'اپنا جواب لکھیں...')}
                            dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}
                            className={`w-full h-32 px-4 py-3 bg-white/50 border border-book-parchment-dark/30
                              rounded-xl text-sm resize-none focus:ring-1 focus:ring-book-gold
                              focus:border-book-gold focus:outline-none mb-6 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}
                          />
                        )}
                      </motion.div>
                    </AnimatePresence>

                    {/* Correct answer reveal */}
                    {showAnswers && q.correctAnswer && (
                      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        className="p-4 bg-green-50 border border-green-200 rounded-xl mb-4">
                        <div className="flex items-center gap-2 text-green-800 mb-1">
                          <CheckCircle size={14} />
                          <span className={`text-sm font-semibold ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>{t('Correct Answer', 'درست جواب')}</span>
                        </div>
                        <p className={`text-sm text-green-700 ${/[\u0600-\u06FF]/.test(q.correctAnswer || '') ? 'urdu-flow' : ''}`} dir={/[\u0600-\u06FF]/.test(q.correctAnswer || '') ? 'rtl' : 'ltr'}>{q.correctAnswer}</p>
                      </motion.div>
                    )}
                  </div>

                  {/* Bottom navigation */}
                  <div className="flex items-center justify-between px-8 py-4 border-t border-book-parchment-dark/20">
                    <motion.button onClick={previousQuestion} disabled={currentQuestion === 0}
                      className="text-sm text-book-ink-light/50 hover:text-book-leather disabled:opacity-30
                        flex items-center gap-1.5 font-semibold transition-colors"
                      whileHover={{ x: -2 }}
                    >
                      <ArrowLeft size={14} className={selectedLanguage === 'ur' ? 'rotate-180' : ''} /> {t('Previous', 'پچھلا')}
                    </motion.button>

                    {/* Dot navigation */}
                    <div className="flex gap-1.5">
                      {questions.map((_, i) => (
                        <motion.button key={i} onClick={() => setCurrentQuestion(i)}
                          className={`w-2.5 h-2.5 rounded-full transition-all
                            ${i === currentQuestion ? 'bg-book-leather scale-125' : questions[i].userAnswer ? 'bg-book-gold' : 'bg-book-parchment-dark/40'}`}
                          whileHover={{ scale: 1.4 }}
                        />
                      ))}
                    </div>

                    {currentQuestion === questions.length - 1 ? (
                      isReviewMode ? (
                        <motion.button onClick={resetQuiz}
                          className="text-sm px-5 py-2 bg-book-leather text-book-gold rounded-xl
                            hover:bg-book-leather-dark font-semibold border border-book-gold/20 transition-all"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          {t('Back to Setup', 'سیٹ اپ پر واپس')}
                        </motion.button>
                      ) : (
                        <motion.button onClick={submitQuiz} disabled={isSubmitting}
                          className="text-sm px-5 py-2 bg-book-leather text-book-gold rounded-xl
                            hover:bg-book-leather-dark disabled:opacity-50 flex items-center gap-2 font-semibold
                            border border-book-gold/20 shadow-md transition-all"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                          {isSubmitting ? t('Grading...', 'جانچ ہو رہی ہے...') : t('Submit Quiz', 'کوئز جمع کریں')}
                        </motion.button>
                      )
                    ) : (
                      <motion.button onClick={nextQuestion}
                        className="text-sm text-book-leather hover:text-book-leather-dark
                          flex items-center gap-1.5 font-semibold transition-colors"
                        whileHover={{ x: 2 }}
                      >
                        {t('Next', 'اگلا')} <span className={`material-symbols-outlined text-[16px] ${selectedLanguage === 'ur' ? 'rotate-180' : ''}`}>arrow_forward</span>
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              )}

              {/* ─── RESULTS VIEW ─── */}
              {quizCompleted && result && (
                <motion.div
                  key="results"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="flex-1 flex flex-col items-center justify-center px-8 py-8 overflow-y-auto"
                >
                  {/* Trophy */}
                  <motion.div
                    className="w-20 h-20 rounded-full bg-book-leather flex items-center justify-center mb-6
                      shadow-lg border-2 border-book-gold/30"
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: 0.2, duration: 0.6, type: 'spring' }}
                  >
                    <Trophy size={32} className="text-book-gold" />
                  </motion.div>

                  <motion.h2
                    className={`text-2xl font-bold font-manrope text-book-ink mb-1 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                  >
                    {t('Quiz Completed!', 'کوئز مکمل!')}
                  </motion.h2>

                  <motion.p
                    className="text-5xl font-bold text-book-leather mb-1"
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.6, type: 'spring' }}
                  >
                    {result.percentage.toFixed(1)}%
                  </motion.p>
                  <p className={`text-sm text-book-ink-light/50 mb-8 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                    {result.obtainedMarks} / {result.totalMarks} {t('marks', 'نمبر')}
                  </p>

                  {/* Breakdown */}
                  <motion.div
                    className="grid grid-cols-2 gap-4 w-full max-w-sm mb-6"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7 }}
                  >
                    <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-200/40 text-center">
                      <p className={`text-xs font-bold text-blue-800 flex items-center justify-center gap-1 mb-1 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        <CheckCircle size={12} /> {t('MCQ', 'MCQ')}
                      </p>
                      <p className="text-lg font-bold text-blue-700">
                        {result.breakdown.mcq.correct}/{result.breakdown.mcq.total}
                      </p>
                    </div>
                    <div className="p-4 bg-green-50/60 rounded-xl border border-green-200/40 text-center">
                      <p className={`text-xs font-bold text-green-800 flex items-center justify-center gap-1 mb-1 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        <FileText size={12} /> {t('Short', 'مختصر')}
                      </p>
                      <p className="text-lg font-bold text-green-700">
                        {result.breakdown.short.correct}/{result.breakdown.short.total}
                      </p>
                    </div>
                  </motion.div>

                  {/* Rewards */}
                  {serverRewards && (
                    <motion.div
                      className="p-4 bg-amber-50/60 border border-amber-200/40 rounded-xl mb-6 w-full max-w-sm"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.9 }}
                    >
                      <p className={`text-xs font-bold text-amber-800 flex items-center gap-1 mb-2 ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                        <Trophy size={12} /> {t('Rewards Earned', 'حاصل شدہ انعامات')}
                      </p>
                      <div className="flex gap-2 flex-wrap">
                        <span className="text-xs bg-white px-2.5 py-1 rounded-full border border-amber-200 font-semibold">
                          +{serverRewards.xp_earned} XP
                        </span>
                        {serverRewards.xp && (
                          <span className={`text-xs bg-white px-2.5 py-1 rounded-full border border-amber-200 font-semibold ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}>
                            {t('Level', 'سطح')} {serverRewards.xp.level}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* Action buttons */}
                  <motion.div
                    className="flex flex-col gap-2 w-full max-w-sm"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1 }}
                  >
                    {(lastQuizId || reviewedQuizId) && (
                      <motion.button onClick={() => handleDownloadPdfById((lastQuizId || reviewedQuizId)!)}
                        className="flex items-center justify-center gap-2 px-4 py-3
                          border-2 border-book-leather text-book-leather-dark rounded-xl text-sm font-semibold
                          hover:bg-book-leather/5 transition-all"
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <Download size={14} /> {t('Download PDF', 'پی ڈی ایف ڈاؤن لوڈ')}
                      </motion.button>
                    )}
                    <motion.button onClick={resetQuiz}
                      className={`px-4 py-3 bg-book-leather text-book-gold rounded-xl text-sm font-bold
                        hover:bg-book-leather-dark border border-book-gold/20 shadow-md transition-all ${selectedLanguage === 'ur' ? 'urdu-flow' : ''}`}
                      whileHover={{ scale: 1.01, boxShadow: '0 4px 20px rgba(92,58,30,0.2)' }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {t('Take Another Quiz', 'ایک اور کوئز')}
                    </motion.button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </TornPageLayout>
      </main>
    </div>
  )
}

export default BookQuizPage
