import * as THREE from 'three'
import { countdown } from '../lib/countdown'
import { clock } from './clock'
import { motionPrefs } from './motion'

/**
 * Per-frame values live here instead of React state so that animating them
 * never triggers a re-render. Uniform objects are shared by every material.
 */
export const U = {
  time: { value: 0 },
  /** Midnight teal (1) or the violet sky of the new year (0). */
  night: { value: 1 },
  /** How far up the church the lights have climbed, 0 to 1. */
  lit: { value: 1 },
  /** Colour waves across the church. */
  party: { value: 0 },
  /** Share of the confetti that is falling, 0 to 1. */
  confetti: { value: 0.1 },
  flash: { value: new THREE.Color(0, 0, 0) },
  pointer: { value: new THREE.Vector2(9, 9) },
  pointerForce: { value: 0 },
  aspect: { value: 1 },
  artHeight: { value: 300 },
}

export const fx = {
  /** The countdown for this frame. Everything on screen reads this one value. */
  now: clock.now(),
  count: countdown(clock.now()),
  /** U.time at which midnight struck, or -Infinity. */
  midnightAt: -Infinity,
  pointer: { x: 0, y: 0, sx: 0, sy: 0 },
  flashPower: 0,
  flashColor: new THREE.Color(),
  shake: 0,
  get reducedMotion() { return motionPrefs.reduced },
}
