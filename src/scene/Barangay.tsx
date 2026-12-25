import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { sound } from '../audio/engine'
import { stage } from '../lib/fireworks'
import { HOUSES, palms, PLAZA, POSTS, STREET_Y, type House } from '../lib/layout'
import { glowMaterial, voxelMaterial } from '../lib/materials'
import {
  buildBahayNaBato, buildBarangayHouse, buildDog, buildHoop, buildJeepney, buildKubo, buildLabel, buildPalm, buildParol, buildPerson, buildPost,
  buildSorbetes, buildStore, buildTricycle, BULB_COLORS, POST_TOP,
} from '../lib/models'
import { hash3, makeRng } from '../lib/rng'
import { newSink, toGeometry, type VoxelModel } from '../lib/voxel'
import { fx, U } from '../state/fx'
import { useStore } from '../state/store'
import { hand, unhand } from './cursor'

/* ---------------------------------------------------------------- ground */

/** Plaza paving, with post and church light baked into each slab. */
function buildPlaza() {
  const sink = newSink()
  const tower: number[] = []
  const cement = [0x7c7466, 0x716a5e, 0x877e6e].map((c) => new THREE.Color(c))
  const tile = [0xa4553c, 0x964a34, 0xb06246].map((c) => new THREE.Color(c))
  const grass = [0x3f6a3a, 0x365f35, 0x4a7640].map((c) => new THREE.Color(c))
  const kerb = new THREE.Color(0xd8cfae), kerbDark = new THREE.Color(0x3a3a3a)
  const warm = new THREE.Color(0xffb45a)
  const bulbs = BULB_COLORS.map((c) => new THREE.Color(c))
  const tl = new THREE.Color()
  let lamp = 0
  const lightAt = (x: number, z: number) => {
    lamp = 0
    for (const [lx, lz] of POSTS) { const f = 1 - Math.hypot(x - lx, z - lz - 1.2) / 5.4; if (f > 0) lamp += f * f * 0.95 }
    for (const h of HOUSES) { const f = 1 - Math.hypot(x - h.x - Math.sin(h.rot) * 2.6, z - h.z - Math.cos(h.rot) * 2.6) / 4; if (f > 0) lamp += f * f * 0.55 }
    const r = Math.hypot(x, z), f = Math.max(0, 1 - Math.max(0, r - 2) / 9)
    tl.copy(bulbs[Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 1) * 12) % bulbs.length]).lerp(warm, 0.5).multiplyScalar(f * f * 0.7)
  }
  const quad = (v: number[][], n: number[], c: THREE.Color, k: number) => {
    const s = sink.pos.length / 3
    for (const p of v) {
      sink.pos.push(p[0], p[1], p[2]); sink.nor.push(n[0], n[1], n[2]); sink.col.push(c.r * k, c.g * k, c.b * k)
      sink.lit.push(warm.r * lamp, warm.g * lamp, warm.b * lamp); tower.push(tl.r, tl.g, tl.b)
    }
    sink.idx.push(s, s + 1, s + 2, s, s + 2, s + 3)
  }
  const area = (x0: number, z0: number, x1: number, z1: number, cell: number) => {
    for (let x = x0; x < x1 - 1e-6; x += cell) for (let z = z0; z < z1 - 1e-6; z += cell) {
      const cx = x + cell / 2, cz = z + cell / 2, r = Math.hypot(cx, cz)
      lightAt(cx, cz)
      const h = hash3(Math.round(cx * 2), 1, Math.round(cz * 2)), i = Math.floor(h * 3)
      // Patio tiles in front of the church, then cement, then grass out back.
      const patio = r < 6.4 && Math.floor(r / 1.3) % 2 === 0
      const edge = cz > PLAZA.front - 0.5
      const lawn = cz < -6.2 || (Math.abs(cx) > 9 && cz < -4.8) || h > 0.985
      const c = edge ? (Math.floor((cx + 80) / 1.5) % 2 ? kerb : kerbDark) : patio ? tile[i] : lawn ? grass[i] : cement[i]
      quad([[x, 0, z + cell], [x + cell, 0, z + cell], [x + cell, 0, z], [x, 0, z]], [0, 1, 0], c, 1)
    }
  }
  area(-PLAZA.x, -12.6, PLAZA.x, PLAZA.front, 0.5)
  area(-PLAZA.x - 10, PLAZA.back, PLAZA.x + 10, -12.6, 2.2)
  for (let x = -PLAZA.x; x < PLAZA.x; x += 1.5) { lightAt(x, PLAZA.front); quad([[x, STREET_Y, PLAZA.front], [x + 1.5, STREET_Y, PLAZA.front], [x + 1.5, 0, PLAZA.front], [x, 0, PLAZA.front]], [0, 0, 1], Math.floor((x + 80) / 1.5) % 2 ? kerb : kerbDark, 0.8) }
  const g = toGeometry(sink)
  g.setAttribute('aChurch', new THREE.Float32BufferAttribute(tower, 3))
  return g
}

