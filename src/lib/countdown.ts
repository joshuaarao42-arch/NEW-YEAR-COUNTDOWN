export interface Countdown {
  /** The year being counted down to. */
  year: number
  /** The exact instant it begins, in epoch milliseconds. */
  target: number
  /** Whole seconds left, rounded up so zero lands exactly on midnight. */
  total: number
  days: number
  hours: number
  minutes: number
  seconds: number
}

/**
 * Midnight on the next 1 January, on the visitor's own calendar.
 *
 * The Date constructor resolves local midnight with the time zone rules in
 * force on that day, so daylight saving changes on the way are handled. The
 * parts come from real elapsed time, never from calendar arithmetic.
 */
export function countdown(now: number): Countdown {
  const year = new Date(now).getFullYear() + 1
  const target = new Date(year, 0, 1, 0, 0, 0, 0).getTime()
  const total = Math.max(0, Math.ceil((target - now) / 1000))
  return {
    year,
    target,
    total,
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  }
}

/** The site celebrates for the whole of 1 January. */
export function isNewYearsDay(now: number) {
  const d = new Date(now)
  return d.getMonth() === 0 && d.getDate() === 1
}

/** "GMT+8" style name for the visitor's offset on the night itself. */
export function zoneLabel(target: number) {
  const m = -new Date(target).getTimezoneOffset()
  const a = Math.abs(m)
  const mins = a % 60
  return `GMT${m < 0 ? '-' : '+'}${Math.floor(a / 60)}${mins ? `:${String(mins).padStart(2, '0')}` : ''}`
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The parts worth showing: units that have run out are dropped from the front,
 * so the last day starts at hours and the last hour at minutes. A zero further
 * in stays, as in 03:00:12, or the time would misread.
 */
export function parts(c: Countdown) {
  const all = [c.days, c.hours, c.minutes, c.seconds], first = all.findIndex((n) => n > 0)
  return all.slice(first < 0 ? 3 : first)
}
export const digits = (c: Countdown) => parts(c).map(pad).join(':')

/** For the browser tab: "6d 14:25:00", "14:25:00", "25:00", then "9s". */
export function brief(c: Countdown) {
  const p = parts(c)
  if (p.length === 1) return `${p[0]}s`
  return `${c.days ? `${c.days}d ` : ''}${p.slice(-3).map(pad).join(':')}`
}

export function spoken(c: Countdown) {
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
  const said = [part(c.days, 'day'), part(c.hours, 'hour'), part(c.minutes, 'minute'), part(c.seconds, 'second')].filter((s) => !s.startsWith('0 '))
  const last = said.pop() ?? '0 seconds'
  return `${said.length ? `${said.join(', ')} and ` : ''}${last} until ${c.year}`
}
