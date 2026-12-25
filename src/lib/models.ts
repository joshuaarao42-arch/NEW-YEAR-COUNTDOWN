import * as THREE from 'three'
import { Voxels, type BakedLight, type VoxelModel } from './voxel'
import { hash3, makeRng } from './rng'

export const BULB_COLORS = [0xffd36b, 0xfff1c9, 0x4fe3d8, 0xff6fb5, 0xffb347, 0x8fa8ff]
const pick = <T,>(a: T[], r: number) => a[Math.floor(r * a.length) % a.length]

/* -------------------------------------------------------------- simbahan */

export const CV = 0.2
/** The parol's travel down its mast during the last minute. */
export const PAROL = { top: 14.2, bottom: 11.7 }

export interface Bulb { pos: THREE.Vector3; color: THREE.Color; phase: number }

/** Half-width of the scrolled gable above the second cornice, row by row. */
const GABLE = [12, 12, 10, 9, 8, 8, 7, 7, 7, 6, 6, 5, 5, 4, 3, 2]

/**
 * A Spanish-era parish church in coral stone and adobe: twin belfries, paired
 * pilasters, a scrolled gable with a rose window, and doors open for the night.
 */
export function buildChurch(): { model: VoxelModel; bulbs: Bulb[] } {
  const v = new Voxels()
  const F = 6, NAVE = 12, TX = 18, TW = 5, BACK = -36
  const adobe = [0xc9ad80, 0xbb9d70, 0xd4ba8e, 0xb09266], trim = 0xeadbb6, red = [0xb4472e, 0x9c3a28, 0xc85a38], gold = 0xffc64a
  const wood = 0x5b3422, warm = [0xffd98a, 0xffc766, 0xffe6b4]
  const wall = (x: number, y: number, z: number) => {
    // Moss and rain stains, thickest near the ground and under the ledges.
    const age = hash3(x >> 1, y >> 1, z + 9)
    const c = y < 9 && age > 0.7 + y * 0.03 ? pick([0x7a7f4e, 0x6b7345], hash3(x, y, z)) : age < 0.07 ? 0x8f7a58 : pick(adobe, hash3((x + z) >> 1, y, 3))
    v.set(x, y, z, c)
  }
  const arch = (cx: number, y0: number, w: number, h: number, z: number, paint: (i: number, j: number) => [number, boolean]) => {
    for (let i = -w - 1; i <= w + 1; i++) for (let j = 0; j <= h + 1; j++) {
      const d = Math.hypot(i, Math.max(0, j - (h - w)))
      if (d <= w + 0.3) { const [c, g] = paint(i, j); v.set(cx + i, y0 + j, z, c, g) }
      else if (d <= w + 1.4) v.set(cx + i, y0 + j, z + 1, trim)
    }
  }

  // Broad steps down to the patio.
  for (let k = 0; k < 3; k++) v.box(-15 + k, 0, F, 15 - k, 2 - k, F + 2 + k * 1, 0xb8a98c)

  // Front wall and scrolled gable.
  for (let y = 0; y < 28 + GABLE.length; y++) {
    const half = y < 28 ? NAVE : GABLE[y - 28]
    for (let x = -half; x <= half; x++) for (let z = F - 1; z <= F; z++) wall(x, y, z)
    if (y >= 28) for (const s of [-1, 1]) v.set(s * half, y, F + 1, trim)
  }
  for (const y of [13, 14, 27]) v.box(-NAVE - 1, y, F - 1, NAVE + 1, y, F + (y === 14 ? 2 : 1), trim)
  for (const s of [-1, 1]) for (const x of [5, 11]) for (let y = 0; y < 27; y++) if (y !== 13 && y !== 14) v.box(s * x, y, F + 1, s * x + 1, y, F + 1, y < 2 || (y > 14 && y < 17) ? trim : 0xddc79c)
  v.box(-1, 28 + GABLE.length, F, 1, 29 + GABLE.length, F, trim)

  // Doors thrown open, light spilling out over the steps.
  arch(0, 3, 3, 8, F, (i, j) => (Math.abs(i) === 3 ? [wood, false] : [j < 2 ? 0xffb347 : pick(warm, hash3(i, j, 1)), true]))
  // Capiz window over the door, a pair beside it, and saints in their niches.
  const pane = (i: number, j: number): [number, boolean] => (i % 2 === 0 && j % 2 === 0 ? [wood, false] : [pick(warm, hash3(i, j, 6)), true])
  arch(0, 17, 2, 7, F, pane)
  for (const s of [-1, 1]) {
    arch(s * 8 + (s > 0 ? 1 : 0), 18, 1, 5, F, pane)
    arch(s * 8 + (s > 0 ? 1 : 0), 4, 1, 6, F, () => [0x4a3a2a, false])
    v.box(s * 8 + (s > 0 ? 1 : 0), 4, F + 1, s * 8 + (s > 0 ? 1 : 0), 7, F + 1, 0xf4ecd8).set(s * 8 + (s > 0 ? 1 : 0), 8, F + 1, 0xc98a62)
  }
  // Rose window in stained glass.
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    const r = Math.hypot(i, j)
    if (r > 4.6) continue
    const petal = Math.floor(((Math.atan2(i, j) / Math.PI + 1) * 8 + 0.5) % 8)
    if (r > 3.5) v.set(i, 33 + j, F + 1, trim)
    else v.set(i, 33 + j, F, r < 1.2 ? 0xfff1c9 : [0xff4a5a, 0x3f8dff, 0xffc62e, 0x35c96a][petal % 4], true)
  }

  // Belfries: two solid storeys, an open bell chamber, a tiled cap and a cross.
  for (const s of [-1, 1]) {
    const cx = s * TX, Z = F - TW + 1
    for (let y = 0; y < 38; y++) for (let x = -TW; x <= TW; x++) for (let z = -TW; z <= TW; z++) {
      if (Math.abs(x) !== TW && Math.abs(z) !== TW) continue
      const open = y >= 30 && y <= 36 && Math.min(Math.abs(x), Math.abs(z)) <= (y > 35 ? 1 : 2)
      if (open) continue
      if (Math.abs(x) >= TW - 1 && Math.abs(z) >= TW - 1) v.set(cx + x, y, Z + z, 0xddc79c)
      else wall(cx + x, y, Z + z)
    }
    for (const y of [13, 14, 28, 38]) v.box(cx - TW - 1, y, Z - TW - 1, cx + TW + 1, y, Z + TW + 1, y === 14 ? 0xddc79c : trim)
    for (const y of [5, 18]) arch(cx, y, 1, 5, Z + TW, y === 5 ? () => [0x4a3a2a, false] : pane)
    for (let y = 31; y <= 35; y++) { const R = y === 31 ? 2.6 : y < 34 ? 2 : 1.2; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (Math.hypot(x, z) <= R) v.set(cx + x, y, Z + z, 0xffc24a, true) }
    for (let k = 0; k <= 8; k++) { const e = Math.round(TW * Math.sqrt(Math.max(0, 1 - (k / 9) ** 2))); for (let x = -e; x <= e; x++) for (let z = -e; z <= e; z++) v.set(cx + x, 39 + k, Z + z, pick(red, hash3(x, k, z))) }
    v.box(cx, 48, Z, cx, 53, Z, gold).box(cx - 1, 51, Z, cx + 1, 51, Z, gold)
  }

  // The nave runs back under a clay tile roof.
  for (let z = BACK; z < F - 1; z++) for (let y = 0; y < 20; y++) for (const x of [-NAVE, NAVE]) {
    const win = z % 9 === 0 && y > 8 && y < 16
    if (win) v.set(x, y, z, pick(warm, hash3(y, z, 2)), true)
    else if (Math.abs(z % 9) === 4 && y < 15) v.box(Math.min(x, x + Math.sign(x)), y, z, Math.max(x, x + Math.sign(x)), y, z, trim)
    else wall(x, y, z)
  }
  for (let k = 0; k <= NAVE + 1; k++) for (let z = BACK - 1; z < F - 1; z++) for (const s of [-1, 1]) { v.set(s * (NAVE + 1 - k), 20 + Math.floor(k * 0.8), z, pick(red, hash3(k, z >> 1, 5))); if (k) v.set(s * (NAVE + 1 - k), 19 + Math.floor(k * 0.8), z, 0x7a2e22) }

  // Strings of bulbs trace the outline, the way parishes light up in December.
  const bulbs: Bulb[] = []
  const add = (x: number, y: number, z: number) => {
    const n = bulbs.length
    bulbs.push({ pos: new THREE.Vector3(x, y, z), color: new THREE.Color(BULB_COLORS[n % BULB_COLORS.length]), phase: hash3(n, 3, 7) })
  }
  for (const s of [-1, 1]) {
    for (let y = 2; y < 27; y += 2.1) add(s * 12.6, y, F + 1.8)
    GABLE.forEach((h, k) => add(s * (h + 0.8), 28.4 + k, F + 1.6))
    for (const e of [-1, 1]) { for (let y = 3; y < 38; y += 2.2) add(s * TX + e * 5.9, y, F + 1.8); for (let k = 0; k <= 8; k += 1.6) add(s * TX + e * (5.6 * Math.sqrt(Math.max(0, 1 - (k / 9) ** 2)) + 0.4), 39.4 + k, F - 0.6) }
    for (const y of [14.6, 28.6, 38.8]) for (let x = -5; x <= 5; x += 2) add(s * TX + x, y, F + 2.6)
  }
  for (const y of [14.7, 27.7]) for (let x = -11; x <= 11; x += 2) add(x, y, F + 2.8)
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; add(Math.cos(a) * 5, 8 + Math.sin(a) * 5, F + 1.7) }

  const lights: BakedLight[] = bulbs.map((q) => ({ x: q.pos.x, y: q.pos.y, z: q.pos.z, color: q.color }))
  for (const c of v.cells.values()) if (c.g && (c.x + c.y) % 3 === 0) lights.push({ x: c.x, y: c.y, z: c.z + 1, color: new THREE.Color(c.c).multiplyScalar(0.5) })
  const inside = (x: number, y: number, z: number) =>
    (Math.abs(x) < NAVE && y >= 0 && y < 20 && z > BACK && z < F - 1) || (Math.abs(Math.abs(x) - TX) < TW && y >= 0 && y < 28 && Math.abs(z - (F - TW + 1)) < TW)
  const model = v.build(CV, { lights, lightRadius: 6.5, lightStrength: 0.42, inside, noBack: true })
  for (const q of bulbs) q.pos.multiplyScalar(CV)
  return { model, bulbs }
}

