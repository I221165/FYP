import React from 'react'
import { motion } from 'framer-motion'
import PageTexture from './PageTexture'

interface Props {
  children: React.ReactNode
}

const TORN_CLIP = `polygon(
  0% 3%, 2% 1%, 5% 3%, 8% 0%, 11% 2%, 14% 0%, 17% 3%, 20% 1%, 23% 3%, 26% 0%, 29% 2%,
  32% 0%, 35% 3%, 38% 1%, 41% 2%, 44% 0%, 47% 3%, 50% 1%, 53% 2%, 56% 0%, 59% 3%, 62% 1%,
  65% 2%, 68% 0%, 71% 3%, 74% 1%, 77% 2%, 80% 0%, 83% 3%, 86% 1%, 89% 2%, 92% 0%, 95% 3%, 98% 1%, 100% 2%,
  100% 97%, 98% 100%, 95% 98%, 92% 100%, 89% 97%, 86% 100%, 83% 98%, 80% 100%, 77% 97%,
  74% 100%, 71% 98%, 68% 100%, 65% 97%, 62% 100%, 59% 98%, 56% 100%, 53% 97%, 50% 100%,
  47% 98%, 44% 100%, 41% 97%, 38% 100%, 35% 98%, 32% 100%, 29% 97%, 26% 100%, 23% 98%,
  20% 100%, 17% 97%, 14% 100%, 11% 98%, 8% 100%, 5% 97%, 2% 100%, 0% 98%
)`

const TornPageLayout: React.FC<Props> = ({ children }) => {
  return (
    <motion.div
      className="relative w-full h-full flex items-center justify-center p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Torn page */}
      <motion.div
        className="relative w-full h-full overflow-hidden"
        style={{ clipPath: TORN_CLIP }}
        initial={{ rotate: 8, scale: 0.7, opacity: 0, y: -60 }}
        animate={{ rotate: 0, scale: 1, opacity: 1, y: 0 }}
        transition={{
          duration: 0.8,
          ease: [0.16, 1, 0.3, 1],
          rotate: { duration: 0.6, ease: 'easeOut' },
        }}
      >
        <div className="absolute inset-0 bg-book-parchment" />
        <PageTexture />

        {/* Subtle fold crease running vertically */}
        <div className="absolute top-0 bottom-0 left-[45%] w-px bg-book-parchment-dark/20 pointer-events-none" />
        <div className="absolute top-0 bottom-0 left-[45.5%] w-[2px] bg-white/30 pointer-events-none" />

        {/* Coffee-stain-like watermark for character */}
        <div className="absolute top-8 right-8 w-20 h-20 rounded-full opacity-[0.04] pointer-events-none"
          style={{
            background: 'radial-gradient(circle, #8B7355 0%, transparent 70%)',
          }}
        />

        {/* Edge shadows to sell the torn paper depth */}
        <div className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.06), inset 0 -4px 12px rgba(0,0,0,0.04), inset 4px 0 12px rgba(0,0,0,0.03), inset -4px 0 12px rgba(0,0,0,0.03)',
          }}
        />

        <div className="relative z-10 w-full h-full overflow-y-auto">
          {children}
        </div>
      </motion.div>

      {/* Drop shadow underneath the torn page */}
      <div className="absolute inset-6 -z-10 rounded-sm"
        style={{
          boxShadow: '0 8px 32px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.08)',
          transform: 'rotate(0.3deg)',
        }}
      />
    </motion.div>
  )
}

export default TornPageLayout
