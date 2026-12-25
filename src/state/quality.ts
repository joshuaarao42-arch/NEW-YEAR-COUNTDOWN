export type Quality = 'low' | 'medium' | 'high'

export interface QualityPreset {
  /** CSS pixels per art pixel on desktop and on phones. */
  pixel: number
  pixelMobile: number
  snow: number
  particles: number
  /** Scale on the number of stars in each firework. */
  burst: number
  reflection: number
  shadow: number
  bloom: boolean
}

export const PRESETS: Record<Quality, QualityPreset> = {
  low: { pixel: 3.5, pixelMobile: 2.4, snow: 500, particles: 3500, burst: 0.5, reflection: 0, shadow: 0, bloom: false },
  medium: { pixel: 2.75, pixelMobile: 1.75, snow: 1300, particles: 8000, burst: 0.8, reflection: 0.5, shadow: 1024, bloom: true },
  high: { pixel: 2, pixelMobile: 1.34, snow: 2600, particles: 14000, burst: 1, reflection: 0.75, shadow: 2048, bloom: true },
}

export const isPhone = () => Math.min(window.innerWidth, window.innerHeight) < 600

export function detectQuality(): Quality {
  const saved = readSaved()
  if (saved) return saved
  const cores = navigator.hardwareConcurrency ?? 4
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
  if (cores <= 2 || memory <= 2) return 'low'
  if (isPhone() || cores <= 6 || memory <= 4) return 'medium'
  return 'high'
}

const KEY = 'pixel-new-year:quality'
function readSaved(): Quality | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'low' || v === 'medium' || v === 'high' ? v : null
  } catch {
    return null
  }
}
export function saveQuality(q: Quality) {
  try { localStorage.setItem(KEY, q) } catch { /* private mode */ }
}