/** A star lantern in a ring, with two paper tails: the parol. */
export function buildParol(vs: number, R: number, colors: number[], tails = true) {
  const v = new Voxels()
  const n = Math.ceil(R) + 2
  for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) {
    const r = Math.hypot(x, y), seg = (Math.PI * 2) / 5
    const a = Math.atan2(x, y)
    let d = Math.abs((((a % seg) + seg) % seg) - seg / 2)
    d = seg / 2 - d
    const inner = R * 0.42, px = r * Math.sin(d), py = r * Math.cos(d)
    const ix = inner * Math.sin(seg / 2), iy = inner * Math.cos(seg / 2)
    const star = ix * (py - R) - (iy - R) * px <= 0
    if (star) { const c = r < R * 0.3 ? 0xfff6d8 : colors[(Math.round((a / seg) + 10) + (r > R * 0.62 ? 1 : 0)) % colors.length]; v.set(x, y, 0, c, true); if (r < R * 0.42) { v.set(x, y, 1, c, true); v.set(x, y, -1, c, true) } }
    else if (Math.abs(r - (R + 0.8)) < 0.62) v.set(x, y, 0, (Math.round((a + Math.PI) * 6) % 2) ? 0xfff1c9 : colors[0], true)
  }
  if (tails) for (const s of [-1, 1]) for (let k = 0; k < R * 1.1; k++) {
    const x = Math.round(s * (R * 0.62 + k * 0.22)), y = -Math.round(R * 0.95) - k
    v.set(x, y, 0, k % 3 === 0 ? 0xfff1c9 : colors[1 % colors.length], true)
    v.set(x + s, y, 0, k % 3 === 0 ? 0xfff1c9 : colors[1 % colors.length], true)
  }
  return v.build(vs, { lights: [] }).glow!
}

/* ---------------------------------------------------------------- houses */

export const HV = 0.25
const LIT = [0xffc766, 0xffd98a, 0xffb347]
const shade = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex()
type HouseOpts = { lights?: boolean }

const finish = (v: Voxels, inside?: (x: number, y: number, z: number) => boolean) => v.build(HV, { lightRadius: 7, lightStrength: 0.3, inside, noBack: true })

/** A string of Christmas lights, still up from last week. */
function eaveLights(v: Voxels, w: number, y: number, z: number, step = 2) {
  for (let x = -w, i = 0; x <= w; x += step, i++) v.set(x, y - (i % 2), z, [0xff4a4a, 0xffd062, 0x4fd97a, 0x5aa8ff, 0xff7fc0][i % 5], true)
}

/** Corrugated iron: ridge along x, so the street sees the whole slope. */
function yero(v: Voxels, w: number, d: number, y0: number, base: number, rise = 0.62) {
  for (let k = 0; k <= d + 2; k++) for (let x = -w - 1; x <= w + 1; x++) {
    const y = y0 + Math.floor(k * rise), rust = hash3(x >> 1, k >> 2, w + y0) > 0.72
    const c = rust ? pick([0x9a5a38, 0x7f4630], hash3(x, k, 3)) : shade(base, x % 2 === 0 ? 1 : 0.78)
    for (const s of [-1, 1]) { v.set(x, y, s * (d + 2 - k), c); if (k > 0) v.set(x, y - 1, s * (d + 2 - k), shade(c, 0.7)) }
  }
}

