import React from 'react'
import { motion } from 'framer-motion'
import { MessageSquare, HelpCircle } from 'lucide-react'

interface Props {
  onOpen: (mode: 'chat' | 'quiz') => void
}

const BookCover: React.FC<Props> = ({ onOpen }) => {
  return (
    <motion.div
      className="relative w-[min(80vw,700px)] aspect-[3/4] cursor-default select-none"
      initial={{ rotateY: 0 }}
      style={{ perspective: 1200 }}
    >
      {/* Book body / shadow */}
      <div className="absolute inset-0 rounded-r-lg rounded-l-sm shadow-[8px_8px_30px_rgba(0,0,0,0.45)]" />

      {/* Spine */}
      <div className="absolute left-0 top-0 bottom-0 w-10 bg-gradient-to-r from-book-spine via-book-leather-dark to-book-leather rounded-l-sm z-10 shadow-[inset_-4px_0_8px_rgba(0,0,0,0.3)]">
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex flex-col items-center">
          <span className="text-book-gold text-[10px] font-manrope font-bold tracking-[0.3em] uppercase"
            style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
            EasyLearnAI
          </span>
        </div>
      </div>

      {/* Front cover */}
      <div className="absolute inset-0 ml-10 rounded-r-lg overflow-hidden
        bg-gradient-to-br from-book-leather via-book-leather-dark to-[#2a1a0c]">

        {/* Leather texture */}
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />

        {/* Gold border frame */}
        <div className="absolute inset-6 border-2 border-book-gold/30 rounded-lg" />
        <div className="absolute inset-8 border border-book-gold/15 rounded-lg" />

        {/* Corner ornaments */}
        {['top-7 left-7', 'top-7 right-7 rotate-90', 'bottom-7 left-7 -rotate-90', 'bottom-7 right-7 rotate-180'].map((pos, i) => (
          <div key={i} className={`absolute ${pos} w-8 h-8`}>
            <svg viewBox="0 0 32 32" className="w-full h-full text-book-gold/40">
              <path d="M0 0 L12 0 L12 2 L2 2 L2 12 L0 12 Z" fill="currentColor" />
              <path d="M6 0 L6 6 L0 6" fill="none" stroke="currentColor" strokeWidth="0.5" />
            </svg>
          </div>
        ))}

        {/* Content area */}
        <div
          className="relative h-full flex flex-col items-center justify-between px-10 sm:px-12 text-center z-10
            pt-7 sm:pt-9 pb-[5.25rem] sm:pb-[5.5rem]"
        >
          <div className="flex flex-col items-center w-full shrink-0">
            {/* Emblem */}
            <motion.div
              className="w-20 h-20 rounded-full border-2 border-book-gold/50 flex items-center justify-center mb-6 sm:mb-8
                bg-gradient-to-br from-book-gold/20 to-transparent"
              animate={{ boxShadow: ['0 0 20px rgba(196,163,90,0.2)', '0 0 40px rgba(196,163,90,0.4)', '0 0 20px rgba(196,163,90,0.2)'] }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <span className="text-book-gold text-3xl font-bold font-manrope">E</span>
            </motion.div>

            {/* Title */}
            <h1 className="text-4xl md:text-5xl font-extrabold font-manrope text-book-gold tracking-tight mb-3">
              EasyLearnAI
            </h1>
            <div className="w-24 h-px bg-gradient-to-r from-transparent via-book-gold/60 to-transparent mb-4" />
            <p className="text-book-gold-light/70 font-manrope text-sm tracking-[0.25em] uppercase">
              Your Intelligent Study Companion
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="flex w-full max-w-sm shrink-0 flex-col gap-3 sm:flex-row sm:gap-4">
            <motion.button
              onClick={() => onOpen('chat')}
              className="flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-lg
                bg-book-gold/20 border border-book-gold/40 text-book-gold
                hover:bg-book-gold/30 transition-colors font-manrope font-bold text-sm tracking-wide"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              <MessageSquare size={18} />
              Start Chatting
            </motion.button>

            <motion.button
              onClick={() => onOpen('quiz')}
              className="flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-lg
                bg-book-gold/20 border border-book-gold/40 text-book-gold
                hover:bg-book-gold/30 transition-colors font-manrope font-bold text-sm tracking-wide"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              <HelpCircle size={18} />
              Quiz Generation
            </motion.button>
          </div>
        </div>

        {/* Bottom decoration */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 items-center opacity-40">
          <div className="w-1.5 h-1.5 rounded-full bg-book-gold" />
          <div className="w-12 h-px bg-book-gold" />
          <div className="w-1.5 h-1.5 rounded-full bg-book-gold" />
          <div className="w-12 h-px bg-book-gold" />
          <div className="w-1.5 h-1.5 rounded-full bg-book-gold" />
        </div>
      </div>
    </motion.div>
  )
}

export default BookCover
