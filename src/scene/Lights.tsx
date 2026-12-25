import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { U } from '../state/fx'

const HUES = [0xff3a3a, 0x35d968, 0xffc12e, 0x3d8bff, 0xff63c8].map((c) => new THREE.Color(c))

/** Evenly spaced points along a sagging wire, ends included. */
export function garland(a: THREE.Vector3, b: THREE.Vector3, sag: number, gap: number) {
  const n = Math.max(2, Math.round(a.distanceTo(b) / gap))
  return Array.from({ length: n + 1 }, (_, i) => { const p = a.clone().lerp(b, i / n); p.y -= Math.sin((i / n) * Math.PI) * sag; return p })
}

/** Christmas lights: every fifth bulb shares a colour, and the colours take turns glowing. */
function lightsMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uParty: U.party },
    vertexShader: `
      attribute vec4 aHue; varying vec3 vC;
      uniform float uTime, uParty;
      vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
      void main(){
        float turn = 0.5 + 0.5 * sin(floor(uTime * 8.0) * 0.3 - aHue.w * 6.283);
        vec3 c = aHue.rgb * (0.55 + 1.15 * turn);
        vC = mix(c, hue(aHue.w + uTime * 0.55) * (0.6 + 1.4 * turn), uParty);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
  })
}

export function Lights({ points, size }: { points: THREE.Vector3[]; size: number }) {
  const mat = useMemo(lightsMaterial, [])
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(size, size, size)
    g.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(points.flatMap((_, i) => { const c = HUES[i % 5]; return [c.r, c.g, c.b, (i % 5) / 5] })), 4))
    return g
  }, [points, size])
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    points.forEach((p, i) => ref.current!.setMatrixAt(i, m.makeTranslation(p)))
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [points])
  return <instancedMesh ref={ref} args={[geo, mat, points.length]} />
}