/** Hipped roof, in clay tile or thatch. */
function hip(v: Voxels, w: number, d: number, y0: number, colors: number[], steep = 1) {
  for (let k = 0; ; k++) {
    const e = Math.floor(k / steep), a = w - e, b = d - e
    if (a < 0 || b < 0) break
    for (let x = -a; x <= a; x++) for (let z = -b; z <= b; z++) if (Math.abs(x) >= a - 1 || Math.abs(z) >= b - 1 || k === 0) v.set(x, y0 + k, z, colors[(Math.floor(hash3(x, k, z) * 2) + (Math.abs(x) === a ? z : x) + 40) % colors.length])
  }
}

/** Bahay na bato: stone below, wide wooden storey with capiz windows above. */
export function buildBahayNaBato(o: { w: number; d: number; wood: number; roof: number[] } & HouseOpts) {
  const v = new Voxels(), { w, d } = o
  for (let y = 0; y < 8; y++) for (let x = -w; x <= w; x++) for (let z = -d; z <= d; z++) if (Math.abs(x) === w || Math.abs(z) === d) v.set(x, y, z, pick([0xb9a683, 0xa8956f, 0xc7b591], hash3((x + z) >> 1, y, 2)))
  // Arched doorway and barred windows on the ground floor.
  for (let x = -2; x <= 2; x++) for (let y = 0; y < 7; y++) if (y < 6 || Math.abs(x) < 2) v.set(x, y, d, x === 0 ? 0x3a2016 : 0x5b3422)
  for (const c of [-w + 3, w - 3]) for (let x = -1; x <= 1; x++) for (let y = 2; y <= 5; y++) v.set(c + x, y, d, x === 0 ? 0x3a2016 : pick(LIT, hash3(x, y, c)), x !== 0)
  const W = w + 1, D = d + 1
  for (let y = 8; y < 18; y++) for (let x = -W; x <= W; x++) for (let z = -D; z <= D; z++) {
    const ex = Math.abs(x) === W, ez = Math.abs(z) === D
    if (!ex && !ez && y !== 8) continue
    const i = ez ? x + W : z + D, post = i % 6 === 0 || (ex && ez)
    if (y === 8 || y === 17) v.set(x, y, z, shade(o.wood, 0.7))
    else if (post) v.set(x, y, z, shade(o.wood, 0.85))
    else if (y >= 11 && y <= 15) {
      // Small panes of shell in a wooden lattice.
      const bar = i % 2 === 0 && y % 2 === 0
      v.set(x, y, z, bar ? shade(o.wood, 1.1) : pick([0xffe6b4, 0xffd891, 0xfff0cc], hash3(i, y, 4)), !bar)
    } else if (y === 9) v.set(x, y, z, i % 2 ? 0xffc766 : shade(o.wood, 0.9), i % 2 === 1)
    else v.set(x, y, z, o.wood)
  }
  hip(v, W + 3, D + 3, 18, o.roof, 1)
  if (o.lights !== false) eaveLights(v, W + 2, 17, D + 3)
  return finish(v, (x, y, z) => (y >= 0 && y < 8 && Math.abs(x) < w && Math.abs(z) < d) || (y > 8 && y < 18 && Math.abs(x) < W && Math.abs(z) < D))
}

/** The painted hollow-block house on every street in the nineties. */
export function buildBarangayHouse(o: { w: number; d: number; h: number; paint: number; roof: number; two?: boolean } & HouseOpts) {
  const v = new Voxels(), { w, d } = o
  const H = o.two ? o.h * 2 : o.h
  for (let y = 0; y < H; y++) for (let x = -w; x <= w; x++) for (let z = -d; z <= d; z++) {
    if (Math.abs(x) !== w && Math.abs(z) !== d) continue
    const bare = y < 2 || (o.two && y === o.h)
    v.set(x, y, z, bare ? pick([0x8f8b86, 0x7d7a77], hash3(x + z, y, 1)) : hash3((x + z) >> 1, y >> 1, w) > 0.93 ? shade(o.paint, 0.7) : shade(o.paint, 0.95 + 0.1 * hash3(x, y, z)))
  }
  // Jalousies: strips of light between glass slats.
  const jal = (cx: number, y0: number, face: 1 | 0) => {
    for (let y = y0; y < y0 + 4; y++) for (let i = -1; i <= 1; i++) for (const s of face ? [1] : [-1, 1]) {
      const c = y % 2 ? pick(LIT, hash3(i, y, cx)) : 0x8fb3b8
      if (face) v.set(cx + i, y, d, c, y % 2 === 1)
      else v.set(s * w, y, cx + i, c, y % 2 === 1)
    }
  }
  for (let f = 0; f < (o.two ? 2 : 1); f++) { const y = 3 + f * o.h; jal(-w + 3, y, 1); jal(w - 3, y, 1); jal(0, y, 0) }
  v.box(-1, 0, d, 1, 5, d, 0x6a3b28); v.set(1, 3, d, 0xffc64a)
  v.box(-3, 6, d + 1, 3, 6, d + 2, shade(o.roof, 0.8))
  if (o.two) for (let x = -w; x <= w; x++) { v.set(x, o.h, d + 1, 0x8f8b86); v.set(x, o.h, d + 2, 0x8f8b86); v.set(x, o.h + 2, d + 2, 0xe8e2d2); if (x % 2 === 0) v.set(x, o.h + 1, d + 2, 0xe8e2d2) }
  yero(v, w, d, H, o.roof)
  for (let y = H; y < H + 5; y++) for (const s of [-1, 1]) for (let z = -d; z <= d; z++) if ((d + 2 - Math.abs(z)) * 0.62 > y - H + 1) v.set(s * w, y, z, shade(o.paint, 0.9))
  if (o.lights !== false) eaveLights(v, w, H - 1, d + 2)
  return finish(v, (x, y, z) => y >= 0 && y < H && Math.abs(x) < w && Math.abs(z) < d)
}

/** Bahay kubo: bamboo, woven sawali and a nipa roof, up on stilts. */
export function buildKubo() {
  const v = new Voxels()
  const w = 7, d = 6, straw = [0xb08a4e, 0x9a763f, 0xc49c5c, 0x866436]
  for (const x of [-w, 0, w]) for (const z of [-d, d]) v.box(x, 0, z, x, 5, z, 0x8a6a3a)
  v.box(-w - 1, 5, -d - 1, w + 1, 5, d + 1, 0xa88048)
  for (let y = 6; y < 13; y++) for (let x = -w; x <= w; x++) for (let z = -d; z <= d; z++) {
    if (Math.abs(x) !== w && Math.abs(z) !== d) continue
    v.set(x, y, z, Math.abs(x) === w && Math.abs(z) === d ? 0x8a6a3a : ((x + z) >> 1) + y & 1 ? 0xd2ae6d : 0xb98f50)
  }
  for (const c of [-4, 4]) {
    v.box(c - 1, 8, d, c + 1, 10, d, 0xffcf7a, true)
    // Awning shutter propped open with a stick.
    for (let k = 0; k < 3; k++) v.box(c - 2, 11 - (k >> 1), d + 1 + k, c + 2, 11 - (k >> 1), d + 1 + k, 0x9a763f)
  }
  v.box(-1, 6, d, 1, 11, d, 0x5a3a20)
  for (let k = 0; k < 5; k++) v.box(-1, 5 - k, d + 2 + k, 1, 5 - k, d + 2 + k, 0xb08a4e)
  hip(v, w + 3, d + 3, 13, straw, 1.35)
  return finish(v, (x, y, z) => y > 5 && y < 13 && Math.abs(x) < w && Math.abs(z) < d)
}

