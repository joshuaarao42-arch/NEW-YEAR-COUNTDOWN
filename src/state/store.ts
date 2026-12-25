import { create } from 'zustand'
import { isNewYearsDay } from '../lib/countdown'
import { clock } from './clock'
import { detectQuality, saveQuality, type Quality } from './quality'

/** counting: before midnight. final: the last ten seconds. party: 1 January. */
export type Mode = 'counting' | 'final' | 'party'

interface Store {
  started: boolean
  mode: Mode
  year: number
  preview: boolean
  /** The site's owner can preview midnight; visitors cannot. */
  owner: boolean
  line: { script: 'before' | 'after'; index: number } | null
  hint: boolean
  released: number[]
  message: number | null
  quality: Quality
  /** True once the visitor picked a setting; stops automatic step-down. */
  qualityPinned: boolean
  muted: boolean
  /** Title of the song that is playing. */
  song: string
  set: (s: Partial<Store>) => void
  setQuality: (q: Quality, pinned?: boolean) => void
  release: (i: number) => void
}

const now = new Date(clock.now())

export const useStore = create<Store>((set, get) => ({
  started: false,
  mode: isNewYearsDay(+now) ? 'party' : 'counting',
  year: isNewYearsDay(+now) ? now.getFullYear() : now.getFullYear() + 1,
  preview: false,
  owner: false,
  line: null,
  hint: false,
  released: [],
  message: null,
  quality: detectQuality(),
  qualityPinned: false,
  muted: false,
  song: '',
  set: (s) => set(s),
  setQuality: (quality, pinned = true) => {
    if (pinned) saveQuality(quality)
    set({ quality, qualityPinned: pinned || get().qualityPinned })
  },
  release: (i) => set({ message: i, hint: false, released: get().released.includes(i) ? get().released : [...get().released, i] }),
}))
