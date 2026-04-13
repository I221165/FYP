import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  FileText,
  Trophy,
  Target,
  Award,
  BarChart3,
  Activity,
  ChevronRight,
  Star,
  Zap,
  Brain,
  Lightbulb,
  RefreshCw,
  AlertTriangle,
  Flame,
  BookOpen,
  Shield,
  Loader2,
} from 'lucide-react'
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
} from 'recharts'
import { progressAPI } from '../services/api'

interface TrackProgressPageProps {
  onBackToMain?: () => void
}

const TrackProgressPage: React.FC<TrackProgressPageProps> = ({ onBackToMain }) => {
  const [selectedTimeframe, setSelectedTimeframe] = useState<'week' | 'month' | 'year'>('month')
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ur'>('en')
  const [loading, setLoading] = useState(true)
  const [insightsLoading, setInsightsLoading] = useState(false)

  const [stats, setStats] = useState<any>(null)
  const [topics, setTopics] = useState<any[]>([])
  const [activity, setActivity] = useState<any[]>([])
  const [quizPoints, setQuizPoints] = useState<any[]>([])
  const [dueReviews, setDueReviews] = useState<any[]>([])
  const [insights, setInsights] = useState<any>(null)
  const [topicGraph, setTopicGraph] = useState<any>(null)
  const [badges, setBadges] = useState<any[]>([])
  const [learnerProfile, setLearnerProfile] = useState<any>(null)

  const username = localStorage.getItem('username') || ''

  const fetchData = useCallback(async () => {
    if (!username) return
    setLoading(true)
    try {
      const days = selectedTimeframe === 'week' ? 7 : selectedTimeframe === 'month' ? 30 : 365
      const [statsRes, topicsRes, activityRes, scoresRes, reviewsRes, graphRes, badgesRes, profileRes] =
        await Promise.all([
          progressAPI.getStats(username).catch(() => null),
          progressAPI.getTopics(username).catch(() => ({ topics: [] })),
          progressAPI.getActivity(username, 20).catch(() => ({ activity: [] })),
          progressAPI.getScoreHistory(username, days).catch(() => ({ scores: [] })),
          progressAPI.getDueReviews(username).catch(() => ({ due_reviews: [] })),
          progressAPI.getTopicGraph(username).catch(() => ({ nodes: [], edges: [] })),
          progressAPI.getBadges(username).catch(() => ({ badges: [] })),
          progressAPI.getProfile(username).catch(() => null),
        ])

      if (statsRes) setStats(statsRes)
      setTopics(topicsRes?.topics || [])
      setActivity(activityRes?.activity || [])
      const scorePayload = scoresRes?.scores || {}
      if (Array.isArray(scorePayload)) {
        // Backward compatibility with old API shape: { scores: [...] }
        setQuizPoints([])
      } else {
        // New API shape: { scores: { daily_scores: [...], quiz_points: [...] } }
        setQuizPoints(scorePayload?.quiz_points || [])
      }
      setDueReviews(reviewsRes?.due_reviews || [])
      setTopicGraph(graphRes)
      setBadges(badgesRes?.badges || [])
      if (profileRes) setLearnerProfile(profileRes)
    } catch (e) {
      console.error('Failed to load progress data', e)
    } finally {
      setLoading(false)
    }
  }, [username, selectedTimeframe])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const fetchInsights = async () => {
    if (!username) return
    setInsightsLoading(true)
    try {
      const res = await progressAPI.getInsights(username)
      setInsights(res)
    } catch (e) {
      console.error('Failed to load insights', e)
    } finally {
      setInsightsLoading(false)
    }
  }

  const formatTimeAgo = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    if (!Number.isFinite(diffMs)) return selectedLanguage === 'en' ? 'Unknown time' : 'نامعلوم وقت'
    if (diffMs < 0) return selectedLanguage === 'en' ? 'Just now' : 'ابھی'

    const diffM = Math.floor(diffMs / (1000 * 60))
    if (diffM <= 1) return selectedLanguage === 'en' ? 'Just now' : 'ابھی'
    if (diffM < 60) return `${diffM}m ago`

    const diffH = Math.floor(diffM / 60)
    if (diffH < 24) return `${diffH}h ago`
    const diffD = Math.floor(diffH / 24)
    if (diffD < 7) return `${diffD}d ago`
    return `${Math.floor(diffD / 7)}w ago`
  }

  const getMasteryColor = (level: number) => {
    if (level >= 90) return 'text-green-600 bg-green-100'
    if (level >= 75) return 'text-blue-600 bg-blue-100'
    if (level >= 60) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  const getMasteryProgressColor = (level: number) => {
    if (level >= 90) return 'bg-green-500'
    if (level >= 75) return 'bg-blue-500'
    if (level >= 60) return 'bg-yellow-500'
    return 'bg-red-500'
  }

  const timeframeHint =
    selectedLanguage === 'en'
      ? selectedTimeframe === 'week'
        ? 'Last 7 days'
        : selectedTimeframe === 'month'
          ? 'Last 30 days'
          : 'Last 365 days'
      : selectedTimeframe === 'week'
        ? 'پچھلے 7 دن'
        : selectedTimeframe === 'month'
          ? 'پچھلے 30 دن'
          : 'پچھلے 365 دن'

  const chartAxisTick = (value: string) => {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return value
    if (selectedTimeframe === 'week') {
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    }
    if (selectedTimeframe === 'month') {
      return `${d.getMonth() + 1}/${d.getDate()}`
    }
    return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'quiz_completed': return <Trophy className="w-4 h-4 text-yellow-500" />
      case 'document_uploaded': return <FileText className="w-4 h-4 text-blue-500" />
      case 'badge_earned': return <Award className="w-4 h-4 text-purple-500" />
      default: return <Activity className="w-4 h-4 text-gray-500" />
    }
  }

  const badgeIcons: Record<string, React.ReactNode> = {
    first_steps: <Star className="w-5 h-5" />,
    scholar: <BookOpen className="w-5 h-5" />,
    on_fire: <Flame className="w-5 h-5" />,
    perfectionist: <Target className="w-5 h-5" />,
    topic_master: <Brain className="w-5 h-5" />,
    polyglot: <Shield className="w-5 h-5" />,
    five_quizzes: <Trophy className="w-5 h-5" />,
    ten_quizzes: <Award className="w-5 h-5" />,
    streak_30: <Zap className="w-5 h-5" />,
    bookworm: <FileText className="w-5 h-5" />,
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f4ef] flex items-center justify-center font-manrope">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-book-leather" />
          <p className="text-book-ink-light/70">Loading your progress...</p>
        </div>
      </div>
    )
  }

  const s = stats || {}

  return (
    <div className="min-h-screen bg-[#f8f4ef] font-manrope text-book-ink">
      {/* Header */}
      <header className="bg-book-parchment/95 backdrop-blur-md border-b border-book-parchment-dark/40 sticky top-0 z-50 h-16">
        <div className="absolute left-6 top-1/2 transform -translate-y-1/2 flex items-center space-x-4">
          <motion.button onClick={onBackToMain} className="flex items-center space-x-2 px-4 py-2 text-book-ink-light/70 hover:text-book-leather hover:bg-book-gold/10 rounded-lg transition-colors" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <ArrowLeft className="w-4 h-4" />
            <span className="font-medium text-sm">{selectedLanguage === 'en' ? 'Back to Home' : 'گھر واپس جائیں'}</span>
          </motion.button>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-r from-book-leather to-book-spine rounded-lg flex items-center justify-center border border-book-gold/20">
              <BarChart3 className="w-5 h-5 text-book-gold" />
            </div>
            <span className="text-xl font-bold text-book-leather-dark">{selectedLanguage === 'en' ? 'Track Progress' : 'پروگریس ٹریک کریں'}</span>
          </div>
        </div>
        <div className="absolute right-6 top-1/2 transform -translate-y-1/2 flex items-center gap-4">
          <div className="flex items-center space-x-2 bg-book-parchment-dark/40 rounded-lg p-1 border border-book-parchment-dark/30" title={selectedLanguage === 'en' ? 'Score chart uses last 7, 30, or 365 days' : 'سکور چارٹ: 7، 30، یا 365 دن'}>
            {(['week', 'month', 'year'] as const).map((tf) => (
              <button key={tf} onClick={() => setSelectedTimeframe(tf)} className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${selectedTimeframe === tf ? 'bg-book-parchment text-book-leather shadow-sm' : 'text-book-ink-light/70 hover:text-book-ink'}`}>
                {selectedLanguage === 'en' ? tf.charAt(0).toUpperCase() + tf.slice(1) : tf === 'week' ? 'ہفتہ' : tf === 'month' ? 'مہینہ' : 'سال'}
              </button>
            ))}
          </div>
          <motion.button onClick={() => setSelectedLanguage(p => p === 'en' ? 'ur' : 'en')} className="flex items-center space-x-2 px-4 py-2 bg-book-gold/10 hover:bg-book-gold/20 rounded-lg transition-colors border border-book-gold/30" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Activity className="w-4 h-4 text-book-leather" />
            <span className="text-sm font-medium text-book-leather">{selectedLanguage === 'en' ? 'English' : 'اردو'}</span>
          </motion.button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* XP & Level Banner */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6 bg-gradient-to-r from-book-leather to-book-spine rounded-2xl p-6 text-book-gold border border-book-gold/20">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold mb-1">{selectedLanguage === 'en' ? 'Welcome back!' : 'واپس آئیں!'}</h1>
              <p className="text-book-gold/80">{selectedLanguage === 'en' ? "Here's your learning progress" : 'آپ کی تعلیمی پیشرفت'}</p>
            </div>
            <div className="flex items-center space-x-6">
              <div className="text-center">
                <div className="flex items-center space-x-2">
                  <Zap className="w-5 h-5 text-book-gold-light" />
                  <span className="text-2xl font-bold">{s.xp?.total || 0}</span>
                </div>
                <p className="text-xs text-book-gold/70">XP</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-book-gold/20 flex items-center justify-center text-xl font-bold border border-book-gold/30">{s.xp?.level || 1}</div>
                <p className="text-xs text-book-gold/70 mt-1">Level</p>
              </div>
              <div className="text-center">
                <div className="flex items-center space-x-1">
                  <Flame className="w-5 h-5 text-book-gold-light" />
                  <span className="text-2xl font-bold">{s.streak_days || 0}</span>
                </div>
                <p className="text-xs text-book-gold/70">{selectedLanguage === 'en' ? 'Day Streak' : 'دنوں کا سلسلہ'}</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[
            { icon: <FileText className="w-6 h-6 text-blue-600" />, value: s.documents_uploaded || 0, label: selectedLanguage === 'en' ? 'Documents' : 'دستاویزات', bg: 'bg-blue-100' },
            { icon: <Trophy className="w-6 h-6 text-green-600" />, value: s.quizzes_completed || 0, label: selectedLanguage === 'en' ? 'Quizzes' : 'کوئزز', bg: 'bg-green-100' },
            { icon: <Target className="w-6 h-6 text-yellow-600" />, value: `${s.average_score || 0}%`, label: selectedLanguage === 'en' ? 'Avg Score' : 'اوسط سکور', bg: 'bg-yellow-100' },
            { icon: <Award className="w-6 h-6 text-purple-600" />, value: `${s.topics_mastered || 0}/${s.total_topics || 0}`, label: selectedLanguage === 'en' ? 'Topics Mastered' : 'موضوعات', bg: 'bg-purple-100' },
          ].map((card, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }} className="bg-book-parchment rounded-2xl shadow-sm border border-book-parchment-dark/50 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <div className={`w-12 h-12 ${card.bg} rounded-xl flex items-center justify-center`}>{card.icon}</div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-book-leather-dark">{card.value}</p>
                  <p className="text-sm text-book-ink-light/60">{card.label}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Learner Profile Card */}
        {learnerProfile && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
                <Shield className="w-5 h-5 text-[#4D69B1]" />
                <span>{selectedLanguage === 'en' ? 'Learner Profile' : 'سیکھنے والے کا پروفائل'}</span>
              </h3>
              <p className="text-xs text-gray-400">
                {selectedLanguage === 'en'
                  ? 'Auto-computed from your quiz performance'
                  : 'آپ کے کوئز کی کارکردگی سے خود بخود حساب'}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                {
                  label: selectedLanguage === 'en' ? 'Knowledge Level' : 'علم کی سطح',
                  value: learnerProfile.knowledge_level,
                  icon: <Brain className="w-4 h-4" />,
                  colors: {
                    beginner: 'text-orange-700 bg-orange-100 border-orange-200',
                    intermediate: 'text-blue-700 bg-blue-100 border-blue-200',
                    advanced: 'text-green-700 bg-green-100 border-green-200',
                  } as Record<string, string>,
                },
                {
                  label: selectedLanguage === 'en' ? 'Learning Pace' : 'سیکھنے کی رفتار',
                  value: learnerProfile.learning_pace,
                  icon: <Activity className="w-4 h-4" />,
                  colors: {
                    slow: 'text-red-700 bg-red-100 border-red-200',
                    moderate: 'text-yellow-700 bg-yellow-100 border-yellow-200',
                    fast: 'text-green-700 bg-green-100 border-green-200',
                  } as Record<string, string>,
                },
                {
                  label: selectedLanguage === 'en' ? 'Quiz Difficulty' : 'کوئز کی مشکل',
                  value: learnerProfile.quiz_difficulty,
                  icon: <Target className="w-4 h-4" />,
                  colors: {
                    easy: 'text-green-700 bg-green-100 border-green-200',
                    medium: 'text-yellow-700 bg-yellow-100 border-yellow-200',
                    hard: 'text-red-700 bg-red-100 border-red-200',
                  } as Record<string, string>,
                },
                {
                  label: selectedLanguage === 'en' ? 'Answer Style' : 'جواب کا انداز',
                  value: learnerProfile.preferred_detail_level,
                  icon: <Star className="w-4 h-4" />,
                  colors: {
                    concise: 'text-blue-700 bg-blue-100 border-blue-200',
                    moderate: 'text-yellow-700 bg-yellow-100 border-yellow-200',
                    detailed: 'text-purple-700 bg-purple-100 border-purple-200',
                  } as Record<string, string>,
                },
                {
                  label: selectedLanguage === 'en' ? 'Needs Examples' : 'مثالیں درکار',
                  value: learnerProfile.needs_examples
                    ? (selectedLanguage === 'en' ? 'Yes' : 'ہاں')
                    : (selectedLanguage === 'en' ? 'No' : 'نہیں'),
                  icon: <Lightbulb className="w-4 h-4" />,
                  colors: {
                    Yes: 'text-purple-700 bg-purple-100 border-purple-200',
                    'ہاں': 'text-purple-700 bg-purple-100 border-purple-200',
                    No: 'text-gray-700 bg-gray-100 border-gray-200',
                    'نہیں': 'text-gray-700 bg-gray-100 border-gray-200',
                  } as Record<string, string>,
                },
              ].map((trait, i) => (
                <div
                  key={i}
                  className={`flex flex-col items-center rounded-xl border p-3 text-center transition-shadow hover:shadow-sm ${
                    (trait.colors as Record<string, string>)[trait.value] || 'text-gray-700 bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="mb-1.5 opacity-70">{trait.icon}</div>
                  <p className="text-xs text-gray-500 mb-1">{trait.label}</p>
                  <p className="text-sm font-semibold capitalize">{trait.value}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Score Progress Chart */}
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-4">
              <div>
                <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5 text-[#4D69B1]" />
                  <span>{selectedLanguage === 'en' ? 'Score Progress' : 'سکور کی پیشرفت'}</span>
                </h3>
                <p className="text-xs text-gray-600 mt-1">
                  {timeframeHint}
                  <span className="text-gray-600 font-medium">
                    {' '}
                    ({quizPoints.length}{' '}
                    {selectedLanguage === 'en'
                      ? quizPoints.length === 1
                        ? 'quiz'
                        : 'quizzes'
                      : quizPoints.length === 1
                        ? 'کوئز'
                        : 'کوئزز'}
                    )
                  </span>
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5 leading-snug">
                  {selectedLanguage === 'en'
                    ? 'Week / Month / Year only changes this chart: it loads quiz scores from the last 7, 30, or 365 days. Each point is one completed quiz; the X-axis uses date+time (week), date (month), or month (year).'
                    : 'ہفتہ / مہینہ / سال صرف یہ چارٹ بدلتا ہے: پچھلے 7، 30، یا 365 دن کے کوئز۔ ہر نقطہ ایک کوئز؛ محور: ہفتہ میں تاریخ/وقت، مہینہ میں تاریخ، سال میں مہینہ۔'}
                </p>
              </div>
            </div>
            {quizPoints.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <ScatterChart margin={{ top: 10, right: 10, bottom: selectedTimeframe === 'year' ? 28 : 20, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="datetime"
                    type="category"
                    interval="preserveStartEnd"
                    angle={selectedTimeframe === 'year' ? -35 : 0}
                    textAnchor={selectedTimeframe === 'year' ? 'end' : 'middle'}
                    height={selectedTimeframe === 'year' ? 50 : undefined}
                    tick={{ fontSize: selectedTimeframe === 'week' ? 9 : 11 }}
                    tickFormatter={chartAxisTick}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null
                      const p: any = payload[0]?.payload
                      if (!p) return null
                      const docs = p.source_documents?.length
                        ? p.source_documents.join(', ')
                        : (selectedLanguage === 'en' ? 'Global corpus quiz' : 'گلوبل کارپس کوئز')
                      return (
                        <div className="bg-white border border-gray-200 rounded-lg p-2 shadow-md text-xs">
                          <div className="font-semibold text-[#272727]">
                            {selectedLanguage === 'en' ? 'Score' : 'سکور'}: {p.score}%
                          </div>
                          <div className="text-gray-600 mt-1">
                            {selectedLanguage === 'en' ? 'Date' : 'تاریخ'}: {p.date}
                          </div>
                          <div className="text-gray-600 mt-1 max-w-[220px] break-words">
                            {selectedLanguage === 'en' ? 'Source' : 'ماخذ'}: {docs}
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Scatter data={quizPoints} dataKey="score" fill="#4D69B1" />
                </ScatterChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-60 flex flex-col items-center justify-center text-gray-400 px-4 text-center">
                <p>
                  {selectedLanguage === 'en'
                    ? `No quizzes in ${timeframeHint.toLowerCase()}. Complete quizzes to see scores here.`
                    : `${timeframeHint} میں کوئی کوئز نہیں۔ سکور یہاں دیکھنے کے لیے کوئز مکمل کریں۔`}
                </p>
              </div>
            )}
          </motion.div>

          {/* Badges */}
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2 mb-4">
              <Award className="w-5 h-5 text-[#4D69B1]" />
              <span>{selectedLanguage === 'en' ? 'Badges' : 'بیجز'}</span>
              <span className="text-sm font-normal text-gray-500 ml-2">({badges.length})</span>
            </h3>
            {badges.length > 0 ? (
              <div className="max-h-[min(320px,55vh)] overflow-y-auto overscroll-contain pr-1 -mr-1 [scrollbar-gutter:stable]">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {badges.map((b: any, i: number) => (
                    <div key={b.id || i} className="flex flex-col items-center p-3 bg-gradient-to-b from-yellow-50 to-white border border-yellow-200 rounded-xl text-center">
                      <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center text-yellow-600 mb-2">
                        {badgeIcons[b.id] || <Star className="w-5 h-5" />}
                      </div>
                      <p className="text-xs font-semibold text-gray-800">{b.name}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5">{b.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-gray-400">
                <p>{selectedLanguage === 'en' ? 'Complete activities to earn badges!' : 'بیجز حاصل کرنے کے لیے سرگرمیاں مکمل کریں!'}</p>
              </div>
            )}
          </motion.div>
        </div>

        {/* Due Reviews */}
        {dueReviews.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }} className="bg-orange-50 border border-orange-200 rounded-2xl p-6 mb-8">
            <h3 className="text-lg font-semibold text-orange-800 flex items-center space-x-2 mb-4">
              <AlertTriangle className="w-5 h-5" />
              <span>{selectedLanguage === 'en' ? 'Topics Due for Review' : 'نظرثانی کے لیے موضوعات'}</span>
            </h3>
            <div className="max-h-[min(280px,50vh)] overflow-y-auto overscroll-contain pr-1 -mr-1 [scrollbar-gutter:stable]">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {dueReviews.map((r: any, i: number) => (
                  <div key={i} className="bg-white rounded-lg p-3 border border-orange-100">
                    <p className="font-medium text-gray-800">{r.topic}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-gray-500">Mastery: {r.mastery_level}%</span>
                      <span className="text-xs text-orange-600 font-medium">{r.overdue_days}d overdue</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* AI Insights */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
              <Lightbulb className="w-5 h-5 text-[#4D69B1]" />
              <span>{selectedLanguage === 'en' ? 'AI Study Insights' : 'AI مطالعہ بصیرت'}</span>
            </h3>
            <motion.button onClick={fetchInsights} disabled={insightsLoading} className="flex items-center space-x-1 px-3 py-1.5 text-sm text-[#4D69B1] hover:bg-[#4D69B1]/10 rounded-lg transition-colors disabled:opacity-50" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              {insightsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>{insightsLoading ? 'Analyzing...' : 'Get Insights'}</span>
            </motion.button>
          </div>
          {insights ? (
            <div className="space-y-4">
              {insights.encouragement && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-green-800 font-medium">{insights.encouragement}</p>
                </div>
              )}
              {insights.weekly_summary && (
                <p className="text-gray-600 text-sm">{insights.weekly_summary}</p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {insights.weak_areas && insights.weak_areas.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-red-600 mb-2 flex items-center space-x-1">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Needs Improvement</span>
                    </h4>
                    <ul className="space-y-1">
                      {insights.weak_areas.map((w: any, i: number) => (
                        <li key={i} className="text-sm text-gray-700 bg-red-50 rounded px-3 py-1.5">{typeof w === 'string' ? w : w.topic || JSON.stringify(w)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {insights.recommendations && insights.recommendations.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-blue-600 mb-2 flex items-center space-x-1">
                      <Lightbulb className="w-4 h-4" />
                      <span>Recommendations</span>
                    </h4>
                    <ul className="space-y-1">
                      {insights.recommendations.map((r: any, i: number) => (
                        <li key={i} className="text-sm text-gray-700 bg-blue-50 rounded px-3 py-1.5">{typeof r === 'string' ? r : JSON.stringify(r)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-gray-400">
              <p>{selectedLanguage === 'en' ? 'Click "Get Insights" for AI-powered study recommendations' : '"بصیرت حاصل کریں" پر کلک کریں'}</p>
            </div>
          )}
        </motion.div>

        {/* Topic Mastery List */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
          <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2 mb-6">
            <Brain className="w-5 h-5 text-[#4D69B1]" />
            <span>{selectedLanguage === 'en' ? 'Topic Mastery Breakdown' : 'موضوع کی مہارت کی تفصیل'}</span>
          </h3>
          {topics.length > 0 ? (
            <div className="max-h-[min(320px,55vh)] overflow-y-auto overscroll-contain pr-1 -mr-1 [scrollbar-gutter:stable]">
              <div className="space-y-4">
                {topics.map((topic: any, index: number) => (
                  <motion.div key={topic.topic} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.85 + index * 0.05 }} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium text-[#272727]">{topic.topic}</h4>
                        <div className="flex items-center space-x-4 text-sm text-gray-600">
                          <span>{topic.attempts} {selectedLanguage === 'en' ? 'attempts' : 'کوششیں'}</span>
                          <span className="font-medium">{topic.average_score}%</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="flex-1 bg-gray-200 rounded-full h-2">
                          <div className={`h-2 rounded-full transition-all duration-500 ${getMasteryProgressColor(topic.mastery_level)}`} style={{ width: `${topic.mastery_level}%` }} />
                        </div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getMasteryColor(topic.mastery_level)}`}>{topic.mastery_level}%</span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-gray-400">
              <p>{selectedLanguage === 'en' ? 'Complete quizzes to see topic mastery' : 'موضوع کی مہارت دیکھنے کے لیے کوئز مکمل کریں'}</p>
            </div>
          )}
        </motion.div>

        {/* Concept Graph */}
        {topicGraph && topicGraph.nodes && topicGraph.nodes.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2 mb-4">
              <Brain className="w-5 h-5 text-[#4D69B1]" />
              <span>{selectedLanguage === 'en' ? 'Concept Dependency Graph' : 'تصور انحصار گراف'}</span>
            </h3>
            <div className="flex flex-wrap gap-3 mb-4">
              {topicGraph.nodes.map((n: any) => (
                <div key={n.id || n} className={`px-3 py-2 rounded-lg border text-sm font-medium ${getMasteryColor(n.mastery || 0)}`}>
                  {n.id || n} {n.mastery != null && <span className="ml-1 opacity-70">({n.mastery}%)</span>}
                </div>
              ))}
            </div>
            {topicGraph.edges && topicGraph.edges.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-gray-500 font-medium">Prerequisites:</p>
                {topicGraph.edges.map((e: any, i: number) => (
                  <div key={i} className="flex items-center space-x-2 text-sm text-gray-600">
                    <span className="font-medium text-[#4D69B1]">{e.source}</span>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                    <span>{e.target}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Recent Activity Timeline */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.0 }} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2 mb-6">
            <Activity className="w-5 h-5 text-[#4D69B1]" />
            <span>{selectedLanguage === 'en' ? 'Recent Activity' : 'حالیہ سرگرمی'}</span>
          </h3>
          {activity.length > 0 ? (
            <div className="space-y-4">
              {activity.map((a: any, index: number) => (
                <motion.div key={index} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.05 + index * 0.03 }} className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm">
                    {getActivityIcon(a.action_type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-[#272727]">{a.title}</h4>
                      <span className="text-sm text-gray-500">{formatTimeAgo(a.timestamp)}</span>
                    </div>
                    <p className="text-sm text-gray-600">{a.description}</p>
                    {a.score != null && (
                      <div className="flex items-center space-x-2 mt-1">
                        <Star className="w-3 h-3 text-yellow-500" />
                        <span className="text-xs text-gray-500">{a.score}% score</span>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-gray-400">
              <p>{selectedLanguage === 'en' ? 'Your activity will appear here' : 'آپ کی سرگرمی یہاں ظاہر ہوگی'}</p>
            </div>
          )}
        </motion.div>

        {/* Bottom Actions */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="flex justify-center space-x-4 mt-8 mb-8">
          <motion.button onClick={onBackToMain} className="px-6 py-3 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors flex items-center space-x-2" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <ArrowLeft className="w-4 h-4" />
            <span>{selectedLanguage === 'en' ? 'Back to Home' : 'گھر واپس جائیں'}</span>
          </motion.button>
        </motion.div>
      </div>
    </div>
  )
}

export default TrackProgressPage
