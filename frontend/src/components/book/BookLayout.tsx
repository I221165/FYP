import React from 'react'
import { motion } from 'framer-motion'
import PageTexture from './PageTexture'

interface Props {
  leftContent: React.ReactNode
  rightContent: React.ReactNode
  mode: 'chat' | 'quiz'
}

const BookLayout: React.FC<Props> = ({ leftContent, rightContent, mode }) => {
  return (
    <motion.div
      className="flex h-full w-full"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {/* Left page */}
      <div className="relative flex-1 bg-book-parchment overflow-hidden flex flex-col
        border-r-0 rounded-l-sm min-h-0">
        <PageTexture aged />
        {mode === 'chat' && (
          <div className="absolute inset-0 pointer-events-none opacity-[0.08]"
            style={{
              backgroundImage: 'repeating-linear-gradient(transparent, transparent 31px, #8B7355 31px, #8B7355 32px)',
              backgroundPositionY: '8px',
            }}
          />
        )}
        <div className="relative z-10 flex-1 flex flex-col min-h-0">
          {leftContent}
        </div>
      </div>

      {/* Spine / center crease */}
      <div className="w-3 bg-gradient-to-r from-book-parchment-dark via-[#d4c8b3] to-book-parchment-dark
        flex-shrink-0 shadow-[inset_0_0_6px_rgba(0,0,0,0.15)] relative">
        <div className="absolute inset-y-0 left-1/2 w-px bg-black/5" />
      </div>

      {/* Right page */}
      <div className="relative flex-1 bg-book-parchment overflow-hidden flex flex-col
        rounded-r-sm min-h-0">
        <PageTexture />
        <div className="relative z-10 flex-1 flex flex-col min-h-0">
          {rightContent}
        </div>
      </div>
    </motion.div>
  )
}

export default BookLayout
