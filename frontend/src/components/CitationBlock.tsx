import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react'

export interface Citation {
  source: string
  scope: string
  page: number | null
  quote: string
  /** Urdu rendering of *quote* when the answer is Urdu but the PDF is English */
  quote_ur?: string
}

interface CitationBlockProps {
  citations: Citation[]
  /** When Urdu, labels and excerpt use RTL-friendly strings; prefer *quote_ur* when set */
  locale?: 'en' | 'ur'
}

export default function CitationBlock({ citations, locale = 'en' }: CitationBlockProps) {
  const [open, setOpen] = useState(false)

  if (!citations || citations.length === 0) return null

  const ur = locale === 'ur'

  return (
    <div className="mt-2" dir={ur ? 'rtl' : 'ltr'}>
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-1 text-xs text-[#4D69B1] hover:text-[#3A5A9A] transition-colors font-medium ${ur ? 'font-manrope' : ''}`}
      >
        <BookOpen className="w-3 h-3 flex-shrink-0" />
        <span className={ur ? 'urdu-flow' : ''}>{ur ? `ماخذ (${citations.length})` : `Sources (${citations.length})`}</span>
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
              {citations.map((c, i) => {
                const excerpt = (ur && c.quote_ur) ? c.quote_ur : c.quote
                const showOriginal = ur && c.quote_ur && c.quote && c.quote_ur !== c.quote
                const sourceLabel =
                  ur && c.source === 'Global corpus'
                    ? 'عالمی ذخیرہ (عمومی مواد)'
                    : c.source
                return (
                <div
                  key={i}
                  className={`rounded-lg bg-white/80 border border-gray-200 px-3 py-2 text-xs ${ur ? 'text-right' : ''}`}
                >
                  <div className={`flex items-center gap-1.5 text-[#4D69B1] font-semibold mb-0.5 ${ur ? 'flex-row-reverse' : ''}`}>
                    <BookOpen className="w-3 h-3 flex-shrink-0" />
                    <span className={`truncate min-w-0 ${ur ? 'urdu-flow' : ''}`} title={c.source}>{sourceLabel}</span>
                    {c.page != null && (
                      <span className={`flex-shrink-0 text-gray-500 font-normal ${ur ? 'mr-auto' : 'ml-auto'}`}>
                        {ur ? `صفحہ ${c.page}` : `Page ${c.page}`}
                      </span>
                    )}
                  </div>
                  <p className={`text-gray-600 leading-relaxed italic ${ur && (c.quote_ur || /[\u0600-\u06FF]/.test(excerpt)) ? 'urdu-flow' : ''}`}>
                    &ldquo;{excerpt}&rdquo;
                  </p>
                  {showOriginal && (
                    <p className="text-[10px] text-gray-400 mt-1 italic border-t border-gray-100 pt-1" dir="ltr">
                      English: {c.quote}
                    </p>
                  )}
                </div>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
