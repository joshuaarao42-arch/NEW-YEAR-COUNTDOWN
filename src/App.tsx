import { AnimatePresence, motion } from 'framer-motion'
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { sound } from './audio/engine'
import { AFTER, SIGNATURE } from './lib/copy'
import { motionPrefs } from './state/motion'
import { watchOwnerKey } from './state/owner'
import { useStore } from './state/store'
import { FullScreenButton, toggleFullScreen } from './ui/FullScreen'
import { Heart } from './ui/icons'
import { PlainCountdown, Timekeeper, ZoneNote } from './ui/Timekeeper'

// The welcome screen paints immediately; the 3D world loads behind it.
const World = lazy(() => import('./scene/World'))
const Hud = lazy(() => import('./ui/Hud'))

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
motionPrefs.reduced = reduced.matches
reduced.addEventListener('change', (e) => { motionPrefs.reduced = e.matches })

watchOwnerKey()
sound.onSong = (song) => useStore.getState().set({ song })

/** If WebGL is unavailable the visitor still gets an accurate countdown. */
class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="card">
        <PlainCountdown />
        <p>{AFTER[0]}</p>
        <p>{AFTER[2]} <Heart className="heart" label="heart" /></p>
        <p className="signature">{SIGNATURE}</p>
        <small>This device could not start the 3D barangay. Turning on hardware acceleration in your browser settings usually fixes it.</small>
      </main>
    )
  }
}

export default function App() {
  const started = useStore((s) => s.started)
  const muted = useStore((s) => s.muted)
  const mode = useStore((s) => s.mode)
  const set = useStore((s) => s.set)
  const [ready, setReady] = useState(false)
  useEffect(() => { sound.setMuted(muted) }, [muted])

  /* F toggles full screen anywhere. */
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) void toggleFullScreen() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const begin = () => {
    sound.start()
    sound.click()
    set({ started: true })
  }

  return (
    <>
      <Timekeeper />
      <Fallback>
        <Suspense fallback={null}><World onReady={() => setReady(true)} /></Suspense>
        <div className={`curtain ${ready ? 'open' : ''}`} aria-hidden />
        <AnimatePresence>
          {!started && (
            <motion.main key="title" className="title" exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
              <h1>Bagong Taon</h1>
              <p>{mode === 'party' ? 'A new year made for you, from Joshua' : 'A countdown made for you, from Joshua'}</p>
              <div className="choices">
                <button className="btn" onClick={begin} disabled={!ready}>{ready ? 'Begin' : 'Lighting the parol...'}</button>
                <FullScreenButton labelled />
              </div>
              <ZoneNote />
            </motion.main>
          )}
        </AnimatePresence>
        {started && <Suspense fallback={null}><Hud /></Suspense>}
      </Fallback>
    </>
  )
}
