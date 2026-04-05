import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react'

export interface Citation {
  source: string
  scope: string
  page: number | null
  quote: string
}

interface CitationBlockProps {
  citations: Citation[]
}

export default function CitationBlock({ citations }: CitationBlockProps) {
  const [open, setOpen] = useState(false)

  if (!citations || citations.length === 0) return null

  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1 text-xs text-[#4D69B1] hover:text-[#3A5A9A] transition-colors font-medium"
      >
        <BookOpen className="w-3 h-3" />
        <span>Sources ({citations.length})</span>
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-1.5 space-y-1.5">
              {citations.map((c, i) => (
                <div
                  key={i}
                  className="rounded-lg bg-white/80 border border-gray-200 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-1.5 text-[#4D69B1] font-semibold mb-0.5">
                    <BookOpen className="w-3 h-3 flex-shrink-0" />
                    <span className="truncate">{c.source}</span>
                    {c.page != null && (
                      <span className="ml-auto flex-shrink-0 text-gray-500 font-normal">
                        Page {c.page}
                      </span>
                    )}
                  </div>
                  <p className="text-gray-600 leading-relaxed italic">
                    "{c.quote}"
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
