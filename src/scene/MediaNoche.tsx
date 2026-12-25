import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FRUIT_SPOTS, LECHON, TABLE } from '../lib/layout'
import { voxelMaterial } from '../lib/materials'
import { buildBilao, buildFruit, buildLechon, buildTable } from '../lib/models'
import { fx, U } from '../state/fx'
import { useStore } from '../state/store'
import { crackLechon, live, pickFruit } from './actions'
import { hand, unhand } from './cursor'
import { isUpright, spread } from './framing'
import { garland, Lights } from './Lights'

/** Media Noche: a lechon, and twelve round fruits, one for each month ahead. */
export function MediaNoche() {
  const { size } = useThree()
  const upright = isUpright(size.width, size.height)
  const mat = useMemo(() => voxelMaterial(), [])
  const table = useMemo(() => buildTable(upright ? 39 : 58), [upright])
  const bilao = useMemo(buildBilao, [])
  // Christmas lights, swagged along the front of the tablecloth.
  const lights = useMemo(() => {
    const half = (upright ? 39 : 58) * 0.09, n = upright ? 5 : 8, w = (half * 2) / n
    return Array.from({ length: n }, (_, i) => garland(new THREE.Vector3(-half + i * w, 0.84, TABLE.z + 0.92), new THREE.Vector3(-half + (i + 1) * w, 0.84, TABLE.z + 0.92), 0.26, 0.2).slice(i ? 1 : 0)).flat()
  }, [upright])
  return (
    <>
      <mesh geometry={table} material={mat} position={[0, 0, TABLE.z]} castShadow receiveShadow />
      {FRUIT_SPOTS.map((_, i) => <Fruit key={i} index={i} material={mat} bilao={bilao} />)}
      <Lights points={lights} size={0.1} />
      <Lechon material={mat} scale={upright ? 0.86 : 1} />
      <pointLight position={[0, 3.6, TABLE.z + 1.6]} color={0xffd9a0} intensity={16} distance={9} decay={1.6} />
    </>
  )
}

function Lechon({ material, scale }: { material: THREE.Material; scale: number }) {
  const geo = useMemo(buildLechon, [])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const k = (U.time.value - live.lechonAt) / 0.45
    ref.current!.position.y = LECHON.y * scale + (k < 1 && !fx.reducedMotion ? Math.sin(k * Math.PI) * 0.22 : 0)
  })
  const tap = (e: ThreeEvent<MouseEvent>) => {
    const s = useStore.getState()
    if (e.delta > 8 || s.line || !s.started || s.mode === 'final') return
    e.stopPropagation()
    crackLechon()
  }
  return (
    <group position-z={LECHON.z}>
      <mesh ref={ref} geometry={geo} material={material} scale={scale} rotation-y={-0.22} castShadow receiveShadow />
      <mesh position-y={0.95 * scale} onClick={tap} onPointerOver={hand} onPointerOut={unhand}>
        <boxGeometry args={[4 * scale, 1.2 * scale, 1.3]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <pointLight position={[0, 2.6, 2.2]} color={0xffd9a0} intensity={9} distance={7} decay={1.6} />
    </group>
  )
}

function Fruit({ index, material, bilao }: { index: number; material: THREE.Material; bilao: THREE.BufferGeometry }) {
  const spot = FRUIT_SPOTS[index]
  const geo = useMemo(() => buildFruit(index), [index])
  const picked = useStore((s) => s.released.includes(index))
  const showing = useStore((s) => s.message === index)
  const root = useRef<THREE.Group>(null), fruit = useRef<THREE.Mesh>(null), plate = useRef<THREE.Mesh>(null)
  const t = useRef(9)
  const was = useRef(false)
  const gold = useMemo(() => new THREE.MeshBasicMaterial({ color: 0xffc62e }), [])
  useFrame((_, dt) => {
    if (showing && !was.current) t.current = 0
    was.current = showing
    t.current += dt
    root.current!.position.x = spot.x * spread()
    // One big leap when chosen; the rest give a small hop to invite a tap.
    const k = Math.min(1, t.current / 0.8)
    const beat = (U.time.value * 0.26 + index * 0.31) % 1
    const s = useStore.getState()
    const idle = !picked && s.started && s.line === null && s.mode !== 'final' && beat < 0.1 ? Math.sin((beat / 0.1) * Math.PI) * 0.16 : 0
    const y = fx.reducedMotion ? 0 : Math.sin(k * Math.PI) * 1.5 * (k < 1 ? 1 : 0) + idle
    fruit.current!.position.y = 0.14 + y
    fruit.current!.rotation.y = (fx.reducedMotion ? 0 : k * Math.PI * 4 * (k < 1 ? 1 : 0)) + index
    plate.current!.visible = picked
    gold.color.setRGB(1.5, 0.95, 0.3).multiplyScalar(0.8 + 0.25 * Math.sin(U.time.value * 3 + index))
  })
  const tap = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8 || useStore.getState().line) return
    e.stopPropagation()
    pickFruit(index)
  }
  return (
    <group ref={root} position={[spot.x, spot.y, spot.z]}>
      <mesh geometry={bilao} material={material} />
      <mesh ref={plate} material={gold} position-y={0.1} rotation-x={-Math.PI / 2} visible={false}><ringGeometry args={[0.4, 0.62, 10]} /></mesh>
      <mesh ref={fruit} geometry={geo} material={material} castShadow />
      {/* Front-row targets stay low, so the fruit behind them can be tapped too. */}
      <mesh position-y={index < 6 ? 0.42 : 0.3} onClick={tap} onPointerOver={hand} onPointerOut={unhand}>
        <boxGeometry args={[1.12, index < 6 ? 1.1 : 0.7, index < 6 ? 0.98 : 0.6]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}
