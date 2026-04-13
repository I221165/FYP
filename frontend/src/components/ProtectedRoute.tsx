import React from 'react'
import { useAuth } from '../contexts/AuthContext'

interface Props {
  children: React.ReactNode
}

const ProtectedRoute: React.FC<Props> = ({ children }) => {
  const { isAuthenticated, loading, showLoginModal } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-book-parchment">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!isAuthenticated) {
    showLoginModal()
    return (
      <div className="min-h-screen flex items-center justify-center bg-book-parchment">
        <div className="text-center">
          <h2 className="text-2xl font-bold font-manrope text-gray-800 mb-2">Sign in required</h2>
          <p className="text-gray-500">Please sign in to access this feature.</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

export default ProtectedRoute
