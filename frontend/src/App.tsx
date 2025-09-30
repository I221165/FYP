import React, { useState } from 'react'
import LoginPage from './pages/LoginPage'
import MainPage from './pages/MainPage'

function App() {
  const [currentPage, setCurrentPage] = useState<'login' | 'main'>('login')

  const handleLoginSuccess = () => {
    setCurrentPage('main')
  }

  const handleSignupSuccess = () => {
    setCurrentPage('main')
  }

  return (
    <div className="min-h-screen bg-white">
      {currentPage === 'login' ? (
        <LoginPage 
          onLoginSuccess={handleLoginSuccess}
          onSignupSuccess={handleSignupSuccess}
        />
      ) : (
        <MainPage />
      )}
    </div>
  )
}

export default App