/** Sari-sari store: a lit counter behind a grille, packets hanging in rows. */
export function buildStore() {
  const v = new Voxels()
  const w = 7, d = 5
  const goods = [0xe5342f, 0xffc62e, 0x2f9e58, 0x2f6fd8, 0xff7fb5, 0xf4ead0, 0xff8a2b, 0x8a4fd0]
  for (let y = 0; y < 11; y++) for (let x = -w; x <= w; x++) for (let z = -d; z <= d; z++) {
    if (Math.abs(x) !== w && Math.abs(z) !== d) continue
    const open = z === d && Math.abs(x) < w - 1 && y >= 4 && y <= 9
    if (open) continue
    v.set(x, y, z, y < 4 && z === d ? (x % 2 ? 0x2f8f6a : 0x38a57c) : pick([0x3fae86, 0x379b77], hash3(x, y, z)))
  }
  for (let x = -w + 1; x < w; x++) for (let y = 4; y <= 9; y++) {
    const shelf = y % 3 === 1
    v.set(x, y, d - 2, shelf ? 0x8a5a34 : pick(goods, hash3(x >> 1, y, 8)), !shelf && hash3(x, y, 5) > 0.35)
    if (x % 3 === 0) v.set(x, y, d, 0xe8e2d2)
  }
  for (let x = -w + 2; x < w - 1; x++) if (x % 3) for (let y = 8; y <= 9; y++) v.set(x, y, d, goods[(x + 20 + (y === 8 ? 3 : 0)) % 8])
  v.box(-w + 1, 9, d - 3, w - 1, 9, d - 3, 0xfff0c0, true)
  v.box(-w, 3, d + 1, w, 3, d + 1, 0x9a6a3c)
  // Glass jars of candy along the counter.
  for (const x of [-4, -2, 3]) { v.set(x, 4, d + 1, goods[(x + 9) % 8], true); v.set(x, 5, d + 1, 0xd3202f) }
  for (let k = 0; k < 4; k++) for (let x = -w - 1; x <= w + 1; x++) v.set(x, 11 - (k >> 1), d + 1 + k, (x + 20) % 4 < 2 ? 0xe5342f : 0xfff1d6)
  v.box(-w, 12, d, w, 18, d, 0xffcf2e).box(-w, 12, d, w, 12, d, 0xd3202f).box(-w, 18, d, w, 18, d, 0xd3202f)
  yero(v, w, d - 1, 12, 0x8fa0a8, 0.3)
  // A bench for waiting, and for tsismis.
  v.box(-w, 2, d + 4, -w + 6, 2, d + 4, 0xa87445).box(-w, 0, d + 4, -w, 1, d + 4, 0x7a5230).box(-w + 6, 0, d + 4, -w + 6, 1, d + 4, 0x7a5230)
  return v.build(HV, { lightRadius: 6, lightStrength: 0.3, noBack: true })
}

/* ---------------------------------------------------------- on the street */

/** A jeepney, facing +x. Every stripe is a different colour, as it should be. */
export function buildJeepney() {
  const v = new Voxels()
  const chrome = [0xd6dde6, 0xb9c3cf]
  for (const x of [-13, 14]) for (const z of [-7, 7]) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const r = Math.hypot(a, b); if (r < 3.4) v.set(x + a, 3 + b, z, r < 1.5 ? 0xd6dde6 : 0x1d1d28) }
  const stripes = [0xd3202f, 0xffc62e, 0x2f6fd8, 0xfff1d6, 0x2f9e58]
  // Long passenger body.
  for (let x = -22; x <= 8; x++) for (let z = -7; z <= 7; z++) for (let y = 4; y <= 20; y++) {
    const side = Math.abs(z) === 7, end = x === -22 || x === 8
    if (y === 4) { v.set(x, y, z, 0x2a2a38); continue }
    if (y >= 19) { v.set(x, y, z, y === 19 ? (Math.floor((x + 40) / 3) % 2 ? 0xd3202f : 0xffc62e) : 0xe8edf2); continue }
    if (!side && !(end && y < 11)) continue
    if (y < 11) v.set(x, y, z, side ? (y === 10 || y === 5 ? pick(chrome, hash3(x, y, 1)) : stripes[(y - 6 + Math.floor((x + 40) / 9)) % 5]) : pick(chrome, hash3(z, y, 1)))
    else if ((x + 22) % 6 === 0 || end) v.set(x, y, z, 0xd6dde6)
    else if (y === 18) v.set(x, y, z, (x + 40) % 2 ? 0xff7fb5 : 0xffd062)
  }
  v.box(-20, 18, -5, 6, 18, 5, 0xffd98a, true)
  v.box(-20, 9, -5, 6, 9, -4, 0x8a2436).box(-20, 9, 4, 6, 9, 5, 0x8a2436)
  // Passengers.
  for (const x of [-17, -11, -5, 1]) for (const z of [-4, 4]) { v.box(x - 1, 10, z - 1, x + 1, 12, z + 1, pick(stripes, hash3(x, z, 3))); v.box(x - 1, 13, z - 1, x + 1, 15, z + 1, pick([0xf2b585, 0xe9a875, 0xf7c79c], hash3(z, x, 5))); v.box(x - 1, 15, z - 1, x + 1, 16, z + 1, 0x2a1a20) }
  // Hood, grille, lamps and a pair of chrome horses.
  for (let x = 9; x <= 21; x++) for (let z = -6; z <= 6; z++) for (let y = 4; y <= 11; y++) if (Math.abs(z) === 6 || y === 11 || x === 21) v.set(x, y, z, x === 21 ? (z % 2 ? 0x59606c : 0xe8edf2) : y > 9 ? pick(chrome, hash3(x, y, z)) : stripes[(y + (x >> 2)) % 5])
  v.box(9, 12, -6, 9, 17, 6, 0x9fd8e8)
  for (const z of [-5, 5]) { v.box(22, 7, z - 1, 22, 9, z + 1, 0xfff1c9, true); v.box(17, 12, z, 19, 13, z, 0xe8edf2); v.box(19, 14, z, 20, 15, z, 0xe8edf2) }
  v.box(22, 4, -7, 22, 5, 7, 0xe8edf2)
  v.box(4, 21, -6, 5, 25, 6, 0x1b2f7a)
  for (let z = -5; z <= 5; z += 2) v.set(6, 23, z, 0xffd062, true)
  for (let x = -20; x <= 6; x += 3) v.set(x, 21, 7, [0xff4a4a, 0xffd062, 0x4fd97a, 0x5aa8ff][(x + 20) / 3 % 4], true)
  return v.build(0.1, { lightRadius: 7, lightStrength: 0.1 })
}

