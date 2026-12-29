import type { Brick, Contact, CoreState, Peg, Point } from './types'
import { GUN, HALF, LEFT, RIGHT, R, TOP, FLOOR } from './levels'

const EPS = 1e-7
export const MAX_ANGLE = 76
export const clampAngle = (deg: number) => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, deg))
export const snap = (s: CoreState, angle: number) =>
  s.shots ? Math.round(clampAngle(angle) * 2) / 2 : clampAngle(angle)
export const aimAt = (p: Point) => clampAngle((Math.atan2(p.x - GUN.x, GUN.y - p.y) * 180) / Math.PI)
export function launch(degrees: number) {
  const a = (clampAngle(degrees) * Math.PI) / 180
  // Browser and server libm may disagree in the last bit. Canonicalize the
  // launch vector before a long chain of grazing contacts can amplify it.
  const x = Math.round(Math.sin(a) * 1e12)
  const y = -Math.round(Math.cos(a) * 1e12)
  const length = Math.sqrt(x * x + y * y)
  const dx = x / length,
    dy = y / length
  return { x: GUN.x + dx * 116, y: GUN.y + dy * 116, dx, dy }
}

type Ray = Point & { dx: number; dy: number }
export function advance(b: Ray, d: number) {
  b.x += b.dx * d
  b.y += b.dy * d
}
export function reflect(b: Ray, c: Contact) {
  const dot = 2 * (b.dx * c.nx + b.dy * c.ny)
  b.dx -= dot * c.nx
  b.dy -= dot * c.ny
  // Separate at corners without tunnelling through a neighbouring edge.
  b.x += c.nx * 0.0001
  b.y += c.ny * 0.0001
}

// Exact time of impact against the Minkowski sum of a convex key and a ball.
// Only the first future surface is needed. Distances are in world units.
export function sweep(s: CoreState, b: Ray, spent?: Set<number>): Contact {
  const { x, y, dx, dy } = b
  let d = dy < 0 ? (TOP + R - y) / dy : dy > 0 ? (FLOOR - y) / dy : Infinity
  let nx = 0,
    ny = dy < 0 ? 1 : -1,
    exit = dy > 0
  let brick: Brick | undefined, peg: Peg | undefined
  const side = dx < 0 ? (LEFT + R - x) / dx : dx > 0 ? (RIGHT - R - x) / dx : Infinity
  if (side < d) {
    d = side
    nx = dx < 0 ? 1 : -1
    ny = 0
    exit = false
  }

  function circle(cx: number, cy: number, r: number, key?: Brick, pin?: Peg) {
    const u = cx - x,
      v = cy - y,
      dot = u * dx + v * dy
    if (dot <= 0 || dot > d + r) return
    const cross = u * dy - v * dx,
      disc = r * r - cross * cross
    if (disc <= EPS) return
    const t = dot - Math.sqrt(disc)
    if (t < -EPS || t >= d) return
    d = Math.max(0, t)
    nx = (dx * d - u) / r
    ny = (dy * d - v) / r
    brick = key
    peg = pin
    exit = false
  }
  for (const p of s.pegs) {
    if (!p.active || spent?.has(p.id)) continue
    circle(p.x, p.y, R + (p.kind === 'note' ? 23 : p.kind === 'refresh' ? 35 : 29), undefined, p)
  }
  for (const k of s.bricks) {
    if (!k.hp) continue
    const u = x - k.x,
      v = y - k.y,
      r = HALF + R
    if (
      (dx >= 0 ? u > r || u + d * dx < -r : u < -r || u + d * dx > r) ||
      (dy >= 0 ? v > r || v + d * dy < -r : v < -r || v + d * dy > r)
    )
      continue
    const ramp = k.kind === 'ramp',
      sign = k.flip ? -1 : 1
    // The diagonal slopes down from the short corner to the long edge.
    const bevel = ramp ? 0 : 12,
      size = HALF - bevel
    if (dx && (!ramp || dx * sign > 0)) {
      const t = ((dx > 0 ? -r : r) - u) / dx
      if (t >= -EPS && t < d && Math.abs(v + dy * t) <= size) {
        d = Math.max(0, t)
        nx = dx > 0 ? -1 : 1
        ny = 0
        brick = k
        peg = undefined
        exit = false
      }
    }
    if (dy && (!ramp || dy > 0)) {
      const t = ((dy > 0 ? -r : r) - v) / dy
      if (t >= -EPS && t < d && Math.abs(u + dx * t) <= size) {
        d = Math.max(0, t)
        nx = 0
        ny = dy > 0 ? -1 : 1
        brick = k
        peg = undefined
        exit = false
      }
    }
    if (ramp && dx * sign + dy < 0) {
      const t = (R * Math.SQRT2 - u * sign - v) / (dx * sign + dy)
      if (t >= -EPS && t < d && Math.abs((u + t * dx) * sign - (v + t * dy)) <= 2 * size) {
        d = Math.max(0, t)
        nx = sign * Math.SQRT1_2
        ny = Math.SQRT1_2
        brick = k
        peg = undefined
        exit = false
      }
    }
    circle(k.x - size * sign, k.y - size, R + bevel, k)
    circle(k.x + size * sign, k.y - size, R + bevel, k)
    circle(k.x - size * sign, k.y + size, R + bevel, k)
    if (!ramp) circle(k.x + size * sign, k.y + size, R + bevel, k)
  }
  return { d: Math.max(0, d), nx, ny, brick, peg, exit }
}

export function preview(s: CoreState, angle: number) {
  const b = launch(snap(s, angle)),
    points: Point[] = [{ x: b.x, y: b.y }],
    spent = new Set<number>()
  let bounces = 0
  for (let i = 0; i < 10 && bounces < 3; i++) {
    const c = sweep(s, b, spent)
    advance(b, c.d)
    points.push({ x: b.x, y: b.y })
    if (c.exit) break
    if (c.peg) {
      spent.add(c.peg.id)
      if (c.peg.kind === 'note') continue
    }
    reflect(b, c)
    ++bounces
  }
  return points
}
