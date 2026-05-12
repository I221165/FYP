import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import LoginModal from './components/LoginModal'
import ProtectedRoute from './components/ProtectedRoute'
import SideNav from './components/SideNav'
import LandingPage from './pages/LandingPage'
import BookChatPage from './pages/BookChatPage'
import BookQuizPage from './pages/BookQuizPage'
import TrackProgressPage from './pages/TrackProgressPage'
import ProfilePage from './pages/ProfilePage'
import SettingsPage from './pages/SettingsPage'
import LoginPage from './pages/LoginPage'

function WithSideNav({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-[#f8f4ef]">
      <SideNav />
      <main className="pt-14 lg:pt-0 lg:ml-64 flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}

function AppRoutes() {
  const location = useLocation()
  const navigate = useNavigate()
  const isLanding = location.pathname === '/'
  const isLogin = location.pathname === '/login'
  const goBack = () => navigate(-1)

  if (isLanding || isLogin) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={
          <LoginPage onLoginSuccess={() => navigate('/')} onSignupSuccess={() => {}} />
        } />
      </Routes>
    )
  }

  return (
    <Routes>
      <Route path="/chat" element={<BookChatPage />} />
      <Route path="/quiz" element={
        <ProtectedRoute><BookQuizPage /></ProtectedRoute>
      } />
      <Route path="/progress" element={
        <ProtectedRoute>
          <WithSideNav><TrackProgressPage onBackToMain={goBack} /></WithSideNav>
        </ProtectedRoute>
      } />
      <Route path="/profile" element={
        <ProtectedRoute>
          <WithSideNav><ProfilePage onBackToMain={goBack} /></WithSideNav>
        </ProtectedRoute>
      } />
      <Route path="/settings" element={
        <ProtectedRoute>
          <WithSideNav><SettingsPage onBackToMain={goBack} onChangePassword={() => {}} /></WithSideNav>
        </ProtectedRoute>
      } />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LoginModal />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
