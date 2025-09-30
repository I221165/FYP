import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, Lock, Eye, EyeOff, CheckCircle, User } from 'lucide-react'
<<<<<<< HEAD
import { authAPI } from '../services/api'
=======
>>>>>>> cbd5ae1 (frontend updated)

interface LoginPageProps {
  onLoginSuccess?: () => void
  onSignupSuccess?: () => void
<<<<<<< HEAD
  initialMode?: 'change-password'
}

const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onSignupSuccess, initialMode }) => {
  const [isSignUp, setIsSignUp] = useState(false)
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [isVerificationCode, setIsVerificationCode] = useState(false)
  const [isCreatePassword, setIsCreatePassword] = useState(initialMode === 'change-password')
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
=======
}

const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onSignupSuccess }) => {
  const [isSignUp, setIsSignUp] = useState(false)
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [isVerificationCode, setIsVerificationCode] = useState(false)
  const [isCreatePassword, setIsCreatePassword] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('user@easylearnai.com')
  const [password, setPassword] = useState('')
>>>>>>> cbd5ae1 (frontend updated)
  const [fullName, setFullName] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [verificationCode, setVerificationCode] = useState(['', '', '', '', '', ''])
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
<<<<<<< HEAD
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
=======
>>>>>>> cbd5ae1 (frontend updated)
  
  // Animation states
  const [currentTextIndex, setCurrentTextIndex] = useState(0)
  const [isVisible, setIsVisible] = useState(true)
  
  const animatedTexts = [
    { main: "EasyLearnAI", sub: "Your AI Learning Companion" },
    { main: "Smart Learning", sub: "Adaptive AI Education" },
    { main: "Future Ready", sub: "Next-Gen Learning Platform" },
    { main: "AI-Powered", sub: "Personalized Learning Experience" },
    { main: "Learn Smart", sub: "Intelligent Study Assistant" }
  ]
  
  useEffect(() => {
    const interval = setInterval(() => {
      setIsVisible(false)
      setTimeout(() => {
        setCurrentTextIndex((prev) => (prev + 1) % animatedTexts.length)
        setIsVisible(true)
      }, 300)
    }, 3000)
    
    return () => clearInterval(interval)
  }, [])


  const handleRecoverPassword = () => {
    setIsVerificationCode(false)
    setIsCreatePassword(true)
  }

  const handleCreatePasswordSuccess = () => {
<<<<<<< HEAD
    // After creating new password, go back to main page or login
    if (initialMode === 'change-password') {
      // If accessed from settings, go back to main page
      if (onLoginSuccess) {
        onLoginSuccess()
      }
    } else {
      // Normal flow - go back to login
      setIsCreatePassword(false)
      setIsForgotPassword(false)
      setIsVerificationCode(false)
    }
  }

  const handleLogin = async () => {
    setError('')
    setSuccess('')
    
    // Validation
    if (!username.trim() || !password.trim()) {
      setError('Username and password are required')
      return
    }
    
    setLoading(true)
    
    try {
      const response = await authAPI.login(username.trim(), password)
      
      // Store token and username in localStorage
      localStorage.setItem('token', response.token)
      localStorage.setItem('username', response.username)
      
      setSuccess('Login successful!')
      
      // Call success callback
      if (onLoginSuccess) {
        onLoginSuccess()
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Login failed. Please check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async () => {
    setError('')
    setSuccess('')
    
    // Validation
    if (!email.trim() || !username.trim() || !password.trim()) {
      setError('Email, username, and password are required')
      return
    }
    
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    
    if (password.length < 8) {
      setError('Password must be at least 8 characters long')
      return
    }
    
    setLoading(true)
    
    try {
      const response = await authAPI.register(username.trim(), email.trim(), password)
      
      setSuccess(response.message || 'Registration successful! You can now login.')
      
      // Clear form
      setEmail('')
      setUsername('')
      setPassword('')
      setConfirmPassword('')
      setFullName('')
      
      // Switch to login after 2 seconds
      setTimeout(() => {
        setIsSignUp(false)
        if (onSignupSuccess) {
          onSignupSuccess()
        }
      }, 2000)
      
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
=======
    // After creating new password, go back to login
    setIsCreatePassword(false)
    setIsForgotPassword(false)
    setIsVerificationCode(false)
  }

  const handleLogin = () => {
    // Simulate login success
    if (onLoginSuccess) {
      onLoginSuccess()
    }
  }

  const handleSignup = () => {
    // Simulate signup success
    if (onSignupSuccess) {
      onSignupSuccess()
>>>>>>> cbd5ae1 (frontend updated)
    }
  }

  const handleVerificationCodeChange = (index: number, value: string) => {
    if (value.length > 1) return
    const newCode = [...verificationCode]
    newCode[index] = value
    setVerificationCode(newCode)
    
    if (value && index < 5) {
      const nextInput = document.getElementById(`verification-${index + 1}`)
      nextInput?.focus()
    }
  }

  const handleVerificationKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !verificationCode[index] && index > 0) {
      const prevInput = document.getElementById(`verification-${index - 1}`)
      prevInput?.focus()
    }
  }

  return (
    <div className="h-screen flex overflow-hidden" style={{ background: '#FBFCFF' }}>
      {/* Left Side - Login Form */}
      <div className="w-1/2 flex flex-col bg-white justify-between">
<<<<<<< HEAD
          {/* Logo and Navigation */}
=======
          {/* Logo and Back Navigation */}
>>>>>>> cbd5ae1 (frontend updated)
        <div className="w-full h-16 flex items-center justify-between px-8 pt-4">
            <div className="w-[141px] h-[48px] flex items-center gap-2.5">
              <Logo />
            </div>
<<<<<<< HEAD
            
            {/* Back to sign in button - only show when in forgot password/verification/create password mode */}
            {(isForgotPassword || isVerificationCode || isCreatePassword) && (
              <motion.button
                onClick={() => {
                  if (initialMode === 'change-password') {
                    // If accessed from settings, go back to main page
                    if (onLoginSuccess) {
                      onLoginSuccess()
                    }
                  } else {
                    if (isCreatePassword) {
                      setIsCreatePassword(false)
                    } else if (isVerificationCode) {
                      setIsVerificationCode(false)
                    } else {
                      setIsForgotPassword(false)
                      setIsSignUp(false)
                    }
                  }
                }}
                className="text-base font-semibold text-[#272727] leading-[150%] tracking-[-0.01em] underline font-manrope hover:text-[#4D69B1] transition-all duration-300 ease-out px-2 py-1 rounded-md hover:bg-[#4D69B1]/10"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {initialMode === 'change-password' ? 'Back to Home' : 'Back to sign in'}
              </motion.button>
=======
          {(isForgotPassword || isVerificationCode || isCreatePassword) && (
              <button
                onClick={() => {
                if (isCreatePassword) {
                  setIsCreatePassword(false)
                } else if (isVerificationCode) {
                  setIsVerificationCode(false)
                } else {
                  setIsForgotPassword(false)
                  setIsSignUp(false)
                }
                }}
              className="text-base font-semibold text-[#272727] leading-[150%] tracking-[-0.01em] underline font-manrope hover:text-[#4D69B1] transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 px-2 py-1 rounded-md hover:bg-[#4D69B1]/10"
              >
                Back to sign in
              </button>
>>>>>>> cbd5ae1 (frontend updated)
            )}
          </div>

        <div className="flex-1 flex flex-col justify-center items-center p-8">
          <div className="w-full max-w-[624px] flex flex-col gap-4 justify-center">
            <div className="w-full max-w-[400px] mx-auto flex flex-col gap-3">
            {/* Header */}
            <div className="flex flex-col gap-1.5 text-center">
              <h1 className="text-2xl font-bold text-[#272727] leading-[130%] tracking-[-0.01em] font-manrope">
<<<<<<< HEAD
                  {isCreatePassword && initialMode === 'change-password' ? 'Change password' : isCreatePassword ? 'Create new password' : isForgotPassword ? 'Forgot password' : isSignUp ? 'Create your account' : 'Welcome back 👋🏻'}
              </h1>
              <p className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                  {isCreatePassword && initialMode === 'change-password'
                    ? 'Please enter your new password.' 
                    : isCreatePassword 
=======
                  {isCreatePassword ? 'Create new password' : isForgotPassword ? 'Forgot password' : isSignUp ? 'Create your account' : 'Welcome back 👋🏻'}
              </h1>
              <p className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                  {isCreatePassword 
>>>>>>> cbd5ae1 (frontend updated)
                    ? 'Please enter the password to setup new.' 
                    : isForgotPassword 
                  ? 'Enter the email address to recover password.' 
                  : isSignUp 
                    ? "Let's start with some facts about you" 
                    : 'Welcome back, please enter your details.'
                }
              </p>
            </div>

              {/* Sign In/Up Toggle */}
              {!isForgotPassword && !isVerificationCode && !isCreatePassword && (
                <div className="w-full h-[56px] bg-[#F6F7FA] rounded-[10px] flex items-center p-1.5 gap-1">
                <button
                  onClick={() => setIsSignUp(false)}
                    className={`flex-1 h-[44px] rounded-[8px] flex items-center justify-center gap-3 transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 ${
                    !isSignUp
                        ? 'bg-white border border-[#EDEDED] shadow-[0px_2px_3px_rgba(0,0,0,0.06)] hover:shadow-lg hover:shadow-gray-500/20' 
                        : 'bg-transparent hover:bg-gray-50'
                  }`}
                >
                    <span className="text-sm font-semibold text-[#000000] leading-[150%] tracking-[-0.01em] font-manrope">
                    Sign in
                  </span>
                </button>
                <button
                  onClick={() => setIsSignUp(true)}
                    className={`flex-1 h-[44px] rounded-[8px] flex items-center justify-center gap-3 transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 ${
                    isSignUp
                        ? 'bg-white border border-[#EDEDED] shadow-[0px_2px_3px_rgba(0,0,0,0.06)] hover:shadow-lg hover:shadow-gray-500/20' 
                        : 'bg-transparent hover:bg-gray-50'
                  }`}
                >
                    <span className="text-sm font-semibold text-[#000000] leading-[150%] tracking-[-0.01em] font-manrope">
                    Sign up
                  </span>
                </button>
              </div>
            )}

            {/* Form Fields */}
              <div className="flex flex-col gap-2">
              <AnimatePresence mode="wait">
                  {isVerificationCode ? (
                    <motion.div
                      key="verificationcode"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.3 }}
                      className="flex flex-col gap-4"
                    >
                      {/* Header */}
                      <div className="flex flex-col gap-1.5 text-center">
                        <h1 className="text-2xl font-bold text-[#272727] leading-[130%] tracking-[-0.01em] font-manrope">
                          Verification code
                        </h1>
                        <div className="flex items-center justify-center gap-2">
                          <p className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                            Enter the code sent on your email at tol****dex.com
                          </p>
                          <button className="w-5 h-5 text-[#4D69B1] hover:text-[#3A5A9A] transition-colors duration-200">
                            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                              <path d="M11.6667 3.33333H15L13.3333 5L11.6667 3.33333Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M8.33333 16.6667H5L6.66667 15L8.33333 16.6667Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M3.33333 8.33333L5 6.66667L3.33333 8.33333Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          </button>
                        </div>
                      </div>

                      {/* Verification Code Input */}
                      <div className="flex flex-row justify-center items-center gap-3">
                        {verificationCode.map((digit, index) => (
                          <input
                            key={index}
                            id={`verification-${index}`}
                            type="text"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handleVerificationCodeChange(index, e.target.value)}
                            onKeyDown={(e) => handleVerificationKeyDown(index, e)}
                            className="w-[56.67px] h-[60px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] text-center text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope focus:outline-none focus:border-[#4D69B1] focus:ring-2 focus:ring-[#4D69B1]/20 transition-all duration-200"
                          />
                        ))}
                      </div>

                      {/* Recover Password Button */}
                      <button 
                        onClick={handleRecoverPassword}
                        className="w-full h-[45px] bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] hover:from-[#3A5A9A] hover:to-[#2E4A7A] rounded-[10px] flex items-center justify-center transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl hover:shadow-[#4D69B1]/25 relative overflow-hidden group">
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                        <span className="relative z-10 text-sm font-medium text-white leading-[150%] tracking-[-0.01em] font-manrope">
                          Recover Password
                        </span>
                      </button>

                      {/* Resend Code */}
                      <p className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] text-center font-manrope">
                        Not received a code yet? Send again
                      </p>
                    </motion.div>
                  ) : isCreatePassword ? (
                    <motion.div
                      key="createpassword"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.3 }}
                      className="flex flex-col gap-6"
                    >
                      {/* Password Fields Container */}
                      <div className="flex flex-col gap-4">
                        {/* New Password Field */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                            New password
                          </label>
                          <div className="relative h-[45px] bg-[#FBFCFF] border border-[#FBFCFF] rounded-[10px] flex items-center px-3.5 gap-3">
                            <Lock className="w-5 h-5 text-[#272727]" />
                            <input
                              type={showPassword ? "text" : "password"}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope placeholder:text-[#272727] placeholder:opacity-50"
                              placeholder="Input your password"
                            />
                            <button
                              onClick={() => setShowPassword(!showPassword)}
                              className="w-5 h-5 text-[#272727] hover:text-[#4D69B1] transition-colors duration-200"
                            >
                              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                            </button>
                          </div>
                        </div>

                        {/* Confirm New Password Field */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                            Confirm new password
                          </label>
                          <div className="relative h-[45px] bg-[#FBFCFF] border border-[#FBFCFF] rounded-[10px] flex items-center px-3.5 gap-3">
                            <Lock className="w-5 h-5 text-[#272727]" />
                            <input
                              type={showPassword ? "text" : "password"}
                              value={confirmNewPassword}
                              onChange={(e) => setConfirmNewPassword(e.target.value)}
                              className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope placeholder:text-[#272727] placeholder:opacity-50"
                              placeholder="Input your password"
                            />
                            <button
                              onClick={() => setShowPassword(!showPassword)}
                              className="w-5 h-5 text-[#272727] hover:text-[#4D69B1] transition-colors duration-200"
                            >
                              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Confirm Create Button */}
                      <button 
                        onClick={handleCreatePasswordSuccess}
                        className="w-full h-[45px] bg-[#4D69B1] rounded-[10px] flex items-center justify-center transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl hover:shadow-[#4D69B1]/25 relative overflow-hidden group">
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                        <span className="relative z-10 text-sm font-medium text-white leading-[150%] tracking-[-0.01em] font-manrope">
<<<<<<< HEAD
                          {initialMode === 'change-password' ? 'Update Password' : 'Confirm create'}
=======
                          Confirm create
>>>>>>> cbd5ae1 (frontend updated)
                        </span>
                      </button>
                    </motion.div>
                  ) : isForgotPassword ? (
                  <motion.div
                    key="forgotpassword"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.3 }}
                    className="flex flex-col gap-4"
                  >
                    {/* Email Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Email address
                      </label>
                      <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <Mail className="w-5 h-5 text-[#272727]" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                          placeholder="Enter your email"
                        />
                        <CheckCircle className="w-5 h-5 text-[#00DC51]" />
                      </div>
                    </div>

                    {/* Continue Button */}
                      <button 
                        onClick={() => setIsVerificationCode(true)}
                        className="w-full h-[45px] bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] hover:from-[#3A5A9A] hover:to-[#2E4A7A] rounded-[10px] flex items-center justify-center transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl hover:shadow-[#4D69B1]/25 relative overflow-hidden group">
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                        <span className="relative z-10 text-sm font-medium text-white leading-[150%] tracking-[-0.01em] font-manrope">
                        Continue
                      </span>
                    </button>
                  </motion.div>
                ) : isSignUp ? (
                  <motion.div
                    key="signup"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.3 }}
                    className="flex flex-col gap-4"
                  >
<<<<<<< HEAD
                    {/* Username Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Username
=======
                    {/* Full Name Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Full name
>>>>>>> cbd5ae1 (frontend updated)
                      </label>
                      <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <User className="w-5 h-5 text-[#272727]" />
                        <input
                          type="text"
<<<<<<< HEAD
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                          placeholder="Enter your username"
=======
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                          placeholder="Enter your full name"
>>>>>>> cbd5ae1 (frontend updated)
                        />
                      </div>
                    </div>

                    {/* Email Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Email address
                      </label>
                      <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <Mail className="w-5 h-5 text-[#272727]" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                          placeholder="Enter your email"
                        />
                      </div>
                    </div>

                    {/* Password Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Password
                      </label>
                        <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <Lock className="w-5 h-5 text-[#272727]" />
                        <input
                            type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                            className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                            placeholder="Enter your password"
                        />
                        <button
                          onClick={() => setShowPassword(!showPassword)}
                            className="w-5 h-5 text-[#272727] hover:text-[#4D69B1] transition-colors duration-200"
                          >
                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm Password Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Confirm password
                      </label>
                        <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <Lock className="w-5 h-5 text-[#272727]" />
                        <input
                            type={showPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                            className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                          placeholder="Confirm your password"
                        />
                        <button
                          onClick={() => setShowPassword(!showPassword)}
                            className="w-5 h-5 text-[#272727] hover:text-[#4D69B1] transition-colors duration-200"
                          >
                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

<<<<<<< HEAD
                    {/* Error/Success Messages */}
                    {error && (
                      <div className="text-sm text-red-600 text-center bg-red-50 py-2 px-3 rounded-lg">
                        {error}
                      </div>
                    )}
                    {success && (
                      <div className="text-sm text-green-600 text-center bg-green-50 py-2 px-3 rounded-lg">
                        {success}
                      </div>
                    )}

                    {/* Continue Button */}
                      <button 
                        onClick={handleSignup}
                        disabled={loading}
                        className="w-full h-[45px] bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] hover:from-[#3A5A9A] hover:to-[#2E4A7A] rounded-[10px] flex items-center justify-center transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl hover:shadow-[#4D69B1]/25 relative overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed">
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                        <span className="relative z-10 text-sm font-medium text-white leading-[150%] tracking-[-0.01em] font-manrope">
                        {loading ? 'Creating account...' : 'Continue'}
=======
                    {/* Continue Button */}
                      <button 
                        onClick={handleSignup}
                        className="w-full h-[45px] bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] hover:from-[#3A5A9A] hover:to-[#2E4A7A] rounded-[10px] flex items-center justify-center transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl hover:shadow-[#4D69B1]/25 relative overflow-hidden group">
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                        <span className="relative z-10 text-sm font-medium text-white leading-[150%] tracking-[-0.01em] font-manrope">
                        Continue
>>>>>>> cbd5ae1 (frontend updated)
                      </span>
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="signin"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.3 }}
                    className="flex flex-col gap-2"
                  >
