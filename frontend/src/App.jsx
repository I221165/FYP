// src/App.jsx
import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Login from './Login'
import Register from './Register'
import PDFChatbot from './PDFChatbot'
import './App.css'

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(true)

useEffect(() => {
    // Check if user is authenticated on app load
    const token = localStorage.getItem('token')
    const storedUsername = localStorage.getItem('username')
    
    console.log('App.jsx useEffect - Token:', token ? 'exists' : 'missing')
    console.log('App.jsx useEffect - Username:', storedUsername)
    
    if (token && storedUsername) {
      // Verify token with backend
      verifyToken(token)
    } else {
      setLoading(false)
    }
  }, [])

  const verifyToken = async (token) => {
    try {
      console.log('Verifying token with backend...')
      const response = await fetch('http://localhost:5050/verify-token', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })

      console.log('Token verification response status:', response.status)

      if (response.ok) {
        const data = await response.json()
        console.log('Token verification successful:', data)
        setIsAuthenticated(true)
        setUsername(data.username)
      } else {
        console.log('Token verification failed, clearing localStorage')
        // Token is invalid, clear localStorage
        localStorage.removeItem('token')
        localStorage.removeItem('username')
        setIsAuthenticated(false)
        setUsername('')
      }
    } catch (error) {
      console.error('Token verification failed:', error)
      localStorage.removeItem('token')
      localStorage.removeItem('username')
      setIsAuthenticated(false)
      setUsername('')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    setIsAuthenticated(false)
    setUsername('')
  }

  console.log('App.jsx render - isAuthenticated:', isAuthenticated, 'loading:', loading, 'username:', username)

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route 
            path="/login" 
            element={
              isAuthenticated ? 
                <Navigate to="/" replace /> : 
                <Login />
            } 
          />
          <Route 
            path="/register" 
            element={
              isAuthenticated ? 
                <Navigate to="/" replace /> : 
                <Register />
            } 
          />

          <Route 
            path="/" 
            element={
              isAuthenticated ? 
                <PDFChatbot username={username} onLogout={handleLogout} /> : 
                <Navigate to="/login" replace />
            } 
          />
        </Routes>
      </div>
    </Router>
)
}

export default App
