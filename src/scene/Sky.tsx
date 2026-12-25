import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BAYER } from '../lib/materials'
import { cloudTexture, moonTexture, mountainTexture } from '../lib/textures'
import { U } from '../state/fx'
import { finalFrame } from './framing'

const skyMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { uTime: U.time, uNight: U.night, uFlash: U.flash },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime, uNight; uniform vec3 uFlash;
      ${BAYER}
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      vec3 hex(int c){ vec3 s = vec3(float((c >> 16) & 255), float((c >> 8) & 255), float(c & 255)) / 255.0; return pow(s, vec3(2.2)); }
      vec3 dawn(int i){
        if (i <= 0) return hex(0xf39a5c);
        if (i == 1) return hex(0xd9606a);
        if (i == 2) return hex(0xa83f7c);
        if (i == 3) return hex(0x8a3088);
        if (i == 4) return hex(0x5c2785);
        if (i == 5) return hex(0x3f2076);
        if (i == 6) return hex(0x2a195f);
        if (i == 7) return hex(0x1b1349);
        return hex(0x110e36);
      }
      vec3 night(int i){
        if (i <= 0) return hex(0xb87f3f);
        if (i == 1) return hex(0x6f6350);
        if (i == 2) return hex(0x2c5f66);
        if (i == 3) return hex(0x164a5a);
        if (i == 4) return hex(0x0f384e);
        if (i == 5) return hex(0x0b2841);
        if (i == 6) return hex(0x081c35);
        if (i == 7) return hex(0x06132a);
        return hex(0x040c1f);
      }
      void main(){
        vec3 d = normalize(vDir);
        float e = asin(clamp(d.y, -1.0, 1.0));
        float az = atan(d.x, -d.z);
        // Sunset sits behind the church and fades around the horizon.
        float side = 1.0 - 0.32 * smoothstep(0.5, 2.6, abs(az));
        float t = pow(clamp(e / 1.05, 0.0, 1.0), 0.62) * 9.0 + (1.0 - side) * 7.0;
        float b = bayer4(gl_FragCoord.xy);
        int band = int(floor(t + (b - 0.5) * 0.9));
        vec3 c = mix(dawn(band), night(band), uNight);
        // Square stars on a direction grid, each with its own twinkle.
        vec2 g = vec2(az * 34.0, e * 40.0);
        vec2 id = floor(g); vec2 f = fract(g) - 0.5;
        float r = h21(id);
        if (r > 0.86 && e > 0.09) {
          vec2 o = (vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5) * 0.7;
          float big = step(0.975, r);
          float tw = 0.5 + 0.5 * sin(floor(uTime * 6.0) * 0.5 + r * 400.0);
          vec2 q = abs(f - o);
          float s = step(max(q.x, q.y), 0.055 + 0.02 * big);
          s = max(s, big * step(0.55, tw) * step(min(q.x, q.y), 0.03) * step(max(q.x, q.y), 0.17));
          vec3 sc = r > 0.95 ? vec3(1.0, 0.86, 0.62) : vec3(0.72, 0.83, 1.0);
          c += sc * s * (0.35 + 0.95 * tw) * smoothstep(0.09, 0.3, e) * mix(0.6, 1.15, uNight);
        }
        c += uFlash * (0.10 + 0.16 * smoothstep(0.9, 0.0, e)) * (0.75 + 0.5 * b);
        gl_FragColor = vec4(c, 1.0);
      }`,
  })

const ring = (map: THREE.Texture, repeat: number, opts: THREE.MeshBasicMaterialParameters = {}) => {
  map.repeat.set(repeat, 1)
  return new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, transparent: false, alphaTest: 0.5, fog: false, ...opts })
}

/** Low mist, drawn as dithered pixels instead of alpha blending. */
const mistMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: U.time, uNight: U.night, uFlash: U.flash },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime, uNight; uniform vec3 uFlash;
      ${BAYER}
      void main(){
        float a = vUv.x * 6.2831853;
        float n = 0.5 + 0.28 * sin(a * 5.0 + uTime * 0.05) + 0.22 * sin(a * 11.0 - uTime * 0.08);
        float d = (1.0 - vUv.y) * (0.35 + 0.65 * n) - 0.12;
        if (d < bayer4(gl_FragCoord.xy)) discard;
        gl_FragColor = vec4(mix(vec3(0.24, 0.1, 0.27), vec3(0.03, 0.12, 0.17), uNight) + uFlash * 0.05, 1.0);
      }`,
  })

