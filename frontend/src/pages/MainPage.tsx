import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
<<<<<<< HEAD
import { ArrowRight, MessageCircle, Edit3, Star, Users, Zap, Shield, Globe, ChevronDown, User, Settings, LogOut, ChevronUp, BarChart3, Search, Languages, BookOpen, Mic } from 'lucide-react'

interface MainPageProps {
  onStartChatting?: () => void
  onStartComposing?: () => void
  onTrackProgress?: () => void
  onGetStarted?: () => void
  onStartJourney?: () => void
  onLearnMore?: () => void
  onProfile?: () => void
  onSettings?: () => void
  onLogout?: () => void
}

const MainPage: React.FC<MainPageProps> = ({ onStartChatting, onStartComposing, onTrackProgress, onGetStarted, onStartJourney, onLearnMore, onProfile, onSettings, onLogout }) => {
  const [currentTextIndex, setCurrentTextIndex] = useState(0)
  const [isVisible, setIsVisible] = useState(true)
  const [scrolledText, setScrolledText] = useState('')
  const [showProfileDropdown, setShowProfileDropdown] = useState(false)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element
      if (!target.closest('.profile-dropdown-container')) {
        setShowProfileDropdown(false)
      }
    }

    if (showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showProfileDropdown])
=======
import { ArrowRight, MessageCircle, Edit3, Star, Users, Zap, Shield, Globe, ChevronDown } from 'lucide-react'

