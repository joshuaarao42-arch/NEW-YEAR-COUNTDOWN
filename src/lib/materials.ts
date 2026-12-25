import * as THREE from 'three'
import { U } from '../state/fx'

interface Opts {
  /** Light comes from the church's bulbs and only appears once they are lit. */
  church?: boolean
  /** Geometry carries a second `aChurch` light attribute, cast by the church (used by the ground). */
  ground?: boolean
}

/** Lambert voxels plus the coloured light that was baked in by the mesher. */
export function voxelMaterial({ church = false, ground = false }: Opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.uLit = U.lit
    s.uniforms.uParty = U.party
    s.uniforms.uTime = U.time
    s.uniforms.uNight = U.night
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aLight; varying vec3 vLight; varying vec3 vWp;
        ${ground ? 'attribute vec3 aChurch; varying vec3 vChurch;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLight = aLight; ${ground ? 'vChurch = aChurch;' : ''}
        vec4 wpv = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpv = instanceMatrix * wpv;
        #endif
        vWp = (modelMatrix * wpv).xyz;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLight; varying vec3 vWp;
        ${ground ? 'varying vec3 vChurch;' : ''}
        uniform float uLit, uParty, uTime, uNight;
        vec3 partyHue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
        float litAt(float y){ float f = uLit * 15.0 - 1.0; return 1.0 - smoothstep(f - 1.6, f, y); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 keep = diffuseColor.rgb + 0.06;
        ${church
          ? `float on = litAt(vWp.y);
             vec3 tl = vLight * (0.86 + 0.14 * sin(uTime * 2.2 + vWp.y * 3.0 + vWp.x * 2.0));
             float wave = 0.5 + 0.5 * sin(vWp.y * 2.4 - uTime * 9.0 + atan(vWp.z, vWp.x) * 2.0);
             tl = mix(tl, partyHue(vWp.y * 0.12 - uTime * 0.55) * (0.3 + 2.6 * wave * wave) * dot(vLight, vec3(0.4)), uParty);
             totalEmissiveRadiance += tl * on * (keep * 1.5);`
          : `totalEmissiveRadiance += vLight * keep * mix(0.8, 1.0, uNight);`}
        ${ground
          ? `vec3 gt = mix(vChurch, partyHue(length(vWp.xz) * 0.1 - uTime * 0.55) * dot(vChurch, vec3(0.45)), uParty * 0.8);
             totalEmissiveRadiance += gt * keep * smoothstep(0.05, 0.6, uLit);`
          : ''}`)
  }
  m.customProgramCacheKey = () => `voxel-${church}-${ground}`
  return m
}

/** Self-lit voxels. Values above 1 feed the bloom pass. */
export function glowMaterial(boost = 1.6) {
  return new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(boost, boost, boost), toneMapped: false })
}

export const BAYER = /* glsl */ `
  float bayer4(vec2 p){
    ivec2 i = ivec2(mod(p, 4.0));
    int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
    return (float(m[i.y * 4 + i.x]) + 0.5) / 16.0;
  }`
