import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

interface NavItem {
  label: string
  icon: string
  path: string
  requiresAuth?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Home', icon: 'home', path: '/' },
  { label: 'Chat AI', icon: 'auto_awesome', path: '/chat' },
  { label: 'Quiz Studio', icon: 'quiz', path: '/quiz', requiresAuth: true },
  { label: 'Analytics', icon: 'insights', path: '/progress', requiresAuth: true },
]

const SideNav: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, username, showLoginModal, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const handleNav = (item: NavItem) => {
    if (item.path === '#') return
    if (item.requiresAuth && !isAuthenticated) {
      showLoginModal()
      return
    }
    navigate(item.path)
  }

  const SidebarContent = (
    <>
      {/* Subtle paper texture */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.08]"
        style={{
          backgroundImage: 'radial-gradient(#b8a88a 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />

      {/* Logo */}
      <div className="relative mb-8 px-4 pt-2">
        <h1 className="text-xl font-bold text-book-leather-dark font-manrope cursor-pointer
          flex items-center gap-2" onClick={() => navigate('/')}>
          <span className="w-7 h-7 rounded-full bg-book-leather/10 border border-book-gold/40
            flex items-center justify-center text-book-gold text-sm font-bold">E</span>
          EasyLearnAI
        </h1>
        <p className="text-[10px] uppercase tracking-widest text-book-leather-light/60 font-sans ml-9">
          Study Companion
        </p>
      </div>

      {/* Nav Items */}
      <nav className="relative flex-1 flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const isActive = item.path !== '#' && location.pathname === item.path
          return (
            <button
              key={item.label}
              onClick={() => handleNav(item)}
              className={`flex items-center gap-3 px-4 py-3 text-left transition-all rounded-r-full group relative
                ${isActive
                  ? 'text-book-leather-dark font-bold'
                  : 'text-book-leather-light hover:text-book-leather-dark'
                }
                ${item.path === '#' ? 'opacity-40 cursor-not-allowed' : ''}
              `}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-r-full"
                  style={{
                    background: 'linear-gradient(90deg, rgba(196,163,90,0.15), rgba(196,163,90,0.05))',
                    boxShadow: 'inset 0 0 0 1px rgba(196,163,90,0.2)',
                  }}
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <span className={`material-symbols-outlined text-[20px] relative z-10
                ${isActive ? 'text-book-gold' : ''}`}>{item.icon}</span>
              <span className="font-medium text-sm relative z-10">{item.label}</span>
              {item.requiresAuth && !isAuthenticated && (
                <span className="material-symbols-outlined text-[14px] ml-auto opacity-40 relative z-10">lock</span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Decorative divider */}
      <div className="relative mx-4 pr-8 mb-4">
        <div className="h-px bg-gradient-to-r from-book-gold/30 via-book-gold/15 to-transparent" />
      </div>

      {/* Bottom section */}
      <div className="relative px-4 pr-8 space-y-4 pb-3">
        {isAuthenticated ? (
          <>
            <div className="flex items-center gap-3 px-2">
              <div className="w-8 h-8 rounded-full bg-book-leather/10 border border-book-gold/30
                flex items-center justify-center text-book-leather-dark font-bold text-sm">
                {username.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-book-leather-dark truncate">{username}</p>
              </div>
            </div>
            <button
              onClick={async () => { await logout(); navigate('/') }}
              className="w-full text-sm text-book-leather-light/70 hover:text-red-600 py-2
                transition-colors text-left px-2"
            >
              Sign out
            </button>
          </>
        ) : (
          <motion.button
            onClick={showLoginModal}
            className="w-full py-3 px-6 rounded-xl font-bold text-sm
              bg-gradient-to-br from-book-leather via-book-leather-dark to-book-spine
              text-book-gold border border-book-gold/20
              shadow-lg transition-all"
            whileHover={{ scale: 1.02, boxShadow: '0 4px 20px rgba(92,58,30,0.3)' }}
            whileTap={{ scale: 0.97 }}
          >
            Sign In
          </motion.button>
        )}
      </div>
    </>
  )

  return (
    <>
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 px-3 border-b border-book-parchment-dark/35
        flex items-center justify-between backdrop-blur-md"
        style={{ background: 'linear-gradient(180deg, rgba(245,240,232,0.96) 0%, rgba(237,229,216,0.93) 100%)' }}
      >
        <button
          onClick={() => setMobileOpen(true)}
          className="w-10 h-10 rounded-lg border border-book-gold/30 text-book-leather-dark
            bg-white/50 flex items-center justify-center"
          aria-label="Open navigation"
        >
          <Menu size={18} />
        </button>
        <button
          onClick={() => navigate('/')}
          className="text-sm font-bold text-book-leather-dark font-manrope"
        >
          EasyLearnAI
        </button>
        <span className="w-10 h-10" />
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="lg:hidden fixed inset-0 z-40 bg-black/35"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="lg:hidden h-screen w-[82vw] max-w-[300px] fixed left-0 top-0 flex flex-col py-6 pl-3 pr-0 z-50
                border-r border-book-parchment-dark/50"
              style={{ background: 'linear-gradient(180deg, #F5F0E8 0%, #EDE5D8 50%, #E8DFD0 100%)' }}
              initial={{ x: -340 }}
              animate={{ x: 0 }}
              exit={{ x: -340 }}
              transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            >
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute top-3 right-3 w-9 h-9 rounded-lg border border-book-gold/30 bg-white/50
                  text-book-leather-dark flex items-center justify-center"
                aria-label="Close navigation"
              >
                <X size={16} />
              </button>
              {SidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <motion.aside
        className="hidden lg:flex h-screen w-64 fixed left-0 top-0 flex-col py-8 pl-4 pr-0 z-40
          border-r border-book-parchment-dark/50"
        style={{ background: 'linear-gradient(180deg, #F5F0E8 0%, #EDE5D8 50%, #E8DFD0 100%)' }}
        initial={{ x: -264 }}
        animate={{ x: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        {SidebarContent}
      </motion.aside>
    </>
  )
}

export default SideNav