export function Sky() {
  const root = useRef<THREE.Group>(null)
  const cloudsA = useRef<THREE.Mesh>(null)
  const cloudsB = useRef<THREE.Mesh>(null)
  const moon = useRef<THREE.Group>(null)
  const { size } = useThree()

  const m = useMemo(() => ({
    sky: skyMaterial(),
    far: ring(mountainTexture(11, 22, '#2f6f86', '#285f76', '', false), 2),
    near: ring(mountainTexture(4, 11, '#123a52', '#0f3046', '', false), 3),
    cloudA: ring(cloudTexture(3, 15), 2, { depthWrite: false }),
    cloudB: ring(cloudTexture(9, 10), 2, { depthWrite: false }),
    mist: mistMaterial(),
    moon: new THREE.MeshBasicMaterial({ map: moonTexture(), alphaTest: 0.5, fog: false, color: new THREE.Color(1.35, 1.3, 1.2) }),
  }), [])

  // Park the moon where it is visible in the final framing for this screen shape.
  const moonPos = useMemo(() => {
    const f = finalFrame(size.width, size.height)
    const cam = new THREE.PerspectiveCamera(f.fov, size.width / size.height, 0.1, 400)
    cam.position.copy(f.position)
    cam.lookAt(f.target)
    cam.updateMatrixWorld()
    cam.updateProjectionMatrix()
    const portrait = size.width < size.height
    const dir = new THREE.Vector3(portrait ? -0.7 : -0.8, portrait ? 0.3 : 0.66, 0.5).unproject(cam).sub(cam.position).normalize()
    return { pos: cam.position.clone().addScaledVector(dir, 120), scale: portrait ? 7 : 9 }
  }, [size.width, size.height])

  const tmp = useMemo(() => new THREE.Color(), [])
  useFrame((state, dt) => {
    const n = U.night.value
    root.current!.position.copy(state.camera.position)
    if (cloudsA.current) cloudsA.current.rotation.y += dt * 0.006
    if (cloudsB.current) cloudsB.current.rotation.y -= dt * 0.0035
    m.far.color.setRGB(0.95, 0.5, 0.85).lerp(tmp.setRGB(0.55, 0.7, 0.85), n)
    m.near.color.setRGB(1.3, 0.6, 1.0).lerp(tmp.setRGB(0.7, 0.8, 0.95), n)
    m.cloudA.color.setRGB(0.62, 0.24, 0.5).lerp(tmp.setRGB(0.09, 0.24, 0.36), n)
    m.cloudB.color.setRGB(0.42, 0.18, 0.46).lerp(tmp.setRGB(0.06, 0.17, 0.29), n)
    const f = U.flash.value
    for (const k of ['far', 'near', 'cloudA', 'cloudB'] as const) {
      const g = k === 'cloudA' || k === 'cloudB' ? 0.35 : 0.22
      m[k].color.r += f.r * g; m[k].color.g += f.g * g; m[k].color.b += f.b * g
    }
    moon.current?.lookAt(state.camera.position)

  })

  return (
    <>
      <group ref={root}>
        <mesh material={m.sky} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[180, 24, 16]} /></mesh>
      </group>
      <group position={moonPos.pos}>
        <group ref={moon}>
          <mesh material={m.moon} renderOrder={-9} scale={moonPos.scale}><planeGeometry /></mesh>
        </group>
      </group>
      <mesh ref={cloudsB} material={m.cloudB} position-y={40} renderOrder={-7}><cylinderGeometry args={[112, 112, 26, 48, 1, true]} /></mesh>
      <mesh material={m.far} position-y={9} renderOrder={-6}><cylinderGeometry args={[104, 104, 34, 48, 1, true]} /></mesh>
      <mesh ref={cloudsA} material={m.cloudA} position-y={27} renderOrder={-5}><cylinderGeometry args={[98, 98, 20, 48, 1, true]} /></mesh>
      <mesh material={m.near} position-y={4.6} renderOrder={-4}><cylinderGeometry args={[88, 88, 15, 48, 1, true]} /></mesh>
      <mesh material={m.mist} position-y={2.6}><cylinderGeometry args={[62, 62, 7, 48, 1, true]} /></mesh>
    </>
  )
}
