import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Mail, Lock, Eye, EyeOff, User } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

const LoginModal: React.FC = () => {
  const { loginModalOpen, hideLoginModal, login, register } = useAuth()
  const [isSignUp, setIsSignUp] = useState(false)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const reset = () => {
    setUsername(''); setEmail(''); setPassword(''); setConfirmPassword('')
    setError(''); setSuccess(''); setLoading(false); setIsSignUp(false)
  }

  const handleClose = () => { reset(); hideLoginModal() }

  const handleLogin = async () => {
    setError(''); setSuccess('')
    if (!username.trim() || !password.trim()) { setError('Username and password are required'); return }
    setLoading(true)
    try {
      await login(username, password)
      reset()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Login failed.')
    } finally { setLoading(false) }
  }

  const handleSignup = async () => {
    setError(''); setSuccess('')
    if (!email.trim() || !username.trim() || !password.trim()) { setError('All fields required'); return }
    if (password !== confirmPassword) { setError('Passwords do not match'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return }
    setLoading(true)
    try {
      const msg = await register(username, email, password)
      setSuccess(msg)
      setTimeout(() => { setIsSignUp(false); setSuccess('') }, 2000)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Registration failed.')
    } finally { setLoading(false) }
  }

  return (
    <AnimatePresence>
      {loginModalOpen && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />
          <motion.div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 mx-4"
            initial={{ scale: 0.9, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 30 }}
          >
            <button onClick={handleClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
              <X size={20} />
            </button>

            <div className="text-center mb-6">
              <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-white font-bold">E</span>
              </div>
              <h2 className="text-xl font-bold font-manrope text-gray-900">
                {isSignUp ? 'Create your account' : 'Sign in to continue'}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {isSignUp ? 'Join EasyLearnAI' : 'Access all features'}
              </p>
            </div>

            {/* Toggle */}
            <div className="flex bg-gray-100 rounded-lg p-1 mb-5">
              <button onClick={() => setIsSignUp(false)}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${!isSignUp ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>
                Sign in
              </button>
              <button onClick={() => setIsSignUp(true)}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${isSignUp ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>
                Sign up
              </button>
            </div>

            <div className="space-y-3">
              {isSignUp && (
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              )}
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="text" placeholder="Username" value={username} onChange={e => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type={showPassword ? 'text' : 'password'} placeholder="Password" value={password} onChange={e => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                <button onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {isSignUp && (
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input type={showPassword ? 'text' : 'password'} placeholder="Confirm password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              )}
            </div>

            {error && <div className="mt-3 text-sm text-red-600 bg-red-50 p-2 rounded-lg text-center">{error}</div>}
            {success && <div className="mt-3 text-sm text-green-600 bg-green-50 p-2 rounded-lg text-center">{success}</div>}

            <button
              onClick={isSignUp ? handleSignup : handleLogin}
              disabled={loading}
              className="w-full mt-5 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-lg font-semibold text-sm transition-all disabled:opacity-50"
            >
              {loading ? (isSignUp ? 'Creating...' : 'Signing in...') : (isSignUp ? 'Create Account' : 'Sign In')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default LoginModal
