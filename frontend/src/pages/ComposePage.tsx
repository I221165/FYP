import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Upload,
  FileText,
  Play,
  CheckCircle,
  XCircle,
  Clock,
  Trophy,
  Languages,
  BookOpen,
  Eye,
  EyeOff,
  Download
} from 'lucide-react'
import { quizAPI, pdfAPI, progressAPI, pdfStatusAPI } from '../services/api'
import { downloadBlob } from '../utils/downloadBlob'

interface Document {
  id: string
  name: string
  size: number
  type: string
  status?: 'processing' | 'ready' | 'error'
  statusDetail?: string
}

interface QuizQuestion {
  id: string
  type: 'mcq' | 'short'
  question: string
  options?: string[]
  correctAnswer?: string
  userAnswer?: string
  marks: number
}

interface QuizResult {
  totalQuestions: number
  correctAnswers: number
  totalMarks: number
  obtainedMarks: number
  percentage: number
  breakdown: {
    mcq: { correct: number, total: number, marks: number }
    short: { correct: number, total: number, marks: number }
  }
}

interface QuizHistoryItem {
  quiz_id: string
  source_documents: string[]
  language: string
  questions: Array<{
    question_text: string
    type: 'mcq' | 'short'
    options?: string[]
    correct_answer: string
    user_answer: string
    is_correct: boolean
    marks: number
    obtained_marks: number
    feedback?: string
  }>
  total_marks: number
  obtained_marks: number
  percentage: number
  breakdown: {
    mcq: { correct: number, total: number, marks: number }
    short: { correct: number, total: number, marks: number }
  }
  created_at: string
  started_at?: string
  completed_at?: string
}

interface ComposePageProps {
  onBackToMain?: () => void
}

