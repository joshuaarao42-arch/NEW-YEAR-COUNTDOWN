import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { sound } from '../audio/engine'
import { AFTER, BEFORE, SIGNATURE, WISHES } from '../lib/copy'
import { stage } from '../lib/fireworks'
import { FRUIT_SPOTS } from '../lib/layout'
import { crackLechon, endPreview, lightShow, parolBurst, pickFruit, skipLines, startPreview } from '../scene/actions'
import type { Quality } from '../state/quality'
import { useStore } from '../state/store'
import { Dialog, Typed } from './Dialog'
import { FullScreenButton } from './FullScreen'
import { Close, Heart, Hourglass, NextSong, Replay, Rocket, Sliders, SoundOff, SoundOn } from './icons'

const LEVELS: { id: Quality; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
]

export default function Hud() {
  const s = useStore()
  const [settings, setSettings] = useState(false)

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSettings(false); useStore.getState().set({ message: null, hint: false }) } }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const reading = s.line !== null
  const free = !reading && s.mode !== 'final'
  const next = FRUIT_SPOTS.findIndex((_, i) => !s.released.includes(i))
  const text = s.line && (s.line.script === 'before' ? BEFORE : AFTER)[s.line.index]
  const closing = s.line?.script === 'after' && s.line.index === 2

  return (
    <div className="hud">
      <div className="tools">
        {s.preview && <p className="badge">Preview<span className="hidden sm:inline">&nbsp;of midnight</span></p>}
        {!s.preview && !s.muted && s.song && s.mode !== 'final' && (
          <button className="song" onClick={() => sound.nextSong()} aria-label={`Now playing: ${s.song}. Play the next song`}>
            <NextSong className="h-3.5 shrink-0" /><span>{s.song}</span>
          </button>
        )}
        <button className="tool" onClick={() => s.set({ muted: !s.muted })} aria-label={s.muted ? 'Turn sound on' : 'Mute sound'} aria-pressed={s.muted}>
          {s.muted ? <SoundOff /> : <SoundOn />}
        </button>
        <FullScreenButton />
        <button className="tool" onClick={() => setSettings((v) => !v)} aria-label="Graphics settings" aria-expanded={settings}><Sliders /></button>
      </div>

      <AnimatePresence>
        {settings && (
          <motion.div className="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <fieldset>
              <legend>Graphics</legend>
              {LEVELS.map((l) => (
                <label key={l.id} className={s.quality === l.id ? 'on' : ''}>
                  <input type="radio" name="quality" className="sr-only" checked={s.quality === l.id} onChange={() => { sound.click(); s.setQuality(l.id) }} />
                  {l.label}
                </label>
              ))}
            </fieldset>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`stage ${reading ? '' : 'docked'}`} aria-live="polite">
        <AnimatePresence mode="wait">
          {closing ? (
            <Dialog key="closing" className="closing">
              <p className="wish">{text} <Heart className="heart" label="heart" /></p>
              <p className="signature">{SIGNATURE}</p>
            </Dialog>
          ) : reading ? (
            <Dialog key={`${s.line!.script}-${s.line!.index}`}><p><Typed text={text!} /></p></Dialog>
          ) : free && s.message !== null ? (
            <Dialog key={`wish-${s.message}`}>
              <p className="month">{WISHES[s.message][0]}, {WISHES[s.message][1]}</p>
              <p><Typed text={WISHES[s.message][2]} /></p>
              <button className="close" onClick={() => s.set({ message: null })} aria-label="Close wish"><Close /></button>
            </Dialog>
          ) : free && s.hint ? (
            <Dialog key="hint">
              <p>Twelve round fruits for luck, one for each month ahead. Tap one for your wish. Drag to look around.</p>
              <button className="close" onClick={() => s.set({ hint: false })} aria-label="Close hint"><Close /></button>
            </Dialog>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="actions">
        {reading && !s.preview && <button className="skip" onClick={skipLines}>Skip</button>}
        {free && <button className="btn" onClick={() => stage.show?.celebrate()}><Rocket className="h-6" />Fireworks</button>}
        {s.preview ? (
          <button className="btn quiet" onClick={endPreview}>Back to the countdown</button>
        ) : free && s.mode === 'counting' ? s.owner && (
          <button className="btn quiet" onClick={startPreview}><Hourglass className="h-6" />See midnight</button>
        ) : free ? (
          <button className="btn quiet" onClick={() => stage.replay()}><Replay className="h-5" />Replay midnight</button>
        ) : null}
        {/* The same interactions as tapping the scene, for keyboard and screen reader visitors. */}
        {free && (
          <>
            {next >= 0 && <button className="btn only-focus" onClick={() => pickFruit(next)}>Pick a fruit</button>}
            <button className="btn only-focus" onClick={lightShow}>Ring the church bell</button>
            <button className="btn only-focus" onClick={parolBurst}>Make the parol sparkle</button>
            <button className="btn only-focus" onClick={crackLechon}>Tap the lechon</button>
          </>
        )}
      </div>
    </div>
  )
}
