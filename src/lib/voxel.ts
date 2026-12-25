import * as THREE from 'three'

/**
 * A tiny voxel mesher. Models are described as coloured cells; only exposed
 * faces are emitted, with per-vertex ambient occlusion and baked coloured
 * light from any glowing cells. Every model therefore costs one draw call
 * (plus one for its glowing parts) and no textures.
 */

const OFF = 256
const key = (x: number, y: number, z: number) => (x + OFF) + (y + OFF) * 1024 + (z + OFF) * 1048576

interface Cell { x: number; y: number; z: number; c: number; g: boolean }

export interface BakedLight { x: number; y: number; z: number; color: THREE.Color }

export interface BuildOptions {
  /** Light sources in voxel coordinates. Defaults to the glowing cells. */
  lights?: BakedLight[]
  lightRadius?: number
  lightStrength?: number
  /** Cells nobody can see into; faces against them are left out. */
  inside?: (x: number, y: number, z: number) => boolean
  /** Leave out faces pointing directly away from the bay. */
  noBack?: boolean
}

export interface VoxelModel { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry | null }

const AO = [0.42, 0.64, 0.84, 1]

export class Voxels {
  cells = new Map<number, Cell>()

  set(x: number, y: number, z: number, c: number, g = false) {
    this.cells.set(key(x, y, z), { x, y, z, c, g })
    return this
  }
  del(x: number, y: number, z: number) { this.cells.delete(key(x, y, z)) }
  get(x: number, y: number, z: number) { return this.cells.get(key(x, y, z)) }
  has(x: number, y: number, z: number) { return this.cells.has(key(x, y, z)) }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number, g = false) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++) this.set(x, y, z, c, g)
    return this
  }

  build(size: number, opts: BuildOptions = {}): VoxelModel {
    const { lightRadius = 9, lightStrength = 1 } = opts
    const palette = new Map<number, THREE.Color>()
    const col = (c: number) => {
      let v = palette.get(c)
      if (!v) palette.set(c, (v = new THREE.Color(c)))
      return v
    }

    const lights: BakedLight[] = opts.lights ?? []
    if (!opts.lights) for (const v of this.cells.values()) if (v.g) lights.push({ x: v.x, y: v.y, z: v.z, color: col(v.c) })

    // Bucket the lights so each face only looks at its neighbourhood.
    const cs = lightRadius
    const buckets = new Map<number, BakedLight[]>()
    for (const l of lights) {
      const k = key(Math.floor(l.x / cs), Math.floor(l.y / cs), Math.floor(l.z / cs))
      const b = buckets.get(k)
      if (b) b.push(l)
      else buckets.set(k, [l])
    }

    const out = { solid: newSink(), glow: newSink() }
    const n = [0, 0, 0]
    const du = [0, 0, 0]
    const dv = [0, 0, 0]
    const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]]

    for (const v of this.cells.values()) {
      const base = col(v.c)
      for (let axis = 0; axis < 3; axis++) {
        for (let s = -1; s <= 1; s += 2) {
          n[0] = n[1] = n[2] = 0
          n[axis] = s
          const nb = this.get(v.x + n[0], v.y + n[1], v.z + n[2])
          if (nb && (!nb.g || v.g)) continue
          if (opts.noBack && axis === 2 && s < 0) continue
          if (opts.inside?.(v.x + n[0], v.y + n[1], v.z + n[2])) continue
          const u = (axis + 1) % 3
          const w = (axis + 2) % 3
          const sink = v.g ? out.glow : out.solid
          const start = sink.pos.length / 3

          let gr = 0, gg = 0, gb = 0
          if (!v.g && lights.length) {
            const fx = v.x + n[0] * 0.5, fy = v.y + n[1] * 0.5, fz = v.z + n[2] * 0.5
            const bx = Math.floor(fx / cs), by = Math.floor(fy / cs), bz = Math.floor(fz / cs)
            for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
              const list = buckets.get(key(bx + i, by + j, bz + k))
              if (!list) continue
              for (const l of list) {
                const lx = l.x - fx, ly = l.y - fy, lz = l.z - fz
                const d = Math.sqrt(lx * lx + ly * ly + lz * lz) || 0.001
                if (d >= lightRadius) continue
                const nl = 0.35 + 0.65 * ((lx * n[0] + ly * n[1] + lz * n[2]) / d)
                if (nl <= 0) continue
                const f = 1 - d / lightRadius
                const a = f * f * nl * lightStrength
                gr += l.color.r * a
                gg += l.color.g * a
                gb += l.color.b * a
              }
            }
          }

          const ao = [0, 0, 0, 0]
          for (let c = 0; c < 4; c++) {
            const [cu, cv] = CORNERS[s > 0 ? c : 3 - c]
            const p = [v.x - 0.5, v.y - 0.5, v.z - 0.5]
            p[axis] += s > 0 ? 1 : 0
            p[u] += cu
            p[w] += cv
            du[0] = du[1] = du[2] = dv[0] = dv[1] = dv[2] = 0
            du[u] = cu ? 1 : -1
            dv[w] = cv ? 1 : -1
            const s1 = this.has(v.x + n[0] + du[0], v.y + n[1] + du[1], v.z + n[2] + du[2]) ? 1 : 0
            const s2 = this.has(v.x + n[0] + dv[0], v.y + n[1] + dv[1], v.z + n[2] + dv[2]) ? 1 : 0
            const s3 = this.has(v.x + n[0] + du[0] + dv[0], v.y + n[1] + du[1] + dv[1], v.z + n[2] + du[2] + dv[2]) ? 1 : 0
            ao[c] = v.g ? 3 : s1 && s2 ? 0 : 3 - (s1 + s2 + s3)
            const k = AO[ao[c]]
            sink.pos.push(p[0] * size, p[1] * size, p[2] * size)
            sink.nor.push(n[0], n[1], n[2])
            sink.col.push(base.r * k, base.g * k, base.b * k)
            sink.lit.push(gr * k, gg * k, gb * k)
          }
          if (ao[0] + ao[2] >= ao[1] + ao[3])
            sink.idx.push(start, start + 1, start + 2, start, start + 2, start + 3)
          else sink.idx.push(start + 1, start + 2, start + 3, start + 1, start + 3, start)
        }
      }
    }
    return { solid: toGeometry(out.solid), glow: out.glow.idx.length ? toGeometry(out.glow) : null }
  }
}

export interface Sink { pos: number[]; nor: number[]; col: number[]; lit: number[]; idx: number[] }
export const newSink = (): Sink => ({ pos: [], nor: [], col: [], lit: [], idx: [] })

export function toGeometry(s: Sink) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3))
  g.setAttribute('aLight', new THREE.Float32BufferAttribute(s.lit, 3))
  g.setIndex(s.idx)
  g.computeBoundingSphere()
  return g
}