<<<<<<< HEAD
                    {/* Username Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Username
                      </label>
                      <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <User className="w-5 h-5 text-[#272727]" />
                        <input
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                          placeholder="Enter your username"
=======
                    {/* Email Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Email address
                      </label>
                      <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <Mail className="w-5 h-5 text-[#272727]" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                          placeholder="Enter your email"
>>>>>>> cbd5ae1 (frontend updated)
                        />
                      </div>
                    </div>

                    {/* Password Field */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                        Password
                      </label>
                        <div className="relative h-[45px] bg-[#FBFCFF] border border-[#EDEDED] rounded-[10px] flex items-center px-3.5 gap-3">
                        <Lock className="w-5 h-5 text-[#272727]" />
                        <input
                            type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                            className="flex-1 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] bg-transparent outline-none font-manrope"
                            placeholder="Enter your password"
                        />
                        <button
                          onClick={() => setShowPassword(!showPassword)}
                            className="w-5 h-5 text-[#272727] hover:text-[#4D69B1] transition-colors duration-200"
                          >
                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

<<<<<<< HEAD
                      {/* Error/Success Messages */}
                      {error && (
                        <div className="text-sm text-red-600 text-center bg-red-50 py-2 px-3 rounded-lg">
                          {error}
                        </div>
                      )}
                      {success && (
                        <div className="text-sm text-green-600 text-center bg-green-50 py-2 px-3 rounded-lg">
                          {success}
                        </div>
                      )}

=======
>>>>>>> cbd5ae1 (frontend updated)
                      {/* Login Button and Forget Password Link */}
                      <div className="flex items-center justify-between">
                      <button 
                        onClick={() => setIsForgotPassword(true)}
                          className="text-sm font-medium text-[#000000] leading-[150%] tracking-[-0.01em] font-manrope hover:text-[#4D69B1] transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 px-2 py-1 rounded-md hover:bg-[#4D69B1]/10"
                      >
                        Forget password?
                      </button>
                        <button 
                          onClick={handleLogin}
<<<<<<< HEAD
                          disabled={loading}
                          className="w-[188px] h-[45px] bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] hover:from-[#3A5A9A] hover:to-[#2E4A7A] rounded-[10px] flex items-center justify-center transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl hover:shadow-[#4D69B1]/25 relative overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed">
                          <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                          <span className="relative z-10 text-sm font-medium text-white leading-[150%] tracking-[-0.01em] font-manrope">
                          {loading ? 'Logging in...' : 'Login'}
=======
                          className="w-[188px] h-[45px] bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] hover:from-[#3A5A9A] hover:to-[#2E4A7A] rounded-[10px] flex items-center justify-center transition-all duration-300 ease-out transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl hover:shadow-[#4D69B1]/25 relative overflow-hidden group">
                          <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                          <span className="relative z-10 text-sm font-medium text-white leading-[150%] tracking-[-0.01em] font-manrope">
                          Login
>>>>>>> cbd5ae1 (frontend updated)
                        </span>
                      </button>
                    </div>

                    {/* Separator */}
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-[1px] bg-[#EDEDED] opacity-60"></div>
                        <span className="text-sm font-medium text-[#000000] leading-[150%] tracking-[-0.01em] font-manrope">or</span>
                        <div className="flex-1 h-[1px] bg-[#EDEDED] opacity-60"></div>
                    </div>

                    {/* Social Login Buttons */}
                      <div className="flex flex-col gap-3">
                      {/* Google */}
                        <button className="h-[45px] bg-[#FBFCFF] rounded-[10px] flex items-center justify-center gap-2 px-3.5 transition-all duration-300 ease-out hover:bg-white hover:shadow-lg hover:shadow-gray-500/20 transform hover:scale-105 active:scale-95 border border-transparent hover:border-gray-200 relative overflow-hidden group">
                        <div className="w-[18px] h-[18px] flex items-center justify-center">
                          <svg width="18" height="18" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                          </svg>
                        </div>
                          <span className="relative z-10 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                          Sign in with Google
                        </span>
                      </button>

                      {/* Facebook */}
                        <button className="h-[45px] bg-[#FBFCFF] rounded-[10px] flex items-center justify-center gap-2 px-3.5 transition-all duration-300 ease-out hover:bg-white hover:shadow-lg hover:shadow-gray-500/20 transform hover:scale-105 active:scale-95 border border-transparent hover:border-gray-200 relative overflow-hidden group">
                        <div className="w-[18px] h-[18px] flex items-center justify-center">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="#1977F3">
                            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                          </svg>
                        </div>
                          <span className="relative z-10 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                          Sign in with Facebook
                        </span>
                      </button>

                      {/* LinkedIn */}
                        <button className="h-[45px] bg-[#FBFCFF] rounded-[10px] flex items-center justify-center gap-2 px-3.5 transition-all duration-300 ease-out hover:bg-white hover:shadow-lg hover:shadow-gray-500/20 transform hover:scale-105 active:scale-95 border border-transparent hover:border-gray-200 relative overflow-hidden group">
                        <div className="w-[18px] h-[18px] flex items-center justify-center">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="#0077B5">
                            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                          </svg>
                        </div>
                          <span className="relative z-10 text-sm font-medium text-[#272727] leading-[150%] tracking-[-0.01em] font-manrope">
                          Sign in with Linkedin
                        </span>
                      </button>
                    </div>

                    {/* Protected by reCAPTCHA - Sign In Only */}
                    <div className="flex justify-center mt-4">
                      <p className="text-sm font-medium text-[#272727] leading-[150%] text-center font-manrope whitespace-nowrap">
                        Protected by reCAPTCHA and subject to the{' '}
                        <a href="#" className="text-blue-600 hover:text-blue-800 underline">Google Privacy Policy</a>
                        {' '}and{' '}
                        <a href="#" className="text-blue-600 hover:text-blue-800 underline">Terms of Service</a>.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="w-[624.5px] mx-auto mt-auto pb-8">
          <p className="text-sm font-medium text-[#272727] leading-[150%] text-center font-manrope">
            Protected by reCAPTCHA and subject to the{' '}
            <a href="#" className="text-blue-600 hover:text-blue-800 underline">Google Privacy Policy</a>
            {' '}and{' '}
            <a href="#" className="text-blue-600 hover:text-blue-800 underline">Terms of Service</a>.
          </p>
        </div>
      </div>

      {/* Right Side - Decorative Background */}
      <div className="w-1/2 relative overflow-hidden" style={{ background: '#FBFCFF' }}>
        <div className="absolute inset-0 p-8 flex items-center justify-center">
          {/* Background Ellipses */}
          <div className="absolute w-[381.83px] h-[409.51px] left-[-193px] top-[666px] bg-[#4D69B1] opacity-15 blur-[97.4768px] transform matrix-[0.92,0.4,-0.4,0.91,0,0]"></div>
          <div className="absolute w-[381.83px] h-[409.51px] left-[421px] top-[-87px] bg-[#C3C3C3] opacity-30 blur-[119.004px] transform matrix-[0.92,0.4,-0.4,0.91,0,0]"></div>

          {/* Animated Falling Lines */}
          {Array.from({ length: 15 }, (_, index) => {
            const colors = ['#4D69B1', '#00DC51', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD']
            const color = colors[index % colors.length]
            const leftPosition = Math.random() * 100
            const animationDelay = Math.random() * 5
            const animationDuration = 8 + Math.random() * 4
            
            return (
              <motion.div
                key={index}
                className="absolute w-[4px] rounded-full opacity-60"
                style={{
                  left: `${leftPosition}%`,
                  height: '60px',
                  backgroundColor: color,
                  zIndex: 1
                }}
                initial={{ y: -100, opacity: 0 }}
                animate={{ 
                  y: 800, 
                  opacity: [0, 0.6, 0.6, 0] 
                }}
                transition={{
                  duration: animationDuration,
                  delay: animationDelay,
                  repeat: Infinity,
                  ease: "linear"
                }}
              />
            )
          })}

          {/* Animated Text */}
          <div className="relative w-full h-full flex items-center justify-center" style={{ zIndex: 9 }}>
            <div className="text-center">
              <AnimatePresence mode="wait">
                {isVisible && (
                  <motion.div
                    key={currentTextIndex}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.5, ease: "easeInOut" }}
                  >
                    <h1 className="text-4xl md:text-6xl font-bold text-[#4D69B1] font-manrope mb-2">
                      {animatedTexts[currentTextIndex].main}
                    </h1>
                    <p className="text-lg md:text-xl text-[#4D69B1] opacity-70 font-manrope">
                      {animatedTexts[currentTextIndex].sub}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Custom Logo Component
const Logo: React.FC = () => {
  return (
    <div className="relative w-[141px] h-[29.97px]">
      <div className="absolute inset-0 flex items-center">
        <div className="flex items-center gap-1">
          <div className="w-8 h-8 bg-[#4D69B1] rounded-full flex items-center justify-center">
            <span className="text-white font-bold text-sm">E</span>
          </div>
          <div className="text-[#272727] font-bold text-lg font-manrope">EasyLearnAI</div>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
