import * as THREE from 'three'
import { fx } from '../state/fx'
import { useStore } from '../state/store'
import { sound } from '../audio/engine'
import { textPoints } from './models'
import type { ParticlePool } from './particles'

const C = {
  gold: new THREE.Color(0xffb52e), red: new THREE.Color(0xff2f3f), green: new THREE.Color(0x35e06f),
  blue: new THREE.Color(0x3f8dff), pink: new THREE.Color(0xff5fc0), white: new THREE.Color(0xfff4dc),
}
type Hue = keyof typeof C
const HUES: Hue[] = ['gold', 'red', 'green', 'blue', 'pink', 'white']

export type Shape = 'peony' | 'ring' | 'saturn' | 'willow' | 'heart' | 'star' | 'flower' | 'parol' | 'year' | 'palm' | 'cross' | 'crackle'
const SHAPES: Shape[] = ['peony', 'ring', 'saturn', 'willow', 'heart', 'star', 'flower', 'parol', 'palm', 'cross', 'crackle']

interface Rocket { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; hue: Hue; hue2: Hue; shape: Shape; size: number; wob: number }
interface Cue { at: number; run: () => void }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const any = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** Outline points for flat, picture-like shells. */
function outline(shape: Shape): [number, number][] {
  const p: [number, number][] = []
  const line = (x0: number, y0: number, x1: number, y1: number, n: number) => {
    for (let i = 0; i < n; i++) p.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n])
  }
  if (shape === 'heart') for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2
    p.push([(16 * Math.sin(a) ** 3) / 16, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15])
  }
  if (shape === 'star') for (let i = 0; i < 10; i++) {
    const r = (k: number) => (k % 2 ? 0.42 : 1), a = (k: number) => (k / 10) * Math.PI * 2 + Math.PI / 2
    line(Math.cos(a(i)) * r(i), Math.sin(a(i)) * r(i), Math.cos(a(i + 1)) * r(i + 1), Math.sin(a(i + 1)) * r(i + 1), 6)
  }
  if (shape === 'flower') for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2, r = 0.45 + 0.55 * Math.abs(Math.cos(a * 2.5))
    p.push([Math.sin(a) * r, Math.cos(a) * r])
  }
  if (shape === 'parol') {
    for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2; p.push([Math.cos(a), Math.sin(a)]) }
    for (let i = 0; i < 10; i++) {
      const r = (k: number) => (k % 2 ? 0.38 : 0.9), a = (k: number) => (k / 10) * Math.PI * 2 + Math.PI / 2
      line(Math.cos(a(i)) * r(i), Math.sin(a(i)) * r(i), Math.cos(a(i + 1)) * r(i + 1), Math.sin(a(i + 1)) * r(i + 1), 5)
    }
    for (const s of [-1, 1]) line(s * 0.6, -0.95, s * 0.85, -1.6, 6)
  }
  if (shape === 'year') return textPoints(String(useStore.getState().year))
  return p
}

export class FireworkShow {
  private rockets: Rocket[] = []
  private cues: Cue[] = []
  private clock = 0
  private nextAmbient = 3
  private lastShape: Shape | null = null
  /** Occasional fireworks once the visitor is exploring. */
  ambient = false
  density = 1
  private right = new THREE.Vector3(1, 0, 0)
  private v = new THREE.Vector3()

  constructor(public pool: ParticlePool, private camera: THREE.PerspectiveCamera) {}

  reset() {
    this.rockets.length = 0
    this.cues.length = 0
    this.ambient = false
    this.pool.clear()
  }