const MainPage: React.FC = () => {
  const [currentTextIndex, setCurrentTextIndex] = useState(0)
  const [isVisible, setIsVisible] = useState(true)
  const [scrolledText, setScrolledText] = useState('')
>>>>>>> cbd5ae1 (frontend updated)

  const animatedTexts = [
    { main: "AI-Powered Learning", sub: "Revolutionize your education experience" },
    { main: "Smart Tutoring", sub: "Personalized learning at your pace" },
    { main: "Interactive Chat", sub: "Ask questions, get instant answers" },
    { main: "Content Creation", sub: "Generate educational materials effortlessly" }
  ]

  useEffect(() => {
    const interval = setInterval(() => {
      setIsVisible(false)
      setTimeout(() => {
        setCurrentTextIndex((prev) => (prev + 1) % animatedTexts.length)
        setIsVisible(true)
      }, 300)
    }, 4000)
    
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY
      const windowHeight = window.innerHeight
      const documentHeight = document.documentElement.scrollHeight
      
      // Generate dynamic text based on scroll position
      if (scrollPosition < windowHeight * 0.5) {
        setScrolledText("Welcome to EasyLearnAI")
      } else if (scrollPosition < windowHeight * 1.5) {
        setScrolledText("Transform Your Learning Journey")
      } else if (scrollPosition < windowHeight * 2.5) {
        setScrolledText("AI-Powered Education Solutions")
      } else {
        setScrolledText("Join Thousands of Learners")
      }
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const features = [
    {
<<<<<<< HEAD
      icon: <Search className="w-8 h-8 text-[#4D69B1]" />,
      title: "AI-Powered Understanding",
      description: "Get precise answers from your uploaded notes or the web using advanced AI comprehension."
    },
    {
      icon: <Languages className="w-8 h-8 text-[#4D69B1]" />,
      title: "Multilingual Support",
      description: "Ask and receive answers in Urdu or English — your choice, your language."
    },
    {
      icon: <BookOpen className="w-8 h-8 text-[#4D69B1]" />,
      title: "Instant Quiz Generation",
      description: "Instantly generate quizzes from your uploaded material."
    },
    {
      icon: <Mic className="w-8 h-8 text-[#4D69B1]" />,
      title: "Voice Interaction",
      description: "Speak or listen — learning made hands-free and natural."
=======
      icon: <Zap className="w-8 h-8 text-[#4D69B1]" />,
      title: "Lightning Fast",
      description: "Get instant responses and quick learning solutions"
    },
    {
      icon: <Shield className="w-8 h-8 text-[#4D69B1]" />,
      title: "Secure & Private",
      description: "Your data is protected with enterprise-grade security"
    },
    {
      icon: <Globe className="w-8 h-8 text-[#4D69B1]" />,
      title: "Global Access",
      description: "Learn from anywhere, anytime with our cloud platform"
    },
    {
      icon: <Users className="w-8 h-8 text-[#4D69B1]" />,
      title: "Community Driven",
      description: "Join millions of learners worldwide"
>>>>>>> cbd5ae1 (frontend updated)
    }
  ]

  const stats = [
<<<<<<< HEAD
    { number: "5K+", label: "Students Benefited" },
    { number: "20K+", label: "Questions Answered" },
    { number: "98%", label: "Accuracy Rate" },
    { number: "98%", label: "Satisfaction" }
=======
    { number: "1M+", label: "Active Users" },
    { number: "50M+", label: "Questions Answered" },
    { number: "99.9%", label: "Uptime" },
    { number: "150+", label: "Countries" }
>>>>>>> cbd5ae1 (frontend updated)
  ]

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
<<<<<<< HEAD
      <nav className="fixed top-0 w-full bg-white/95 backdrop-blur-md border-b border-gray-100 z-50 h-16">
        {/* Left Section - EasyLearnAI Logo - Full Window Left */}
        <div className="absolute left-6 top-1/2 transform -translate-y-1/2 flex items-center space-x-2">
          <div className="w-8 h-8 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">E</span>
          </div>
          <span className="text-xl font-bold text-[#272727]">EasyLearnAI</span>
        </div>

        {/* Center Section - Navigation Links - Full Window Center */}
        <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 hidden md:flex items-center space-x-8">
          <a href="#features" className="text-gray-600 hover:text-[#4D69B1] transition-colors">Features</a>
          <button 
            onClick={() => {
              const aboutSection = document.querySelector('#about')
              aboutSection?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="text-gray-600 hover:text-[#4D69B1] transition-colors cursor-pointer"
          >
            About
          </button>
          <button 
            onClick={() => {
              const contactSection = document.querySelector('#contact')
              contactSection?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="text-gray-600 hover:text-[#4D69B1] transition-colors cursor-pointer"
          >
            Contact
          </button>
        </div>

        {/* Right Section - Action Buttons - Full Window Right */}
        <div className="absolute right-6 top-1/2 transform -translate-y-1/2 flex items-center space-x-3">
          {/* Profile Button with Dropdown */}
          <div className="relative profile-dropdown-container">
            <motion.button
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-10 h-10 bg-[#4D69B1] rounded-full flex items-center justify-center hover:bg-[#3A5A9A] transition-colors shadow-lg hover:shadow-xl"
            >
              <User className="w-5 h-5 text-white" />
            </motion.button>

            {/* Profile Dropdown */}
            <AnimatePresence>
              {showProfileDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute right-0 top-12 w-64 bg-white rounded-xl shadow-2xl border border-gray-200 py-2 z-50"
                >
                  {/* User Info Header */}
                  <div className="px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold text-sm">JD</span>
                      </div>
                      <div>
                        <p className="font-medium text-[#272727] text-sm">John Doe</p>
                        <p className="text-xs text-gray-500">john@example.com</p>
                      </div>
                    </div>
                  </div>

                  {/* Menu Items */}
                  <div className="py-2">
                    <motion.button
                      onClick={() => {
                        setShowProfileDropdown(false)
                        onProfile?.()
                      }}
                      whileHover={{ backgroundColor: '#f3f4f6' }}
                      className="w-full px-4 py-2 text-left flex items-center space-x-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      <span>Profile</span>
                    </motion.button>

                    <motion.button
                      onClick={() => {
                        setShowProfileDropdown(false)
                        onTrackProgress?.()
                      }}
                      whileHover={{ backgroundColor: '#f3f4f6' }}
                      className="w-full px-4 py-2 text-left flex items-center space-x-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span>Track Progress</span>
                    </motion.button>

                    <motion.button
                      onClick={() => {
                        setShowProfileDropdown(false)
                        onSettings?.()
                      }}
                      whileHover={{ backgroundColor: '#f3f4f6' }}
                      className="w-full px-4 py-2 text-left flex items-center space-x-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Settings className="w-4 h-4" />
                      <span>Settings</span>
                    </motion.button>

                    <div className="border-t border-gray-100 my-2"></div>

                    <motion.button
                      onClick={() => {
                        setShowProfileDropdown(false)
                        onLogout?.()
                      }}
                      whileHover={{ backgroundColor: '#fef2f2' }}
                      className="w-full px-4 py-2 text-left flex items-center space-x-3 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Track Progress Button */}
          <motion.button
            onClick={onTrackProgress}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="px-4 py-2 text-sm font-semibold text-[#4D69B1] leading-[150%] tracking-[-0.01em] bg-[#4D69B1]/10 hover:bg-[#4D69B1]/20 rounded-lg transition-colors border border-[#4D69B1]/20 hover:border-[#4D69B1]/30"
          >
            Track Progress
          </motion.button>
          
          {/* Get Started Button - Extreme Right of Window */}
          <motion.button 
            onClick={onGetStarted}
            className="px-6 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            Get Started
          </motion.button>
=======
      <nav className="fixed top-0 w-full bg-white/95 backdrop-blur-md border-b border-gray-100 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">E</span>
              </div>
              <span className="text-xl font-bold text-[#272727]">EasyLearnAI</span>
            </div>
            <div className="hidden md:flex items-center space-x-8">
              <a href="#features" className="text-gray-600 hover:text-[#4D69B1] transition-colors">Features</a>
              <a href="#about" className="text-gray-600 hover:text-[#4D69B1] transition-colors">About</a>
              <a href="#contact" className="text-gray-600 hover:text-[#4D69B1] transition-colors">Contact</a>
            </div>
            <div className="flex items-center space-x-4">
              <button className="px-4 py-2 text-[#4D69B1] hover:bg-[#4D69B1]/10 rounded-lg transition-colors">
                Sign In
              </button>
              <button className="px-6 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors">
                Get Started
              </button>
            </div>
          </div>
>>>>>>> cbd5ae1 (frontend updated)
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-20 pb-16 bg-gradient-to-br from-[#FBFCFF] via-white to-[#FBFCFF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <motion.div
              key={currentTextIndex}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : -20 }}
              transition={{ duration: 0.5 }}
              className="mb-8"
            >
              <h1 className="text-5xl md:text-7xl font-bold text-[#272727] mb-4 leading-tight">
                {animatedTexts[currentTextIndex].main}
              </h1>
              <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto">
                {animatedTexts[currentTextIndex].sub}
              </p>
            </motion.div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
<<<<<<< HEAD
              <motion.button 
                onClick={onStartChatting}
                className="group px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <MessageCircle className="w-6 h-6" />
                <span>Start Chatting</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </motion.button>
              <motion.button
                onClick={onStartComposing}
                className="group px-8 py-4 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-xl font-semibold text-lg hover:bg-[#4D69B1] hover:text-white transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Edit3 className="w-6 h-6" />
                <span>Compose Quiz</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </motion.button>
=======
              <button className="group px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2">
                <MessageCircle className="w-6 h-6" />
                <span>Start Chatting</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <button className="group px-8 py-4 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-xl font-semibold text-lg hover:bg-[#4D69B1] hover:text-white transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center space-x-2">
                <Edit3 className="w-6 h-6" />
                <span>Compose</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
>>>>>>> cbd5ae1 (frontend updated)
            </div>

            {/* Scroll Indicator */}
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="flex justify-center"
            >
              <ChevronDown className="w-8 h-8 text-gray-400" />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Dynamic Scroll Text */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="sticky top-20 z-40 bg-white/90 backdrop-blur-md border-b border-gray-100 py-4"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.h2
            key={scrolledText}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-2xl md:text-3xl font-bold text-[#272727]"
          >
            {scrolledText}
          </motion.h2>
        </div>
      </motion.div>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-[#272727] mb-4">Why Choose EasyLearnAI?</h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Experience the future of education with our cutting-edge AI technology
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="text-center p-6 rounded-2xl hover:shadow-lg transition-shadow duration-300"
              >
                <div className="flex justify-center mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold text-[#272727] mb-2">{feature.title}</h3>
                <p className="text-gray-600">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {stats.map((stat, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="text-white"
              >
                <div className="text-4xl md:text-5xl font-bold mb-2">{stat.number}</div>
                <div className="text-lg opacity-90">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-[#FBFCFF]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-[#272727] mb-4">Ready to Transform Your Learning?</h2>
          <p className="text-xl text-gray-600 mb-8">
            Join thousands of learners who are already experiencing the future of education
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
<<<<<<< HEAD
            <motion.button 
              onClick={onStartJourney}
              className="px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Start Your Journey
            </motion.button>
            <motion.button 
              onClick={onLearnMore}
              className="px-8 py-4 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-xl font-semibold text-lg hover:bg-[#4D69B1] hover:text-white transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Learn More
            </motion.button>
=======
            <button className="px-8 py-4 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] text-white rounded-xl font-semibold text-lg hover:from-[#3A5A9A] hover:to-[#2E4A7A] transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl">
              Start Your Journey
            </button>
            <button className="px-8 py-4 bg-white border-2 border-[#4D69B1] text-[#4D69B1] rounded-xl font-semibold text-lg hover:bg-[#4D69B1] hover:text-white transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl">
              Learn More
            </button>
>>>>>>> cbd5ae1 (frontend updated)
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-black text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
<<<<<<< HEAD
            {/* Company Info / About Section */}
            <div id="about" className="col-span-1 md:col-span-2 scroll-mt-20">
=======
            {/* Company Info */}
            <div className="col-span-1 md:col-span-2">
>>>>>>> cbd5ae1 (frontend updated)
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-lg">E</span>
                </div>
                <span className="text-xl font-bold">EasyLearnAI</span>
              </div>
              <p className="text-gray-400 mb-6 max-w-md">
                Revolutionizing education through AI-powered learning solutions. Empowering learners worldwide with personalized, interactive, and intelligent educational experiences.
              </p>
              <div className="flex space-x-4">
                <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                  <span className="text-sm font-semibold">f</span>
                </div>
                <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                  <span className="text-sm font-semibold">t</span>
                </div>
                <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                  <span className="text-sm font-semibold">in</span>
                </div>
                <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                  <span className="text-sm font-semibold">ig</span>
                </div>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Quick Links</h3>
              <ul className="space-y-2">
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Features</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Pricing</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Documentation</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">API</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Support</a></li>
              </ul>
            </div>

            {/* Legal */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Legal</h3>
              <ul className="space-y-2">
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Terms of Service</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Cookie Policy</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">GDPR</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Security</a></li>
              </ul>
            </div>
          </div>

<<<<<<< HEAD
          {/* Contact Section */}
          <div id="contact" className="border-t border-gray-800 mt-12 pt-8 scroll-mt-20">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
              <div>
                <h3 className="text-lg font-semibold mb-4">Contact Us</h3>
                <div className="space-y-3">
                  <p className="text-gray-400">
                    <span className="text-white font-medium">Email:</span> support@easylearnai.com
                  </p>
                  <p className="text-gray-400">
                    <span className="text-white font-medium">Phone:</span> +92 300 1234567
                  </p>
                  <p className="text-gray-400">
                    <span className="text-white font-medium">Address:</span> Karachi, Pakistan
                  </p>
                </div>
              </div>
              <div>
                <h3 className="text-lg font-semibold mb-4">Follow Us</h3>
                <div className="flex space-x-4">
                  <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                    <span className="text-sm font-semibold">f</span>
                  </div>
                  <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                    <span className="text-sm font-semibold">t</span>
                  </div>
                  <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                    <span className="text-sm font-semibold">in</span>
                  </div>
                  <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[#4D69B1] transition-colors cursor-pointer">
                    <span className="text-sm font-semibold">ig</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col md:flex-row justify-between items-center">
              <p className="text-gray-400 text-sm">
                © 2024 EasyLearnAI. All rights reserved.
              </p>
              <div className="flex space-x-6 mt-4 md:mt-0">
                <a href="#" className="text-gray-400 hover:text-white text-sm transition-colors">Privacy</a>
                <a href="#" className="text-gray-400 hover:text-white text-sm transition-colors">Terms</a>
                <a href="#" className="text-gray-400 hover:text-white text-sm transition-colors">Cookies</a>
              </div>
=======
          <div className="border-t border-gray-800 mt-12 pt-8 flex flex-col md:flex-row justify-between items-center">
            <p className="text-gray-400 text-sm">
              © 2024 EasyLearnAI. All rights reserved.
            </p>
            <div className="flex space-x-6 mt-4 md:mt-0">
              <a href="#" className="text-gray-400 hover:text-white text-sm transition-colors">Privacy</a>
              <a href="#" className="text-gray-400 hover:text-white text-sm transition-colors">Terms</a>
              <a href="#" className="text-gray-400 hover:text-white text-sm transition-colors">Cookies</a>
>>>>>>> cbd5ae1 (frontend updated)
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default MainPage



<<<<<<< HEAD




=======
>>>>>>> cbd5ae1 (frontend updated)