export function buildTricycle() {
  const v = new Voxels()
  const wheel = (x: number, z: number) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.hypot(a, b) < 2.5) v.set(x + a, 2 + b, z, Math.hypot(a, b) < 1 ? 0xd6dde6 : 0x1d1d28) }
  wheel(-7, 5); wheel(8, 5); wheel(0, -6)
  v.box(-6, 5, 5, 6, 6, 5, 0xd3202f).box(6, 7, 5, 6, 10, 5, 0xb9c3cf).box(6, 11, 3, 6, 11, 7, 0x1d1d28)
  v.box(9, 6, 5, 9, 7, 5, 0xfff1c9, true)
  v.box(-2, 7, 4, 1, 11, 6, 0x2f9e58).box(-1, 12, 4, 1, 14, 6, 0xf2b585).box(-1, 14, 4, 1, 15, 6, 0x2a1a20)
  for (let x = -6; x <= 7; x++) for (let z = -6; z <= 2; z++) { v.set(x, 3, z, 0x2a2a38); if (x === 7 || z === -6 || x === -6) for (let y = 4; y <= 7; y++) v.set(x, y, z, [0x2f6fd8, 0xffc62e, 0xd3202f, 0xfff1d6][y - 4]) }
  for (const x of [-6, 7]) for (const z of [-6, 2]) v.box(x, 8, z, x, 13, z, 0xd6dde6)
  v.box(-7, 14, -7, 8, 14, 3, 0xffc62e).box(-7, 15, -6, 8, 15, 2, 0x2f6fd8)
  return v.build(0.1, { lightRadius: 5, lightStrength: 0.1 })
}

/** Sorbetes: the painted ice cream cart, with its umbrella. */
export function buildSorbetes() {
  const v = new Voxels()
  for (const z of [-5, 5]) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const r = Math.hypot(a, b); if (r < 4.5 && (r > 3.2 || a === 0 || b === 0)) v.set(a, 4 + b, z, 0xd3202f) }
  for (let x = -8; x <= 8; x++) for (let z = -4; z <= 4; z++) for (let y = 5; y <= 11; y++) if (Math.abs(x) === 8 || Math.abs(z) === 4 || y === 11) v.set(x, y, z, y === 11 ? 0xfff1d6 : [0xfff1d6, 0xff7fb5, 0xffd062, 0x4fb8d8, 0x4fb86a][(y + ((x + 16) >> 2)) % 5])
  for (const [x, c] of [[-5, 0xd6dde6], [0, 0xd6dde6], [5, 0xd6dde6]]) { v.box(x - 1, 12, -1, x + 1, 13, 1, c); v.set(x, 14, 0, 0xffc64a) }
  v.box(0, 12, -3, 0, 24, -3, 0xe8e2d2)
  for (let k = 0; k < 4; k++) { const R = 9 - k * 2.4; for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) if (Math.hypot(x, z) < R) v.set(x, 23 + k, z - 3, Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 2 ? 0xe5342f : 0xfff1d6) }
  return v.build(0.085).solid
}

export function buildDog() {
  const v = new Voxels()
  const c = 0xb9773f
  v.box(-5, 4, -1, 4, 7, 2, c).box(-5, 4, -1, 3, 4, 2, 0xe8cfa0)
  for (const x of [-5, 3]) for (const z of [-1, 2]) v.box(x, 0, z, x + 1, 3, z, c)
  v.box(4, 7, -1, 8, 10, 2, c).box(8, 7, 0, 10, 8, 1, 0xe8cfa0).set(10, 8, 0, 0x20202e)
  v.set(5, 11, -1, 0x8a5228).set(5, 11, 2, 0x8a5228).set(8, 9, -1, 0x20202e).set(8, 9, 2, 0x20202e)
  v.box(-6, 7, 0, -6, 9, 1, c).box(-7, 9, 0, -7, 11, 1, 0xe8cfa0)
  return v.build(0.07).solid
}

/** Half a basketball court belongs on every Philippine street. */
export function buildHoop() {
  const v = new Voxels()
  v.box(0, 0, 0, 1, 30, 1, 0x8a6a4a)
  v.box(-7, 24, 2, 8, 34, 2, 0xe8e2d2)
  for (let x = -7; x <= 8; x++) for (let y = 24; y <= 34; y++) if (x === -7 || x === 8 || y === 24 || y === 34) v.set(x, y, 2, 0x2f6fd8)
  v.box(-2, 26, 2, 3, 30, 2, 0xd3202f).box(-1, 27, 2, 2, 29, 2, 0xe8e2d2)
  for (let x = -2; x <= 3; x++) for (let z = 3; z <= 8; z++) if (x === -2 || x === 3 || z === 8) { v.set(x, 26, z, 0xff7a2b); if ((x + z) % 2) for (let y = 23; y < 26; y++) v.set(x, y, z, 0xf4f0e4) }
  return v.build(0.1).solid
}

/** Wooden electric post with crossarms, a transformer and a street lamp. */
export function buildPost() {
  const v = new Voxels()
  v.box(-1, 0, -1, 0, 46, 0, 0x6a5240)
  for (const y of [38, 43]) { v.box(-8, y, -1, 7, y, -1, 0x57432f); for (const x of [-8, -4, 3, 7]) v.set(x, y + 1, -1, 0xd8e4e0) }
  v.box(2, 30, -1, 5, 36, 2, 0x8a939c).box(2, 36, -1, 5, 36, 2, 0x6b747d)
  v.box(-1, 33, 1, -1, 33, 9, 0x8a939c)
  v.box(-3, 32, 8, 1, 32, 11, 0x5f6870).box(-2, 31, 8, 0, 31, 11, 0xffe0a0, true)
  // Posters and an election-season bit of tape nobody removed.
  v.box(-1, 9, 1, 0, 13, 1, 0xffd062).box(-1, 11, 1, 0, 12, 1, 0xd3202f)
  return v.build(0.13, { lightRadius: 9, lightStrength: 0.12 })
}
export const POST_TOP = 43 * 0.13

export function buildPalm(seed: number, height: number) {
  const v = new Voxels()
  const r = makeRng(seed), lean = (r() - 0.5) * 9
  let tx = 0
  for (let y = 0; y < height; y++) { tx = Math.round(lean * (y / height) ** 1.7); v.box(tx, y, 0, tx + 1, y, 1, y % 3 ? 0x8a6a48 : 0x6f5238) }
  const greens = [0x2f8a48, 0x257a40, 0x3b9c54]
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * Math.PI * 2 + r() * 0.4, len = 12 + r() * 4, up = 3 + r() * 4
    for (let k = 0; k < len; k++) {
      const t = k / len, x = tx + Math.round(Math.cos(a) * k), z = Math.round(Math.sin(a) * k), y = height + Math.round(up * Math.sin(t * 2.1) - t * t * 11)
      v.set(x, y, z, greens[f % 3])
      if (k > 1) for (const s of [-1, 1]) { const lx = x + Math.round(-Math.sin(a) * s), lz = z + Math.round(Math.cos(a) * s); if (k % 3) v.set(lx, y - 1, lz, shade(greens[(f + 1) % 3], 0.85)) }
    }
  }
  for (const [x, z] of [[-1, 1], [2, 0], [0, 2], [1, -1]]) v.box(tx + x, height - 2, z, tx + x + 1, height - 1, z + 1, 0x9a7a3a)
  return v.build(0.17).solid
}

