import React, { useMemo, useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Languages, BookOpen, Mic } from 'lucide-react'
import EasyLearnBook from '../components/book/EasyLearnBook'
import { useAuth } from '../contexts/AuthContext'

const DustParticle: React.FC<{ delay: number; left: number; dur: number }> = ({ delay, left, dur }) => (
  <motion.div
    className="absolute w-1 h-1 rounded-full bg-book-gold/30"
    style={{ left: `${left}%`, top: '-2%' }}
    animate={{ y: ['0vh', '105vh'], opacity: [0, 0.4, 0.4, 0] }}
    transition={{ duration: dur, delay, repeat: Infinity, ease: 'linear' }}
  />
)

const FLIP_PAGES = 5

const FEATURES = [
  {
    icon: Search,
    title: 'AI-Powered Understanding',
    description: 'Get precise answers from your uploaded notes or the shared knowledge base.',
  },
  {
    icon: Languages,
    title: 'Multilingual Support',
    description: 'Ask and receive answers in Urdu or English without breaking your flow.',
  },
  {
    icon: BookOpen,
    title: 'Instant Quiz Generation',
    description: 'Turn learning material into quizzes in seconds with a guided study flow.',
  },
  {
    icon: Mic,
    title: 'Voice Interaction',
    description: 'Speak questions and listen to answers for a more natural study experience.',
  },
]

const STATS = [
  { number: '5K+', label: 'Students Benefited' },
  { number: '20K+', label: 'Questions Answered' },
  { number: '98%', label: 'Accuracy Rate' },
  { number: '98%', label: 'Satisfaction' },
]

const ANIMATED_TEXTS = [
  { main: 'AI-Powered Learning', sub: 'Revolutionize your education experience' },
  { main: 'Smart Tutoring', sub: 'Personalized learning at your pace' },
  { main: 'Interactive Chat', sub: 'Ask questions, get instant answers' },
  { main: 'Content Creation', sub: 'Generate educational materials effortlessly' },
] as const