/** Patched asphalt with puddles, a worn centre line and a chalk piko court. */
const STREET = /* glsl */ `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float box(vec2 p, vec2 c, vec2 b){ vec2 d = abs(p - c) - b; return max(d.x, d.y); }
  float outline(vec2 p, vec2 c, vec2 b){ return step(abs(box(p, c, b)), 0.055); }
  vec3 street(vec2 raw, vec3 refl, float lit){
    vec2 w = floor(raw * 9.0) / 9.0;
    float grit = h21(w * 9.0);
    vec3 base = mix(vec3(0.035, 0.036, 0.048), vec3(0.055, 0.054, 0.064), grit);
    base = mix(base, vec3(0.075, 0.07, 0.072), step(0.62, vn(w * 0.35 + 7.0)) * 0.7);
    base *= 1.0 - 0.6 * step(abs(vn(w * 0.9 + 3.0) - 0.5), 0.018);
    float paint = step(abs(w.y - 5.6), 0.09) * step(0.42, fract(w.x * 0.22)) * step(0.3, vn(w * 3.0));
    // Piko, chalked on by somebody who should be in bed.
    vec2 k = w - vec2(-7.4, 9.2);
    float chalk = 0.0;
    for (int i = 0; i < 3; i++) chalk = max(chalk, outline(k, vec2(float(i) * 0.8, 0.0), vec2(0.4, 0.4)));
    chalk = max(chalk, max(outline(k, vec2(2.4, -0.42), vec2(0.4, 0.42)), outline(k, vec2(2.4, 0.42), vec2(0.4, 0.42))));
    chalk = max(chalk, outline(k, vec2(3.2, 0.0), vec2(0.4, 0.4)));
    chalk = max(chalk, max(outline(k, vec2(4.0, -0.42), vec2(0.4, 0.42)), outline(k, vec2(4.0, 0.42), vec2(0.4, 0.42))));
    base = mix(base, vec3(0.42, 0.4, 0.3), paint * 0.8);
    base = mix(base, vec3(0.5, 0.5, 0.52), chalk * step(0.25, vn(w * 4.0)) * 0.85);
    float puddle = smoothstep(0.5, 0.56, vn(raw * vec2(0.32, 0.5) + 1.7) * 0.75 + vn(raw * 1.3) * 0.25);
    return base * (1.0 + lit) * (1.0 - 0.5 * puddle) + refl * mix(0.2, 0.82, puddle);
  }`