/** Kids and grown-ups in polka dots, some with a torotot raised. */
export const SKIN_TONES = [0xf2b585, 0xe9a875, 0xf7c79c, 0xdf9d6a, 0xf4bd8f, 0xeeb07e]
export function buildPerson() {
  const coat = new Voxels(), rest = new Voxels(), horn = new Voxels(), skin = new Voxels()
  // Skin is left white and tinted for each person.
  const W = 0xffffff
  skin.box(-2, 0, -1, -1, 1, 1, W).box(1, 0, -1, 2, 1, 1, W).box(-3, 6, 0, -3, 10, 0, W).box(3, 6, 0, 3, 8, 0, W).box(-2, 9, -1, 2, 11, 2, W)
  rest.box(-2, 2, -1, -1, 3, 1, 0x34406e).box(1, 2, -1, 2, 3, 1, 0x34406e)
  for (let x = -2; x <= 2; x++) for (let y = 4; y <= 8; y++) for (let z = -1; z <= 1; z++) ((x + y * 2 + z + 40) % 4 === 0 ? rest : coat).set(x, y, z, 0xfff6e0)
  rest.box(-2, 12, -2, 2, 13, 2, 0x2a1a1c).box(-2, 10, -2, 2, 13, -2, 0x2a1a1c)
  rest.set(-1, 10, 3, 0x1f1418).set(1, 10, 3, 0x1f1418)
  for (let k = 0; k < 5; k++) { const e = k > 3 ? 1 : 0; horn.box(-e, 10 + (k >> 1) - e, 3 + k, e, 10 + (k >> 1) + e, 3 + k, k % 2 ? 0xe5342f : 0xffd062) }
  return { coat: coat.build(0.088).solid, rest: rest.build(0.088).solid, horn: horn.build(0.088).solid, skin: skin.build(0.088).solid }
}

/* ------------------------------------------------------------ media noche */

export const FV = 0.082
/** Twelve round fruits, one for each month. */
export const FRUITS = ['dalandan', 'mansanas', 'pakwan', 'melon', 'santol', 'bayabas', 'rambutan', 'lansones', 'mangosteen', 'suha', 'ubas', 'kiat-kiat'] as const

export function buildFruit(i: number) {
  const v = new Voxels()
  const kind = FRUITS[i]
  const ball = (cx: number, cy: number, cz: number, R: number, paint: (x: number, y: number, z: number) => number, squash = 1) => {
    const n = Math.ceil(R)
    for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) if (Math.hypot(x, y / squash, z) <= R + 0.25) v.set(cx + x, cy + y, cz + z, paint(x, y, z))
  }
  const speck = (cs: number[]) => (x: number, y: number, z: number) => pick(cs, hash3(x + i * 9, y, z))
  const leaf = (y: number) => { v.set(0, y, 0, 0x5a3a20); v.set(1, y, 0, 0x3b9c54).set(2, y, 1, 0x2f8a48).set(-1, y, 1, 0x3b9c54) }
  if (kind === 'dalandan') { ball(0, 4, 0, 4, speck([0x7fae3a, 0x94b83e, 0xc9b83a, 0x86b03a])); leaf(9) }
  if (kind === 'mansanas') { ball(0, 4, 0, 4, (x, y, z) => (y > 2 && Math.hypot(x, z) < 2 ? 0xe8b04a : pick([0xd3202f, 0xc01828, 0xe03a3a], hash3(x, y, z)))); leaf(8) }
  if (kind === 'pakwan') { ball(0, 5, 0, 5, (x, _y, z) => (Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6) % 2 ? 0x1f6a38 : 0x5fae4a)); v.set(0, 11, 0, 0x5a7a3a) }
  if (kind === 'melon') { ball(0, 4, 0, 4.4, (x, y, z) => ((x + y + z + 30) % 3 === 0 ? 0xf2e2b0 : 0xd8b468)); v.set(0, 9, 0, 0x6a7a3a) }
  if (kind === 'santol') { ball(0, 4, 0, 4, speck([0xe0a83a, 0xd49a30, 0xe8b850]), 0.9); leaf(8) }
  if (kind === 'bayabas') { ball(0, 4, 0, 3.7, speck([0x9cc84a, 0x8cba42, 0xaed65a])); v.box(-1, 8, 0, 1, 8, 0, 0x5a4a2a) }
  if (kind === 'rambutan') for (const [x, y, z] of [[-3, 3, 1], [3, 3, 1], [0, 3, -3], [0, 7, 0]]) { ball(x, y, z, 2.3, speck([0xd3283a, 0xe0453a, 0xc01c34])); for (const [a, b, c] of [[3, 0, 0], [-3, 0, 0], [0, 3, 0], [0, 0, 3], [2, 2, 0], [-2, 2, 0]]) v.set(x + a, y + b, z + c, 0x9ab84a) }
  if (kind === 'lansones') for (const [x, y, z] of [[-3, 2, 1], [0, 2, 3], [3, 2, 1], [-1, 2, -3], [2, 2, -3], [-1, 5, 0], [2, 5, 1], [0, 8, 0]]) ball(x, y, z, 1.6, speck([0xe0c07a, 0xd4b068, 0xeccf90]))
  if (kind === 'mangosteen') { ball(0, 4, 0, 4, speck([0x4a1a3a, 0x5a2244, 0x3f1532]), 0.95); v.box(-2, 8, -2, 2, 8, 2, 0x7fae4a).set(0, 9, 0, 0x5a7a3a) }
  if (kind === 'suha') { ball(0, 5, 0, 5, speck([0xc4d25a, 0xb6c64e, 0xd2dc70])); leaf(11) }
  if (kind === 'ubas') { let n = 0; for (let y = 0; y < 5; y++) { const R = 1 + y * 0.85; for (let a = 0; a < 3 + y * 2; a++) { const t = (a / (3 + y * 2)) * 6.283 + y; ball(Math.round(Math.cos(t) * R), 1 + y * 2, Math.round(Math.sin(t) * R), 1, () => [0x6a2a8a, 0x7f3aa0, 0x5a2278][n++ % 3]) } } leaf(12) }
  if (kind === 'kiat-kiat') for (const [x, y, z] of [[-3, 2, 1], [3, 2, 1], [0, 2, -3], [0, 6, 0]]) { ball(x, y, z, 2.4, speck([0xff8a1e, 0xff9c32, 0xf57c14])); v.set(x, y + 3, z, 0x3b9c54) }
  return v.build(FV).solid
}

