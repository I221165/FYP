import { useState } from 'react'
import axios from 'axios'

const API_BASE = 'http://localhost:5050'

export default function Login({ onSwitchToRegister, onLoginSuccess }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    
    if (!username.trim() || !password.trim()) {
      setError('Username and password are required')
      return
    }
    
    setLoading(true)
    setError('')
    
    try {
      const response = await axios.post(`${API_BASE}/login`, {
        username: username.trim(),
        password: password
      })
      
      // Store token and user info in localStorage
      localStorage.setItem('token', response.data.token)
      localStorage.setItem('username', response.data.username)
      
      // Call the success callback to switch to main app
      onLoginSuccess(response.data.username, response.data.token)
      
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div style={{ width: '100%', textAlign: 'center', position: 'absolute', top: 0, left: 0 }}>
        <p style={{ fontWeight: 'bold', fontSize: '2rem', margin: 0 }}>Welcome back to PDF Parser Chatbot</p>
        <h2 style={{ marginTop: '2em', textAlign: 'center', fontSize: '1.75rem', fontWeight: 'bold', color: '#222' }}>
          Sign in to your account
        </h2>
        <div style={{ marginTop: '2em' }}>
          <form onSubmit={handleLogin}>
            <div>
              <div style={{ marginBottom: '16px' }}>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  style={{ padding: '10px', width: '220px', fontSize: '1rem', borderRadius: '4px', border: '1px solid #ccc' }}
                />
              </div>
              <div style={{ marginBottom: '16px' }}>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ padding: '10px', width: '220px', fontSize: '1rem', borderRadius: '4px', border: '1px solid #ccc' }}
                />
              </div>
            </div>

            {error && (
              <div style={{ color: 'red', fontSize: '0.9rem', textAlign: 'center' }}>
                {error}
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={loading}
                className="glow-btn"
                style={{ padding: '8px 16px', fontWeight: 'bold', background: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '8px' }}
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </div>

            <div style={{ textAlign: 'center', marginTop: '12px' }}>
              <button
                type="button"
                onClick={onSwitchToRegister}
                className="glow-link"
                style={{ color: '#4f46e5', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem' }}
              >
                Don't have an account? Sign up
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
} 