function Street({ scale }: { scale: number }) {
  const mesh = useMemo(() => {
    const g = new THREE.PlaneGeometry(150, 60)
    let o: THREE.Mesh
    if (scale > 0) {
      const px = Math.round(460 * scale)
      const r = new Reflector(g, {
        textureWidth: Math.round(px * 1.6), textureHeight: px, clipBias: 0.005, multisample: 0,
        shader: {
          name: 'WetStreet',
          uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 } },
          vertexShader: `uniform mat4 textureMatrix; varying vec4 vR; varying vec2 vW;
            void main(){ vR = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec4 vR; varying vec2 vW; ${STREET}
            void main(){
              vec2 uv = vR.xy / vR.w;
              float row = floor(vW.y * 6.0);
              uv.x += sin(row * 1.9 + uTime * 0.9) * 0.0028 + (h21(floor(vW * 5.0)) - 0.5) * 0.006;
              gl_FragColor = vec4(street(vW, min(texture2D(tDiffuse, uv).rgb, vec3(1.7)), 0.8), 1.0);
            }`,
        },
      })
      ;(r.material as THREE.ShaderMaterial).uniforms.uTime = U.time
      if (scale < 0.6) {
        // Medium graphics: refresh the reflection every other frame.
        const draw = r.onBeforeRender
        let n = 0
        r.onBeforeRender = function (...a) { if (n++ % 2 === 0) draw.apply(this, a) }
      }
      const t = r.getRenderTarget().texture
      t.magFilter = t.minFilter = THREE.NearestFilter
      o = r
    } else {
      o = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { uTime: U.time, uLit: U.lit, uFlash: U.flash, uNight: U.night },
        vertexShader: `varying vec2 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uTime, uLit, uNight; uniform vec3 uFlash; varying vec2 vW; ${STREET}
          void main(){
            // Low graphics: pools of warm light stand in for a true reflection.
            float x = vW.x + sin(floor(vW.y * 6.0) * 1.9 + uTime * 0.9) * 0.12;
            vec3 tower = vec3(1.0, 0.72, 0.36) * step(abs(x), 3.6) * uLit * (0.1 + 0.16 * step(0.5, h21(floor(vec2(x * 3.0, vW.y * 5.0)))));
            float lamp = max(0.0, 1.0 - abs(abs(x) - 9.3) * 0.5) + max(0.0, 1.0 - abs(abs(x) - 16.5) * 0.5);
            vec3 sky = mix(vec3(0.26, 0.1, 0.16), vec3(0.03, 0.1, 0.14), uNight);
            gl_FragColor = vec4(street(vW, sky + tower + vec3(1.0, 0.7, 0.35) * lamp * 0.14 + uFlash * 0.07, 0.8), 1.0);
          }`,
      }))
    }
    o.rotation.x = -Math.PI / 2
    o.position.set(0, STREET_Y, PLAZA.front + 30)
    return o
  }, [scale])
  useEffect(() => () => {
    mesh.geometry.dispose()
    if (mesh instanceof Reflector) mesh.dispose()
    else (mesh.material as THREE.Material).dispose()
  }, [mesh])
  return <primitive object={mesh} />
}

/* ---------------------------------------------------------------- houses */

const TILE = [0xb4472e, 0x9c3a28, 0xc85a38], TILE2 = [0x8a4a34, 0x7a3e2c, 0x9a5a40]
const MAKERS: Record<House['kind'], () => VoxelModel> = {
  store: buildStore,
  bato: () => buildBahayNaBato({ w: 8, d: 6, wood: 0x7a4a2c, roof: TILE }),
  bato2: () => buildBahayNaBato({ w: 9, d: 6, wood: 0x4f6b4a, roof: TILE2 }),
  blue: () => buildBarangayHouse({ w: 7, d: 6, h: 9, paint: 0x5f9fc4, roof: 0x8f9aa2 }),
  pink: () => buildBarangayHouse({ w: 7, d: 6, h: 9, paint: 0xe08a94, roof: 0x4f8a6a }),
  mint: () => buildBarangayHouse({ w: 8, d: 6, h: 9, paint: 0x8fc4a0, roof: 0xa8543c }),
  two: () => buildBarangayHouse({ w: 7, d: 6, h: 8, paint: 0xe8c878, roof: 0x7f8c96, two: true }),
  kubo: buildKubo,
}

