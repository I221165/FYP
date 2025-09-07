import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  ArrowLeft, 
  FileText, 
  Trophy, 
  Target, 
  TrendingUp,
  Clock,
  BookOpen,
  Award,
  Calendar,
  BarChart3,
  PieChart,
  Activity,
  ChevronRight,
  Download,
  Star,
  Zap,
  Users,
  Brain
} from 'lucide-react'

interface TrackProgressPageProps {
  onBackToMain?: () => void
}

interface ActivityItem {
  id: string
  type: 'quiz' | 'document' | 'topic'
  title: string
  description: string
  timestamp: Date
  score?: number
  icon: React.ReactNode
}

interface TopicMastery {
  topic: string
  masteryLevel: number
  questionsAnswered: number
  averageScore: number
  lastActivity: Date
}

const TrackProgressPage: React.FC<TrackProgressPageProps> = ({ onBackToMain }) => {
  const [selectedTimeframe, setSelectedTimeframe] = useState<'week' | 'month' | 'year'>('month')
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ur'>('en')

  // Mock data - in real app, this would come from backend
  const stats = {
    documentsUploaded: 24,
    quizzesCompleted: 18,
    averageScore: 85.5,
    topicsMastered: 12,
    totalTimeSpent: 45.5, // hours
    streakDays: 7,
    totalQuestions: 156,
    correctAnswers: 133
  }

  const recentActivity: ActivityItem[] = [
    {
      id: '1',
      type: 'quiz',
      title: 'AI Fundamentals Quiz',
      description: 'Completed with 90% score',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      score: 90,
      icon: <Trophy className="w-4 h-4 text-yellow-500" />
    },
    {
      id: '2',
      type: 'document',
      title: 'Machine Learning Basics.pdf',
      description: 'Uploaded and processed',
      timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
      icon: <FileText className="w-4 h-4 text-blue-500" />
    },
    {
      id: '3',
      type: 'topic',
      title: 'Neural Networks',
      description: 'Mastery level increased to 85%',
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
      icon: <Brain className="w-4 h-4 text-purple-500" />
    },
    {
      id: '4',
      type: 'quiz',
      title: 'Data Structures Quiz',
      description: 'Completed with 78% score',
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      score: 78,
      icon: <Trophy className="w-4 h-4 text-yellow-500" />
    },
    {
      id: '5',
      type: 'document',
      title: 'Python Programming Guide.docx',
      description: 'Uploaded and processed',
      timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      icon: <FileText className="w-4 h-4 text-blue-500" />
    }
  ]

  const topicMastery: TopicMastery[] = [
    { topic: 'Artificial Intelligence', masteryLevel: 92, questionsAnswered: 45, averageScore: 88, lastActivity: new Date(Date.now() - 1 * 60 * 60 * 1000) },
    { topic: 'Machine Learning', masteryLevel: 85, questionsAnswered: 38, averageScore: 82, lastActivity: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    { topic: 'Data Structures', masteryLevel: 78, questionsAnswered: 32, averageScore: 76, lastActivity: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    { topic: 'Algorithms', masteryLevel: 71, questionsAnswered: 28, averageScore: 74, lastActivity: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
    { topic: 'Python Programming', masteryLevel: 89, questionsAnswered: 42, averageScore: 86, lastActivity: new Date(Date.now() - 4 * 60 * 60 * 1000) },
    { topic: 'Web Development', masteryLevel: 65, questionsAnswered: 25, averageScore: 68, lastActivity: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) }
  ]

  const formatTimeAgo = (date: Date) => {
    const now = new Date()
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))
    
    if (diffInHours < 1) return 'Just now'
    if (diffInHours < 24) return `${diffInHours}h ago`
    const diffInDays = Math.floor(diffInHours / 24)
    if (diffInDays < 7) return `${diffInDays}d ago`
    const diffInWeeks = Math.floor(diffInDays / 7)
    return `${diffInWeeks}w ago`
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
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-[#272727]">
              {selectedLanguage === 'en' ? 'Track Progress' : 'پروگریس ٹریک کریں'}
            </span>
          </div>
        </div>

        {/* Right Section - Language Toggle - Full Window Right */}
        <div className="absolute right-6 top-1/2 transform -translate-y-1/2 flex items-center gap-4">
          {/* Timeframe Selector */}
          <div className="flex items-center space-x-2 bg-gray-100 rounded-lg p-1">
            {(['week', 'month', 'year'] as const).map((timeframe) => (
              <button
                key={timeframe}
                onClick={() => setSelectedTimeframe(timeframe)}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                  selectedTimeframe === timeframe
                    ? 'bg-white text-[#4D69B1] shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {selectedLanguage === 'en' 
                  ? timeframe.charAt(0).toUpperCase() + timeframe.slice(1)
                  : timeframe === 'week' ? 'ہفتہ' : timeframe === 'month' ? 'مہینہ' : 'سال'
                }
              </button>
            ))}
          </div>

          {/* Language Toggle */}
          <motion.button
            onClick={() => setSelectedLanguage(prev => prev === 'en' ? 'ur' : 'en')}
            className="flex items-center space-x-2 px-4 py-2 bg-[#4D69B1]/10 hover:bg-[#4D69B1]/20 rounded-lg transition-colors border border-[#4D69B1]/20"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Activity className="w-4 h-4 text-[#4D69B1]" />
            <span className="text-sm font-medium text-[#4D69B1]">
              {selectedLanguage === 'en' ? 'English' : 'اردو'}
            </span>
          </motion.button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Welcome Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-[#272727] mb-2">
            {selectedLanguage === 'en' ? 'Welcome back!' : 'واپس آئیں!'}
          </h1>
          <p className="text-gray-600 text-lg">
            {selectedLanguage === 'en' 
              ? 'Here\'s your learning progress and analytics'
              : 'یہاں آپ کی تعلیمی پیشرفت اور تجزیات ہیں'
            }
          </p>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Documents Uploaded */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <FileText className="w-6 h-6 text-blue-600" />
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-[#272727]">{stats.documentsUploaded}</p>
                <p className="text-sm text-gray-500">
                  {selectedLanguage === 'en' ? 'Documents' : 'دستاویزات'}
                </p>
              </div>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
              <span className="text-green-600 font-medium">+12%</span>
              <span className="ml-1">
                {selectedLanguage === 'en' ? 'from last month' : 'پچھلے مہینے سے'}
              </span>
            </div>
          </motion.div>

          {/* Quizzes Completed */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                <Trophy className="w-6 h-6 text-green-600" />
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-[#272727]">{stats.quizzesCompleted}</p>
                <p className="text-sm text-gray-500">
                  {selectedLanguage === 'en' ? 'Quizzes' : 'کوئزز'}
                </p>
              </div>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
              <span className="text-green-600 font-medium">+8%</span>
              <span className="ml-1">
                {selectedLanguage === 'en' ? 'from last month' : 'پچھلے مہینے سے'}
              </span>
            </div>
          </motion.div>

          {/* Average Score */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
                <Target className="w-6 h-6 text-yellow-600" />
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-[#272727]">{stats.averageScore}%</p>
                <p className="text-sm text-gray-500">
                  {selectedLanguage === 'en' ? 'Avg Score' : 'اوسط سکور'}
                </p>
              </div>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
              <span className="text-green-600 font-medium">+5%</span>
              <span className="ml-1">
                {selectedLanguage === 'en' ? 'from last month' : 'پچھلے مہینے سے'}
              </span>
            </div>
          </motion.div>

          {/* Topics Mastered */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                <Award className="w-6 h-6 text-purple-600" />
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-[#272727]">{stats.topicsMastered}</p>
                <p className="text-sm text-gray-500">
                  {selectedLanguage === 'en' ? 'Topics' : 'موضوعات'}
                </p>
              </div>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
              <span className="text-green-600 font-medium">+3</span>
              <span className="ml-1">
                {selectedLanguage === 'en' ? 'this month' : 'اس مہینے'}
              </span>
            </div>
          </motion.div>
        </div>

        {/* Charts and Analytics Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Score Progress Chart */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
                <BarChart3 className="w-5 h-5 text-[#4D69B1]" />
                <span>
                  {selectedLanguage === 'en' ? 'Score Progress' : 'سکور کی پیشرفت'}
                </span>
              </h3>
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <Calendar className="w-4 h-4" />
                <span>
                  {selectedLanguage === 'en' ? 'Last 7 days' : 'آخری 7 دن'}
                </span>
              </div>
            </div>
            
            {/* Mock Chart - In real app, use Chart.js or similar */}
            <div className="h-64 flex items-end justify-between space-x-2">
              {[65, 72, 78, 85, 82, 88, 90].map((height, index) => (
                <div key={index} className="flex flex-col items-center space-y-2">
                  <div 
                    className="bg-gradient-to-t from-[#4D69B1] to-[#3A5A9A] rounded-t-lg w-8 transition-all duration-500 hover:opacity-80"
                    style={{ height: `${(height / 100) * 200}px` }}
                  />
                  <span className="text-xs text-gray-500">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index]}
                  </span>
                  <span className="text-xs font-medium text-[#4D69B1]">{height}%</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Topic Mastery Chart */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 }}
            className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
                <PieChart className="w-5 h-5 text-[#4D69B1]" />
                <span>
                  {selectedLanguage === 'en' ? 'Topic Mastery' : 'موضوع کی مہارت'}
                </span>
              </h3>
              <div className="text-sm text-gray-500">
                {selectedLanguage === 'en' ? 'Overall' : 'کل'}
              </div>
            </div>
            
            {/* Mock Pie Chart */}
            <div className="flex items-center justify-center mb-4">
              <div className="w-32 h-32 rounded-full bg-gradient-to-r from-green-400 via-blue-500 to-yellow-400 flex items-center justify-center">
                <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center">
                  <span className="text-2xl font-bold text-[#272727]">{stats.averageScore}%</span>
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-600">
                  {selectedLanguage === 'en' ? 'Mastered (90%+)' : 'ماہر (90%+)'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span className="text-sm text-gray-600">
                  {selectedLanguage === 'en' ? 'Good (75-89%)' : 'اچھا (75-89%)'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                <span className="text-sm text-gray-600">
                  {selectedLanguage === 'en' ? 'Learning (60-74%)' : 'سیکھ رہے (60-74%)'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-sm text-gray-600">
                  {selectedLanguage === 'en' ? 'Beginner (<60%)' : 'شروع (60% سے کم)'}
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Topics Mastery List */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
              <Brain className="w-5 h-5 text-[#4D69B1]" />
              <span>
                {selectedLanguage === 'en' ? 'Topic Mastery Breakdown' : 'موضوع کی مہارت کی تفصیل'}
              </span>
            </h3>
            <button className="flex items-center space-x-2 px-4 py-2 text-[#4D69B1] hover:bg-[#4D69B1]/10 rounded-lg transition-colors">
              <Download className="w-4 h-4" />
              <span className="text-sm font-medium">
                {selectedLanguage === 'en' ? 'Export' : 'ایکسپورٹ'}
              </span>
            </button>
          </div>

          <div className="space-y-4">
            {topicMastery.map((topic, index) => (
              <motion.div
                key={topic.topic}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.8 + index * 0.1 }}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium text-[#272727]">{topic.topic}</h4>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span>{topic.questionsAnswered} {selectedLanguage === 'en' ? 'questions' : 'سوالات'}</span>
                      <span className="font-medium">{topic.averageScore}%</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="flex-1 bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${getMasteryProgressColor(topic.masteryLevel)}`}
                        style={{ width: `${topic.masteryLevel}%` }}
                      />
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getMasteryColor(topic.masteryLevel)}`}>
                      {topic.masteryLevel}%
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400 ml-4" />
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Recent Activity Timeline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
          className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-[#272727] flex items-center space-x-2">
              <Activity className="w-5 h-5 text-[#4D69B1]" />
              <span>
                {selectedLanguage === 'en' ? 'Recent Activity' : 'حالیہ سرگرمی'}
              </span>
            </h3>
            <div className="flex items-center space-x-2 text-sm text-gray-500">
              <Clock className="w-4 h-4" />
              <span>
                {selectedLanguage === 'en' ? 'Last 7 days' : 'آخری 7 دن'}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {recentActivity.map((activity, index) => (
              <motion.div
                key={activity.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.0 + index * 0.1 }}
                className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm">
                  {activity.icon}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-[#272727]">{activity.title}</h4>
                    <span className="text-sm text-gray-500">{formatTimeAgo(activity.timestamp)}</span>
                  </div>
                  <p className="text-sm text-gray-600">{activity.description}</p>
                  {activity.score && (
                    <div className="flex items-center space-x-2 mt-1">
                      <Star className="w-3 h-3 text-yellow-500" />
                      <span className="text-xs text-gray-500">{activity.score}% score</span>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.1 }}
          className="flex justify-center space-x-4 mt-8"
        >
          <motion.button
            onClick={onBackToMain}
            className="px-6 py-3 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors flex items-center space-x-2"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>
              {selectedLanguage === 'en' ? 'Back to Home' : 'گھر واپس جائیں'}
            </span>
          </motion.button>
          
          <motion.button
            className="px-6 py-3 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-lg hover:bg-[#4D69B1] hover:text-white transition-colors flex items-center space-x-2"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Download className="w-4 h-4" />
            <span>
              {selectedLanguage === 'en' ? 'Export Report' : 'رپورٹ ایکسپورٹ کریں'}
            </span>
          </motion.button>
        </motion.div>
      </div>
    </div>
  )
}

export default TrackProgressPage