  /** World point behind the church that lands at the given screen position. */
  private place(nx: number, ny: number, depth: number, out = new THREE.Vector3()) {
    const cam = this.camera
    const base = Math.hypot(cam.position.x, cam.position.z)
    this.v.set(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize()
    const flat = Math.max(0.3, Math.hypot(this.v.x, this.v.z))
    return out.copy(cam.position).addScaledVector(this.v, (base + depth) / flat)
  }

  /** Half of the smaller visible dimension at that depth, for sizing bursts. */
  private span(p: THREE.Vector3) {
    const d = p.distanceTo(this.camera.position)
    const h = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * d
    return Math.min(h, h * this.camera.aspect * 1.25)
  }

  /** Launch towards screen position (nx, ny). `size` is a fraction of the view. */
  launch(o: { x?: number; y?: number; hue?: Hue; hue2?: Hue; shape?: Shape; size?: number; dur?: number; depth?: number } = {}) {
    let shape = o.shape
    if (!shape) { do shape = any(SHAPES); while (shape === this.lastShape) }
    this.lastShape = shape
    const x = o.x ?? rand(-0.8, 0.8)
    const to = this.place(x, o.y ?? rand(0.25, 0.82), o.depth ?? rand(12, 24))
    const from = to.clone()
    from.y = 0
    const lean = rand(-3, 3)
    from.addScaledVector(this.right, lean)
    const hue = o.hue ?? any(HUES)
    this.rockets.push({ from, to, t: 0, dur: o.dur ?? rand(0.95, 1.35), hue, hue2: o.hue2 ?? any(HUES), shape, size: o.size ?? rand(0.24, 0.36), wob: rand(0, 6) })
    sound.launch(x)
  }

  at(delay: number, run: () => void) { this.cues.push({ at: this.clock + delay, run }) }

  /* ---------------------------------------------------------- sequences */

  private fan(d = 0, dir = 1) {
    const n = 7
    for (let i = 0; i < n; i++) this.at(d + i * 0.13, () => {
      const u = (i / (n - 1)) * 2 - 1
      this.launch({ x: u * 0.82 * dir, y: 0.72 - Math.abs(u) * 0.34, hue: HUES[i % 6], shape: i % 2 ? 'peony' : 'ring', size: 0.22, dur: 1 })
    })
  }
  private mirror(d: number, shape: Shape, hue: Hue, y = 0.6, size = 0.3) {
    this.at(d, () => { this.launch({ x: -0.58, y, shape, hue, size, dur: 1.1 }); this.launch({ x: 0.58, y, shape, hue, size, dur: 1.1 }) })
  }
  private massive(d: number, hue: Hue, hue2: Hue, shape: Shape = 'saturn') {
    this.at(d, () => this.launch({ x: 0, y: 0.42, hue, hue2, shape, size: 0.86, dur: 1.5, depth: 20 }))
  }
  private volley(d: number, n: number, gap: number) {
    for (let i = 0; i < n; i++) this.at(d + i * gap, () => this.launch({ size: rand(0.2, 0.34), dur: rand(0.8, 1.15) }))
  }

  /** Midnight strikes: everything at once, then a rolling barrage. */
  midnight() {
    this.cues.length = 0
    if (fx.reducedMotion) {
      this.at(0, () => this.launch({ x: 0, y: 0.5, shape: 'year', hue: 'gold', size: 0.7, dur: 0.6 }))
      this.mirror(2.5, 'willow', 'gold', 0.6, 0.34)
      return
    }
    for (const x of [-0.75, -0.25, 0.25, 0.75]) this.at(0, () => this.launch({ x, y: 0.62 - Math.abs(x) * 0.2, shape: 'peony', size: 0.32, dur: 0.45 }))
    this.at(0.1, () => this.launch({ x: 0, y: 0.45, hue: 'gold', hue2: 'pink', shape: 'saturn', size: 0.9, dur: 0.6, depth: 20 }))
    this.at(1.7, () => this.launch({ x: 0, y: 0.5, shape: 'year', hue: 'gold', size: 0.74, dur: 0.8, depth: 14 }))
    this.volley(1.4, 10, 0.17)
    this.fan(3.3)
    this.fan(4.2, -1)
    this.mirror(5.3, 'parol', 'gold', 0.6, 0.34)
    this.massive(6.2, 'blue', 'white', 'willow')
    this.volley(7, 12, 0.16)
    this.mirror(9, 'heart', 'pink', 0.6, 0.32)
    this.massive(10, 'pink', 'gold')
    this.volley(11, 9, 0.22)
  }

  /** Quieter punctuation while the visitor reads. */
  interlude() {
    this.mirror(0.4, 'ring', 'pink', 0.55, 0.24)
    this.at(2.4, () => this.launch({ x: rand(-0.7, -0.4), shape: 'parol', hue: 'gold', hue2: 'white', size: 0.34 }))
    this.at(4.2, () => this.launch({ x: rand(0.4, 0.7), shape: 'palm', hue: 'gold', size: 0.36 }))
  }

  /** The closing celebration, about twelve seconds long. */
  finale() {
    if (fx.reducedMotion) {
      this.mirror(0, 'heart', 'pink', 0.55, 0.3)
      this.mirror(2.4, 'star', 'gold', 0.6, 0.3)
      this.at(5, () => this.launch({ x: 0, y: 0.45, shape: 'willow', hue: 'gold', size: 0.55 }))
      return
    }
    this.at(0, () => this.launch({ x: 0, y: 0.5, shape: 'year', hue: 'gold', size: 0.74, dur: 1.2 }))
    this.fan(1.3)
    this.fan(2.4, -1)
    this.mirror(3.9, 'willow', 'gold', 0.68, 0.42)
    this.mirror(4.7, 'flower', 'blue', 0.42, 0.3)
    this.volley(5.4, 9, 0.2)
    this.massive(6.6, 'red', 'green')
    this.mirror(7.7, 'star', 'white', 0.62, 0.32)
    this.volley(8.2, 14, 0.13)
    this.massive(9.4, 'gold', 'white', 'willow')
    this.massive(9.9, 'pink', 'blue', 'crackle')
    this.mirror(10.4, 'palm', 'gold', 0.5, 0.42)
  }

  /** The visitor pressed the fireworks button. */
  celebrate() {
    if (this.cues.length > 26) return
    const pick = Math.floor(Math.random() * 3)
    if (pick === 0) { this.fan(0); this.massive(1.1, 'gold', 'red'); this.volley(2, 6, 0.18) }
    if (pick === 1) { this.mirror(0, 'heart', 'pink', 0.55, 0.32); this.mirror(0.8, 'star', 'gold', 0.72, 0.28); this.massive(1.7, 'blue', 'white', 'willow'); this.fan(2.6, -1) }
    if (pick === 2) { this.volley(0, 8, 0.15); this.massive(1.3, 'green', 'red', 'peony'); this.mirror(2.3, 'flower', 'pink', 0.6, 0.34) }
  }

  /* --------------------------------------------------------------- burst */

  private burst(r: Rocket) {
    const { x, y, z } = r.to
    const R = this.span(r.to) * r.size
    const big = r.size > 0.6
    const c1 = C[r.hue], c2 = C[r.hue2]
    const drag = 1.7
    const speed = R * drag * 1.12
    const px = Math.max(0.16, R * 0.036)
    const ghosts = big ? 4 : 3
    const D = this.density
    const send = (dx: number, dy: number, dz: number, color: THREE.Color, life: number, o: { g?: number; fl?: number; tail?: number; size?: number; delay?: number; drag?: number } = {}) => {
      const tail = Math.max(1, Math.round((o.tail ?? ghosts) * Math.min(1, D + 0.2)))
      for (let k = 0; k < tail; k++)
        this.pool.emit({
          x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, color, life: life * (1 - k * 0.05),
          size: px * (o.size ?? 1) * (1 - k * 0.2), drag: o.drag ?? drag, gravity: (o.g ?? 0.32) * R, flicker: o.fl ?? 0, delay: (o.delay ?? 0) + k * 0.055, hot: k ? 0 : 0.12,
        })
    }
    const sphere = (n: number, scale: number, color: THREE.Color, life: number, o: Parameters<typeof send>[5] = {}) => {
      const m = Math.round(n * D)
      for (let i = 0; i < m; i++) {
        const u = 1 - (2 * (i + 0.5)) / m, a = i * 2.39996, s = Math.sqrt(1 - u * u), j = rand(0.93, 1.05) * scale
        send(Math.cos(a) * s * j, u * j, Math.sin(a) * s * j, color, life, o)
      }
    }
    const circle = (n: number, scale: number, tilt: number, color: THREE.Color, life: number) => {
      const m = Math.round(n * D)
      for (let i = 0; i < m; i++) {
        const a = (i / m) * Math.PI * 2, u = Math.cos(a) * scale, w = Math.sin(a) * scale
        send(this.right.x * u, w * Math.cos(tilt) + u * Math.sin(tilt) * 0.3, this.right.z * u + w * Math.sin(tilt), color, life)
      }
    }

    switch (r.shape) {
      case 'peony': sphere(big ? 170 : 74, 1, c1, big ? 2.6 : 1.9); sphere(big ? 70 : 26, 0.52, c2, big ? 2.2 : 1.6); break
      case 'ring': circle(34, 1, rand(0.2, 1), c1, 1.8); sphere(16, 0.3, C.white, 1.2, { fl: 1 }); break
      case 'saturn': sphere(big ? 140 : 54, 0.68, c1, big ? 2.5 : 1.8); circle(big ? 76 : 38, 1.18, 1.15, c2, big ? 2.4 : 1.8); break
      case 'willow': sphere(big ? 110 : 52, 1, C.gold, big ? 3.9 : 3.1, { g: 0.62, tail: big ? 6 : 5, fl: 0.35 }); break
      case 'palm': for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; for (let k = 0; k < 3; k++) send(Math.cos(a) * 0.8 + rand(-0.04, 0.04), 0.75 + rand(-0.05, 0.05), Math.sin(a) * 0.8, k ? c1 : C.gold, 2.5, { g: 0.95, tail: 7, size: 1.15 }) } break
      case 'cross':
        sphere(20, 0.62, c1, 0.85, { tail: 5 })
        for (let i = 0; i < Math.round(20 * D); i++) {
          const u = 1 - (2 * (i + 0.5)) / Math.round(20 * D), a = i * 2.39996, s = Math.sqrt(1 - u * u)
          for (let k = 0; k < 4; k++) { const b = (k / 4) * Math.PI * 2 + 0.8; send(Math.cos(a) * s * 0.62 + Math.cos(b) * 0.42, u * 0.62 + Math.sin(b) * 0.42, Math.sin(a) * s * 0.62, c2, 2, { tail: 2, delay: 0.32 }) }
        }
        break
      case 'crackle':
        sphere(big ? 80 : 40, 0.9, c1, 1.5)
        for (let i = 0; i < Math.round((big ? 260 : 110) * D); i++) { const a = rand(0, 6.28), u = rand(-1, 1), s = Math.sqrt(1 - u * u), q = Math.cbrt(Math.random()) * 1.05; send(Math.cos(a) * s * q, u * q, Math.sin(a) * s * q, i % 3 ? C.gold : C.white, rand(1.4, 2.7), { fl: 1, tail: 1, delay: rand(0.3, 0.7), size: 0.8 }) }
        sound.crackle(r.size)
        break
      default: {
        // Flat pictures face the viewer so they always read.
        const pts = outline(r.shape)
        for (const s of big ? [1, 0.8] : [1]) for (const [a, b] of pts) send(this.right.x * a * s, b * s, this.right.z * a * s, s < 1 ? c2 : c1, 2.3, { g: r.shape === 'year' ? 0.05 : 0.16, tail: r.shape === 'year' ? 1 : 2, size: r.shape === 'year' ? 0.62 : 1.5 })
        if (r.shape !== 'year' && r.shape !== 'parol') sphere(14, 0.3, c2, 1.1, { fl: 1 })
      }
    }

    const k = big ? 1 : 0.32 + r.size * 0.5
    if (k > fx.flashPower) fx.flashColor.copy(c1).lerp(C.white, 0.25)
    fx.flashPower = Math.max(fx.flashPower, fx.reducedMotion ? k * 0.25 : k)
    if (big && !fx.reducedMotion) fx.shake = Math.max(fx.shake, 0.6)
    sound.boom(r.size, this.v.copy(r.to).project(this.camera).x)
  }

