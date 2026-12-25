import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as Controls } from 'three-stdlib'
import { sound } from '../audio/engine'
import { countdown, isNewYearsDay } from '../lib/countdown'
import { FireworkShow, stage } from '../lib/fireworks'
import { PAROL } from '../lib/models'
import { ParticlePool } from '../lib/particles'
import { clamp, lerp, smooth } from '../lib/rng'
import { clock } from '../state/clock'
import { fx, U } from '../state/fx'
import { PRESETS } from '../state/quality'
import { useStore, type Mode } from '../state/store'
import { endPreview, live } from './actions'
import { finalFrame, titleFrame } from './framing'

/** Seconds after arriving (or after midnight) at which each line appears. */
const BEFORE = [2.4, 9.8], BEFORE_END = 16.6
const AFTER = [5.6, 14, 22], AFTER_END = 34, PREVIEW_END = 42
const ARRIVE = 3.6

/** Reads the clock once per frame and drives everything else from it. */
export function Director() {
  const { camera, size, scene } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const quality = useStore((s) => s.quality)
  const started = useStore((s) => s.started)
  const controls = useRef<Controls>(null)
  const frames = useMemo(() => ({ title: titleFrame(size.width, size.height), final: finalFrame(size.width, size.height) }), [size.width, size.height])

  const pool = useMemo(() => new ParticlePool(PRESETS[quality].particles), [quality])
  useLayoutEffect(() => {
    const show = new FireworkShow(pool, cam)
    show.density = PRESETS[quality].burst
    stage.show = show
    return () => { if (stage.show === show) stage.show = null; pool.dispose() }
  }, [pool, cam, quality])

  /** Time since the current script began, the camera's progress, and beats already played. */
  const run = useRef({ script: 0, arrive: 0, fired: new Set<string>(), total: -1 })
  const playMidnight = (bells: boolean) => {
    const r = run.current
    r.script = 0
    r.fired.clear()
    live.skipped = false
    fx.midnightAt = U.time.value
    live.partyUntil = U.time.value + 16
    stage.show?.midnight()
    sound.midnight(bells)
    if (!fx.reducedMotion) fx.shake = 0.8
    fx.flashColor.set(0xfff0c8)
    fx.flashPower = fx.reducedMotion ? 0.25 : 1.2
  }
  useEffect(() => {
    if (!started) return
    run.current.script = 0
    run.current.fired.clear()
    live.skipped = false
    if (useStore.getState().mode === 'party') playMidnight(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started])
  useLayoutEffect(() => { stage.replay = () => { useStore.getState().set({ line: null, hint: false, message: null }); playMidnight(true) } })

  /* Turning the phone or resizing the window re-seats the camera. */
  const arrived = useRef(false)
  useEffect(() => { if (arrived.current) settle() })
  const settled = useRef<unknown>(null)
  const settle = () => {
    if (settled.current === frames || !controls.current) return
    settled.current = frames
    cam.position.copy(frames.final.position)
    cam.fov = frames.final.fov
    cam.updateProjectionMatrix()
    controls.current.target.copy(frames.final.target)
    controls.current.enabled = true
    controls.current.update()
  }

  const lights = useRef<Record<'moon' | 'city' | 'sky' | 'church' | 'boom', THREE.Light | null>>({ moon: null, city: null, sky: null, church: null, boom: null })
  const tmp = useMemo(() => ({ look: new THREE.Vector3(), c: new THREE.Color(), day: new THREE.Color(0x4a2a6e), night: new THREE.Color(0x0c2c46) }), [])
  useLayoutEffect(() => { scene.fog = new THREE.FogExp2(0x0c2c46, 0.0105) }, [scene])

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.1)
    U.time.value += dt
    const s = useStore.getState(), r = run.current

    /* The one reading of the clock that this frame uses. */
    fx.now = clock.now()
    fx.count = countdown(fx.now)
    const party = isNewYearsDay(fx.now)
    const mode: Mode = party ? 'party' : fx.count.total <= 10 ? 'final' : 'counting'
    const year = party ? new Date(fx.now).getFullYear() : fx.count.year
    if (mode !== s.mode || year !== s.year) {
      const strikes = mode === 'party' && s.mode !== 'party'
      s.set({ mode, year, ...(mode === 'counting' ? {} : { line: null, hint: false, message: null }) })
      if (strikes) {
        const late = fx.now - new Date(year, 0, 1).getTime()
        playMidnight(late < 5000)
      } else if (mode === 'counting') { r.script = 99; r.fired.clear(); fx.midnightAt = -Infinity; live.partyUntil = 0 }
    }

    /* The last minute: lights climb, the parol slides down, music hushes. */
    const left = fx.count.target - fx.now
    U.lit.value = party || left > 61500 ? 1 : left > 60000 ? (left - 60000) / 1500 : 1 - left / 60000
    live.parolY = party ? PAROL.bottom : lerp(PAROL.top, PAROL.bottom, clamp(1 - left / 60000))
    if (fx.count.total !== r.total) {
      if (mode === 'final' && fx.count.total > 0) {
        sound.tick(fx.count.total)
        if (!fx.reducedMotion) { fx.flashColor.set(0xffc66a); fx.flashPower = Math.max(fx.flashPower, 0.34) }
      }
      if (!party && fx.count.total === 60) s.set({ line: null, hint: false, message: null })
      r.total = fx.count.total
    }
    sound.hush(!party && fx.count.total <= 12)

    /* Scripts. */
    if (s.started) {
      r.script += dt
      const once = (id: string, at: number, go: () => void) => { if (r.script >= at && !r.fired.has(id)) { r.fired.add(id); go() } }
      if (party) {
        AFTER.forEach((at, i) => once(`a${i}`, at, () => {
          if (!live.skipped) s.set({ line: { script: 'after', index: i }, message: null })
          if (i === 2) stage.show?.finale()
        }))
        once('a-end', AFTER_END, () => !live.skipped && s.set({ line: null, hint: useStore.getState().released.length < 12 }))
        if (s.preview && r.script > PREVIEW_END) endPreview()
      } else if (mode === 'counting' && fx.count.total > 60 && r.script < 90 && !live.skipped) {
        BEFORE.forEach((at, i) => once(`b${i}`, at, () => s.set({ line: { script: 'before', index: i } })))
        once('b-end', BEFORE_END, () => s.set({ line: null, hint: true }))
      }
    }
    if (stage.show) stage.show.ambient = s.started && (party ? r.script > 13 : fx.count.total > 60)

    /* Camera: a slow sway on arrival, one glide in, then it is yours. */
    if (!s.started) {
      const f = frames.title
      const a = fx.reducedMotion ? 0 : Math.sin(U.time.value * 0.12) * 0.1
      cam.position.copy(f.position).sub(f.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a).add(f.target)
      cam.lookAt(f.target)
      if (cam.fov !== f.fov) { cam.fov = f.fov; cam.updateProjectionMatrix() }
    } else if (!arrived.current) {
      r.arrive += dt
      const k = fx.reducedMotion ? 1 : smooth(r.arrive / ARRIVE)
      cam.position.lerpVectors(frames.title.position, frames.final.position, k)
      cam.lookAt(tmp.look.lerpVectors(frames.title.target, frames.final.target, k))
      cam.fov = lerp(frames.title.fov, frames.final.fov, k)
      cam.updateProjectionMatrix()
      if (k >= 1) { arrived.current = true; settle() }
    }

    const p = fx.pointer
    p.sx += (p.x - p.sx) * Math.min(1, dt * 3)
    p.sy += (p.y - p.sy) * Math.min(1, dt * 3)
    U.pointerForce.value = Math.max(0, U.pointerForce.value - dt * 0.7)

    /* Light: teal night, or the violet sky of a new year. */
    U.night.value += ((party ? 0 : 1) - U.night.value) * Math.min(1, dt * 0.55)
    U.confetti.value += ((party ? 1 : 0.1) - U.confetti.value) * Math.min(1, dt * (party ? 0.9 : 1.5))
    const n = U.night.value, l = lights.current
    l.moon!.intensity = 0.95
    l.city!.intensity = 0.75
    l.sky!.intensity = 1.05
    l.sky!.color.setRGB(0.5, 0.34, 0.8).lerp(tmp.c.setRGB(0.24, 0.5, 0.78), n)
    l.church!.intensity = 34 * U.lit.value * (0.95 + 0.05 * Math.sin(U.time.value * 2.7))
    fx.flashPower = Math.max(0, fx.flashPower - dt * (fx.flashPower > 0.6 ? 1.1 : 0.75))
    const f = fx.flashPower * fx.flashPower
    U.flash.value.copy(fx.flashColor).multiplyScalar(f)
    l.boom!.color.copy(fx.flashColor)
    l.boom!.intensity = f * 2.6
    ;(scene.fog as THREE.FogExp2).color.copy(tmp.day).lerp(tmp.night, n).add(tmp.c.copy(U.flash.value).multiplyScalar(0.06))

    stage.show?.update(dt)
  })

  const d = frames.final.dist
  return (
    <>
      <primitive object={pool.points} />
      <OrbitControls
        ref={controls}
        enabled={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        rotateSpeed={0.55}
        zoomSpeed={0.6}
        minDistance={d * 0.42}
        maxDistance={d * 1.1}
        minPolarAngle={Math.PI / 2 - 0.6}
        maxPolarAngle={Math.PI / 2 + 0.05}
        minAzimuthAngle={-1.1}
        maxAzimuthAngle={1.1}
      />
      <hemisphereLight ref={(o) => { lights.current.sky = o }} groundColor={0x1c2a4a} />
      <directionalLight
        ref={(o) => { lights.current.moon = o }}
        color={0xa8d4ff}
        position={[-16, 24, 17]}
        castShadow={PRESETS[quality].shadow > 0}
        shadow-mapSize={[PRESETS[quality].shadow || 512, PRESETS[quality].shadow || 512]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.06}
      >
        <orthographicCamera attach="shadow-camera" args={[-24, 24, 24, -24, 1, 80]} />
      </directionalLight>
      <directionalLight ref={(o) => { lights.current.city = o }} color={0xffa85a} position={[6, 5, -30]} />
      <directionalLight ref={(o) => { lights.current.boom = o }} position={[0, 20, -8]} intensity={0} />
      <pointLight ref={(o) => { lights.current.church = o }} color={0xffb45a} position={[0, 4, 7]} distance={24} decay={1.8} intensity={0} />
    </>
  )
}
