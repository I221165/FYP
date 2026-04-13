import React from 'react'
import { motion, Variants } from 'framer-motion'
import BookCover from './BookCover'

interface Props {
  onOpen: (mode: 'chat' | 'quiz') => void
  disabled?: boolean
}

export const bookSceneVariants: Variants = {
  idle: {
    y: [0, -9, 0],
    rotateX: [0, 1.2, 0],
    rotateY: [0, -1.8, 0],
    transition: {
      y: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
      rotateX: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
      rotateY: { duration: 7, repeat: Infinity, ease: 'easeInOut' },
    },
  },
  hover: {
    y: -10,
    rotateX: 2.8,
    rotateY: -5,
    scale: 1.018,
    transition: {
      type: 'spring',
      stiffness: 240,
      damping: 20,
      mass: 0.8,
    },
  },
}

export const bookAuraVariants: Variants = {
  idle: {
    opacity: [0.25, 0.45, 0.25],
    scale: [1, 1.05, 1],
    transition: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
  },
  hover: {
    opacity: 0.55,
    scale: 1.08,
    transition: { duration: 0.35, ease: 'easeOut' },
  },
}

const EasyLearnBook: React.FC<Props> = ({ onOpen, disabled = false }) => {
  return (
    <motion.div
      className="relative"
      style={{ perspective: 2200, transformStyle: 'preserve-3d' }}
      initial={{ opacity: 0, y: 40, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      whileHover={disabled ? undefined : 'hover'}
    >
      <motion.div
        className="absolute -inset-10 pointer-events-none"
        variants={bookAuraVariants}
        animate="idle"
      >
        <div className="w-full h-full rounded-[3rem] bg-[radial-gradient(circle_at_50%_45%,rgba(196,163,90,0.35),rgba(196,163,90,0.12)_36%,transparent_72%)] blur-2xl" />
      </motion.div>

      <motion.div
        variants={bookSceneVariants}
        animate="idle"
        className="relative"
      >
        <BookCover onOpen={onOpen} />
      </motion.div>
    </motion.div>
  )
}

export default EasyLearnBook
