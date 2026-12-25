import * as THREE from 'three'
import { sound } from '../audio/engine'
import { stage } from '../lib/fireworks'
import { FRUIT_SPOTS } from '../lib/layout'
import { PAROL } from '../lib/models'
import { clock } from '../state/clock'
import { fx, U } from '../state/fx'
import { useStore } from '../state/store'
import { feastSpot, spread } from './framing'

/** Interactions shared by the 3D scene and the keyboard-accessible controls. */
export const live = { partyUntil: 0, parolBoost: 0, parolY: PAROL.top, skipped: false, lechonAt: -99 }

/** Dismiss the messages that are playing, and the ones still to come. */
export function skipLines() {
  live.skipped = true
  useStore.getState().set({ line: null, hint: useStore.getState().released.length < FRUIT_SPOTS.length })
}

/** Ring the bell: colour races up the church. */
export function lightShow() {
  live.partyUntil = U.time.value + 6
  sound.bell(0)
}

export function parolBurst() {
  live.parolBoost = 1
  stage.show?.sparkle(new THREE.Vector3(0, live.parolY, 1.4), 200, 8, ['gold', 'white', 'pink', 'blue'])
  if (!fx.reducedMotion) { fx.flashColor.set(0xffd98a); fx.flashPower = Math.max(fx.flashPower, 0.4) }
  sound.sparkle()
}

/** Pick a fruit: it leaps, coins scatter, and it gives you that month's wish. */
export function pickFruit(i: number) {
  const s = useStore.getState()
  if (!s.started || s.mode === 'final' || s.line) return
  const last = !s.released.includes(i) && s.released.length === FRUIT_SPOTS.length - 1
  s.release(i)
  stage.show?.sparkle(new THREE.Vector3(FRUIT_SPOTS[i].x * spread(), FRUIT_SPOTS[i].y + 0.6, FRUIT_SPOTS[i].z), 70, 4.4, ['gold', 'gold', 'white'])
  sound.fruit(i)
  if (last) stage.show?.at(1.6, () => stage.show?.finale())
}

/** Tap the skin: it crackles. */
export function crackLechon() {
  live.lechonAt = U.time.value
  stage.show?.sparkle(new THREE.Vector3(feastSpot().x, 1.1, feastSpot().z), 36, 2.6, ['gold', 'gold', 'white'])
  sound.crunch()
}

/** Show the last few seconds and midnight itself, then return to real time. */
export function startPreview() {
  clock.preview(13)
  useStore.getState().set({ preview: true, line: null, hint: false, message: null })
}
export function endPreview() {
  clock.endPreview()
  useStore.getState().set({ preview: false, line: null, message: null })
}