const ComposePage: React.FC<ComposePageProps> = ({ onBackToMain }) => {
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
  const [timeLeft, setTimeLeft] = useState(1800) // 30 minutes in seconds
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [quizStartedAt, setQuizStartedAt] = useState<string>('')
  const [serverRewards, setServerRewards] = useState<any>(null)
  const [quizHistory, setQuizHistory] = useState<QuizHistoryItem[]>([])
  const [isHistoryLoading, setIsHistoryLoading] = useState(false)
  const [isReviewMode, setIsReviewMode] = useState(false)
  const [reviewedQuizId, setReviewedQuizId] = useState<string | null>(null)
  const [lastQuizId, setLastQuizId] = useState<string | null>(null)
  const [customTopic, setCustomTopic] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Timer effect
  useEffect(() => {
    if (quizStarted && !quizCompleted && !isReviewMode && timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000)
      return () => clearTimeout(timer)
    } else if (quizStarted && !isReviewMode && timeLeft === 0) {
      submitQuiz()
    }
  }, [quizStarted, quizCompleted, timeLeft, isReviewMode])

  useEffect(() => {
    loadQuizHistory()
  }, [])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const pollDocumentStatus = async (username: string, docId: string, filename: string) => {
    const maxAttempts = 120
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const statusRes = await pdfStatusAPI.getIngestionStatus(username, filename)
        const status = statusRes?.status
        if (status === 'ready') {
          setUploadedDocs(prev => prev.map(doc => (
            doc.id === docId ? { ...doc, status: 'ready', statusDetail: '' } : doc
          )))
          return
        }
        if (status === 'error') {
          setUploadedDocs(prev => prev.map(doc => (
            doc.id === docId
              ? { ...doc, status: 'error', statusDetail: statusRes?.detail || 'Indexing failed' }
              : doc
          )))
          return
        }
      } catch {
        // transient polling errors can happen while backend reloads
      }
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
    setUploadedDocs(prev => prev.map(doc => (
      doc.id === docId ? { ...doc, status: 'error', statusDetail: 'Indexing timeout' } : doc
    )))
  }

  const loadQuizHistory = async () => {
    const username = localStorage.getItem('username') || ''
    if (!username) return

    setIsHistoryLoading(true)
    try {
      const response = await progressAPI.getQuizHistory(username, 20)
      setQuizHistory(response?.quizzes || [])
    } catch (error) {
      console.error('Failed to load quiz history', error)
      setQuizHistory([])
    } finally {
      setIsHistoryLoading(false)
    }
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files || files.length === 0) return

    setIsUploading(true)
    const username = localStorage.getItem('username') || ''

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      try {
        await pdfAPI.uploadPDF(file, username)
        const docId = Date.now().toString() + i
        const newDoc: Document = {
          id: docId,
          name: file.name,
          size: file.size,
          type: file.type,
          status: 'processing'
        }
        setUploadedDocs(prev => [...prev, newDoc])
        pollDocumentStatus(username, docId, file.name)
      } catch (err) {
        console.error("Failed to upload", err)
      }
    }

    setIsUploading(false)
  }

  const removeDocument = (docId: string) => {
    setUploadedDocs(prev => prev.filter(doc => doc.id !== docId))
  }

  const runGenerateQuiz = async (mode: 'auto' | 'topic') => {
    const username = localStorage.getItem('username') || ''
    if (!username) return

    if (mode === 'topic') {
      const t = customTopic.trim()
      if (!t) {
        alert(selectedLanguage === 'en' ? 'Enter a topic to generate a focused quiz.' : 'براہ کرم ایک موضوع درج کریں۔')
        return
      }
    }

    setIsGenerating(true)

    try {
      const processingDocs = uploadedDocs.filter(doc => doc.status === 'processing')
      if (processingDocs.length > 0) {
        throw new Error('Some uploaded documents are still indexing. Please wait until they are ready.')
      }
      const erroredDocs = uploadedDocs.filter(doc => doc.status === 'error')
      if (erroredDocs.length > 0) {
        throw new Error('Some uploaded documents failed to index. Remove or re-upload them before generating quiz.')
      }
      const docIds = uploadedDocs.map(doc => doc.name)

      const topicArg = mode === 'topic' ? customTopic.trim() : undefined
      const quizData = await quizAPI.generateQuiz(username, docIds, mcqCount, includeShort, topicArg, selectedLanguage)

      if (quizData && quizData.quiz) {
        const generatedQuestions = quizData.quiz.map((q: any, index: number) => ({
          id: index.toString(),
          type: q.options ? 'mcq' : 'short',
          question: q.question,
          options: q.options,
          correctAnswer: q.answer,
          marks: 5
        }))

        setQuestions(generatedQuestions)
        setQuizStarted(true)
        setQuizStartedAt(new Date().toISOString())
        setTimeLeft(1800)
      }
    } catch (err: any) {
      console.error(err)
      const detail =
        err?.response?.data?.detail ||
        (err instanceof Error ? err.message : "Failed to generate quiz")
      alert(detail)
    } finally {
      setIsGenerating(false)
    }
  }

  const generateQuiz = () => runGenerateQuiz('auto')
  const generateQuizFromTopic = () => runGenerateQuiz('topic')

  const handleAnswerChange = (questionId: string, answer: string) => {
    setQuestions(prev => prev.map(q =>
      q.id === questionId ? { ...q, userAnswer: answer } : q
    ))
  }

  const nextQuestion = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1)
    }
  }

  const previousQuestion = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1)
    }
  }

  const submitQuiz = async () => {
    const username = localStorage.getItem('username') || ''
    if (!username) return

    setIsSubmitting(true)

    const payload = {
      username,
      source_documents: uploadedDocs.map(d => d.name),
      language: selectedLanguage,
      started_at: quizStartedAt || new Date().toISOString(),
      completed_at: new Date().toISOString(),
      custom_topic: customTopic.trim() || undefined,
      questions: questions.map(q => ({
        type: q.type,
        question: q.question,
        options: q.options || [],
        correct_answer: q.correctAnswer || '',
        user_answer: q.userAnswer || '',
        marks: q.marks,
      })),
    }

    try {
      const serverResult = await quizAPI.submitQuiz(payload)

      const updatedQuestions = questions.map((q, i) => {
        const sq = serverResult.questions?.[i]
        if (sq) {
          return { ...q, userAnswer: q.userAnswer, correctAnswer: sq.correct_answer }
        }
        return q
      })
      setQuestions(updatedQuestions)

      const quizResult: QuizResult = {
        totalQuestions: serverResult.questions?.length || questions.length,
        correctAnswers: (serverResult.breakdown?.mcq?.correct || 0) + (serverResult.breakdown?.short?.correct || 0),
        totalMarks: serverResult.total_marks || 0,
        obtainedMarks: serverResult.obtained_marks || 0,
        percentage: serverResult.percentage || 0,
        breakdown: {
          mcq: {
            correct: serverResult.breakdown?.mcq?.correct || 0,
            total: serverResult.breakdown?.mcq?.total || 0,
            marks: serverResult.breakdown?.mcq?.marks || 0,
          },
          short: {
            correct: serverResult.breakdown?.short?.correct || 0,
            total: serverResult.breakdown?.short?.total || 0,
            marks: serverResult.breakdown?.short?.marks || 0,
          },
        },
      }

      setResult(quizResult)
      setServerRewards(serverResult.rewards || null)
      setLastQuizId(serverResult.quiz_id || null)
      setQuizCompleted(true)
      setQuizStarted(false)
      await loadQuizHistory()
    } catch (err) {
      console.error('Server grading failed, falling back to client-side', err)
      let correctAnswers = 0
      let totalMarks = 0
      let obtainedMarks = 0
      let mcqCorrect = 0
      let mcqTotal = 0
      let shortCorrect = 0
      let shortTotal = 0
      questions.forEach(q => {
        totalMarks += q.marks
        if (q.userAnswer) {
          if (q.type === 'mcq') {
            mcqTotal++
            if (q.userAnswer.trim().toLowerCase() === (q.correctAnswer?.trim().toLowerCase() || '')) {
              correctAnswers++; obtainedMarks += q.marks; mcqCorrect++
            }
          } else {
            shortTotal++
            if (q.userAnswer.trim().length > 10) { correctAnswers++; obtainedMarks += q.marks; shortCorrect++ }
          }
        }
      })
      const percentage = totalMarks > 0 ? (obtainedMarks / totalMarks) * 100 : 0
      setResult({ totalQuestions: questions.length, correctAnswers, totalMarks, obtainedMarks, percentage, breakdown: { mcq: { correct: mcqCorrect, total: mcqTotal, marks: mcqCorrect }, short: { correct: shortCorrect, total: shortTotal, marks: shortCorrect * 4 } } })
      setQuizCompleted(true)
      setQuizStarted(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetQuiz = () => {
    if (isReviewMode) {
      setUploadedDocs([])
    }
    setQuestions([])
    setCurrentQuestion(0)
    setQuizStarted(false)
    setQuizCompleted(false)
    setShowAnswers(false)
    setResult(null)
    setTimeLeft(1800)
    setQuizStartedAt('')
    setServerRewards(null)
    setIsSubmitting(false)
    setIsReviewMode(false)
    setReviewedQuizId(null)
    setLastQuizId(null)
  }

  const handleDownloadQuizPdfById = async (quizId: string) => {
    try {
      const blob = await quizAPI.downloadQuizPdf(quizId)
      downloadBlob(blob, `quiz_${quizId.slice(-10)}.pdf`)
    } catch (err) {
      console.error(err)
      alert(selectedLanguage === 'en' ? 'Failed to download PDF.' : 'پی ڈی ایف ڈاؤن لوڈ نہیں ہو سکی۔')
    }
  }

  const handleDownloadCurrentQuizPdf = async () => {
    const username = localStorage.getItem('username') || ''
    if (!username || questions.length === 0) return
    try {
      const baseSub = uploadedDocs.length
        ? uploadedDocs.map(d => d.name).join(', ')
        : (selectedLanguage === 'en' ? 'Global corpus' : 'گلوبل')
      const subtitle = customTopic.trim()
        ? `${baseSub} | Topic: ${customTopic.trim()}`
        : baseSub
      const blob = await quizAPI.downloadQuizPreview({
        username,
        title: 'EasyLearnAI Quiz',
        subtitle,
        include_answer_key: true,
        questions: questions.map(q => ({
          type: q.type,
          question: q.question,
          options: q.options || [],
          correct_answer: q.correctAnswer || '',
        })),
      })
      downloadBlob(blob, 'quiz_with_answer_key.pdf')
    } catch (err) {
      console.error(err)
      alert(selectedLanguage === 'en' ? 'Failed to download PDF.' : 'پی ڈی ایف ڈاؤن لوڈ نہیں ہو سکی۔')
    }
  }

  const reviewQuizFromHistory = (quiz: QuizHistoryItem) => {
    setSelectedLanguage((quiz.language === 'ur' ? 'ur' : 'en'))
    setUploadedDocs(
      (quiz.source_documents || []).map((name, index) => ({
        id: `${quiz.quiz_id}-${index}`,
        name,
        size: 0,
        type: 'application/pdf',
      }))
    )
    setQuestions(
      (quiz.questions || []).map((q, index) => ({
        id: `${quiz.quiz_id}-${index}`,
        type: q.type,
        question: q.question_text,
        options: q.options || [],
        correctAnswer: q.correct_answer,
        userAnswer: q.user_answer,
        marks: q.marks,
      }))
    )
    setResult({
      totalQuestions: quiz.questions?.length || 0,
      correctAnswers: (quiz.breakdown?.mcq?.correct || 0) + (quiz.breakdown?.short?.correct || 0),
      totalMarks: quiz.total_marks || 0,
      obtainedMarks: quiz.obtained_marks || 0,
      percentage: quiz.percentage || 0,
      breakdown: {
        mcq: {
          correct: quiz.breakdown?.mcq?.correct || 0,
          total: quiz.breakdown?.mcq?.total || 0,
          marks: quiz.breakdown?.mcq?.marks || 0,
        },
        short: {
          correct: quiz.breakdown?.short?.correct || 0,
          total: quiz.breakdown?.short?.total || 0,
          marks: quiz.breakdown?.short?.marks || 0,
        },
      },
    })
    setCurrentQuestion(0)
    setQuizStarted(false)
    setQuizCompleted(false)
    setIsReviewMode(true)
    setReviewedQuizId(quiz.quiz_id)
    setShowAnswers(true)
    setServerRewards(null)
    setTimeLeft(1800)
  }

  return (
    <div className="min-h-screen bg-[#FBFCFF]">
      {/* Header with Back Button */}
      <header className="bg-white/95 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50 h-16">
        {/* Left Section - Back Button and Title - Full Window Left */}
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
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-[#272727]">
              {selectedLanguage === 'en' ? 'Compose Quiz' : 'کوئز بنائیں'}
            </span>
          </div>
        </div>

        {/* Right Section - Language Toggle - Full Window Right */}
        <div className="absolute right-6 top-1/2 transform -translate-y-1/2 flex items-center gap-4">
          {/* Language Toggle */}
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
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {!quizStarted && !quizCompleted && !isReviewMode && (
          <div className="space-y-6">
            {/* Document Upload Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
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
                  <Upload className="w-4 h-4" />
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
                          <FileText className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">{doc.name}</p>
                            <p className="text-xs text-gray-500">
                              {(doc.size / 1024).toFixed(1)} KB
                            </p>
                            <p className={`text-xs ${
                              doc.status === 'ready'
                                ? 'text-green-600'
                                : doc.status === 'error'
                                  ? 'text-red-600'
                                  : 'text-amber-600'
                            }`}>
                              {doc.status === 'ready'
                                ? (selectedLanguage === 'en' ? 'Indexed and ready' : 'انڈیکس مکمل')
                                : doc.status === 'error'
                                  ? (doc.statusDetail || (selectedLanguage === 'en' ? 'Indexing failed' : 'انڈیکسنگ ناکام'))
                                  : (selectedLanguage === 'en' ? 'Indexing in progress...' : 'انڈیکسنگ جاری ہے...')}
                            </p>
                          </div>
                        </div>
                        <motion.button
                          onClick={() => removeDocument(doc.id)}
                          className="text-gray-400 hover:text-red-500 transition-colors"
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                        >
                          <XCircle className="w-4 h-4" />
                        </motion.button>
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Advanced Configuration */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 flex flex-col md:flex-row gap-6 items-center mb-6"
            >
              <div className="flex-1 w-full">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {selectedLanguage === 'en' ? 'Number of MCQs' : 'MCQs کی تعداد'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={mcqCount}
                  onChange={(e) => setMcqCount(parseInt(e.target.value) || 5)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D69B1]"
                />
              </div>

              <div className="flex-1 w-full flex items-center md:mt-6">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeShort}
                    onChange={(e) => setIncludeShort(e.target.checked)}
                    className="w-5 h-5 text-[#4D69B1] border-gray-300 rounded focus:ring-[#4D69B1]"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    {selectedLanguage === 'en' ? 'Include Short Questions?' : 'مختصر سوالات شامل کریں؟'}
                  </span>
                </label>
              </div>
            </motion.div>

            {/* Optional topic focus */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6"
            >
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {selectedLanguage === 'en'
                  ? 'Your topic (optional for auto-generate; required for topic quiz)'
                  : 'آپ کا موضوع (آٹو کے لیے اختیاری؛ موضوع والا کوئز کے لیے ضروری)'}
              </label>
              <textarea
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder={
                  selectedLanguage === 'en'
                    ? 'e.g. Binary search trees, Cash flow statements, Photosynthesis…'
                    : 'مثال: بائنری سرچ ٹری، کیش فلو…'
                }
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D69B1] text-sm resize-y min-h-[72px]"
              />
              <p className="text-xs text-gray-500 mt-2">
                {selectedLanguage === 'en'
                  ? 'Topic quiz: retrieves passages matching your topic, then builds questions only from that material.'
                  : 'موضوع والا کوئز: آپ کے موضوع سے مماثل مواد تلاش کر کے سوالات بناتا ہے۔'}
              </p>
            </motion.div>

            <p className="text-sm text-gray-600 text-center">
              {uploadedDocs.length > 0
                ? (selectedLanguage === 'en'
                  ? 'Quiz will be generated strictly from the uploaded documents.'
                  : 'کوئز صرف اپ لوڈ شدہ دستاویزات سے بنایا جائے گا۔')
                : (selectedLanguage === 'en'
                  ? 'No local document selected. Quiz will use global corpus (if available).'
                  : 'کوئی مقامی دستاویز منتخب نہیں۔ کوئز گلوبل کارپس سے بنایا جائے گا (اگر دستیاب ہو)۔')
              }
            </p>

            {/* Generate Quiz Buttons */}
            {!isGenerating ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="flex flex-col sm:flex-row justify-center items-center gap-4 flex-wrap"
              >
                <motion.button
                  onClick={generateQuiz}
                  disabled={uploadedDocs.some(doc => doc.status === 'processing')}
                  className="flex items-center space-x-2 px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Play className="w-5 h-5" />
                  <span>
                    {selectedLanguage === 'en' ? 'Generate Quiz (auto)' : 'کوئز بنائیں (خودکار)'}
                  </span>
                </motion.button>
                <motion.button
                  onClick={generateQuizFromTopic}
                  disabled={uploadedDocs.some(doc => doc.status === 'processing')}
                  className="flex items-center space-x-2 px-8 py-4 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-xl font-semibold text-lg hover:bg-[#4D69B1]/10 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <BookOpen className="w-5 h-5" />
                  <span>
                    {selectedLanguage === 'en' ? 'Generate from topic' : 'موضوع سے کوئز'}
                  </span>
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-6 p-6 bg-[#272727] rounded-xl flex flex-col items-center justify-center space-y-3"
              >
                <div className="w-8 h-8 border-3 border-green-500 border-t-transparent rounded-full animate-spin" />
                <span className="font-semibold text-green-500 text-base">
                  {selectedLanguage === 'en' ? 'Generating quiz...' : '...کوئز بنایا جا رہا ہے'}
                </span>
              </motion.div>
            )}
          </div>
        )}

        {!quizStarted && !quizCompleted && !isReviewMode && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#272727]">
                {selectedLanguage === 'en' ? 'Compose History' : 'کوئز ہسٹری'}
              </h2>
              <button
                onClick={loadQuizHistory}
                className="text-sm text-[#4D69B1] hover:text-[#3A5A9A]"
              >
                {selectedLanguage === 'en' ? 'Refresh' : 'ریفریش'}
              </button>
            </div>

            {isHistoryLoading ? (
              <div className="py-6 text-center text-gray-500">
                {selectedLanguage === 'en' ? 'Loading quiz history...' : 'کوئز ہسٹری لوڈ ہو رہی ہے...'}
              </div>
            ) : quizHistory.length === 0 ? (
              <div className="py-6 text-center text-gray-500">
                {selectedLanguage === 'en' ? 'No quiz history yet.' : 'ابھی کوئی کوئز ہسٹری نہیں ہے۔'}
              </div>
            ) : (
              <div className="space-y-3">
                {quizHistory.map((quiz) => (
                  <div key={quiz.quiz_id} className="border border-gray-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                      <p className="font-semibold text-[#272727]">
                        {(quiz.source_documents && quiz.source_documents.length > 0)
                          ? quiz.source_documents.join(', ')
                          : (selectedLanguage === 'en' ? 'Global corpus quiz' : 'گلوبل کارپس کوئز')}
                      </p>
                      <p className="text-sm text-gray-500">
                        {new Date(quiz.created_at).toLocaleString()}
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        {(quiz.questions?.length || 0)} {selectedLanguage === 'en' ? 'questions' : 'سوالات'} · {quiz.percentage?.toFixed?.(1) ?? quiz.percentage}%
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadQuizPdfById(quiz.quiz_id)}
                        className="px-4 py-2 border border-[#4D69B1] text-[#4D69B1] rounded-lg hover:bg-[#4D69B1]/10 transition-colors flex items-center gap-2"
                      >
                        <Download className="w-4 h-4" />
                        {selectedLanguage === 'en' ? 'PDF' : 'پی ڈی ایف'}
                      </button>
                      <button
                        onClick={() => reviewQuizFromHistory(quiz)}
                        className="px-4 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                      >
                        {selectedLanguage === 'en' ? 'Review Quiz' : 'کوئز دیکھیں'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Quiz Interface */}
        {(quizStarted || isReviewMode) && !quizCompleted && questions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
          >
            {isReviewMode && result && (
              <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <h3 className="font-semibold text-blue-900">
                      {selectedLanguage === 'en' ? 'Reviewing Saved Quiz' : 'محفوظ شدہ کوئز کا جائزہ'}
                    </h3>
                    <p className="text-sm text-blue-700 mt-1">
                      {uploadedDocs.length > 0
                        ? uploadedDocs.map(doc => doc.name).join(', ')
                        : (selectedLanguage === 'en' ? 'Global corpus quiz' : 'گلوبل کارپس کوئز')}
                    </p>
                    {reviewedQuizId && (
                      <p className="text-xs text-blue-600 mt-1">ID: {reviewedQuizId}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-[#4D69B1]">{result.percentage.toFixed(1)}%</p>
                    <p className="text-sm text-blue-700">
                      {result.obtainedMarks}/{result.totalMarks} {selectedLanguage === 'en' ? 'marks' : 'نمبر'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Quiz Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-4">
                {!isReviewMode && (
                  <div className="flex items-center space-x-2 text-[#4D69B1]">
                    <Clock className="w-5 h-5" />
                    <span className="font-mono text-lg font-bold">{formatTime(timeLeft)}</span>
                  </div>
                )}
                <div className="text-sm text-gray-600">
                  {selectedLanguage === 'en'
                    ? `Question ${currentQuestion + 1} of ${questions.length}`
                    : `سوال ${currentQuestion + 1} میں سے ${questions.length}`
                  }
                </div>
              </div>
              <div className="flex items-center space-x-2">
                {isReviewMode && (
                  <div className="flex items-center space-x-2">
                    <label className="text-xs text-gray-600">
                      {selectedLanguage === 'en' ? 'Go to:' : 'جائیں:'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={questions.length}
                      defaultValue={currentQuestion + 1}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const val = Number((e.target as HTMLInputElement).value)
                          if (!Number.isNaN(val)) {
                            const idx = Math.min(Math.max(val - 1, 0), questions.length - 1)
                            setCurrentQuestion(idx)
                          }
                        }
                      }}
                      className="w-16 px-2 py-1 border border-gray-300 rounded text-sm"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleDownloadCurrentQuizPdf}
                  className="flex items-center space-x-2 px-3 py-1 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                  title={selectedLanguage === 'en' ? 'Download quiz with answer key (PDF)' : 'پی ڈی ایف'}
                >
                  <Download className="w-4 h-4" />
                  <span>{selectedLanguage === 'en' ? 'PDF' : 'پی ڈی ایف'}</span>
                </button>
                <button
                  onClick={() => setShowAnswers(!showAnswers)}
                  className="flex items-center space-x-2 px-3 py-1 text-sm text-[#4D69B1] hover:bg-[#4D69B1]/10 rounded-lg transition-colors"
                >
                  {showAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  <span>
                    {selectedLanguage === 'en'
                      ? (showAnswers ? 'Hide Answers' : 'Show Answers')
                      : (showAnswers ? 'جوابات چھپائیں' : 'جوابات دکھائیں')
                    }
                  </span>
                </button>
              </div>
            </div>

            {/* Question */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-[#272727]">
                  {selectedLanguage === 'en' ? 'Question' : 'سوال'} {currentQuestion + 1}
                </h3>
                <span className="text-sm text-gray-500">
                  {selectedLanguage === 'en'
                    ? `${questions[currentQuestion].marks} mark${questions[currentQuestion].marks > 1 ? 's' : ''}`
                    : `${questions[currentQuestion].marks} نمبر`
                  }
                </span>
              </div>

              <p className="text-gray-900 mb-4" dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}>
                {questions[currentQuestion].question}
              </p>

              {/* Answer Input */}
              {questions[currentQuestion].type === 'mcq' ? (
                <div className="space-y-2">
                  {questions[currentQuestion].options?.map((option, index) => (
                    <label key={index} className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input
                        type="radio"
                        name={`question-${questions[currentQuestion].id}`}
                        value={option}
                        checked={questions[currentQuestion].userAnswer === option}
                        disabled={isReviewMode}
                        onChange={(e) => handleAnswerChange(questions[currentQuestion].id, e.target.value)}
                        className="text-[#4D69B1] focus:ring-[#4D69B1]"
                      />
                      <span dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}>{option}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  value={questions[currentQuestion].userAnswer || ''}
                  disabled={isReviewMode}
                  onChange={(e) => handleAnswerChange(questions[currentQuestion].id, e.target.value)}
                  placeholder={selectedLanguage === 'en'
                    ? 'Write your answer here...'
                    : 'یہاں اپنا جواب لکھیں...'
                  }
                  className="w-full h-32 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D69B1] focus:border-transparent resize-none"
                  dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}
                />
              )}

              {/* Show Correct Answer */}
              {showAnswers && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg"
                >
                  <div className="flex items-center space-x-2 text-green-800 mb-2">
                    <CheckCircle className="w-4 h-4" />
                    <span className="font-medium">
                      {selectedLanguage === 'en' ? 'Correct Answer:' : 'درست جواب:'}
                    </span>
                  </div>
                  <p className="text-green-700" dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}>
                    {questions[currentQuestion].correctAnswer}
                  </p>
                </motion.div>
              )}
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between">
              <motion.button
                onClick={previousQuestion}
                disabled={currentQuestion === 0}
                className="px-4 py-2 text-gray-600 hover:text-[#4D69B1] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {selectedLanguage === 'en' ? 'Previous' : 'پچھلا'}
              </motion.button>

              <div className="flex items-center space-x-2">
                {questions.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentQuestion(index)}
                    title={`Q${index + 1}`}
                    className={`w-3 h-3 rounded-full ${index === currentQuestion
                      ? 'bg-[#4D69B1]'
                      : questions[index].userAnswer
                        ? 'bg-green-500'
                        : 'bg-gray-300'
                      }`}
                  />
                ))}
              </div>

              {currentQuestion === questions.length - 1 ? (
                isReviewMode ? (
                  <motion.button
                    onClick={resetQuiz}
                    className="px-6 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    {selectedLanguage === 'en' ? 'Back to Compose History' : 'ہسٹری پر واپس جائیں'}
                  </motion.button>
                ) : (
                  <motion.button
                    onClick={submitQuiz}
                    disabled={isSubmitting}
                    className="px-6 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors disabled:opacity-50 flex items-center space-x-2"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    {isSubmitting && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                    <span>{isSubmitting ? (selectedLanguage === 'en' ? 'Grading...' : 'جانچ ہو رہی ہے...') : (selectedLanguage === 'en' ? 'Submit Quiz' : 'کوئز جمع کریں')}</span>
                  </motion.button>
                )
              ) : (
                <motion.button
                  onClick={nextQuestion}
                  className="px-4 py-2 text-[#4D69B1] hover:text-[#3A5A9A] transition-colors"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {selectedLanguage === 'en' ? 'Next' : 'اگلا'}
                </motion.button>
              )}
            </div>
          </motion.div>
        )}

        {/* Results */}
        {quizCompleted && result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
          >
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-full flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-[#272727] mb-2">
                {selectedLanguage === 'en' ? 'Quiz Completed!' : 'کوئز مکمل!'}
              </h2>
              <div className="text-4xl font-bold text-[#4D69B1] mb-2">
                {result.percentage.toFixed(1)}%
              </div>
              <p className="text-gray-600">
                {selectedLanguage === 'en'
                  ? `${result.obtainedMarks} out of ${result.totalMarks} marks`
                  : `${result.obtainedMarks} میں سے ${result.totalMarks} نمبر`
                }
              </p>
            </div>

            {/* Detailed Results */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="p-4 bg-blue-50 rounded-lg">
                <h3 className="font-semibold text-blue-800 mb-2 flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    {selectedLanguage === 'en' ? 'MCQ Questions' : 'بہترین انتخاب کے سوالات'}
                  </span>
                </h3>
                <p className="text-blue-700">
                  {selectedLanguage === 'en'
                    ? `${result.breakdown.mcq.correct}/${result.breakdown.mcq.total} correct (${result.breakdown.mcq.marks} marks)`
                    : `${result.breakdown.mcq.correct}/${result.breakdown.mcq.total} درست (${result.breakdown.mcq.marks} نمبر)`
                  }
                </p>
              </div>

              <div className="p-4 bg-green-50 rounded-lg">
                <h3 className="font-semibold text-green-800 mb-2 flex items-center space-x-2">
                  <FileText className="w-4 h-4" />
                  <span>
                    {selectedLanguage === 'en' ? 'Short Answer Questions' : 'مختصر جواب کے سوالات'}
                  </span>
                </h3>
                <p className="text-green-700">
                  {selectedLanguage === 'en'
                    ? `${result.breakdown.short.correct}/${result.breakdown.short.total} correct (${result.breakdown.short.marks} marks)`
                    : `${result.breakdown.short.correct}/${result.breakdown.short.total} درست (${result.breakdown.short.marks} نمبر)`
                  }
                </p>
              </div>
            </div>

            {/* Rewards */}
            {serverRewards && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl">
                <h3 className="font-semibold text-yellow-800 mb-3 flex items-center space-x-2">
                  <Trophy className="w-5 h-5" />
                  <span>{selectedLanguage === 'en' ? 'Rewards Earned' : 'حاصل شدہ انعامات'}</span>
                </h3>
                <div className="flex flex-wrap gap-4">
                  <div className="flex items-center space-x-2 bg-white rounded-lg px-3 py-2 border border-yellow-100">
                    <span className="text-yellow-600 font-bold">+{serverRewards.xp_earned}</span>
                    <span className="text-sm text-gray-600">XP</span>
                  </div>
                  {serverRewards.xp && (
                    <div className="flex items-center space-x-2 bg-white rounded-lg px-3 py-2 border border-yellow-100">
                      <span className="text-sm text-gray-600">{selectedLanguage === 'en' ? 'Level' : 'سطح'}</span>
                      <span className="text-[#4D69B1] font-bold">{serverRewards.xp.level}</span>
                    </div>
                  )}
                  {serverRewards.streak && serverRewards.streak.current > 0 && (
                    <div className="flex items-center space-x-2 bg-white rounded-lg px-3 py-2 border border-orange-100">
                      <span className="text-orange-500">🔥</span>
                      <span className="text-sm text-gray-600">{serverRewards.streak.current} {selectedLanguage === 'en' ? 'day streak' : 'دنوں کا سلسلہ'}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap justify-center gap-4">
              {(lastQuizId || reviewedQuizId) && (
                <motion.button
                  type="button"
                  onClick={() => handleDownloadQuizPdfById((lastQuizId || reviewedQuizId)!)}
                  className="px-6 py-3 border-2 border-[#4D69B1] text-[#4D69B1] rounded-lg hover:bg-[#4D69B1]/10 transition-colors flex items-center gap-2"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Download className="w-5 h-5" />
                  {selectedLanguage === 'en' ? 'Download PDF (quiz + key)' : 'پی ڈی ایف ڈاؤن لوڈ'}
                </motion.button>
              )}
              <motion.button
                onClick={resetQuiz}
                className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {selectedLanguage === 'en' ? 'Take Another Quiz' : 'دوسرا کوئز لیں'}
              </motion.button>
              <motion.button
                onClick={onBackToMain}
                className="px-6 py-3 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {selectedLanguage === 'en' ? 'Back to Home' : 'گھر واپس جائیں'}
              </motion.button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}

export default ComposePage