function Houses({ solid, glow }: { solid: THREE.Material; glow: THREE.Material }) {
  const { walls, lit, parols } = useMemo(() => {
    const made = Object.fromEntries(Object.entries(MAKERS).map(([k, f]) => [k, f()])) as Record<House['kind'], VoxelModel>
    const m = new THREE.Matrix4(), walls: THREE.BufferGeometry[] = [], lit: THREE.BufferGeometry[] = []
    const parols: { p: THREE.Vector3; kind: number }[] = []
    HOUSES.forEach((h, i) => {
      m.makeRotationY(h.rot).setPosition(h.x, 0, h.z)
      walls.push(made[h.kind].solid.clone().applyMatrix4(m))
      lit.push(made[h.kind].glow!.clone().applyMatrix4(m))
      const high = h.kind.startsWith('bato') || h.kind === 'two' ? 3.6 : 2.5
      parols.push({ p: new THREE.Vector3(h.kind === 'store' ? 1.75 : 0.95, high, 2.35).applyMatrix4(m), kind: i % 3 })
    })
    return { walls: mergeGeometries(walls), lit: mergeGeometries(lit), parols }
  }, [])
  const stars = useMemo(() => [[0xff3b4e, 0xffc62e], [0x35c96a, 0xfff1c9], [0xff7fb5, 0x5aa8ff]].map((c) => buildParol(0.062, 6, c)), [])
  const sign = useMemo(() => [buildLabel('TINDAHAN', 0xb01824), buildLabel('NI JOSHUA', 0x1b2f7a)], [])
  const ink = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), [])
  const store = HOUSES[0]
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => refs.current.forEach((r, i) => { if (r) r.rotation.set(0, HOUSES[i].rot + Math.sin(U.time.value * 0.9 + i) * 0.25, Math.sin(U.time.value * 1.4 + i * 2) * 0.05) }))
  return (
    <>
      <mesh geometry={walls} material={solid} castShadow receiveShadow />
      <mesh geometry={lit} material={glow} />
      {parols.map((s, i) => <mesh key={i} ref={(o) => { refs.current[i] = o }} geometry={stars[s.kind]} material={ink} position={s.p} />)}
      <group position={[store.x, 0, store.z]} rotation-y={store.rot}>
        <mesh geometry={sign[0]} material={ink} position={[0, 3.98, 1.42]} scale={0.092} />
        <mesh geometry={sign[1]} material={ink} position={[0, 3.3, 1.42]} scale={0.082} />
      </group>
    </>
  )
}

function Palms({ material }: { material: THREE.Material }) {
  const kinds = useMemo(() => [buildPalm(1, 38), buildPalm(4, 46), buildPalm(9, 32)], [])
  const list = useMemo(palms, [])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    kinds.forEach((_, k) => {
      const mesh = refs.current[k]!
      list.filter((p) => p.kind === k).forEach((p, i) => {
        o.position.set(p.x, 0, p.z); o.rotation.y = p.rot; o.scale.setScalar(p.s); o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [kinds, list])
  return kinds.map((g, k) => <instancedMesh key={k} ref={(o) => { refs.current[k] = o }} args={[g, material, list.filter((p) => p.kind === k).length]} castShadow />)
}

/* ------------------------------------------------------ wires and bunting */

/** Electric posts, spaghetti wires and strings of banderitas over the street. */
function Overhead({ solid }: { solid: THREE.Material }) {
  const post = useMemo(buildPost, [])
  const lamp = useMemo(() => glowMaterial(1.35), [])
  const wires = useMemo(() => {
    const pts: number[] = []
    const span = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
      const n = 14
      let prev = a
      for (let i = 1; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); prev = p }
    }
    const xs = [...POSTS].sort((p, q) => p[0] - q[0]), r = makeRng(3)
    for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < 3; k++) {
      const y = POST_TOP + 0.3 - Math.floor(k / 2) * 0.6, dx = (k - 1) * 0.4
      span(new THREE.Vector3(xs[i][0] + dx, y, 2.6), new THREE.Vector3(xs[i + 1][0] + dx, y, 2.6), 0.25 + r() * 0.35)
    }
    HOUSES.slice(0, 8).forEach((h) => { const p = xs.reduce((a, b) => (Math.abs(b[0] - h.x) < Math.abs(a[0] - h.x) ? b : a)); span(new THREE.Vector3(p[0], POST_TOP - 0.4, 2.6), new THREE.Vector3(h.x, 3.4, h.z), 0.5) })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x0c1018 }))
  }, [])

  const flags = useMemo(() => {
    const out: { p: THREE.Vector3; ph: number; rot: number }[] = []
    const string = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
      const n = Math.floor(a.distanceTo(b) / 0.42), rot = -Math.atan2(b.z - a.z, b.x - a.x)
      for (let i = 1; i < n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; out.push({ p, ph: i * 0.6, rot }) }
    }
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    for (const s of [-1, 1]) {
      string(V(s * 4.4, 5.6, 1.9), V(s * 9.3, 4.4, 2.7), 0.7)
      string(V(s * 4.4, 5.6, 1.9), V(s * 9.6, 3.6, -0.6), 0.6)
      string(V(s * 9.3, 4.6, 2.7), V(s * 16.5, 4.6, 2.7), 1)
      string(V(s * 9.3, 4.2, 2.7), V(s * 13.4, 3.4, -0.8), 0.7)
      string(V(s * 16.5, 4.6, 2.7), V(s * 25, 4.6, 2.7), 1)
    }
    return out
  }, [])
  const ref = useRef<THREE.InstancedMesh>(null)
  const flag = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.42, 0], 3))
    return g
  }, [])
  const cloth = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), [])
  useLayoutEffect(() => {
    const c = new THREE.Color(), tints = [0xe5342f, 0xffc62e, 0x2f9e58, 0x3f7fe0, 0xff7fb5, 0xfff1d6]
    flags.forEach((_, i) => ref.current!.setColorAt(i, c.set(tints[i % 6]).multiplyScalar(0.72)))
    ref.current!.instanceColor!.needsUpdate = true
    ref.current!.frustumCulled = false
  }, [flags])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    const t = U.time.value
    flags.forEach((f, i) => {
      o.position.copy(f.p)
      o.rotation.set(fx.reducedMotion ? 0 : Math.sin(t * 2.1 + f.ph) * 0.45, f.rot, 0)
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      {POSTS.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh geometry={post.solid} material={solid} castShadow />
          <mesh geometry={post.glow!} material={lamp} />
        </group>
      ))}
      <primitive object={wires} />
      <instancedMesh ref={ref} args={[flag, cloth, flags.length]} />
    </>
  )
}

