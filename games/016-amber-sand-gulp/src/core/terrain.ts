import { clamp, NECK, type Point } from './types'

// Two world units per cell. Changes only remove material, so re-distance
// the dirty rectangle and a collision-radius halo, keeping its boundary.
export const COLS = 200,
  ROWS = 320
const halo = 15
export class Terrain {
  mask = new Uint8Array(COLS * ROWS)
  field = new Float32Array(COLS * ROWS)
  stamps: { a: Point; b: Point; r: number }[] = []
  private x0 = COLS
  private y0 = ROWS
  private x1 = 0
  private y1 = 0

  constructor() {
    this.mask.fill(1)
    this.field.fill(0)
    // Open sky and the mouth of the receiving funnel.
    this.carve({ x: -10, y: 65 }, { x: 410, y: 65 }, 101)
    this.carve({ x: 190, y: 581 }, { x: 208, y: 586 }, 49)
    this.carve({ x: 148, y: NECK + 27 }, { x: 252, y: NECK + 27 }, 33)
  }

  carve(a: Point, b: Point, r: number) {
    const l = clamp(Math.floor((Math.min(a.x, b.x) - r) / 2), 0, COLS - 1)
    const t = clamp(Math.floor((Math.min(a.y, b.y) - r) / 2), 0, ROWS - 1)
    const h = Math.min(ROWS - 1, Math.ceil((Math.max(a.y, b.y) + r) / 2))
    const w = Math.min(COLS - 1, Math.ceil((Math.max(a.x, b.x) + r) / 2))
    const dx = b.x - a.x,
      dy = b.y - a.y
    const k = 1 / (dx * dx + dy * dy || 1)
    let changed = 0
    for (let y = t; y <= h; y++) {
      const cy = 2 * y + 1 - a.y
      for (let x = l; x <= w; x++) {
        const i = y * COLS + x
        if (!this.mask[i]) continue
        const cx = 2 * x + 1 - a.x
        const p = clamp((cx * dx + cy * dy) * k, 0, 1)
        if ((cx - dx * p) ** 2 + (cy - dy * p) ** 2 > r * r) continue
        this.mask[i] = 0
        changed++
      }
    }
    if (changed) {
      this.stamps.push({ a, b, r })
      this.x0 = Math.min(l, this.x0)
      this.y0 = Math.min(t, this.y0)
      this.x1 = Math.max(w, this.x1)
      this.y1 = Math.max(h, this.y1)
    }
    return changed
  }

  rebuild() {
    this.x0 = this.y0 = 0
    this.x1 = COLS - 1
    this.y1 = ROWS - 1
    this.resolve()
  }

  resolve() {
    if (this.x0 > this.x1) return
    const l = Math.max(0, this.x0 - halo),
      t = Math.max(0, this.y0 - halo)
    const w = Math.min(COLS - 1, this.x1 + halo),
      h = Math.min(ROWS - 1, this.y1 + halo)
    const d = this.field,
      m = this.mask
    for (let y = t; y <= h; y++) {
      for (let x = l, i = y * COLS + x; x <= w; x++, i++) {
        if (m[i]) {
          d[i] = 0
          continue
        }
        const u = i - COLS
        d[i] = Math.min(
          32,
          x ? d[i - 1] + 2 : 32,
          y ? d[u] + 2 : 32,
          x && y ? d[u - 1] + 2.828 : 32,
          x < COLS - 1 && y ? d[u + 1] + 2.828 : 32,
        )
      }
    }
    for (let y = h; y >= t; y--) {
      for (let x = w, i = y * COLS + x; x >= l; x--, i--) {
        if (!d[i]) continue
        const u = i + COLS
        d[i] = Math.min(
          d[i],
          x < COLS - 1 ? d[i + 1] + 2 : 32,
          y < ROWS - 1 ? d[u] + 2 : 32,
          x && y < ROWS - 1 ? d[u - 1] + 2.828 : 32,
          x < COLS - 1 && y < ROWS - 1 ? d[u + 1] + 2.828 : 32,
        )
      }
    }
    this.x0 = COLS
    this.y0 = ROWS
    this.y1 = this.x1 = 0
  }

  distance(px: number, py: number) {
    const x = clamp((px - 1) * 0.5, 0, COLS - 1.001),
      y = clamp((py - 1) * 0.5, 0, ROWS - 1.001)
    const a = x | 0,
      b = y | 0,
      i = b * COLS + a,
      k = i + COLS,
      fx = x - a,
      fy = y - b,
      d = this.field
    return ((1 - fx) * d[i] + fx * d[i + 1]) * (1 - fy) + ((1 - fx) * d[k] + fx * d[k + 1]) * fy - 1
  }
}
