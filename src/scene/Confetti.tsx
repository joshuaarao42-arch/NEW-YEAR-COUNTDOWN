import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { makeRng } from '../lib/rng'
import { U } from '../state/fx'

/** A few drifting gold flecks before midnight, a full ticker-tape shower after. */
export function Confetti({ count }: { count: number }) {
  const points = useMemo(() => {
    const r = makeRng(77)
    const pos = new Float32Array(count * 3), seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos.set([(r() - 0.5) * 52, r() * 26, (r() - 0.5) * 48 + 4], i * 3)
      seed[i] = (i + 0.5) / count
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const o = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uPointer: U.pointer, uForce: U.pointerForce, uAspect: U.aspect, uArt: U.artHeight, uFlash: U.flash, uAmount: U.confetti },
      vertexShader: `
        attribute float aSeed; varying vec3 vC;
        uniform float uTime, uForce, uAspect, uArt, uAmount; uniform vec2 uPointer; uniform vec3 uFlash;
        vec3 paper(float i){
          if (i < 1.0) return vec3(1.0, 0.72, 0.22); if (i < 2.0) return vec3(0.95, 0.2, 0.5); if (i < 3.0) return vec3(0.15, 0.78, 0.72);
          if (i < 4.0) return vec3(0.95, 0.9, 0.75); if (i < 5.0) return vec3(0.35, 0.45, 1.0); return vec3(1.0, 0.4, 0.2);
        }
        void main(){
          float r = fract(aSeed * 91.7), q = fract(aSeed * 37.3);
          float party = smoothstep(0.15, 0.6, uAmount);
          vec3 p = position;
          p.y = mod(p.y - uTime * (0.5 + r * 0.6), 26.0) - 0.8;
          p.x += sin(uTime * (0.5 + q) + r * 40.0) * 1.1;
          p.z += cos(uTime * (0.4 + r * 0.5) + q * 23.0) * 0.8;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vec4 cp = projectionMatrix * mv;
          vec2 d = cp.xy / cp.w - uPointer; d.x *= uAspect;
          float l = length(d) + 1e-4, push = exp(-l * l * 14.0) * uForce;
          vec2 dir = d / l; dir = dir * 0.75 + vec2(-dir.y, dir.x) * 0.6; dir.x /= uAspect;
          cp.xy += dir * push * 0.26 * cp.w;
          gl_Position = cp;
          float s = mix(0.05, 0.12, party) * (0.7 + 0.6 * r) * projectionMatrix[1][1] * uArt * 0.5 / max(0.5, -mv.z);
          gl_PointSize = clamp(floor(s + 0.75), 1.0, 6.0);
          float flutter = 0.35 + 0.65 * step(0.0, sin(uTime * (5.0 + q * 6.0) + r * 60.0));
          vC = mix(vec3(1.0, 0.75, 0.35) * (0.3 + 0.4 * r), paper(floor(q * 6.0)) * flutter, party) + uFlash * 0.12;
          if (aSeed > uAmount || -mv.z < 2.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
    }))
    o.frustumCulled = false
    return o
  }, [count])
  useEffect(() => () => { points.geometry.dispose(); (points.material as THREE.Material).dispose() }, [points])
  return <primitive object={points} />
}
