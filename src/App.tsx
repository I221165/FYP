import React, { useState } from 'react'
import LoginPage from './pages/LoginPage'
import MainPage from './pages/MainPage'
import ChatPage from './pages/ChatPage'
import ComposePage from './pages/ComposePage'
import TrackProgressPage from './pages/TrackProgressPage'

function App() {
  const [currentPage, setCurrentPage] = useState<'login' | 'main' | 'chat' | 'compose' | 'track'>('login')
  const [isTutorialMode, setIsTutorialMode] = useState(false)

  const handleLoginSuccess = () => {
    setCurrentPage('main')
  }

  const handleSignupSuccess = () => {
    setCurrentPage('main')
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
    // Always show tutorial for now (for testing)
    // const tutorialCompleted = localStorage.getItem('tutorialCompleted')
    // if (tutorialCompleted) {
    //   setCurrentPage('chat')
    // } else {
      console.log('Setting tutorial mode to true')
      setIsTutorialMode(true)
      setCurrentPage('chat')
    // }
  }

  const handleBackToMain = () => {
    setCurrentPage('main')
    setIsTutorialMode(false)
  }

  return (
    <div className="min-h-screen bg-white">
      {currentPage === 'login' ? (
        <LoginPage 
          onLoginSuccess={handleLoginSuccess}
          onSignupSuccess={handleSignupSuccess}
        />
      ) : currentPage === 'chat' ? (
        <ChatPage 
          onBackToMain={handleBackToMain} 
          isTutorialMode={isTutorialMode}
        />
      ) : currentPage === 'compose' ? (
        <ComposePage onBackToMain={handleBackToMain} />
      ) : currentPage === 'track' ? (
        <TrackProgressPage onBackToMain={handleBackToMain} />
      ) : (
        <MainPage 
          onStartChatting={handleStartChatting}
          onStartComposing={handleStartComposing}
          onTrackProgress={handleTrackProgress}
          onGetStarted={handleGetStarted}
        />
      )}
    </div>
  )
}

export default App