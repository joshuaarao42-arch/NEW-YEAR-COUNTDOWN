import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { glowMaterial, voxelMaterial } from '../lib/materials'
import { buildChurch, buildParol, CV, PAROL } from '../lib/models'
import { fx, U } from '../state/fx'
import { useStore } from '../state/store'
import { parolBurst, lightShow, live } from './actions'
import { hand, unhand } from './cursor'

/** Bulbs twinkle, climb the church in the last minute, and run colour waves. */
function bulbMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uLit: U.lit, uParty: U.party },
    vertexShader: `
      attribute vec3 aInfo; attribute vec3 aHue; varying vec3 vC;
      uniform float uTime, uLit, uParty;
      vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
      void main(){
        float y = aInfo.x, front = uLit * 15.0 - 1.0;
        float on = 1.0 - smoothstep(front - 0.5, front, y);
        float spark = exp(-abs(front - y) * 2.4) * step(0.001, uLit) * step(uLit, 0.999);
        float tw = 0.62 + 0.38 * sin(floor(uTime * 8.0) * 0.32 + aInfo.y * 6.283);
        float wave = 0.5 + 0.5 * sin(y * 2.4 - uTime * 9.0 + aInfo.z * 2.0);
        vec3 c = mix(aHue * (0.5 + 1.15 * tw), hue(y * 0.12 - uTime * 0.55) * (0.3 + 3.2 * wave * wave), uParty);
        vC = mix(aHue * 0.07, c, on) + vec3(1.0, 0.85, 0.5) * spark * 2.4;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
  })
}

const tap = (run: () => void) => (e: ThreeEvent<MouseEvent>) => {
  if (e.delta > 6 || !useStore.getState().started) return
  e.stopPropagation()
  run()
}

export function Church() {
  const { model, bulbs } = useMemo(buildChurch, [])
  const stone = useMemo(() => voxelMaterial({ church: true }), [])
  const glow = useMemo(() => glowMaterial(1.05), [])
  const bulbMat = useMemo(bulbMaterial, [])
  const bulbGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1)
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(bulbs.flatMap((b) => [b.pos.y, b.phase, Math.atan2(b.pos.z, b.pos.x)])), 3))
    g.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(bulbs.flatMap((b) => [b.color.r, b.color.g, b.color.b])), 3))
    return g
  }, [bulbs])
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    bulbs.forEach((b, i) => ref.current!.setMatrixAt(i, m.makeScale(CV * 1.05, CV * 1.05, CV * 1.05).setPosition(b.pos)))
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [bulbs])

  return (
    <>
      <mesh geometry={model.solid} material={stone} castShadow receiveShadow />
      <mesh geometry={model.glow!} material={glow} />
      <instancedMesh ref={ref} args={[bulbGeo, bulbMat, bulbs.length]} />
      <mesh position={[0, 5, -1.4]} onClick={tap(lightShow)} onPointerOver={hand} onPointerOut={unhand}>
        <boxGeometry args={[9.4, 10, 6]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Parol />
    </>
  )
}

/** The parol slides down its mast in the last minute and lands on midnight. */
function Parol() {
  const geo = useMemo(() => buildParol(0.105, 8.4, [0xff3b4e, 0xffc62e, 0x35c96a, 0x3f8dff, 0xff7fb5]), [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), [])
  const rayMat = useMemo(() => new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), [])
  const root = useRef<THREE.Group>(null), spin = useRef<THREE.Mesh>(null), rays = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null)
  const turn = useRef(0)
  useFrame((s, dt) => {
    live.parolBoost = Math.max(0, live.parolBoost - dt * 0.8)
    U.party.value += ((U.time.value < live.partyUntil ? 1 : 0) - U.party.value) * Math.min(1, dt * 3)
    const b = live.parolBoost, last = Math.max(0, 1 - fx.count.total / 60)
    root.current!.position.y = live.parolY
    turn.current += dt * b * 14
    spin.current!.rotation.y = Math.sin(U.time.value * 0.8) * 0.4 + turn.current
    spin.current!.rotation.z = Math.sin(U.time.value * 1.3) * 0.05
    const pulse = 0.95 + 0.07 * Math.sin(U.time.value * (3 + last * 6))
    mat.color.setScalar(pulse * (1.05 + last * 0.4 + b * 0.8))
    rays.current!.quaternion.copy(s.camera.quaternion)
    rays.current!.scale.setScalar(pulse * (0.75 + last * 0.5 + b))
    rayMat.opacity = 0.34 + last * 0.2
    light.current!.intensity = 26 + last * 40 + b * 80
  })
  return (
    <>
      <mesh position={[0, 11.9, 1.1]}><boxGeometry args={[0.13, 6, 0.13]} /><meshLambertMaterial color={0xffd98a} /></mesh>
      <group ref={root} position={[0, PAROL.top, 1.35]}>
        <mesh ref={spin} geometry={geo} material={mat} />
        <group ref={rays}>
          <mesh material={rayMat}><planeGeometry args={[5.4, 0.08]} /></mesh>
          <mesh material={rayMat}><planeGeometry args={[0.08, 5.4]} /></mesh>
        </group>
        <pointLight ref={light} color={0xffd08a} distance={22} decay={1.8} />
        <mesh onClick={tap(parolBurst)} onPointerOver={hand} onPointerOut={unhand}>
          <sphereGeometry args={[1.1, 8, 6]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>
    </>
  )
}