/** The long table, under a flowered plastic cover. */
export function buildTable(half: number) {
  const v = new Voxels()
  const d = 9
  for (let x = -half; x <= half; x++) for (let z = -d; z <= d; z++) {
    const f = (x + 400) % 7, g = (z + 70) % 7
    const c = f === 3 && g === 3 ? 0xffd062 : Math.abs(f - 3) + Math.abs(g - 3) === 1 ? 0xe5487f : (f + g) % 7 === 0 ? 0x4fae6a : 0xfff6e0
    v.set(x, 9, z, c)
    if (Math.abs(z) === d || Math.abs(x) === half) for (let y = 6 - (x + 400) % 2; y < 9; y++) v.set(x, y, z, y < 6 ? 0xe5487f : (x + z + 400) % 5 === 0 ? 0xe5487f : 0xfff6e0)
  }
  // A raised shelf at the back, so every fruit gets seen.
  v.box(-half + 1, 10, -d + 1, half - 1, 14, -1, 0xa87445).box(-half + 1, 15, -d + 1, half - 1, 15, -1, 0xd8a868)
  for (const x of [-half + 2, 0, half - 2]) for (const z of [-d + 2, d - 2]) v.box(x, 0, z, x + 1, 8, z, 0x7a5230)
  return v.build(0.09).solid
}

/** Bilao: the woven tray each fruit sits on. */
export function buildBilao() {
  const v = new Voxels()
  for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) { const r = Math.hypot(x, z); if (r < 7.3) { v.set(x, 0, z, (x + z + 20) % 2 ? 0xd2ae6d : 0xb98f50); if (r > 6.2) v.set(x, 1, z, 0x9a763f) } }
  return v.build(FV).solid
}

/* ----------------------------------------------------- digits and letters */

const FONT: Record<string, string[]> = {
  '0': ['011110', '111111', '110011', '110011', '110011', '110011', '110011', '111111', '011110'],
  '1': ['001100', '011100', '111100', '001100', '001100', '001100', '001100', '111111', '111111'],
  '2': ['011110', '111111', '110011', '000011', '000110', '001100', '011000', '111111', '111111'],
  '3': ['111110', '111111', '000011', '000011', '011110', '000011', '000011', '111111', '111110'],
  '4': ['110011', '110011', '110011', '110011', '111111', '111111', '000011', '000011', '000011'],
  '5': ['111111', '111111', '110000', '111110', '111111', '000011', '000011', '111111', '111110'],
  '6': ['011110', '111110', '110000', '111110', '111111', '110011', '110011', '111111', '011110'],
  '7': ['111111', '111111', '000011', '000110', '000110', '001100', '001100', '011000', '011000'],
  '8': ['011110', '111111', '110011', '110011', '011110', '110011', '110011', '111111', '011110'],
  '9': ['011110', '111111', '110011', '110011', '111111', '011111', '000011', '011111', '011110'],
  ':': ['00', '00', '11', '11', '00', '11', '11', '00', '00'],
  A: ['011110', '111111', '110011', '110011', '111111', '111111', '110011', '110011', '110011'],
  M: ['11000011', '11100111', '11111111', '11011011', '11000011', '11000011', '11000011', '11000011', '11000011'],
  I: ['1111', '1111', '0110', '0110', '0110', '0110', '0110', '1111', '1111'],
  G: ['011110', '111111', '110011', '110000', '110111', '110111', '110011', '111111', '011110'],
  O: ['011110', '111111', '110011', '110011', '110011', '110011', '110011', '111111', '011110'],
  B: ['111110', '111111', '110011', '110011', '111110', '110011', '110011', '111111', '111110'],
  T: ['111111', '111111', '001100', '001100', '001100', '001100', '001100', '001100', '001100'],
  N: ['1100011', '1110011', '1111011', '1111011', '1101111', '1101111', '1100111', '1100011', '1100011'],
}

