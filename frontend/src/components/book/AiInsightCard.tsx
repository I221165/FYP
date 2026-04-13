import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface Props {
  visible: boolean
  tip: string
  confidence?: number
}

const AiInsightCard: React.FC<Props> = ({ visible, tip, confidence }) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        className="fixed bottom-6 right-6 w-72 glass-depth p-5 rounded-xl z-50 shadow-lg"
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
      >
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center">
            <span className="material-symbols-outlined text-indigo-600 text-sm">auto_awesome</span>
          </div>
          <span className="font-manrope font-bold text-xs text-gray-800">Aura Intelligence Tip</span>
        </div>
        <p className="text-xs text-gray-600 leading-relaxed">{tip}</p>
        {confidence !== undefined && (
          <div className="mt-3 pt-3 border-t border-gray-200/50">
            <span className="text-[10px] uppercase tracking-widest text-indigo-600 font-bold">
              Topic Confidence: {confidence}%
            </span>
          </div>
        )}
      </motion.div>
    )}
  </AnimatePresence>
)

export default AiInsightCard
