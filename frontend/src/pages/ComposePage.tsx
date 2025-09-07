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
  Target,
  Eye,
  EyeOff
} from 'lucide-react'

interface Document {
  id: string
  name: string
  size: number
  type: string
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

interface ComposePageProps {
  onBackToMain?: () => void
}

const ComposePage: React.FC<ComposePageProps> = ({ onBackToMain }) => {
  const [uploadedDocs, setUploadedDocs] = useState<Document[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ur'>('en')
  const [quizTopic, setQuizTopic] = useState('')
  const [quizType, setQuizType] = useState<'document' | 'topic' | 'general'>('document')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [quizStarted, setQuizStarted] = useState(false)
  const [quizCompleted, setQuizCompleted] = useState(false)
  const [showAnswers, setShowAnswers] = useState(false)
  const [result, setResult] = useState<QuizResult | null>(null)
  const [timeLeft, setTimeLeft] = useState(1800) // 30 minutes in seconds
  
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Timer effect
  useEffect(() => {
    if (quizStarted && !quizCompleted && timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000)
      return () => clearTimeout(timer)
    } else if (timeLeft === 0) {
      submitQuiz()
    }
  }, [quizStarted, quizCompleted, timeLeft])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files) return

    setIsUploading(true)
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const newDoc: Document = {
        id: Date.now().toString() + i,
        name: file.name,
        size: file.size,
        type: file.type
      }
      setUploadedDocs(prev => [...prev, newDoc])
    }
    
    setIsUploading(false)
  }

  const removeDocument = (docId: string) => {
    setUploadedDocs(prev => prev.filter(doc => doc.id !== docId))
  }

  const generateQuiz = () => {
    // Simulate quiz generation based on topic and language
    const sampleQuestions: QuizQuestion[] = [
      {
        id: '1',
        type: 'mcq',
        question: selectedLanguage === 'ur' 
          ? 'مندرجہ ذیل میں سے کون سا AI کا سب سے اہم اجزاء ہے؟'
          : 'Which of the following is the most important component of AI?',
        options: selectedLanguage === 'ur' 
          ? ['مشین لرننگ', 'ڈیپ لرننگ', 'نیورل نیٹ ورک', 'تمام درست ہیں']
          : ['Machine Learning', 'Deep Learning', 'Neural Networks', 'All of the above'],
        correctAnswer: selectedLanguage === 'ur' ? 'تمام درست ہیں' : 'All of the above',
        marks: 1
      },
      {
        id: '2',
        type: 'mcq',
        question: selectedLanguage === 'ur'
          ? 'AI میں ڈیٹا کی کتنی قسمیں ہوتی ہیں؟'
          : 'How many types of data are there in AI?',
        options: selectedLanguage === 'ur'
          ? ['دو', 'تین', 'چار', 'پانچ']
          : ['Two', 'Three', 'Four', 'Five'],
        correctAnswer: selectedLanguage === 'ur' ? 'تین' : 'Three',
        marks: 1
      },
      {
        id: '3',
        type: 'short',
        question: selectedLanguage === 'ur'
          ? 'AI میں Supervised Learning کو تفصیل سے بیان کریں۔'
          : 'Explain Supervised Learning in AI in detail.',
        correctAnswer: selectedLanguage === 'ur'
          ? 'Supervised Learning ایک قسم کی مشین لرننگ ہے جہاں الگورتھم کو لیبل شدہ ڈیٹا فراہم کیا جاتا ہے۔'
          : 'Supervised Learning is a type of machine learning where algorithms are provided with labeled data.',
        marks: 4
      },
      {
        id: '4',
        type: 'short',
        question: selectedLanguage === 'ur'
          ? 'Neural Networks کی تعمیر میں کون سے عوامل اہم ہیں؟'
          : 'What factors are important in building Neural Networks?',
        correctAnswer: selectedLanguage === 'ur'
          ? 'Neural Networks کی تعمیر میں layers کی تعداد، activation functions، اور optimization algorithms اہم ہیں۔'
          : 'Important factors include number of layers, activation functions, and optimization algorithms.',
        marks: 4
      }
    ]

    setQuestions(sampleQuestions)
    setQuizStarted(true)
    setTimeLeft(1800)
  }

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

  const submitQuiz = () => {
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
          if (q.userAnswer === q.correctAnswer) {
            correctAnswers++
            obtainedMarks += q.marks
            mcqCorrect++
          }
        } else {
          shortTotal++
          // For short answers, we'll consider any non-empty answer as correct for demo
          if (q.userAnswer.trim().length > 10) {
            correctAnswers++
            obtainedMarks += q.marks
            shortCorrect++
          }
        }
      }
    })

    const percentage = totalMarks > 0 ? (obtainedMarks / totalMarks) * 100 : 0

    const quizResult: QuizResult = {
      totalQuestions: questions.length,
      correctAnswers,
      totalMarks,
      obtainedMarks,
      percentage,
      breakdown: {
        mcq: { correct: mcqCorrect, total: mcqTotal, marks: mcqCorrect },
        short: { correct: shortCorrect, total: shortTotal, marks: shortCorrect * 4 }
      }
    }

    setResult(quizResult)
    setQuizCompleted(true)
    setQuizStarted(false)
  }

  const resetQuiz = () => {
    setQuestions([])
    setCurrentQuestion(0)
    setQuizStarted(false)
    setQuizCompleted(false)
    setShowAnswers(false)
    setResult(null)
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
        {!quizStarted && !quizCompleted && (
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

            {/* Quiz Configuration */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
            >
              <h2 className="text-lg font-semibold text-[#272727] mb-4 flex items-center space-x-2">
                <Target className="w-5 h-5 text-[#4D69B1]" />
                <span>
                  {selectedLanguage === 'en' ? 'Quiz Configuration' : 'کوئز کی ترتیب'}
                </span>
              </h2>

              <div className="space-y-4">
                {/* Quiz Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {selectedLanguage === 'en' ? 'Quiz Type' : 'کوئز کی قسم'}
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { value: 'document', label: selectedLanguage === 'en' ? 'From Documents' : 'دستاویزات سے' },
                      { value: 'topic', label: selectedLanguage === 'en' ? 'Specific Topic' : 'مخصوص موضوع' },
                      { value: 'general', label: selectedLanguage === 'en' ? 'General' : 'عام' }
                    ].map((type) => (
                      <motion.button
                        key={type.value}
                        onClick={() => setQuizType(type.value as any)}
                        className={`p-3 rounded-lg border-2 transition-all ${
                          quizType === type.value
                            ? 'border-[#4D69B1] bg-[#4D69B1]/10 text-[#4D69B1]'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <span className="text-sm font-medium">{type.label}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Topic Input */}
                {(quizType === 'topic' || quizType === 'general') && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {selectedLanguage === 'en' ? 'Quiz Topic' : 'کوئز کا موضوع'}
                    </label>
                    <input
                      type="text"
                      value={quizTopic}
                      onChange={(e) => setQuizTopic(e.target.value)}
                      placeholder={selectedLanguage === 'en' 
                        ? 'Enter topic for quiz (e.g., Artificial Intelligence, Machine Learning)' 
                        : 'کوئز کے لیے موضوع درج کریں (مثال: مصنوعی ذہانت، مشین لرننگ)'
                      }
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4D69B1] focus:border-transparent"
                      dir={selectedLanguage === 'ur' ? 'rtl' : 'ltr'}
                    />
                  </div>
                )}
              </div>
            </motion.div>

            {/* Generate Quiz Button */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex justify-center"
            >
              <motion.button
                onClick={generateQuiz}
                disabled={quizType === 'topic' && !quizTopic.trim()}
                className="flex items-center space-x-2 px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Play className="w-5 h-5" />
                <span>
                  {selectedLanguage === 'en' ? 'Generate Quiz' : 'کوئز بنائیں'}
                </span>
              </motion.button>
            </motion.div>
          </div>
        )}

        {/* Quiz Interface */}
        {quizStarted && !quizCompleted && questions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
          >
            {/* Quiz Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2 text-[#4D69B1]">
                  <Clock className="w-5 h-5" />
                  <span className="font-mono text-lg font-bold">{formatTime(timeLeft)}</span>
                </div>
                <div className="text-sm text-gray-600">
                  {selectedLanguage === 'en' 
                    ? `Question ${currentQuestion + 1} of ${questions.length}`
                    : `سوال ${currentQuestion + 1} میں سے ${questions.length}`
                  }
                </div>
              </div>
              <div className="flex items-center space-x-2">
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
                  <div
                    key={index}
                    className={`w-3 h-3 rounded-full ${
                      index === currentQuestion 
                        ? 'bg-[#4D69B1]' 
                        : questions[index].userAnswer 
                          ? 'bg-green-500' 
                          : 'bg-gray-300'
                    }`}
                  />
                ))}
              </div>

              {currentQuestion === questions.length - 1 ? (
                <motion.button
                  onClick={submitQuiz}
                  className="px-6 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {selectedLanguage === 'en' ? 'Submit Quiz' : 'کوئز جمع کریں'}
                </motion.button>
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

            {/* Action Buttons */}
            <div className="flex justify-center space-x-4">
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
