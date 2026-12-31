import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { sound } from '../audio/engine'
import { stage } from '../lib/fireworks'
import { digits } from '../lib/countdown'
import { voxelMaterial } from '../lib/materials'
import { buildGlyph, buildLabel, buildWord, type Letter } from '../lib/models'
import { clamp } from '../lib/rng'
import { fx, U } from '../state/fx'
import { useStore } from '../state/store'
import { isUpright } from './framing'

/** Everything written in the sky: the countdown, the last ten, the greeting. */
export function Sign() {
  const { size } = useThree()
  const upright = isUpright(size.width, size.height)
  const mode = useStore((s) => s.mode)
  const year = useStore((s) => s.year)
  const solid = useMemo(() => voxelMaterial(), [])
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), [])
  const glyphs = useMemo(() => Object.fromEntries([...'0123456789:'].map((c) => [c, buildGlyph(c)])), [])
  const root = useRef<THREE.Group>(null)
  useFrame(({ camera }) => {
    glow.color.setScalar(0.94 + 0.05 * Math.sin(U.time.value * 2) + fx.flashPower * 0.25)
    // Turn with the visitor so the time always reads.
    root.current!.rotation.y = Math.atan2(camera.position.x, camera.position.z)
  })
  const mats = { solid, glow }
  return (
    <group ref={root}>
      {mode === 'counting' && <Clock glyphs={glyphs} upright={upright} {...mats} />}
      {mode === 'final' && <LastTen glyphs={glyphs} scale={upright ? 0.33 : 0.32} {...mats} />}
      {mode === 'party' &&
        (upright ? (
          <>
            <Word text="MANIGONG BAGONG" y={16.75} scale={0.135} from={0} {...mats} />
            <Word text={`TAON ${year}`} y={14.35} scale={0.215} from={14} {...mats} />
          </>
        ) : (
          <>
            <Word text="MANIGONG BAGONG TAON" y={16.6} scale={0.168} from={0} {...mats} />
            <Word text={String(year)} y={14.3} scale={0.215} from={18} {...mats} />
          </>
        ))}
    </group>
  )
}

interface Mats { solid: THREE.Material; glow: THREE.Material }
type Glyphs = Record<string, ReturnType<typeof buildGlyph>>

const UNITS = ['ARAW', 'ORAS', 'MIN', 'SEG'] as const
const shapeOf = (text: string) => text.split(':').map((s) => s.length).join(':')

function Clock({ glyphs, upright, solid, glow }: Mats & { glyphs: Glyphs; upright: boolean }) {
  /** Digits in each group, "2:2:2:2" on most days and "2:2:2" once the days run out. */
  const [shape, setShape] = useState(() => shapeOf(digits(fx.count)))
  // Phones are narrow, so the digits grow as units drop off the front.
  const scale = upright ? [0.25, 0.235, 0.215, 0.192][shape.split(':').length - 1] : 0.265, y = upright ? 16 - (scale - 0.192) * 5 : 15.7
  const labels = useMemo(() => UNITS.map((u) => buildLabel(u)), [])
  const labelMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), [])
  /* Fixed slots: digits change inside them, so nothing shifts sideways. */
  const { slots, groups } = useMemo(() => {
    const slots: { x: number; colon: boolean }[] = [], groups: number[] = []
    const sizes = shape.split(':').map(Number)
    let x = 0
    sizes.forEach((n, g) => {
      const from = x
      for (let i = 0; i < n; i++) { slots.push({ x, colon: false }); x += 7 }
      groups.push((from + x - 1) / 2)
      x += 1.5
      if (g < sizes.length - 1) { slots.push({ x, colon: true }); x += 4.5 }
    })
    const mid = (x - 2.5) / 2
    slots.forEach((s) => { s.x -= mid })
    return { slots, groups: groups.map((g) => g - mid) }
  }, [shape])
  const refs = useRef<{ g: THREE.Group; a: THREE.Mesh; b: THREE.Mesh; ch: string; at: number }[]>([])
  useFrame(() => {
    const text = digits(fx.count)
    if (shapeOf(text) !== shape) { setShape(shapeOf(text)); return }
    refs.current.forEach((r, i) => {
      if (!r || i >= text.length) return
      if (r.ch !== text[i]) {
        r.ch = text[i]
        r.at = U.time.value
        r.a.geometry = glyphs[r.ch].solid
        r.b.geometry = glyphs[r.ch].glow
      }
      // The new digit is correct at once; it only settles into place.
      const k = 1 - clamp((U.time.value - r.at) / 0.22)
      r.g.position.y = fx.reducedMotion ? 0 : k * k * 1.6
    })
  })
  return (
    <group position-y={y} scale={scale}>
      {slots.map((s, i) => (
        <group
          key={`${shape}-${i}`}
          position={[s.x + 0.5, 0, 0]}
          ref={(g) => { if (g) refs.current[i] = { g, a: g.children[0] as THREE.Mesh, b: g.children[1] as THREE.Mesh, ch: '', at: -9 } }}
        >
          <mesh geometry={glyphs[s.colon ? ':' : '8'].solid} material={solid} />
          <mesh geometry={glyphs[s.colon ? ':' : '8'].glow} material={glow} />
        </group>
      ))}
      {groups.map((x, i) => <mesh key={i} geometry={labels[UNITS.length - groups.length + i]} material={labelMat} position={[x + 0.5, -5.6, 0]} scale={0.86} />)}
    </group>
  )
}

