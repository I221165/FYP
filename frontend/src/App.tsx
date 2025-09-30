<<<<<<< HEAD
import React, { useState, useEffect } from 'react'
import LoginPage from './pages/LoginPage'
import MainPage from './pages/MainPage'
import ChatPage from './pages/ChatPage'
import ComposePage from './pages/ComposePage'
import TrackProgressPage from './pages/TrackProgressPage'
import ProfilePage from './pages/ProfilePage'
import SettingsPage from './pages/SettingsPage'
import LearnMorePage from './pages/LearnMorePage'
import { authAPI } from './services/api'

function App() {
  const [currentPage, setCurrentPage] = useState<'login' | 'main' | 'chat' | 'compose' | 'track' | 'profile' | 'settings' | 'change-password' | 'learn-more'>('login')
  const [isTutorialMode, setIsTutorialMode] = useState(false)
  const [username, setUsername] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  // Check for existing authentication on app load
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('token')
      const storedUsername = localStorage.getItem('username')
      
      if (token && storedUsername) {
        try {
          // Verify token is still valid
          await authAPI.verifyToken()
          setUsername(storedUsername)
          setIsAuthenticated(true)
          setCurrentPage('main')
        } catch (error) {
          // Token is invalid, clear storage
          localStorage.removeItem('token')
          localStorage.removeItem('username')
          setIsAuthenticated(false)
          setCurrentPage('login')
        }
      }
    }
    
    checkAuth()
  }, [])

  const handleLoginSuccess = () => {
    const storedUsername = localStorage.getItem('username')
    if (storedUsername) {
      setUsername(storedUsername)
      setIsAuthenticated(true)
    }
=======
import React, { useState } from 'react'
import LoginPage from './pages/LoginPage'
import MainPage from './pages/MainPage'

function App() {
  const [currentPage, setCurrentPage] = useState<'login' | 'main'>('login')

  const handleLoginSuccess = () => {
>>>>>>> cbd5ae1 (frontend updated)
    setCurrentPage('main')
  }

  const handleSignupSuccess = () => {
<<<<<<< HEAD
    setCurrentPage('login')
  }

  const handleStartChatting = () => {
    setCurrentPage('chat')
  }

  const handleStartComposing = () => {
    setCurrentPage('compose')
  }

  const handleTrackProgress = () => {
    setCurrentPage('track')
  }

  const handleGetStarted = () => {
    console.log('Get Started button clicked!')
    // Check if tutorial was completed before
    const tutorialCompleted = localStorage.getItem('tutorialCompleted')
    if (tutorialCompleted) {
      setCurrentPage('chat')
      setIsTutorialMode(false)
    } else {
      console.log('Setting tutorial mode to true')
      setIsTutorialMode(true)
      setCurrentPage('chat')
    }
  }

  const handleStartJourney = () => {
    console.log('Start Your Journey button clicked!')
    // Always show tutorial regardless of completion status
    console.log('Always showing tutorial for Start Your Journey')
    // Clear tutorial completion to force tutorial display
    localStorage.removeItem('tutorialCompleted')
    setIsTutorialMode(true)
    setCurrentPage('chat')
  }

  const handleBackToMain = () => {
    setCurrentPage('main')
    setIsTutorialMode(false)
  }

  const handleProfile = () => {
    setCurrentPage('profile')
  }

  const handleSettings = () => {
    setCurrentPage('settings')
  }

  const handleChangePassword = () => {
    setCurrentPage('change-password')
  }

  const handleLogout = async () => {
    try {
      // Call backend logout endpoint
      await authAPI.logout()
    } catch (error) {
      console.error('Logout error:', error)
    }
    
    // Clear all stored data
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    localStorage.removeItem('tutorialCompleted')
    
    // Reset state
    setUsername('')
    setIsAuthenticated(false)
    setCurrentPage('login')
    setIsTutorialMode(false)
  }

  const handleLearnMore = () => {
    setCurrentPage('learn-more')
=======
    setCurrentPage('main')
>>>>>>> cbd5ae1 (frontend updated)
  }

  return (
    <div className="min-h-screen bg-white">
      {currentPage === 'login' ? (
        <LoginPage 
          onLoginSuccess={handleLoginSuccess}
          onSignupSuccess={handleSignupSuccess}
        />
<<<<<<< HEAD
      ) : currentPage === 'chat' ? (
        <ChatPage 
          onBackToMain={handleBackToMain} 
          isTutorialMode={isTutorialMode}
        />
      ) : currentPage === 'compose' ? (
        <ComposePage onBackToMain={handleBackToMain} />
      ) : currentPage === 'track' ? (
        <TrackProgressPage onBackToMain={handleBackToMain} />
      ) : currentPage === 'profile' ? (
        <ProfilePage onBackToMain={handleBackToMain} />
      ) : currentPage === 'settings' ? (
        <SettingsPage 
          onBackToMain={handleBackToMain} 
          onChangePassword={handleChangePassword}
        />
      ) : currentPage === 'change-password' ? (
        <LoginPage 
          onLoginSuccess={handleBackToMain}
          onSignupSuccess={handleSignupSuccess}
          initialMode="change-password"
        />
      ) : currentPage === 'learn-more' ? (
        <LearnMorePage onBackToMain={handleBackToMain} />
      ) : (
        <MainPage 
          onStartChatting={handleStartChatting}
          onStartComposing={handleStartComposing}
          onTrackProgress={handleTrackProgress}
          onGetStarted={handleGetStarted}
          onStartJourney={handleStartJourney}
          onLearnMore={handleLearnMore}
          onProfile={handleProfile}
          onSettings={handleSettings}
          onLogout={handleLogout}
        />
=======
      ) : (
        <MainPage />
>>>>>>> cbd5ae1 (frontend updated)
      )}
    </div>
  )
}

export default App