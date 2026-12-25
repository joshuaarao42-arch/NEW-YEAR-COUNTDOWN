import { useEffect, useState, useSyncExternalStore } from 'react'
import { countdown, digits, isNewYearsDay, spoken, zoneLabel } from '../lib/countdown'
import { clock, startClock } from '../state/clock'

/** Runs the time sync, names the browser tab, and speaks for screen readers. */
export function Timekeeper() {
  const [label, setLabel] = useState('')
  useEffect(startClock, [])
  useEffect(() => {
    let id = 0
    let minute = -1
    const tick = () => {
      const now = clock.real(), c = countdown(now)
      const party = isNewYearsDay(now)
      document.title = party ? `Happy New Year ${new Date(now).getFullYear()}!` : `${c.days ? `${c.days}d ` : ''}${digits(c).slice(-8)} to ${c.year}`
      if (c.minutes !== minute) { minute = c.minutes; setLabel(party ? `Happy New Year ${new Date(now).getFullYear()}!` : spoken(c)) }
      // Wake just after the next whole second instead of drifting around it.
      id = window.setTimeout(tick, ((c.target - now) % 1000) + 5)
    }
    tick()
    return () => window.clearTimeout(id)
  }, [])
  return <p className="sr-only" role="timer">{label}</p>
}

/** Says which midnight this is, and whether the time has been checked. */
export function ZoneNote() {
  const state = useSyncExternalStore(clock.subscribe, () => clock.state)
  const zone = zoneLabel(countdown(clock.real()).target)
  return (
    <p className="zone">
      Your midnight, {zone}.{' '}
      {state === 'synced' ? 'Time checked online.' : state === 'checking' ? 'Checking the time...' : "Using this device's clock."}
    </p>
  )
}

/** Plain text countdown for browsers without WebGL. */
export function PlainCountdown() {
  const [, set] = useState(0)
  useEffect(() => { const id = window.setInterval(() => set((n) => n + 1), 100); return () => window.clearInterval(id) }, [])
  const now = clock.real()
  if (isNewYearsDay(now)) return <h1>Happy New Year {new Date(now).getFullYear()}!</h1>
  const c = countdown(now)
  return <><h1>{digits(c)}</h1><p>{spoken(c)}</p></>
}