function LastTen({ glyphs, scale, solid, glow }: Mats & { glyphs: Glyphs; scale: number }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const root = useRef<THREE.Group>(null)
  const shown = useRef({ n: -1, at: 0 })
  useFrame(() => {
    const n = fx.count.total
    if (n !== shown.current.n) shown.current = { n, at: U.time.value }
    const text = String(n)
    refs.current.forEach((g, i) => {
      if (!g) return
      g.visible = i < text.length
      if (!g.visible) return
      ;(g.children[0] as THREE.Mesh).geometry = glyphs[text[i]].solid
      ;(g.children[1] as THREE.Mesh).geometry = glyphs[text[i]].glow
      g.position.x = (i - text.length / 2) * 7 + 0.5
    })
    const k = 1 - clamp((U.time.value - shown.current.at) / 0.3)
    root.current!.scale.setScalar(scale * (fx.reducedMotion ? 1 : 1 + k * k * 0.12))
  })
  return (
    <group ref={root} position={[0, 15.1, 0]} scale={scale}>
      {[0, 1].map((i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }}>
          <mesh geometry={glyphs['8'].solid} material={solid} />
          <mesh geometry={glyphs['8'].glow} material={glow} />
        </group>
      ))}
    </group>
  )
}

function Word({ text, y, scale, from, solid, glow }: Mats & { text: string; y: number; scale: number; from: number }) {
  const { letters } = useMemo(() => buildWord(text), [text]) as { letters: Letter[] }
  const refs = useRef<(THREE.Group | null)[]>([])
  const born = useRef(-1)
  const landed = useRef<boolean[]>([])
  const p = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    if (born.current < 0) born.current = U.time.value
    const since = U.time.value - born.current
    letters.forEach((_, i) => {
      const g = refs.current[i]
      if (!g) return
      const t = clamp((since - (i + from) * 0.045) / 0.6)
      g.visible = t > 0
      const drop = t < 0.62 ? 1 - (t / 0.62) ** 2 : -0.1 * Math.sin(((t - 0.62) / 0.38) * Math.PI)
      g.position.y = fx.reducedMotion ? 0 : drop * 40 + (t >= 1 ? Math.sin(U.time.value * 1.5 + (i + from) * 0.55) * 0.7 : 0)
      if (t >= 0.62 && !landed.current[i]) {
        landed.current[i] = true
        g.getWorldPosition(p)
        stage.show?.sparkle(p, 9, 3.2)
        sound.note(i + from)
      }
    })
  })
  return (
    <group position-y={y} scale={scale}>
      {letters.map((l, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }} position={[l.x + 0.5, 0, 0]} visible={false}>
          <mesh geometry={l.solid} material={solid} />
          <mesh geometry={l.glow} material={glow} />
        </group>
      ))}
    </group>
  )
}
