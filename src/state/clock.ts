import { countdown } from '../lib/countdown'

/**
 * The one source of time for the whole site. Device clocks are often off by
 * seconds or minutes, so this measures the difference against the server and
 * corrects for it. The visitor's time zone still decides when midnight is.
 */
export type SyncState = 'checking' | 'synced' | 'device'

let offset = 0
let shift = 0
let state: SyncState = 'checking'
let mark = { wall: Date.now(), mono: performance.now() }
const listeners = new Set<() => void>()

export const clock = {
  /** Corrected current time, plus the preview shift when one is running. */
  now: () => Date.now() + offset + shift,
  /** Corrected current time, never shifted. */
  real: () => Date.now() + offset,
  get state() { return state },
  get previewing() { return shift !== 0 },
  /** Jump to a few seconds before midnight without touching the real clock. */
  preview(secondsBefore: number) {
    const real = clock.real()
    shift = countdown(real).target - secondsBefore * 1000 - real
  },
  endPreview() { shift = 0 },
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
}

interface Sample { offset: number; rtt: number }

async function sampleServer(): Promise<Sample> {
  const a = performance.now()
  const res = await fetch(`/api/time?${Math.random().toString(36).slice(2)}`, { cache: 'no-store' })
  const server = Number((await res.text()).trim())
  const b = performance.now()
  if (!res.ok || !(server > 1.6e12)) throw new Error('No time from server')
  // The reply is read as describing the midpoint of the round trip.
  return { offset: server - (Date.now() - (b - a) / 2), rtt: b - a }
}

/** Whole-second fallback: any web server states the time in its headers. */
async function sampleHeader(): Promise<Sample> {
  const a = performance.now()
  const res = await fetch(`/favicon.svg?${Math.random().toString(36).slice(2)}`, { method: 'HEAD', cache: 'no-store' })
  const b = performance.now()
  const server = Date.parse(res.headers.get('date') ?? '')
  if (!Number.isFinite(server)) throw new Error('No date header')
  const o = server + 500 - (Date.now() - (b - a) / 2)
  // Too coarse to improve on a clock that is already about right.
  return { offset: Math.abs(o) < 1500 ? 0 : o, rtt: b - a }
}

let running = false
export async function sync() {
  if (running) return
  running = true
  try {
    let best: Sample | null = null
    for (let i = 0; i < 6; i++) {
      try {
        const s = await sampleServer()
        if (!best || s.rtt < best.rtt) best = s
        if (i >= 2 && best.rtt < 60) break
      } catch { if (i >= 1 && !best) break }
    }
    best ??= await sampleHeader()
    if (state !== 'synced' || Math.abs(best.offset - offset) > 60) offset = best.offset
    state = 'synced'
  } catch {
    if (state === 'checking') state = 'device'
  } finally {
    running = false
    mark = { wall: Date.now(), mono: performance.now() }
    listeners.forEach((f) => f())
  }
}

/** Keep the correction fresh: on return, on reconnect, and if the clock jumps. */
export function startClock() {
  void sync()
  let last = Date.now()
  const id = window.setInterval(() => {
    const drift = Date.now() - mark.wall - (performance.now() - mark.mono)
    const left = countdown(clock.real()).total
    const quiet = left > 30 || left === 0
    if (Math.abs(drift) > 400) {
      // Someone changed the device clock, or it slept: cancel the jump at once.
      if (Math.abs(drift) < 864e5 * 400 && Date.now() - last < 5000) offset -= drift
      mark = { wall: Date.now(), mono: performance.now() }
      void sync()
    } else if (quiet && Date.now() - mark.wall > 600_000) void sync()
    last = Date.now()
  }, 1000)
  const wake = () => { if (!document.hidden) void sync() }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake) }
}