/* ---------------------------------------------------------------- people */

/** Everyone is outside in polka dots. They jump at midnight, to grow taller. */
function Crowd({ material }: { material: THREE.Material }) {
  const parts = useMemo(buildPerson, [])
  const people = useMemo(() => {
    const r = makeRng(12), out: { x: number; z: number; rot: number; s: number; ph: number; horn: boolean; lusis: boolean }[] = []
    for (let g = 0; out.length < 38 && g < 900; g++) {
      const x = (r() - 0.5) * 34, z = 0.4 + r() * 2.5
      if (Math.abs(x) < 4.8 && z < 2.3) continue
      if (POSTS.some(([a, b]) => Math.hypot(a - x, b - z) < 0.6) || out.some((p) => Math.hypot(p.x - x, p.z - z) < 0.62)) continue
      const child = r() > 0.45
      out.push({ x, z, rot: (r() - 0.5) * 1.6, s: child ? 0.62 + r() * 0.16 : 0.9 + r() * 0.15, ph: r(), horn: r() > 0.5, lusis: child && r() > 0.45 })
    }
    return out
  }, [])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const o = useMemo(() => new THREE.Object3D(), [])
  const gold = useMemo(() => new THREE.Color(0xffd98a), [])
  const next = useRef(0)
  useLayoutEffect(() => {
    const c = new THREE.Color(), tints = [0xd3202f, 0x2f6fd8, 0xe5487f, 0x2f9e58, 0xff8a2b, 0x7a3bc9, 0x17857f]
    people.forEach((_, i) => refs.current[0]!.setColorAt(i, c.set(tints[i % tints.length])))
    refs.current[0]!.instanceColor!.needsUpdate = true
    refs.current.forEach((m) => { m!.frustumCulled = false })
  }, [people])
  useFrame(() => {
    const t = U.time.value, since = t - fx.midnightAt
    // Up on their toes for the last ten seconds, then jumping as high as they can.
    const cheer = fx.reducedMotion ? 0 : since < 14 ? 1.05 * Math.min(1, (14 - since) / 3) : fx.count.total <= 10 ? 0.2 : 0
    const spark = t > next.current && !fx.reducedMotion
    if (spark) next.current = t + 0.07
    people.forEach((p, i) => {
      const y = Math.abs(Math.sin(t * (5.2 + p.ph) + p.ph * 6)) * cheer * (0.6 + p.ph * 0.6) + (fx.reducedMotion ? 0 : Math.max(0, Math.sin(t * 1.6 + p.ph * 40)) * 0.03)
      o.position.set(p.x, y, p.z)
      o.rotation.y = p.rot + Math.sin(t * 0.5 + p.ph * 30) * 0.25
      o.scale.setScalar(p.s)
      o.updateMatrix()
      refs.current[0]!.setMatrixAt(i, o.matrix)
      refs.current[1]!.setMatrixAt(i, o.matrix)
      if (!p.horn) o.scale.setScalar(0)
      o.updateMatrix()
      refs.current[2]!.setMatrixAt(i, o.matrix)
      // Lusis: hand-held sparklers.
      if (spark && p.lusis) stage.show?.pool.emit({ x: p.x - 0.3 * p.s, y: y + 1.02 * p.s, z: p.z + 0.1, vx: (Math.random() - 0.5) * 3.2, vy: Math.random() * 2.4, vz: (Math.random() - 0.5) * 2, color: gold, life: 0.24 + Math.random() * 0.26, size: 0.085, drag: 2, gravity: 4, hot: 0.4 })
    })
    refs.current.forEach((m) => { m!.instanceMatrix.needsUpdate = true })
  })
  return [parts.coat, parts.rest, parts.horn].map((g, i) => <instancedMesh key={i} ref={(m) => { refs.current[i] = m }} args={[g, material, people.length]} />)
}

