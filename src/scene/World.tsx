import { PerformanceMonitor } from '@react-three/drei'
import { advance, Canvas, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { stage } from '../lib/fireworks'
import { clock } from '../state/clock'
import { fx, U } from '../state/fx'
import { isPhone, PRESETS } from '../state/quality'
import { useStore } from '../state/store'
import { Church } from './Church'
import { Confetti } from './Confetti'
import { Director } from './Director'
import { Feast } from './Feast'
import { MediaNoche } from './MediaNoche'
import { PixelPipeline } from './PixelPipeline'
import { Sky } from './Sky'
import { Barangay } from './Barangay'
import { Sign } from './Sign'

/** The houses never move, so its shadows are rendered once and kept. */
function StaticShadows({ size }: { size: number }) {
  const { gl } = useThree()
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
  }, [gl, size])
  return null
}

function Pointer() {
  const { gl } = useThree()
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1, y = 1 - (e.clientY / window.innerHeight) * 2
      const v = Math.hypot(x - U.pointer.value.x, y - U.pointer.value.y)
      U.pointer.value.set(x, y)
      U.pointerForce.value = Math.min(1, U.pointerForce.value + Math.min(0.25, v * 2))
      if (e.pointerType === 'mouse') { fx.pointer.x = x; fx.pointer.y = y }
    }
    const down = (e: PointerEvent) => { U.pointer.value.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2); U.pointerForce.value = 1 }
    window.addEventListener('pointermove', move, { passive: true })
    gl.domElement.addEventListener('pointerdown', down, { passive: true })
    return () => { window.removeEventListener('pointermove', move); gl.domElement.removeEventListener('pointerdown', down) }
  }, [gl])
  return null
}

/** Development only: `#step` freezes the clock so tests can render exact frames. */
const stepping = import.meta.env.DEV && window.location.hash === '#step'
if (stepping) Object.assign(window, { __px: { fx, U, stage, store: useStore, advance, clock } })

export default function World({ onReady }: { onReady: () => void }) {
  const quality = useStore((s) => s.quality)
  const preset = PRESETS[quality]
  // One art pixel always covers a whole number of screen pixels.
  const dpr = useMemo(() => {
    const device = window.devicePixelRatio || 1
    return device / Math.max(1, Math.round((isPhone() ? preset.pixelMobile : preset.pixel) * device))
  }, [preset])

  const decline = () => {
    const s = useStore.getState()
    if (s.qualityPinned || s.quality === 'low') return
    s.setQuality(s.quality === 'high' ? 'medium' : 'low', false)
  }

  return (
    <Canvas
      className="world"
      dpr={dpr}
      frameloop={stepping ? 'never' : 'always'}
      flat
      shadows={{ type: THREE.BasicShadowMap }}
      gl={{ antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' }}
      camera={{ fov: 40, near: 0.5, far: 420, position: [0, 3, 30] }}
      onCreated={({ gl }) => { gl.setClearColor(0x050f28); requestAnimationFrame(() => requestAnimationFrame(onReady)) }}
      aria-hidden
    >
      {/* The floor sits below 30 so battery savers that cap frames keep their quality. */}
      <PerformanceMonitor ms={300} iterations={12} bounds={() => [27, 58]} onDecline={decline} />
      <Director />
      <Sky />
      <Barangay reflection={preset.reflection} />
      <Church />
      <MediaNoche />
      <Feast />
      <Confetti count={preset.snow} />
      <Sign />
      <StaticShadows size={preset.shadow} />
      <Pointer />
      <PixelPipeline bloom={preset.bloom} />
    </Canvas>
  )
}
