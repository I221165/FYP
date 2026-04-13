import React from 'react'

interface Props {
  className?: string
  aged?: boolean
}

const PageTexture: React.FC<Props> = ({ className = '', aged = false }) => (
  <div className={`absolute inset-0 pointer-events-none ${className}`}>
    <div
      className="absolute inset-0 opacity-[0.15]"
      style={{
        backgroundImage: 'radial-gradient(#c4b5a0 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    />
    {aged && (
      <div className="absolute inset-0 bg-gradient-to-br from-amber-50/30 via-transparent to-amber-100/20" />
    )}
  </div>
)

export default PageTexture