/** The jeepney and the tricycle keep making their rounds. Tap one to beep. */
function Traffic({ solid, glow }: { solid: THREE.Material; glow: THREE.Material }) {
  const models = useMemo(() => [buildJeepney(), buildTricycle()], [])
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    const t = U.time.value
    const put = (i: number, x: number, z: number, flip: boolean) => {
      const g = refs.current[i]!
      g.position.set(x, STREET_Y + (Math.floor(t * 8 + i) % 2) * 0.02, z)
      g.rotation.y = flip ? Math.PI : 0
    }
    if (fx.reducedMotion) { put(0, 10.5, 4.7, false); put(1, -10.5, 6.4, true); return }
    put(0, ((t * 2.3 + 20) % 84) - 42, 4.7, false)
    put(1, 40 - ((t * 2.9 + 30) % 104), 6.5, true)
  })
  const beep = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6 || !useStore.getState().started) return
    e.stopPropagation()
    sound.beep(i)
    stage.show?.puff(e.point, 10, 1.4)
  }
  return models.map((m, i) => (
    <group key={i} ref={(g) => { refs.current[i] = g }}>
      <mesh geometry={m.solid} material={solid} />
      <mesh geometry={m.glow!} material={glow} />
      <mesh position-y={1.1} onClick={beep(i)} onPointerOver={hand} onPointerOut={unhand}>
        <boxGeometry args={[i ? 1.9 : 4.6, 2.2, 1.6]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  ))
}

export function Barangay({ reflection }: { reflection: number }) {
  const plaza = useMemo(buildPlaza, [])
  const ground = useMemo(() => voxelMaterial({ ground: true }), [])
  const solid = useMemo(() => voxelMaterial(), [])
  const glow = useMemo(() => glowMaterial(1.12), [])
  const props = useMemo(() => ({ cart: buildSorbetes(), dog: buildDog(), hoop: buildHoop() }), [])
  // Gentle at the foot, steep at the crater: the slope of a Philippine volcano.
  const volcano = useMemo(() => new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => new THREE.Vector2(1.6 + 44 * Math.pow(1 - i / 12, 1.75), (i / 12) * 28)), 20), [])
  const cone = useMemo(() => new THREE.MeshBasicMaterial({ color: 0x1d4a5c, fog: false }), [])
  useFrame(() => cone.color.setRGB(0.2, 0.07, 0.2).lerp(tint, U.night.value))
  const splash = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6 || e.point.z < PLAZA.front) return
    stage.show?.puff(e.point, 16, 2.2)
    sound.splash()
  }
  return (
    <>
      <mesh geometry={plaza} material={ground} receiveShadow />
      <Street scale={reflection} />
      {/* A perfect cone on the horizon. */}
      <mesh position={[36, -6, -84]} material={cone} geometry={volcano} />
      <Houses solid={solid} glow={glow} />
      <Palms material={solid} />
      <Overhead solid={solid} />
      <Crowd material={solid} />
      <Traffic solid={solid} glow={glow} />
      <mesh geometry={props.cart} material={solid} position={[10.9, 0, 1.6]} rotation-y={-0.4} castShadow />
      <mesh geometry={props.hoop} material={solid} position={[-11, 0, 1.3]} rotation-y={0.5} castShadow />
      <mesh geometry={props.dog} material={solid} position={[3.6, STREET_Y, 6.9]} rotation-y={-0.5} />
      <mesh rotation-x={-Math.PI / 2} position={[0, STREET_Y + 0.03, 20]} onClick={splash}>
        <planeGeometry args={[70, 33]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </>
  )
}
const tint = new THREE.Color(0.035, 0.11, 0.16)
