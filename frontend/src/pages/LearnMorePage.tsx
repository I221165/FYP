import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  ArrowLeft, 
  Search, 
  Languages, 
  BookOpen, 
  Mic,
  Brain,
  Zap,
  Shield,
  Users,
  CheckCircle,
  Star,
  TrendingUp,
  Globe,
  Award,
  Sparkles,
  ArrowRight,
  Play,
  Download,
  MessageSquare
} from 'lucide-react'

interface LearnMorePageProps {
  onBackToMain?: () => void
}

const LearnMorePage: React.FC<LearnMorePageProps> = ({ onBackToMain }) => {
  const [activeFeature, setActiveFeature] = useState(0)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    setIsVisible(true)
  }, [])

  const features = [
    {
      icon: Search,
      title: "AI-Powered Understanding",
      description: "Get precise answers from your uploaded notes or the web using advanced AI comprehension.",
      details: [
        "Advanced natural language processing",
        "Context-aware responses",
        "Web and document integration",
        "Real-time knowledge synthesis"
      ],
      gradient: "from-blue-500 to-cyan-500",
      color: "blue"
    },
    {
      icon: Languages,
      title: "Multilingual Support",
      description: "Ask and receive answers in Urdu or English — your choice, your language.",
      details: [
        "Seamless language switching",
        "Native RTL support for Urdu",
        "Cultural context understanding",
        "Bilingual content generation"
      ],
      gradient: "from-green-500 to-emerald-500",
      color: "green"
    },
    {
      icon: BookOpen,
      title: "Instant Quiz Generation",
      description: "Instantly generate quizzes from your uploaded material.",
      details: [
        "Smart question formulation",
        "Multiple question types (MCQ, Short Answer)",
        "Adaptive difficulty levels",
        "Instant grading and feedback"
      ],
      gradient: "from-purple-500 to-violet-500",
      color: "purple"
    },
    {
      icon: Mic,
      title: "Voice Interaction",
      description: "Speak or listen — learning made hands-free and natural.",
      details: [
        "Speech-to-text conversion",
        "Text-to-speech responses",
        "Voice command recognition",
        "Hands-free learning experience"
      ],
      gradient: "from-orange-500 to-red-500",
      color: "orange"
    }
  ]

  const benefits = [
    {
      icon: Brain,
      title: "Intelligent Learning",
      description: "AI adapts to your learning style and pace for personalized education"
    },
    {
      icon: Zap,
      title: "Lightning Fast",
      description: "Get instant responses and quick learning solutions in seconds"
    },
    {
      icon: Shield,
      title: "Secure & Private",
      description: "Your data is protected with enterprise-grade security measures"
    },
    {
      icon: Users,
      title: "Accessible to All",
      description: "Designed for learners of all backgrounds and abilities"
    }
  ]

  const testimonials = [
    {
      name: "Sarah Ahmed",
      role: "Computer Science Student",
      content: "EasyLearnAI transformed my study routine. The AI understands my questions perfectly and generates amazing quizzes from my notes!",
      rating: 5
    },
    {
      name: "Ahmed Hassan",
      role: "Engineering Student", 
      content: "The multilingual support is incredible. I can ask questions in Urdu and get perfect answers. This is revolutionary for Pakistani students!",
      rating: 5
    },
    {
      name: "Fatima Khan",
      role: "Medical Student",
      content: "Voice interaction makes studying so much easier. I can study hands-free while doing other tasks. Game changer!",
      rating: 5
    }
  ]

  const stats = [
    { number: "5K+", label: "Students Benefited", icon: Users },
    { number: "20K+", label: "Questions Answered", icon: MessageSquare },
    { number: "98%", label: "Accuracy Rate", icon: Award },
    { number: "98%", label: "Satisfaction", icon: Star }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FBFCFF] via-white to-[#FBFCFF]">
      {/* Header with Back Button */}
      <header className="bg-white/95 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50 h-16">
        <div className="absolute left-6 top-1/2 transform -translate-y-1/2 flex items-center space-x-4">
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
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-[#272727]">Learn More</span>
          </div>
        </div>
      </header>

      <div className="pt-8">
        {/* Hero Section */}
        <section className="relative overflow-hidden py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : 30 }}
              transition={{ duration: 0.8 }}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center space-x-2 bg-[#4D69B1]/10 text-[#4D69B1] px-4 py-2 rounded-full text-sm font-medium mb-6">
                <Brain className="w-4 h-4" />
                <span>Revolutionary AI Learning Platform</span>
              </div>
              
              <h1 className="text-5xl md:text-7xl font-bold text-[#272727] mb-6 leading-tight">
                Transform Your
                <span className="bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] bg-clip-text text-transparent"> Learning Journey</span>
              </h1>
              
              <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto leading-relaxed">
                Experience the future of education with AI-powered learning that adapts to you, speaks your language, and makes studying effortless.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <motion.button
                  onClick={onBackToMain}
                  className="group px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </motion.button>
                
                <motion.button
                  className="group px-8 py-4 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-xl font-semibold text-lg hover:bg-[#4D69B1] hover:text-white transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Play className="w-5 h-5" />
                  <span>Watch Demo</span>
                </motion.button>
              </div>
            </motion.div>
          </div>

          {/* Floating Elements */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-2 h-2 bg-[#4D69B1]/20 rounded-full"
                style={{
                  left: `${20 + i * 15}%`,
                  top: `${30 + i * 10}%`,
                }}
                animate={{
                  y: [0, -20, 0],
                  opacity: [0.3, 0.8, 0.3],
                }}
                transition={{
                  duration: 3 + i * 0.5,
                  repeat: Infinity,
                  delay: i * 0.5,
                }}
              />
            ))}
          </div>
        </section>

        {/* Features Section */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl md:text-5xl font-bold text-[#272727] mb-6">
                Powerful Features That
                <span className="bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] bg-clip-text text-transparent"> Make Learning Effortless</span>
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Discover the cutting-edge technologies that make EasyLearnAI the most advanced learning platform
              </p>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              {/* Feature Cards */}
              <div className="space-y-6">
                {features.map((feature, index) => {
                  const Icon = feature.icon
                  return (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -30 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.6, delay: index * 0.1 }}
                      onClick={() => setActiveFeature(index)}
                      className={`p-6 rounded-2xl cursor-pointer transition-all duration-300 ${
                        activeFeature === index
                          ? `bg-gradient-to-r ${feature.gradient} text-white shadow-2xl transform scale-105`
                          : 'bg-gray-50 hover:bg-gray-100 text-gray-900'
                      }`}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <div className="flex items-start space-x-4">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                          activeFeature === index
                            ? 'bg-white/20'
                            : `bg-${feature.color}-100`
                        }`}>
                          <Icon className={`w-6 h-6 ${
                            activeFeature === index
                              ? 'text-white'
                              : `text-${feature.color}-600`
                          }`} />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                          <p className={`text-sm leading-relaxed ${
                            activeFeature === index ? 'text-white/90' : 'text-gray-600'
                          }`}>
                            {feature.description}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>

              {/* Feature Details */}
              <div className="lg:sticky lg:top-24">
                <motion.div
                  key={activeFeature}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="bg-white rounded-3xl shadow-2xl p-8 border border-gray-100"
                >
                  <div className={`w-16 h-16 bg-gradient-to-r ${features[activeFeature].gradient} rounded-2xl flex items-center justify-center mb-6`}>
                    {React.createElement(features[activeFeature].icon, { className: "w-8 h-8 text-white" })}
                  </div>
                  
                  <h3 className="text-2xl font-bold text-[#272727] mb-4">
                    {features[activeFeature].title}
                  </h3>
                  
                  <p className="text-gray-600 mb-6 leading-relaxed">
                    {features[activeFeature].description}
                  </p>

                  <div className="space-y-3">
                    {features[activeFeature].details.map((detail, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="flex items-center space-x-3"
                      >
                        <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                        <span className="text-gray-700">{detail}</span>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section className="py-20 bg-gradient-to-br from-[#FBFCFF] to-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl md:text-5xl font-bold text-[#272727] mb-6">
                Why Choose <span className="bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] bg-clip-text text-transparent">EasyLearnAI?</span>
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Experience the benefits that make learning more effective, enjoyable, and accessible
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {benefits.map((benefit, index) => {
                const Icon = benefit.icon
                return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: index * 0.1 }}
                    className="text-center group"
                  >
                    <div className="w-20 h-20 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                      <Icon className="w-10 h-10 text-white" />
                    </div>
                    <h3 className="text-xl font-semibold text-[#272727] mb-3">{benefit.title}</h3>
                    <p className="text-gray-600 leading-relaxed">{benefit.description}</p>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-20 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
                Trusted by Thousands of Students
              </h2>
              <p className="text-xl text-white/80 max-w-3xl mx-auto">
                Join the growing community of learners who are transforming their education with AI
              </p>
            </motion.div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map((stat, index) => {
                const Icon = stat.icon
                return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, scale: 0.8 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.6, delay: index * 0.1 }}
                    className="text-center"
                  >
                    <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <Icon className="w-8 h-8 text-white" />
                    </div>
                    <div className="text-4xl md:text-5xl font-bold text-white mb-2">{stat.number}</div>
                    <div className="text-lg text-white/80">{stat.label}</div>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Testimonials Section */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl md:text-5xl font-bold text-[#272727] mb-6">
                What Students Are <span className="bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] bg-clip-text text-transparent">Saying</span>
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Real feedback from students who have transformed their learning experience
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {testimonials.map((testimonial, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="bg-gray-50 rounded-2xl p-8 hover:shadow-lg transition-shadow duration-300"
                >
                  <div className="flex items-center mb-4">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                    ))}
                  </div>
                  <p className="text-gray-700 mb-6 leading-relaxed">"{testimonial.content}"</p>
                  <div>
                    <div className="font-semibold text-[#272727]">{testimonial.name}</div>
                    <div className="text-sm text-gray-500">{testimonial.role}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 bg-gradient-to-br from-[#FBFCFF] to-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="text-4xl md:text-5xl font-bold text-[#272727] mb-6">
                Ready to Transform Your Learning?
              </h2>
              <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
                Join thousands of students who are already experiencing the future of education with EasyLearnAI
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <motion.button
                  onClick={onBackToMain}
                  className="group px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <span>Start Learning Now</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </motion.button>
                
                <motion.button
                  className="group px-8 py-4 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-xl font-semibold text-lg hover:bg-[#4D69B1] hover:text-white transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Download className="w-5 h-5" />
                  <span>Download App</span>
                </motion.button>
              </div>
            </motion.div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default LearnMorePage
