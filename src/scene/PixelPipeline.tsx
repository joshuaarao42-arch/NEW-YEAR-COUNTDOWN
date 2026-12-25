import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { BAYER } from '../lib/materials'
import { fx, U } from '../state/fx'

const quadVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

/**
 * Draws the scene at art resolution, then finishes it like a 16-bit frame:
 * bloom, one-pixel depth outlines, and a dithered 5-bit-per-channel palette.
 * The browser scales the result up with nearest-neighbour sampling.
 */
export function PixelPipeline({ bloom }: { bloom: boolean }) {
  const { gl, scene, camera, size, viewport } = useThree()

  const p = useMemo(() => {
    const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    main.depthTexture = new THREE.DepthTexture(4, 4)
    const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
    const a = mk(), b = mk(), c = mk(), d = mk()
    const blur = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() }, cut: { value: 0 } },
      vertexShader: quadVert,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir; uniform float cut;
        vec3 s(vec2 o){ vec3 c = min(texture2D(tex, vUv + o).rgb, vec3(4.0)); if (cut > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut + 0.5, l); } return c; }
        void main(){
          vec3 c = s(vec2(0.0)) * 0.227;
          c += (s(dir) + s(-dir)) * 0.194; c += (s(dir * 2.0) + s(-dir * 2.0)) * 0.121;
          c += (s(dir * 3.0) + s(-dir * 3.0)) * 0.054; c += (s(dir * 4.0) + s(-dir * 4.0)) * 0.016;
          gl_FragColor = vec4(c, 1.0);
        }`,
    })
    const final = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tex: { value: main.texture }, depth: { value: main.depthTexture }, bloomA: { value: b.texture }, bloomB: { value: d.texture },
        px: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 1 }, useBloom: { value: 1 }, uFlash: U.flash, uNight: U.night,
      },
      vertexShader: quadVert,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tex, depth, bloomA, bloomB; uniform vec2 px; uniform float near, far, useBloom, uNight; uniform vec3 uFlash;
        ${BAYER}
        float z(vec2 o){ float d = texture2D(depth, vUv + o * px).x; return near * far / (far - d * (far - near)); }
        vec3 tone(vec3 x){ x *= 1.12; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main(){
          vec3 c = texture2D(tex, vUv).rgb;
          float d0 = z(vec2(0.0));
          float n = min(min(z(vec2(1.0, 0.0)), z(vec2(-1.0, 0.0))), min(z(vec2(0.0, 1.0)), z(vec2(0.0, -1.0))));
          // Something noticeably nearer sits next to this pixel: ink its outline.
          float edge = step(0.9 + d0 * 0.02, d0 - n) * step(d0, 70.0);
          c *= 1.0 - 0.5 * edge;
          if (useBloom > 0.5) c += texture2D(bloomA, vUv).rgb * 0.4 + texture2D(bloomB, vUv).rgb * 0.5;
          c += uFlash * 0.022;
          vec2 q = vUv - 0.5;
          c *= 1.0 - dot(q, q) * 0.55;
          c = pow(tone(c), vec3(1.0 / 2.2));
          float l = dot(c, vec3(0.3, 0.59, 0.11));
          c = mix(vec3(l), c, 1.12);
          c = floor(clamp(c, 0.0, 1.0) * 31.0 + bayer4(gl_FragCoord.xy)) / 31.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), final)
    quad.frustumCulled = false
    const qs = new THREE.Scene()
    qs.add(quad)
    return { main, a, b, c, d, blur, final, quad, qs, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), off: new THREE.Vector3(), q: new THREE.Quaternion() }
  }, [])

  useEffect(() => {
    const v = gl.getDrawingBufferSize(new THREE.Vector2())
    const w = Math.max(1, v.x), h = Math.max(1, v.y)
    p.main.setSize(w, h)
    const s = (t: THREE.WebGLRenderTarget, k: number) => t.setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)))
    s(p.a, 2); s(p.b, 2); s(p.c, 6); s(p.d, 6)
    p.final.uniforms.px.value.set(1 / w, 1 / h)
    U.artHeight.value = h
    U.aspect.value = w / h
  }, [gl, p, size.width, size.height, viewport.dpr])

  useEffect(() => () => { for (const t of [p.main, p.a, p.b, p.c, p.d]) t.dispose(); p.blur.dispose(); p.final.dispose() }, [p])

  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera
    // Parallax and shake are applied only while drawing, so they never
    // accumulate or fight with the orbit controls.
    p.off.copy(cam.position); p.q.copy(cam.quaternion)
    if (!fx.reducedMotion) {
      const k = cam.position.length() * 0.028
      fx.shake = Math.max(0, fx.shake - dt * 1.8)
      const sh = fx.shake * fx.shake * 0.35
      const t = U.time.value
      cam.translateX(fx.pointer.sx * k + Math.sin(t * 0.23) * k * 0.22 + Math.sin(t * 61) * sh)
      cam.translateY(fx.pointer.sy * k * 0.5 + Math.sin(t * 0.31) * k * 0.14 + Math.cos(t * 53) * sh)
      cam.rotateY(fx.pointer.sx * 0.018)
      cam.rotateX(-fx.pointer.sy * 0.009)
    }
    cam.updateMatrixWorld()

    gl.setRenderTarget(p.main)
    gl.clear()
    gl.render(scene, cam)

    const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { p.quad.material = m; gl.setRenderTarget(to); gl.render(p.qs, p.cam) }
    const blur = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, x: number, y: number, cut: number) => {
      p.blur.uniforms.tex.value = from.texture
      p.blur.uniforms.dir.value.set(x / to.width, y / to.height)
      p.blur.uniforms.cut.value = cut
      pass(p.blur, to)
    }
    if (bloom) {
      blur(p.main, p.a, 1, 0, 0.75); blur(p.a, p.b, 0, 1, 0)
      blur(p.b, p.c, 1.2, 0, 0); blur(p.c, p.d, 0, 1.2, 0)
    }
    p.final.uniforms.useBloom.value = bloom ? 1 : 0
    p.final.uniforms.near.value = cam.near
    p.final.uniforms.far.value = cam.far
    pass(p.final, null)

    cam.position.copy(p.off); cam.quaternion.copy(p.q)
    cam.updateMatrixWorld()
  }, 1)
  return null
}
