import * as THREE from 'three'
import { U } from '../state/fx'

/**
 * One ring buffer of square particles shared by fireworks, sparkles, splashes. The CPU writes each particle once at birth; all motion is
 * evaluated in the vertex shader, so the per-frame cost is a single draw call.
 */
const STRIDE = 16

export interface Spark {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  color: THREE.Color
  life: number
  size: number
  drag?: number
  gravity?: number
  /** 0 = steady, 1 = twinkles on and off. */
  flicker?: number
  delay?: number
  /** Start white-hot, then settle into the colour. */
  hot?: number
}

export class ParticlePool {
  readonly points: THREE.Points
  private buf: THREE.InterleavedBuffer
  private data: Float32Array
  private head = 0
  private dirtyFrom = -1
  private dirtyCount = 0

  constructor(readonly capacity: number) {
    this.data = new Float32Array(capacity * STRIDE)
    this.data.fill(-1e4)
    this.buf = new THREE.InterleavedBuffer(this.data, STRIDE)
    this.buf.setUsage(THREE.DynamicDrawUsage)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(this.buf, 3, 0))
    g.setAttribute('aBirth', new THREE.InterleavedBufferAttribute(this.buf, 1, 3))
    g.setAttribute('aVel', new THREE.InterleavedBufferAttribute(this.buf, 4, 4))
    g.setAttribute('aCol', new THREE.InterleavedBufferAttribute(this.buf, 4, 8))
    g.setAttribute('aPhys', new THREE.InterleavedBufferAttribute(this.buf, 4, 12))
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.time, uArt: U.artHeight },
      vertexShader: `
        attribute float aBirth; attribute vec4 aVel, aCol, aPhys; varying vec3 vC;
        uniform float uTime, uArt;
        float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
        void main(){
          float t = uTime - aBirth, life = aVel.w;
          if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vC = vec3(0.0); return; }
          t = floor(t * 30.0) / 30.0;             // Animate on "frames", like a sprite sheet.
          float a = t / life, k = aPhys.x;
          float e = (1.0 - exp(-k * t)) / k;
          vec3 p = position + aVel.xyz * e; p.y -= aPhys.y * (t - e) / k;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float fade = ceil((1.0 - a) * 5.0) / 5.0;  // Five palette steps from bright to gone.
          float s = aCol.w * projectionMatrix[1][1] * uArt * 0.5 / max(0.5, -mv.z);
          gl_PointSize = max(1.0, floor(s * mix(0.45, 1.0, fade) + 0.5));
          float hot = step(a, aPhys.w);
          vec3 c = mix(aCol.rgb, vec3(1.0, 0.97, 0.88), hot * 0.85);
          float fl = aPhys.z > 0.0 ? step(0.45 * aPhys.z, h(floor(uTime * 14.0) + float(gl_VertexID) * 0.37)) : 1.0;
          vC = c * (0.18 + 1.9 * fade * fade) * mix(1.0 - 0.9 * aPhys.z, 1.0, fl);
        }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
    })
    this.points = new THREE.Points(g, m)
    this.points.frustumCulled = false
    this.points.renderOrder = 5
  }

  emit(s: Spark) {
    const o = this.head * STRIDE
    const d = this.data
    d[o] = s.x; d[o + 1] = s.y; d[o + 2] = s.z
    d[o + 3] = U.time.value + (s.delay ?? 0)
    d[o + 4] = s.vx; d[o + 5] = s.vy; d[o + 6] = s.vz; d[o + 7] = s.life
    d[o + 8] = s.color.r; d[o + 9] = s.color.g; d[o + 10] = s.color.b; d[o + 11] = s.size
    d[o + 12] = Math.max(0.05, s.drag ?? 1.4); d[o + 13] = s.gravity ?? 3; d[o + 14] = s.flicker ?? 0; d[o + 15] = s.hot ?? 0.1
    if (this.dirtyFrom < 0) this.dirtyFrom = this.head
    this.dirtyCount++
    this.head = (this.head + 1) % this.capacity
  }

  /** Upload only the slots written since the last frame. */
  flush() {
    if (this.dirtyFrom < 0) return
    this.buf.clearUpdateRanges()
    const n = Math.min(this.dirtyCount, this.capacity)
    const first = Math.min(n, this.capacity - this.dirtyFrom)
    this.buf.addUpdateRange(this.dirtyFrom * STRIDE, first * STRIDE)
    if (n > first) this.buf.addUpdateRange(0, (n - first) * STRIDE)
    this.buf.needsUpdate = true
    this.dirtyFrom = -1
    this.dirtyCount = 0
  }

  clear() {
    this.data.fill(-1e4)
    this.buf.clearUpdateRanges()
    this.buf.needsUpdate = true
    this.dirtyFrom = -1
    this.dirtyCount = 0
  }

  dispose() {
    this.points.geometry.dispose()
    ;(this.points.material as THREE.Material).dispose()
  }
}
