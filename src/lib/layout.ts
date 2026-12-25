import { makeRng } from './rng'

/** The plaza is paved; the street runs along its front edge, still wet from rain. */
export const PLAZA = { x: 40, back: -40, front: 3.4 }
export const STREET_Y = -0.12

export const POSTS: [number, number][] = [[-9.3, 2.7], [9.3, 2.7], [-16.5, 2.7], [16.5, 2.7], [-25, 2.7], [25, 2.7]]

export interface House { kind: 'store' | 'bato' | 'bato2' | 'blue' | 'pink' | 'mint' | 'two' | 'kubo'; x: number; z: number; rot: number }
export const HOUSES: House[] = [
  { kind: 'store', x: -6.75, z: -1.7, rot: 0.2 },
  { kind: 'bato', x: 7.5, z: -2.8, rot: -0.2 },
  { kind: 'blue', x: -11.6, z: -3.4, rot: 0.12 },
  { kind: 'pink', x: 13.2, z: -3, rot: -0.12 },
  { kind: 'kubo', x: -16.9, z: -2.9, rot: 0.2 },
  { kind: 'two', x: 18.6, z: -3.6, rot: -0.15 },
  { kind: 'mint', x: -22.4, z: -3.2, rot: 0.2 },
  { kind: 'kubo', x: 24, z: -3.2, rot: -0.25 },
  { kind: 'two', x: -6.9, z: -9.8, rot: 0.05 },
  { kind: 'bato2', x: 6.8, z: -10.6, rot: -0.06 },
  { kind: 'bato', x: -12.6, z: -10.6, rot: 0.1 },
  { kind: 'mint', x: 11.2, z: -10.2, rot: -0.1 },
  { kind: 'pink', x: -19.8, z: -11, rot: 0.15 },
  { kind: 'blue', x: 19.4, z: -11.2, rot: -0.15 },
  { kind: 'kubo', x: -8, z: -17, rot: 0.1 },
  { kind: 'blue', x: 0.4, z: -17.4, rot: 0 },
  { kind: 'two', x: 8.4, z: -17.6, rot: -0.1 },
  { kind: 'bato2', x: -16.8, z: -18.2, rot: 0.1 },
  { kind: 'kubo', x: 16.6, z: -18, rot: -0.1 },
]

export interface Palm { x: number; z: number; s: number; rot: number; kind: number }
export function palms(): Palm[] {
  const r = makeRng(88)
  const fixed: [number, number][] = [[-8.6, -6.2], [9.4, -6.6], [-14, -6.4], [15.4, -6.4], [-19.6, -6], [21.6, -6.6], [-27, -2], [28, -2], [-7.6, -13], [7.4, -13.6]]
  const out = fixed.map(([x, z], i) => ({ x, z, s: 0.85 + r() * 0.35, rot: r() * 6.28, kind: i % 3 }))
  for (let i = 0; i < 15; i++) out.push({ x: (r() - 0.5) * 66, z: -21 - r() * 13, s: 0.8 + r() * 0.6, rot: r() * 6.28, kind: i % 3 })
  return out
}

/** Where each month's fruit sits on the Media Noche table. */
export const TABLE = { z: 7.9, top: 0.86 }
export const FRUIT_SPOTS = Array.from({ length: 12 }, (_, i) => ({ x: ((i % 6) - 2.5) * 1.13, y: TABLE.top + (i < 6 ? 0.54 : 0), z: TABLE.z + (i < 6 ? -0.46 : 0.46) }))

/** The family table sits off to the right, so the fruit stays the highlight. Phones get a smaller one. */
export const FEAST = {
  wide: { x: 8, z: 9.7, rot: -0.22, scale: 1 },
  upright: { x: 2.75, z: 12, rot: -0.18, scale: 0.88 },
}
