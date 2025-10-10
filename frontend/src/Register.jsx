import { useState } from 'react'
import axios from 'axios'

const API_BASE = 'http://localhost:5050'

export default function Register({ onSwitchToLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleRegister = async (e) => {
    e.preventDefault()
    
    if (!email.trim() || !username.trim() || !password.trim()) {
      setError('Email, username, and password are required')
      return
    }
    
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    
    if (password.length < 6) {
      setError('Password must be at least 6 characters long')
      return
    }
    
    setLoading(true)
    setError('')
    setSuccess('')
    
    try {
      const response = await axios.post(`${API_BASE}/register`, {
        email: email.trim(),
        username: username.trim(),
        password: password
      })
      
      setSuccess(response.data.message)
      setEmail('')
      setUsername('')
      setPassword('')
      setConfirmPassword('')
      
      // Auto-switch to login after 2 seconds
      setTimeout(() => {
        onSwitchToLogin()
      }, 2000)
      
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#fff', display: 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', top: 20, left: 20, cursor: 'pointer', fontSize: '2rem', color: '#4f46e5' }} onClick={onSwitchToLogin} title="Back to Login">
        &#8592;
      </div>
      <div style={{ width: '100%', textAlign: 'center', marginTop: '32px' }}>
        <h2 style={{ fontWeight: 'bold', fontSize: '2rem', margin: 0, textAlign: 'center' }}>
          Create your account
        </h2>
        <div style={{ marginTop: '2em' }}>
          <form onSubmit={handleRegister}>
            <div>
              <div style={{ marginBottom: '16px' }}>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ padding: '10px', width: '220px', fontSize: '1rem', borderRadius: '4px', border: '1px solid #ccc' }}
                />
              </div>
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
              <div style={{ marginBottom: '16px' }}>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ padding: '10px', width: '220px', fontSize: '1rem', borderRadius: '4px', border: '1px solid #ccc' }}
                />
              </div>
            </div>

            {error && (
              <div style={{ color: 'red', fontSize: '0.9rem', textAlign: 'center' }}>
                {error}
              </div>
            )}
            {success && (
              <div style={{ color: 'green', fontSize: '0.9rem', textAlign: 'center' }}>
                {success}
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={loading}
                className="glow-btn"
                style={{ padding: '8px 16px', fontWeight: 'bold', background: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '8px' }}
              >
                {loading ? 'Creating account...' : 'Create account'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
} 