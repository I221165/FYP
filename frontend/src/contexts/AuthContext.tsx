import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI } from '../services/api'

interface AuthContextType {
  isAuthenticated: boolean
  username: string
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<string>
  logout: () => Promise<void>
  showLoginModal: () => void
  hideLoginModal: () => void
  loginModalOpen: boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(true)
  const [loginModalOpen, setLoginModalOpen] = useState(false)

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('token')
      const stored = localStorage.getItem('username')
      if (token && stored) {
        try {
          await authAPI.verifyToken()
          setUsername(stored)
          setIsAuthenticated(true)
        } catch {
          localStorage.removeItem('token')
          localStorage.removeItem('username')
        }
      }
      setLoading(false)
    }
    checkAuth()
  }, [])

  const login = useCallback(async (user: string, password: string) => {
    const res = await authAPI.login(user.trim(), password)
    localStorage.setItem('token', res.token)
    localStorage.setItem('username', res.username)
    setUsername(res.username)
    setIsAuthenticated(true)
    setLoginModalOpen(false)
  }, [])

  const register = useCallback(async (user: string, email: string, password: string) => {
    const res = await authAPI.register(user.trim(), email.trim(), password)
    return res.message || 'Registration successful! You can now login.'
  }, [])

  const logout = useCallback(async () => {
    try { await authAPI.logout() } catch { /* ignore */ }
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    localStorage.removeItem('tutorialCompleted')
    setUsername('')
    setIsAuthenticated(false)
  }, [])

  const showLoginModal = useCallback(() => setLoginModalOpen(true), [])
  const hideLoginModal = useCallback(() => setLoginModalOpen(false), [])

  return (
    <AuthContext.Provider value={{
      isAuthenticated, username, loading,
      login, register, logout,
      showLoginModal, hideLoginModal, loginModalOpen,
    }}>
      {children}
    </AuthContext.Provider>
  )
}