const LandingPage: React.FC = () => {
  const navigate = useNavigate()
  const { isAuthenticated, showLoginModal } = useAuth()
  const [transition, setTransition] = useState<'idle' | 'flipping' | 'tearing'>('idle')
  const [pendingTutorialStart, setPendingTutorialStart] = useState(false)
  const [currentTextIndex, setCurrentTextIndex] = useState(0)
  const [taglineVisible, setTaglineVisible] = useState(true)

  const handleOpen = useCallback((mode: 'chat' | 'quiz') => {
    if (mode === 'quiz' && !isAuthenticated) { showLoginModal(); return }
    setTransition(mode === 'chat' ? 'flipping' : 'tearing')
    const delay = mode === 'chat' ? FLIP_PAGES * 320 + 600 : 1400
    setTimeout(() => navigate(`/${mode}`), delay)
  }, [isAuthenticated, navigate, showLoginModal])

  const particles = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({
      id: i, delay: Math.random() * 10, left: Math.random() * 100, dur: 10 + Math.random() * 8,
    })), [],
  )

  useEffect(() => {
    if (isAuthenticated && pendingTutorialStart) {
      setPendingTutorialStart(false)
      navigate('/chat?tutorial=1&force=1')
    }
  }, [isAuthenticated, pendingTutorialStart, navigate])

  useEffect(() => {
    const interval = setInterval(() => {
      setTaglineVisible(false)
      setTimeout(() => {
        setCurrentTextIndex((prev) => (prev + 1) % ANIMATED_TEXTS.length)
        setTaglineVisible(true)
      }, 300)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  const handleGetStarted = () => {
    if (isAuthenticated) {
      navigate('/chat?tutorial=1&force=1')
      return
    }
    setPendingTutorialStart(true)
    showLoginModal()
  }

  return (
    <div className="min-h-screen relative overflow-x-hidden
      bg-gradient-to-br from-[#f6efe6] via-[#efe6d7] to-[#e7dac7]">

      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2
        w-[600px] h-[600px] bg-amber-200/30 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px]
        bg-amber-300/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(#9c7d54 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }} />

      {particles.map(p => <DustParticle key={p.id} delay={p.delay} left={p.left} dur={p.dur} />)}

      <section className="relative z-10 min-h-screen flex items-center">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 lg:gap-12 items-center">
            <div className="order-2 lg:order-1">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-book-gold/30 bg-white/55 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-book-leather shadow-sm backdrop-blur-sm">
                  EasyLearnAI
                </div>
                <h1 className="mt-6 text-4xl md:text-6xl font-extrabold font-manrope text-book-leather-dark leading-tight">
                  Welcome to EasyLearnAI
                </h1>
                <p className="mt-4 max-w-2xl text-xl md:text-2xl text-book-ink-light/75 font-medium">
                  Your AI Learning Companion
                </p>
              </motion.div>

              <motion.div
                className="mt-8 grid grid-cols-2 gap-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.15 }}
              >
                {STATS.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-book-parchment-dark/40 bg-white/55 px-5 py-4 shadow-sm backdrop-blur-sm"
                  >
                    <div className="text-2xl md:text-3xl font-extrabold font-manrope text-book-leather-dark">
                      {stat.number}
                    </div>
                    <div className="mt-1 text-sm text-book-ink-light/60">{stat.label}</div>
                  </div>
                ))}
              </motion.div>
            </div>

            <motion.div
              className="order-1 lg:order-2 relative"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: [0, -6, 0] }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              style={{ perspective: 2000 }}
            >
              {/* Page-flip overlay sheets (chat transition) */}
              <AnimatePresence>
                {transition === 'flipping' && Array.from({ length: FLIP_PAGES }).map((_, i) => (
                  <motion.div
                    key={`flip-${i}`}
                    className="absolute inset-0 ml-10 rounded-r-lg origin-left z-20"
                    style={{
                      transformStyle: 'preserve-3d',
                      transformOrigin: 'left center',
                    }}
                    initial={{ rotateY: 0, rotateZ: 0, x: 0, y: 0, scaleX: 1, opacity: 1 }}
                    animate={{
                      rotateY: [-4, -35, -110, -180],
                      rotateZ: [0, -1.2, 1, 0.2],
                      x: [0, 3, 8, 12],
                      y: [0, -2, 4, 1],
                      scaleX: [1, 1.01, 0.985, 1],
                      opacity: [1, 1, 0.92, 0],
                    }}
                    transition={{
                      duration: 0.9,
                      delay: i * 0.18,
                      times: [0, 0.28, 0.76, 1],
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <div
                      className="absolute inset-0 rounded-r-lg overflow-hidden backface-hidden"
                      style={{
                        background: 'linear-gradient(135deg, #F8F2E9 0%, #EFE3CF 42%, #E5D4BC 100%)',
                        boxShadow: 'inset -14px 0 26px rgba(0,0,0,0.12), 8px 0 18px rgba(0,0,0,0.10)',
                        backfaceVisibility: 'hidden',
                      }}
                    >
                      <div className="absolute inset-0 opacity-[0.05]"
                        style={{ backgroundImage: 'repeating-linear-gradient(transparent, transparent 28px, #8B7355 28px, #8B7355 29px)' }} />
                      <div className="absolute inset-0 opacity-[0.08]"
                        style={{ backgroundImage: 'radial-gradient(#c4b5a0 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
                      <motion.div
                        className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-black/10 to-transparent"
                        animate={{ opacity: [0.05, 0.18, 0.02] }}
                        transition={{ duration: 0.9, delay: i * 0.18 }}
                      />
                      <motion.div
                        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                        animate={{ x: ['-120%', '220%'] }}
                        transition={{ duration: 0.7, delay: i * 0.18 + 0.06, ease: 'easeOut' }}
                      />
                    </div>
                    <div
                      className="absolute inset-0 rounded-r-lg overflow-hidden"
                      style={{
                        background: 'linear-gradient(135deg, #E7D5B9 0%, #D9C2A1 100%)',
                        transform: 'rotateY(180deg)',
                        boxShadow: 'inset 12px 0 24px rgba(0,0,0,0.1)',
                        backfaceVisibility: 'hidden',
                      }}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Torn page animation (quiz transition) */}
              <AnimatePresence>
                {transition === 'tearing' && (
                  <motion.div
                    className="absolute inset-0 ml-10 z-30 origin-top-left"
                    initial={{ rotate: 0, x: 0, y: 0, opacity: 1, scale: 1 }}
                    animate={{
                      rotate: [0, -3, -8, -15],
                      x: [0, 20, 80, 200],
                      y: [0, -10, 30, 120],
                      opacity: [1, 1, 0.8, 0],
                      scale: [1, 1.02, 1, 0.9],
                    }}
                    transition={{ duration: 1.2, ease: [0.4, 0, 0.2, 1] }}
                  >
                    <div className="w-full h-full rounded-r-lg overflow-hidden"
                      style={{
                        background: 'linear-gradient(135deg, #F5F0E8 0%, #E8DFD0 100%)',
                        clipPath: 'polygon(0% 0%, 5% 2%, 10% 0%, 15% 3%, 20% 1%, 25% 3%, 30% 0%, 35% 2%, 40% 0%, 45% 3%, 50% 1%, 55% 2%, 60% 0%, 65% 3%, 70% 1%, 75% 2%, 80% 0%, 85% 3%, 90% 1%, 95% 2%, 100% 0%, 100% 97%, 95% 100%, 90% 98%, 85% 100%, 80% 97%, 75% 100%, 70% 98%, 65% 100%, 60% 97%, 55% 100%, 50% 98%, 45% 100%, 40% 97%, 35% 100%, 30% 98%, 25% 100%, 20% 97%, 15% 100%, 10% 98%, 5% 100%, 0% 97%)',
                        boxShadow: '4px 4px 20px rgba(0,0,0,0.3)',
                      }}>
                      <div className="absolute inset-0 opacity-[0.12]"
                        style={{
                          backgroundImage: 'radial-gradient(#c4b5a0 1px, transparent 1px)',
                          backgroundSize: '18px 18px',
                        }} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Fade-out the whole book at the end */}
              <motion.div
                animate={
                  transition !== 'idle'
                    ? { opacity: 0, scale: 0.95 }
                    : { opacity: 1, scale: 1, rotateX: [0, 1.2, 0], rotateY: [0, -1.2, 0] }
                }
                transition={{
                  delay: transition === 'flipping' ? FLIP_PAGES * 0.18 + 0.28 : 0.35,
                  duration: transition === 'idle' ? 8 : 0.45,
                  repeat: transition === 'idle' ? Infinity : 0,
                  ease: 'easeInOut',
                }}
                whileHover={transition === 'idle' ? { scale: 1.02, rotateY: -3, rotateX: 2 } : {}}
              >
                <div className="relative inline-block max-w-full">
                  <EasyLearnBook onOpen={handleOpen} disabled={transition !== 'idle'} />
                  {/* Rotating taglines sit on the front cover (spine-safe); pointer-events-none keeps clicks on the book */}
                  <div
                    className="pointer-events-none absolute z-[12] flex items-center justify-center text-center
                      left-[14%] right-[5%] top-[44%] bottom-[36%] sm:left-[15%] sm:right-[6%] sm:top-[45%] sm:bottom-[35%]"
                  >
                    <motion.div
                      key={currentTextIndex}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: taglineVisible ? 1 : 0, y: taglineVisible ? 0 : -6 }}
                      transition={{ duration: 0.45 }}
                      className="max-w-[min(16rem,72vw)] px-1"
                    >
                      <h2
                        className="text-base sm:text-lg md:text-xl font-bold font-manrope tracking-tight text-book-gold
                          [text-shadow:0_1px_2px_rgba(0,0,0,0.85),0_0_18px_rgba(0,0,0,0.35)]"
                      >
                        {ANIMATED_TEXTS[currentTextIndex].main}
                      </h2>
                      <p
                        className="mt-1.5 text-xs sm:text-sm leading-snug text-book-gold-light/85 font-manrope
                          [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]"
                      >
                        {ANIMATED_TEXTS[currentTextIndex].sub}
                      </p>
                    </motion.div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="relative z-10 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-[2rem] border border-book-parchment-dark/35 bg-white/45 p-6 md:p-10 shadow-[0_20px_60px_rgba(92,58,30,0.08)] backdrop-blur-sm">
            <div className="text-center mb-10">
              <h2 className="text-3xl md:text-4xl font-extrabold font-manrope text-book-leather-dark">
                Why Choose EasyLearnAI?
              </h2>
              <p className="mt-3 text-book-ink-light/65 max-w-2xl mx-auto">
                Experience the future of education with our cutting-edge AI technology
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {FEATURES.map((feature, index) => {
                const Icon = feature.icon
                return (
                  <motion.div
                    key={feature.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.45, delay: index * 0.08 }}
                    className="rounded-2xl border border-book-parchment-dark/30 bg-book-parchment/70 p-6 shadow-sm"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-book-gold/12 border border-book-gold/25 flex items-center justify-center text-book-leather mb-4">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-book-leather-dark">{feature.title}</h3>
                    <p className="mt-2 text-sm leading-7 text-book-ink-light/65">{feature.description}</p>
                  </motion.div>
                )
              })}
            </div>

            <div className="mt-10 flex justify-center">
              <motion.button
                onClick={handleGetStarted}
                className="px-8 py-3 rounded-xl font-bold text-sm tracking-wide
                  bg-gradient-to-r from-book-leather to-book-spine text-book-gold
                  border border-book-gold/30 shadow-[0_8px_30px_rgba(62,39,18,0.25)]"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Get Started Tutorial
              </motion.button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

export default LandingPage
