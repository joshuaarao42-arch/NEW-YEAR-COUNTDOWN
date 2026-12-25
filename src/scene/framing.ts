import * as THREE from 'three'
import { FEAST } from '../lib/layout'

export interface Frame { position: THREE.Vector3; target: THREE.Vector3; fov: number; dist: number }

export const isUpright = (w: number, h: number) => w / h < 1.15
/** The table gets longer when there is width to spare. */
export const spread = () => (isUpright(window.innerWidth, window.innerHeight) ? 1 : 1.75)

export const feastSpot = () => (isUpright(window.innerWidth, window.innerHeight) ? FEAST.upright : FEAST.wide)

const fromAngles = (t: THREE.Vector3, dist: number, az: number, el: number) =>
  new THREE.Vector3(t.x + Math.sin(az) * Math.cos(el) * dist, t.y + Math.sin(el) * dist, t.z + Math.cos(az) * Math.cos(el) * dist)

interface Fit { top: number; bottom: number; y0: number; y1: number; width: number; fov: number }

/**
 * Fit a slice of the world between the interface at the top and the bottom of
 * the screen, both measured in CSS pixels, whatever the screen's shape.
 */
function fitBetween(w: number, h: number, o: Fit) {
  const room = Math.max(120, h - o.top - o.bottom)
  const unit = Math.max((o.y1 - o.y0) / room, o.width / w)
  const y = (o.y0 + o.y1) / 2 + (o.top + room / 2 - h / 2) * unit
  return { dist: (unit * h) / 2 / Math.tan(THREE.MathUtils.degToRad(o.fov) / 2), target: new THREE.Vector3(0, y, 0), fov: o.fov }
}

/** The resting shot: countdown, church and fruit in view on any screen. */
export function finalFrame(w: number, h: number): Frame {
  const f = isUpright(w, h)
    ? fitBetween(w, h, { top: 68, bottom: 192, y0: -4.3, y1: 18.1, width: 15.2, fov: 46 })
    // Squarer windows need the sky text to sit below the row of buttons.
    : fitBetween(w, h, { top: w / h < 1.7 ? 66 : h * 0.03, bottom: h * 0.02, y0: -4.6, y1: 18.4, width: 30, fov: 38 })
  return { ...f, position: fromAngles(f.target, f.dist, 0, 0.02) }
}

/** The welcome shot leaves the sky clear for the title. */
export function titleFrame(w: number, h: number): Frame {
  const f = isUpright(w, h)
    ? fitBetween(w, h, { top: h * 0.07 + Math.min(w < 480 ? 150 : 130, w * 0.36) + 92, bottom: 104, y0: -3.4, y1: 18.1, width: 15.2, fov: 46 })
    : fitBetween(w, h, { top: h * 0.335, bottom: h * 0.02, y0: -3, y1: 18.2, width: 26, fov: 38 })
  return { ...f, position: fromAngles(f.target, f.dist, -0.2, 0.01) }
}
