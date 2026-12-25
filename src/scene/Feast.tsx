import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FEAST, STREET_Y } from '../lib/layout'
import { voxelMaterial } from '../lib/materials'
import { buildDiner, buildFeastTable, buildLechon, EV, FEAST_TOP, SKIN_TONES } from '../lib/models'
import { fx, U } from '../state/fx'
import { useStore } from '../state/store'
import { crackLechon, live } from './actions'
import { hand, unhand } from './cursor'
import { isUpright } from './framing'

/** x and z from the middle of the table, which way they face, and their size. */
const SEATS: [number, number, number, number][] = [
  [-1.95, -0.86, 0.12, 1.06], [-1.02, -0.9, 0.18, 1.1], [0, -0.92, 0, 1.2], [1, -0.9, -0.14, 1.1], [1.93, -0.86, -0.2, 1.02],
  [-2.72, 0.04, Math.PI / 2 - 0.15, 1.08], [2.72, 0.04, -Math.PI / 2 + 0.15, 1.08],
  [-1.62, 0.92, Math.PI - 0.35, 0.8], [1.62, 0.92, Math.PI + 0.35, 0.8],
]
const SMALL_SEATS: typeof SEATS = [
  [-1.0, -0.88, 0.15, 1.08], [0, -0.92, 0, 1.2], [1.0, -0.88, -0.15, 1.05],
  [-1.96, 0.04, Math.PI / 2 - 0.15, 1.08], [1.96, 0.04, -Math.PI / 2 + 0.15, 1.08], [-0.98, 0.92, Math.PI - 0.35, 0.8],
]
const SHIRTS = [0x2f6fd8, 0xe5487f, 0x2f9e58, 0xff8a2b, 0xd3202f, 0x17857f, 0x7a3bc9, 0xffb52e, 0xd3202f]

/** A family sharing a small lechon with their hands. */
export function Feast() {
  const mat = useMemo(() => voxelMaterial(), [])
  const { size } = useThree()
  const small = isUpright(size.width, size.height)
  const seats = small ? SMALL_SEATS : SEATS, spot = small ? FEAST.upright : FEAST.wide
  const table = useMemo(() => buildFeastTable(small), [small])
  const pig = useMemo(buildLechon, [])
  const parts = useMemo(() => { const p = buildDiner(); return [p.coat, p.skin, p.arm, p.rest, p.food] }, [])
  const lechon = useRef<THREE.Mesh>(null)
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const tools = useMemo(() => ({ body: new THREE.Object3D(), arm: new THREE.Object3D(), m: new THREE.Matrix4() }), [])

  useLayoutEffect(() => {
    const c = new THREE.Color()
    seats.forEach((_, i) => {
      refs.current[0]!.setColorAt(i, c.set(SHIRTS[i]))
      c.set(SKIN_TONES[(i * 2 + 1) % SKIN_TONES.length]).multiplyScalar(1.7)
      refs.current[1]!.setColorAt(i, c)
      refs.current[2]!.setColorAt(i, c)
    })
    refs.current.forEach((m) => { m!.frustumCulled = false; if (m!.instanceColor) m!.instanceColor.needsUpdate = true })
  }, [seats])

  useFrame(() => {
    const t = U.time.value, still = fx.reducedMotion
    const k = (t - live.lechonAt) / 0.45, since = t - fx.midnightAt
    lechon.current!.position.y = STREET_Y + FEAST_TOP + EV + (k < 1 && !still ? Math.sin(k * Math.PI) * 0.12 : 0)
    // They stop eating to bounce at midnight, like the crowd behind them.
    const cheer = still || since >= 14 ? 0 : 0.42 * Math.min(1, (14 - since) / 3)
    const { body, arm, m } = tools
    seats.forEach(([x, z, rot, s], i) => {
      // Reach for the food, bring it up, chew for a while.
      const beat = (t * 0.24 + i * 0.37) % 1
      const lift = still ? 0.4 : cheer ? 1.5 : THREE.MathUtils.smoothstep(beat, 0.1, 0.25) - THREE.MathUtils.smoothstep(beat, 0.55, 0.7)
      const chew = still || lift < 0.9 ? 0 : Math.sin(t * 11 + i) * 0.012
      body.position.set(x, STREET_Y + Math.abs(Math.sin(t * 5.4 + i * 1.7)) * cheer + chew, z)
      body.rotation.y = rot + (still ? 0 : Math.sin(t * 0.6 + i * 2.1) * 0.12)
      body.scale.setScalar(s)
      body.updateMatrix()
      arm.position.set(3 * 0.088, 6 * 0.088, 0)
      arm.rotation.set(0.35 - lift * 1.0, -lift * 0.55, 0)
      arm.updateMatrix()
      m.multiplyMatrices(body.matrix, arm.matrix)
      refs.current.forEach((mesh, j) => mesh!.setMatrixAt(i, j === 2 || j === 4 ? m : body.matrix))
    })
    refs.current.forEach((mesh) => { mesh!.instanceMatrix.needsUpdate = true })
  })

  const tap = (e: ThreeEvent<MouseEvent>) => {
    const s = useStore.getState()
    if (e.delta > 8 || s.line || !s.started || s.mode === 'final') return
    e.stopPropagation()
    crackLechon()
  }
  return (
    <group position={[spot.x, 0, spot.z]} rotation-y={spot.rot} scale={spot.scale}>
      <mesh geometry={table} material={mat} position={[0, STREET_Y + FEAST_TOP, 0]} castShadow receiveShadow />
      <mesh ref={lechon} geometry={pig} material={mat} rotation-y={-0.12} />
      {parts.map((g, i) => <instancedMesh key={`${i}-${seats.length}`} ref={(o) => { refs.current[i] = o }} args={[g, mat, seats.length]} />)}
      <mesh position={[0, 0.65, 0]} onClick={tap} onPointerOver={hand} onPointerOut={unhand}>
        <boxGeometry args={[1.9, 0.8, 1.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <pointLight position={[0, 2.8, 1.8]} color={0xffd9a0} intensity={9} distance={7} decay={1.6} />
    </group>
  )
}
