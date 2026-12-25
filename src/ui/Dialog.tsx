import { motion } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'
import { sound } from '../audio/engine'
import { fx } from '../state/fx'

/** Reveals text a character at a time, like a role-playing-game speech box. */
export function Typed({ text, onDone }: { text: string; onDone?: () => void }) {
  const [n, setN] = useState(fx.reducedMotion ? text.length : 0)
  useEffect(() => {
    if (fx.reducedMotion) { onDone?.(); return }
    let i = 0
    const id = window.setInterval(() => {
      i++
      setN(i)
      if (i % 3 === 0 && text[i] !== ' ') sound.blip()
      if (i >= text.length) { window.clearInterval(id); onDone?.() }
    }, 34)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  return (
    <>
      <span className="sr-only">{text}</span>
      {/* The untyped remainder is laid out invisibly so lines never jump. */}
      <span aria-hidden>{text.slice(0, n)}<span className="opacity-0">{text.slice(n)}</span></span>
    </>
  )
}

export function Dialog({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={`dialog ${className}`}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: fx.reducedMotion ? 0 : 0.22, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}
