import * as THREE from 'three'
import { makeRng } from './rng'

/** Hand-plotted pixel textures, drawn once to small canvases. */
function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const c = el.getContext('2d')!
  draw(c)
  const t = new THREE.CanvasTexture(el)
  t.magFilter = t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  return t
}

export const moonTexture = () =>
  canvasTexture(40, 40, (c) => {
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 40; x++) {
        const d = Math.hypot(x - 18, y - 21)
        const bite = Math.hypot(x - 26, y - 15)
        if (d > 15.5 || bite < 14) continue
        const crater = Math.hypot(x - 9, y - 24) < 2.2 || Math.hypot(x - 17, y - 32) < 1.8 || Math.hypot(x - 7, y - 16) < 1.3
        c.fillStyle = crater ? '#e3c99a' : d > 14.2 ? '#ffe7b0' : bite < 15.6 ? '#f1d9a4' : '#fff6d8'
        c.fillRect(x, y, 1, 1)
      }
  })

export const mountainTexture = (seed: number, rough: number, body: string, shade: string, snow: string, trees: boolean) =>
  canvasTexture(768, 96, (c) => {
    const r = makeRng(seed)
    const waves = Array.from({ length: 5 }, (_, i) => ({ f: (i + 2) * (i + 1), p: r() * 6.28, a: 1 / (i + 1.4) }))
    const height = (x: number) => {
      const t = (x / 768) * Math.PI * 2
      let v = 0
      for (const w of waves) v += Math.abs(Math.sin(t * w.f * 0.5 + w.p)) * w.a
      return Math.floor(14 + v * rough)
    }
    for (let x = 0; x < 768; x++) {
      const h = Math.min(92, height(x))
      const slope = height((x + 2) % 768) - h
      const line = Math.floor(6 + Math.sin(x * 0.7) * 2 + Math.sin(x * 1.9) * 2)
      for (let y = 0; y < h; y++) {
        const top = h - y
        c.fillStyle = snow && h > 34 && top < line ? (slope < 0 ? shade : snow) : slope < 0 && (x + y) % 2 === 0 ? shade : body
        c.fillRect(x, 95 - y, 1, 1)
      }
    }
    if (trees) {
      c.fillStyle = body
      for (let i = 0; i < 230; i++) {
        const x = Math.floor(r() * 768), h = 7 + Math.floor(r() * 10), b = 95 - height(x)
        for (let k = 0; k < h; k++) {
          const w = Math.floor((k % 4) * 0.7 + k * 0.28)
          c.fillRect(x - w, b - h + k + 2, w * 2 + 1, 1)
        }
      }
    }
  })

export const cloudTexture = (seed: number, count: number) =>
  canvasTexture(512, 48, (c) => {
    const r = makeRng(seed)
    for (let i = 0; i < count; i++) {
      const cx = r() * 512, base = 20 + Math.floor(r() * 24), w = 22 + r() * 40
      const lumps = 4 + Math.floor(r() * 4)
      for (let l = 0; l < lumps; l++) {
        const lx = cx + (l / (lumps - 1) - 0.5) * w
        const rad = (4 + r() * 6) * (1 - Math.abs(l / (lumps - 1) - 0.5) * 0.9)
        for (let y = -Math.ceil(rad); y <= 0; y++) {
          const span = Math.floor(Math.sqrt(Math.max(0, rad * rad - y * y)) * 1.7)
          c.fillStyle = y < -rad * 0.55 ? '#ffffff' : y < -rad * 0.2 ? '#c9c4e6' : '#8f86bd'
          for (const wrap of [-512, 0, 512]) c.fillRect(Math.floor(lx) - span + wrap, base + y, span * 2, 1)
        }
      }
    }
  })
