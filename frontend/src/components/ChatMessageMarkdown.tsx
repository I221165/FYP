import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/** Strip stray wrapping quotes LLMs often add (e.g. ""Answer..."). */
export function normalizeChatAnswerText(s: string): string {
  let t = s.trim()
  t = t.replace(/^"+/, '').replace(/"+$/, '')
  while (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    t = t.slice(1, -1).trim()
  }
  return t
}

type Variant = 'user' | 'assistant'

interface ChatMessageMarkdownProps {
  content: string
  variant: Variant
  dir?: 'ltr' | 'rtl'
}

export default function ChatMessageMarkdown({
  content,
  variant,
  dir = 'ltr',
}: ChatMessageMarkdownProps) {
  const body = normalizeChatAnswerText(content)
  const isUser = variant === 'user'

  const textMain = isUser ? 'text-white' : 'text-gray-900'
  const strongCls = isUser ? 'font-semibold text-white' : 'font-semibold text-gray-900'
  const muted = isUser ? 'text-white/90' : 'text-gray-700'

  return (
    <div className={`text-sm leading-relaxed ${textMain} overflow-hidden`} dir={dir}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p className={`mb-2 last:mb-0 ${textMain}`}>{children}</p>
          ),
          strong: ({ children }) => (
            <strong className={strongCls}>{children}</strong>
          ),
          em: ({ children }) => (
            <em className={isUser ? 'italic text-white/95' : 'italic text-gray-800'}>
              {children}
            </em>
          ),
          ul: ({ children }) => (
            <ul className={`list-disc pl-5 mb-2 space-y-1 ${muted}`}>{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className={`list-decimal pl-5 mb-2 space-y-1 ${muted}`}>{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          h1: ({ children }) => (
            <h3 className={`font-semibold mt-2 mb-1 ${strongCls}`}>{children}</h3>
          ),
          h2: ({ children }) => (
            <h3 className={`font-semibold mt-2 mb-1 ${strongCls}`}>{children}</h3>
          ),
          h3: ({ children }) => (
            <h3 className={`font-semibold mt-2 mb-1 ${strongCls}`}>{children}</h3>
          ),
          code: ({ className, children, ...props }) => {
            const inline = !className
            return inline ? (
              <code
                className={
                  isUser
                    ? 'px-1 py-0.5 rounded bg-white/20 text-xs font-mono'
                    : 'px-1 py-0.5 rounded bg-gray-200/80 text-xs font-mono text-gray-900'
                }
                {...props}
              >
                {children}
              </code>
            ) : (
              <code className={className} {...props}>
                {children}
              </code>
            )
          },
          pre: ({ children }) => (
            <pre
              className={
                isUser
                  ? 'p-2 rounded-lg bg-white/15 text-xs font-mono overflow-x-auto mb-2 max-w-full'
                  : 'p-2 rounded-lg bg-gray-200/80 text-xs font-mono overflow-x-auto mb-2 text-gray-900 max-w-full'
              }
            >
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote
              className={
                isUser
                  ? 'border-l-2 border-white/50 pl-3 my-2 italic text-white/90'
                  : 'border-l-2 border-gray-400 pl-3 my-2 italic text-gray-700'
              }
            >
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              className={
                isUser ? 'underline text-white' : 'underline text-[#4D69B1]'
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  )
}