const SMALL: Record<string, string[]> = {
  ' ': ['00', '00', '00', '00', '00'], J: ['001', '001', '001', '101', '010'], U: ['101', '101', '101', '101', '111'],
  A: ['010', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'], W: ['10001', '10001', '10101', '11011', '10001'],
  O: ['010', '101', '101', '101', '010'], S: ['011', '100', '010', '001', '110'], M: ['10001', '11011', '10101', '10001', '10001'],
  I: ['111', '010', '010', '010', '111'], N: ['1001', '1101', '1011', '1001', '1001'], E: ['111', '100', '110', '100', '111'],
  G: ['011', '100', '101', '101', '011'], T: ['111', '010', '010', '010', '010'], D: ['110', '101', '101', '101', '110'], H: ['101', '101', '111', '101', '101'],
}

/** A small one-colour caption such as ARAW, centred on x = 0. */
export function buildLabel(text: string, color = 0x9df5ee) {
  const v = new Voxels()
  let x = 0
  for (const ch of text) { const g = SMALL[ch]; g.forEach((row, r) => [...row].forEach((c, i) => { if (c === '1') v.set(x + i, 4 - r, 0, color, true) })); x += g[0].length + 1 }
  const g = v.build(1, { lights: [] }).glow!
  g.translate(-(x - 2) / 2, 0, 0)
  return g
}

/** Pixel centres of some text, scaled to roughly -1..1, for fireworks. */
export function textPoints(text: string): [number, number][] {
  const out: [number, number][] = []
  const w = [...text].reduce((n, c) => n + FONT[c][0].length + 1, -1)
  let x = 0
  for (const ch of text) { FONT[ch].forEach((row, r) => [...row].forEach((c, i) => { if (c === '1') out.push([((x + i + 0.5) / w) * 2 - 1, ((4 - r) / w) * 2]) })); x += FONT[ch][0].length + 1 }
  return out
}

export interface Letter { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry; x: number; w: number }

/** Lay a word out as individual voxel letters, centred on x = 0, in voxel units. */
export function buildWord(word: string): { letters: Letter[]; width: number } {
  const total = [...word].reduce((n, ch) => n + (ch === ' ' ? 4 : FONT[ch][0].length + 1), -1)
  let cursor = -total / 2
  const letters: Letter[] = []
  for (const ch of word) {
    if (ch === ' ') { cursor += 4; continue }
    const rows = FONT[ch]
    const w = rows[0].length
    const v = new Voxels()
    rows.forEach((row, r) => {
      for (let i = 0; i < w; i++) {
        if (row[i] !== '1') continue
        const y = 8 - r
        const face = r < 3 ? 0xfff4cf : r < 6 ? 0xffd975 : 0xffab4f
        v.set(i, y, 1, face, true)
        v.box(i, y, -1, i, y, 0, 0x9c2630)
      }
    })
    const m = v.build(1, { lights: [] })
    letters.push({ solid: m.solid, glow: m.glow!, x: cursor, w })
    cursor += w + 1
  }
  return { letters, width: total }
}

/** One centred glyph, for the slots of the countdown. */
export function buildGlyph(ch: string) {
  const l = buildWord(ch).letters[0]
  return { solid: l.solid, glow: l.glow, w: l.w }
}

/** Voxel size for the food: fine enough for a lechon smaller than the people eating it. */
export const EV = 0.055

/** A small lechon, about as long as a seated person is tall. Head to the right. */
export function buildLechon() {
  const v = new Voxels()
  const skin = [0xb8481a, 0xa93e16, 0xc65820], deep = 0x8a3012
  const lump = (cx: number, cy: number, rx: number, ry: number, rz: number) => {
    for (let x = -Math.ceil(rx); x <= rx; x++) for (let y = -Math.ceil(ry); y <= ry; y++) for (let z = -Math.ceil(rz); z <= rz; z++) {
      if ((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2 > 1.08) continue
      const up = y / ry
      v.set(cx + x, cy + y, z, up > 0.25 && up < 0.8 && z > 0 && hash3(cx + x, y, z) > 0.3 ? 0xf4a04a : up < -0.4 ? deep : pick(skin, hash3(cx + x, y, z)))
    }
  }
  lump(-2, 4, 8, 3, 3)
  lump(7, 5, 3.2, 3, 2.8)
  for (let y = 1; y <= 8; y++) for (let z = -3; z <= 3; z++) if (v.has(4, y, z)) v.set(4, y, z, 0x7c2a10)
  v.box(10, 3, -1, 11, 5, 1, 0xcf6a28).box(12, 3, -1, 12, 5, 1, 0xf2b27a).set(12, 4, -1, 0x4a1a0a).set(12, 4, 1, 0x4a1a0a)
  for (const s of [-1, 1]) {
    v.box(8, 6, s * 3, 9, 6, s * 3, 0x2a0e06)
    v.box(5, 8, s * 2, 7, 8, s * 2, 0x9a3614).box(5, 9, s * 2, 6, 9, s * 2, 0x9a3614).set(5, 10, s * 2, 0x9a3614)
    v.box(3, 1, s * 3, 8, 1, s * 3, 0xc65820).box(9, 1, s * 3, 10, 1, s * 3, 0x5e200c)
    v.box(-11, 1, s * 3, -6, 1, s * 3, 0xc65820).box(-13, 1, s * 3, -12, 1, s * 3, 0x5e200c)
  }
  v.set(-11, 5, 0, 0xc65820).set(-12, 6, 0, 0xc65820).set(-11, 7, 0, 0xc65820)
  return v.build(EV).solid
}

/** A low bamboo table laid with banana leaves and shared food, kamayan style. */
export const FEAST_TOP = 0.44
export function buildFeastTable(small: boolean) {
  const v = new Voxels()
  const W = small ? 27 : 40, D = 9, side = small ? 19 : 21
  for (let x = -W; x <= W; x++) for (let z = -D; z <= D; z++) {
    v.set(x, -1, z, Math.abs(x) % 10 === 0 ? 0xa8843e : z % 2 ? 0xd9b866 : 0xc7a453)
    // Banana leaves run the length of the table, with torn, scalloped edges.
    if (Math.abs(x) < W - 1 && Math.abs(z) < 8 - (Math.abs(x) % 9 === 0 ? 2 : 0)) v.set(x, 0, z, z === 0 ? 0xb6d86a : (x + z + 80) % 3 ? 0x3f9a45 : 0x2f8038)
  }
  for (const x of [-W + 2, W - 3]) for (const z of [-D + 1, D - 2]) v.box(x, -8, z, x + 1, -2, z + 1, 0xa8843e)
  const disc = (cx: number, cz: number, r: number, y: number, c: (x: number, z: number) => number) => {
    for (let x = -Math.ceil(r); x <= r; x++) for (let z = -Math.ceil(r); z <= r; z++) if (Math.hypot(x, z) <= r + 0.2) v.set(cx + x, y, cz + z, c(x, z))
  }
  // Pancit in a bilao, for long life.
  disc(-side, 0, 5, 1, (x, z) => (Math.hypot(x, z) > 4 ? 0x9a763f : 0xd2ae6d))
  disc(-side, 0, 3.6, 2, (x, z) => pick([0xf0c860, 0xe0b048, 0xf6d880, 0x5fae4a, 0xe0703a], hash3(x, 1, z)))
  disc(-side, 0, 2, 3, (x, z) => pick([0xf0c860, 0xf6d880, 0xe0b048], hash3(x, 2, z)))
  // A mound of rice.
  for (let y = 1; y <= 4; y++) disc(side, 0, 5 - y, y, (x, z) => pick([0xffffff, 0xf4f0e4, 0xfaf6ec], hash3(x, y, z)))
  // Lumpia, stacked.
  if (!small) {
  for (const [y, n] of [[1, 3], [2, 2]]) for (let k = 0; k < n; k++) v.box(29, y, -3 + k * 2 + (y - 1), 34, y, -3 + k * 2 + (y - 1), k % 2 ? 0xd89040 : 0xc87c30)
  // Leche flan, and bottles of softdrinks.
  disc(-32, -2, 3, 1, () => 0xd6dde6); disc(-32, -2, 2.4, 2, (x, z) => (Math.hypot(x, z) > 1.5 ? 0xf0b030 : 0xb86a18))
  for (const [x, z, c] of [[-28, -5, 0x5a2a1a], [27, -5, 0xe8742a], [36, 4, 0x5a2a1a], [-36, 4, 0x3f9a45]]) { v.box(x, 1, z, x + 1, 4, z + 1, c); v.box(x, 5, z, x, 6, z, c).set(x, 7, z, 0xe8edf2) }
  }
  // Calamansi and sili tucked around the lechon.
  for (const [x, z] of [[-14, 5], [-12, 6], [14, 5], [13, -5], [16, 6]]) v.set(x, 1, z, 0x7fcf3a)
  v.box(9, 1, 6, 11, 1, 6, 0xe0301f).box(-9, 1, 6, -7, 1, 6, 0xe0301f)
  return v.build(EV).solid
}

/** Someone sitting on a low stool. The eating arm is separate, pivoting at the shoulder. */
export function buildDiner() {
  const coat = new Voxels(), rest = new Voxels(), skin = new Voxels(), arm = new Voxels(), food = new Voxels(), W = 0xffffff
  rest.box(-2, 0, -2, 2, 1, 1, 0x8a5a32)
  rest.box(-2, 2, -1, -1, 2, 3, 0x34406e).box(1, 2, -1, 2, 2, 3, 0x34406e)
  skin.box(-2, 0, 3, -1, 1, 3, W).box(1, 0, 3, 2, 1, 3, W)
  for (let x = -2; x <= 2; x++) for (let y = 3; y <= 6; y++) for (let z = -1; z <= 1; z++) ((x + y * 2 + z + 40) % 4 === 0 ? rest : coat).set(x, y, z, 0xfff6e0)
  skin.box(-3, 4, 0, -3, 6, 0, W).box(-3, 4, 1, -3, 4, 3, W).box(-2, 7, -1, 2, 9, 2, W)
  rest.box(-2, 10, -2, 2, 11, 2, 0x2a1a1c).box(-2, 8, -2, 2, 11, -2, 0x2a1a1c).set(-1, 8, 3, 0x1f1418).set(1, 8, 3, 0x1f1418)
  arm.box(0, 0, 0, 0, 0, 3, W)
  food.box(0, 1, 3, 0, 1, 4, 0xc65820).set(0, 2, 3, 0xf4a04a)
  const g = (q: Voxels) => q.build(0.088).solid
  return { coat: g(coat), rest: g(rest), skin: g(skin), arm: g(arm), food: g(food) }
}
