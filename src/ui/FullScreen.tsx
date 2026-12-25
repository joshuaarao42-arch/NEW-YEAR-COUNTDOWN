import { useEffect, useState } from 'react'
import { sound } from '../audio/engine'
import { Expand, Shrink } from './icons'

/** Older Safari still uses prefixed names. iPhones have no page full screen at all. */
type Doc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void }
type El = HTMLElement & { webkitRequestFullscreen?: () => void }
const doc = document as Doc
const current = () => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
export const canFullScreen = !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled)

export async function toggleFullScreen() {
  const el = document.documentElement as El
  try {
    if (current()) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.())
    else await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.())
  } catch { /* The browser said no; the page works the same either way. */ }
}

export function useFullScreen() {
  const [on, set] = useState(() => !!current())
  useEffect(() => {
    const f = () => set(!!current())
    document.addEventListener('fullscreenchange', f)
    document.addEventListener('webkitfullscreenchange', f)
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f) }
  }, [])
  return on
}

export function FullScreenButton({ labelled = false }: { labelled?: boolean }) {
  const on = useFullScreen()
  if (!canFullScreen) return null
  const label = on ? 'Exit full screen' : 'Full screen'
  const press = () => { sound.click(); void toggleFullScreen() }
  return labelled ? (
    <button className="btn quiet" onClick={press}>{on ? <Shrink className="h-5" /> : <Expand className="h-5" />}{label}</button>
  ) : (
    <button className="tool" onClick={press} aria-label={label} aria-pressed={on}>{on ? <Shrink /> : <Expand />}</button>
  )
}
