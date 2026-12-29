import { clamp, type Circle, type Point } from './types'
import type { Level } from './levels'

const lift = 24

// Measure the *whole* segment the brush could travel above the finger.
// Next to a mechanism ease back toward the touch point, so a precise cut
// cannot accidentally wake eggs or large pearls in the row above.
export function touchBrush(map: Level, p: Point) {
  const gap = (q: Point, radius: number, halfWidth = 0) =>
    Math.hypot(Math.max(0, Math.abs(q.x - p.x) - halfWidth), Math.max(0, q.y - p.y, p.y - lift - q.y)) -
    radius
  let distance = gap(map.sources.egg, 22.5, (map.eggs - 1) * 24)
  const protect = (q: Circle) => {
    distance = Math.min(distance, gap(q, q.r))
  }
  if (map.middle) distance = Math.min(distance, gap(map.sources.medium, 50))
  if (map.ring) protect(map.ring)
  if (map.plug) protect(map.plug)
  for (const device of map.mills) protect(device)
  for (const pit of map.pits) protect(pit)
  const offset = 5 + (lift - 5) * clamp((distance - 30) / 50, 0, 1)
  return { x: p.x, y: p.y - offset }
}