  /** A shower of tiny sparkles, used by the star, the gifts and the letters. */
  sparkle(p: THREE.Vector3, n: number, power: number, colors: Hue[] = ['gold', 'white']) {
    for (let i = 0; i < Math.round(n * Math.max(0.6, this.density)); i++) {
      const a = rand(0, 6.28), u = rand(-0.5, 1), s = Math.sqrt(1 - u * u), q = rand(0.35, 1) * power
      this.pool.emit({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s * q, vy: u * q + power * 0.25, vz: Math.sin(a) * s * q, color: C[any(colors)], life: rand(0.8, 2.1), size: rand(0.07, 0.17), drag: 1.6, gravity: 3.6, flicker: i % 2, delay: rand(0, 0.12), hot: 0.2 })
    }
  }

  /** Rainwater splashed up by a tap on the street. */
  puff(p: THREE.Vector3, n = 26, power = 3) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), q = rand(0.3, 1) * power
      this.pool.emit({ x: p.x, y: p.y + 0.1, z: p.z, vx: Math.cos(a) * q * 0.6, vy: rand(0.5, 1.2) * power, vz: Math.sin(a) * q * 0.6, color: SPLASH, life: rand(0.6, 1.3), size: rand(0.08, 0.16), drag: 1.2, gravity: 9, hot: 0 })
    }
  }

  update(dt: number) {
    this.clock += dt
    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0).normalize()

    for (let i = this.cues.length - 1; i >= 0; i--) if (this.cues[i].at <= this.clock) { const [c] = this.cues.splice(i, 1); c.run() }

    if (this.ambient) {
      this.nextAmbient -= dt
      if (this.nextAmbient <= 0 && !this.cues.length) {
        const roll = Math.random()
        if (roll < 0.62 || fx.reducedMotion) { this.launch(); this.nextAmbient = rand(1.8, 3.8) }
        else if (roll < 0.8) { this.mirror(0, any(['star', 'ring', 'flower', 'heart'] as Shape[]), any(HUES)); this.nextAmbient = rand(3.5, 5) }
        else if (roll < 0.92) { this.volley(0, 4, 0.3); this.nextAmbient = rand(4, 6) }
        else { this.massive(0, any(HUES), any(HUES), any(['peony', 'saturn', 'willow'] as Shape[])); this.nextAmbient = rand(5, 7) }
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i]
      r.t += dt / r.dur
      if (r.t >= 1) { this.rockets.splice(i, 1); this.burst(r); continue }
      const k = 1 - (1 - r.t) ** 1.9
      const x = r.from.x + (r.to.x - r.from.x) * k + Math.sin(r.t * 16 + r.wob) * 0.12
      const y = r.from.y + (r.to.y - r.from.y) * k
      const z = r.from.z + (r.to.z - r.from.z) * k
      this.pool.emit({ x, y, z, vx: 0, vy: 0, vz: 0, color: C.white, life: 0.1, size: 0.36, gravity: 0, hot: 1 })
      for (let j = 0; j < 2; j++)
        this.pool.emit({ x: x + rand(-0.08, 0.08), y: y - j * 0.25, z, vx: rand(-0.4, 0.4), vy: rand(-2, -0.4), vz: 0, color: j ? C[r.hue] : C.gold, life: rand(0.35, 0.75), size: 0.22, gravity: 2, flicker: 0.5, hot: 0.15 })
    }
    this.pool.flush()
  }
}

const SPLASH = new THREE.Color(0.3, 0.75, 0.85)

/** Set by the scene once the canvas is ready; UI buttons call through it. */
export const stage: { show: FireworkShow | null; replay: () => void } = { show: null, replay: () => {} }
