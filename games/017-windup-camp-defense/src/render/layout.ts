import { comboGoal, counter } from '../core/campaign'
import { GameSimulation, cells, isAttack, pointsAt, unlocked, PRICE } from '../core/simulation'
import type { CoreState, Die, Item, Point, InteractiveTarget } from '../core/types'

export const GRID = 324,
  TOP = 108
export const unit = (s: CoreState) => GRID / s.rows
export const left = (s: CoreState) => 300 - (s.cols * unit(s)) / 2
export const cell = (s: CoreState, x: number, y: number) => ({
  x: left(s) + (x + 0.5) * unit(s),
  y: TOP + (y + 0.5) * unit(s),
})
export const rack = (k: number) => ({ x: 63, y: 156 + 108 * k })
export const tray = (k: number) => ({ x: 177 + 123 * k, y: 547 })
export const action = { x: 300, y: 686 }
export const rematch = { x: 82, y: 686 }
export const canRedo = (s: CoreState) =>
  s.status === 'won' && (s.wave === 8 || (comboGoal(s) > 0 && !s.streakPrize))
export const diceAt = (s: CoreState, d: Die) => (d.x < 0 ? tray(s.dice.indexOf(d)) : cell(s, d.x, d.y))
export function itemAt(s: CoreState, i: Item) {
  if (i.x < 0) return rack(s.items.filter((j) => j.x < 0).indexOf(i))
  const tiles = cells(i)
  if (i.kind === 'shield') return cell(s, i.x, i.y)
  return cell(s, (i.x + tiles.at(-1)!.x) / 2, (i.y + tiles.at(-1)!.y) / 2)
}
export type Drag = {
  id: string
  start: Point
  x: number
  y: number
  dx: number
  dy: number
  pointer: number
  active: boolean
}
export function snap(sim: GameSimulation, drag: Drag, help?: Help) {
  const { s } = sim,
    u = unit(s)
  const i = s.items.find((v) => v.id === drag.id)
  const x = (drag.x - left(s)) / u,
    y = (drag.y - TOP) / u
  const hovered = sim.itemAt(Math.floor(x), Math.floor(y))
  if (i && hovered && sim.check(i.id, Math.floor(x), Math.floor(y)) === 'merge')
    return { x: hovered.x, y: hovered.y }
  if (
    i &&
    drag.x < 109 &&
    i.x >= 0 &&
    drag.x >= 0 &&
    drag.y > 75 &&
    drag.y < 458 &&
    s.items.filter((j) => j.x < 0).length < 3
  )
    return { x: -1, y: -1 }
  if (!i && drag.y >= 475 && drag.y <= 623 && drag.x >= 84 && drag.x < 516) return { x: -1, y: -1 }
  // The animated gesture ends at the center of the entire footprint. Allow
  // either tile for that specific lesson, without stealing adjacent drops.
  if (help?.id === drag.id && help.to && i && i.x < 0) {
    const tiles = cells({ ...i, ...help.to })
    if (
      tiles.some((q) => Math.floor(x) === q.x && Math.floor(y) === q.y) &&
      sim.check(i.id, help.to.x, help.to.y) !== 'bad'
    )
      return help.to
  }
  const p = { x: Math.floor(x + drag.dx), y: Math.floor(y + drag.dy) }
  // Returning to the rack is explicit. A near miss above the pack must
  // never alias the (-1,-1) return command or overflow a full rack.
  if (p.x === -1 && p.y === -1) p.x = -2
  if (sim.check(drag.id, p.x, p.y) !== 'bad') return p
  // Snap a centered two-cell toy to a nearby open footprint when the finger is near an edge.
  if (i && i.x < 0 && x >= 0 && y >= 0 && x < s.cols && y < s.rows) {
    // A shelf toy can be dropped by any tile of its silhouette.
    for (const offset of cells({ ...i, x: 0, y: 0 })) {
      const a = Math.floor(x) - offset.x,
        b = Math.floor(y) - offset.y
      if (sim.check(i.id, a, b) === 'put') return { x: a, y: b }
    }
  }
  let best = 0.99,
    target = p
  for (let k = 0; k < s.cols * s.rows; k++) {
    const u = k % s.cols,
      v = Math.floor(k / s.cols)
    const dist = Math.hypot(u + 0.5 - x - drag.dx, v + 0.5 - y - drag.dy)
    if (dist < best && sim.check(drag.id, u, v) === 'put') {
      target = { x: u, y: v }
      best = dist
    }
  }
  return target
}
export function suggested(sim: GameSimulation, id: string, required: Item[] = []): Point | undefined {
  const { s } = sim,
    i = s.items.find((v) => v.id === id),
    d = s.dice.find((v) => v.id === id)
  let score = -Infinity,
    best: Point | undefined
  for (let k = 0; k < s.cols * s.rows; k++) {
    const x = k % s.cols,
      y = Math.floor(k / s.cols),
      move = sim.check(id, x, y)
    if (move === 'merge') return { x, y }
    if (move === 'bad') continue
    const occupied = s.dice.some((o) => o.x === x && o.y === y)
    if (occupied && (d?.x !== -1 || s.dice.filter((o) => o.x >= 0).length < s.slots)) continue
    let rate = -k * 0.01 - (occupied && s.slots > 1 ? 1 : 0)
    if (d) {
      const aimed = { ...d, x, y }
      if (!required.every((item) => cells(item).some((tile) => pointsAt(aimed, tile)))) continue
      if (s.wave === 1 && x === 1 && y === 1) rate += 0.5
      for (const j of s.items)
        if (j.x >= 0 && cells(j).some((p) => pointsAt(aimed, p))) {
          // A tap favors coverage. Aim manually to target a high rank or double link.
          rate += isAttack(j) ? 3 : 1
          if (s.wave === 1 && j.kind === 'cannon') rate += 2
          // The first split wave teaches last-hit bonuses. Prefer the
          // upgraded cannon over a stray fan next to a shield.
          if (s.level === 1 && s.wave === 2 && isAttack(j)) rate += j.rank * 2 + Number(j.kind === 'cannon')
        }
    } else if (i) {
      if (s.wave === 1 && i.kind === 'fan' && x === 0 && y === 0) rate += 50
      if (s.wave === 1 && i.kind === 'cannon' && x === 2 && y === 1) rate += 50
      if (cells({ ...i, x, y }).some((p) => p.x === 1 && p.y === 1)) rate -= 5
      rate += s.dice.filter((o) => o.x >= 0 && cells({ ...i, x, y }).some((p) => pointsAt(o, p))).length * 4
    }
    if (rate > score) {
      score = rate
      best = { x, y }
    }
  }
  return best
}
export type Help = { text: string; id?: string; to?: Point }
export function guide(sim: GameSimulation, skip: boolean): Help | undefined {
  const s = sim.s
  if (skip || s.status !== 'prep') return
  const weapons = s.items.filter((i) => i.x >= 0 && isAttack(i))
  const hint = (text: string, target?: { id: string }, required: Item[] = []) => {
    if (!target) return
    const to = suggested(sim, target.id, required)
    if (!to) return
    const die = s.dice.find((d) => d.id === target.id)
    if (die && !weapons.some((w) => cells(w).some((p) => pointsAt({ ...die, ...to }, p)))) return
    return { text, id: target.id, to }
  }
  if (s.level === 1 && s.wave === 1) {
    const cannon = s.items.find((i) => i.kind === 'cannon' && i.x < 0)
    if (cannon) return hint('Drag the cannon to crack his armor', cannon)
    const fan = s.items.find((i) => i.kind === 'fan' && i.x < 0)
    if (fan) {
      const target = suggested(sim, fan.id)
      return hint(
        target?.x === 0 && target.y === 0
          ? 'Tap or drag the fan to attack'
          : 'Pack the fan in the highlighted slots',
        fan,
      )
    }
    if (s.dice.every((d) => d.x < 0)) {
      const pair = weapons.filter((w) => w.kind === 'fan' || w.kind === 'cannon')
      return (
        (pair.length === 2 && hint('Tap gold to double both toys’ fire rate', s.dice[0], pair)) ||
        hint('Aim the gold die at a weapon', s.dice[0])
      )
    }
    if (!s.items.some((i) => isAttack(i) && sim.links(i).length)) {
      return hint(
        'Point die arrows at your toys',
        s.dice.find((d) => d.x >= 0),
      )
    }
    return { text: 'Tap FIGHT! Stop the king and his bugs', id: 'fight' }
  }
  if (s.wave === 2 && s.level === 1) {
    const match = s.items.find(
      (i) =>
        i.x < 0 &&
        i.kind === 'cannon' &&
        s.items.some((j) => j.kind === 'cannon' && j.rank === i.rank && j.x >= 0),
    )
    if (match) return hint('Stack matching cannons to upgrade', match)
    if (s.buys === 0 && s.coins >= PRICE && s.items.filter((i) => i.x < 0).length < 3)
      return { id: 'buy', text: 'Tap the shop for another cannon' }
    if (!s.dice.some((d) => d.x >= 0)) return hint('Split bugs! Aim PULSE for double points', s.dice[2])
  }
  if (s.wave === 3 && s.level === 1 && s.items.some((i) => i.kind === 'coil' && i.x < 0))
    return hint(
      'The spark coil hits nearby bugs too',
      s.items.find((i) => i.x < 0 && i.kind === 'coil'),
    )
  // Show the new tactic from the first frame, before a die can be linked.
  const intros: Record<number, string> = {
    2: 'Tap to pack. Stack matches to upgrade',
    3: 'Pack a cannon. SPEED catches chargers',
    4: 'Split bugs! Pack a cannon for PULSE',
    6: 'Pack a cannon. CRIT cracks armor',
    10: 'Merge cannons before the piercing king arrives',
    11: 'Pack fast! Spitters attack from range',
    21: 'Pack a weapon for two dice',
  }
  if (s.wave === 1 && intros[s.level] && !s.items.some((i) => i.x >= 0 && isAttack(i)))
    return hint(
      intros[s.level],
      s.items.find((i) => i.kind === 'cannon'),
    )
  if (
    s.wave === 1 &&
    s.level === 21 &&
    s.items.some((i) => i.x >= 0 && isAttack(i)) &&
    s.dice.every((d) => d.x < 0)
  )
    return hint('Aim the first die at a weapon', s.dice[0])
  if (s.level === 2 && s.wave === 1 && !s.dice.some((d) => d.x >= 0))
    return hint('Tap a die or drag to aim', s.dice[0])
  const armed = s.items.some((i) => i.x >= 0 && isAttack(i))
  if (
    s.level >= 3 &&
    armed &&
    s.dice.every((d) => d.x < 0) &&
    ((s.level === 3 && s.wave <= 3) ||
      ([4, 6].includes(s.level) && s.wave === 1) ||
      (s.level === 10 && s.wave === 8) ||
      (s.level === 11 && s.wave === 1))
  ) {
    const target = s.dice.find((d) => d.effect === counter(s))
    const tip =
      s.upcoming === 'armor'
        ? target?.pattern === 'row'
          ? 'CRIT boosts this entire row against armor'
          : 'Aim CRIT at cannons to break armor'
        : s.upcoming === 'split'
          ? 'HARD! PULSE catches both halves'
          : s.upcoming === 'boss'
            ? 'Boss pierces shields. Aim CRIT at cannons'
            : s.upcoming === 'spit'
              ? 'SPEED stops spitters before they shoot'
              : 'Aim SPEED at weapons to counter chargers'
    return hint(tip, target)
  }
  if (
    s.level === 5 &&
    s.wave === 1 &&
    s.buys === 0 &&
    s.items.filter((i) => i.x < 0).length < 3 &&
    s.coins >= PRICE
  )
    return { id: 'buy', text: 'Bonus coins! Buy a cannon to merge' }
  if (s.level === 1 && s.wave === 5) {
    const shield = s.items.find((i) => i.x < 0 && i.kind === 'shield')
    if (shield) return hint('Pack a shield to block one hit', shield)
  }
  if (s.level === 1 && s.wave >= 3 && s.dice.every((d) => d.x < 0) && s.items.every((i) => i.x >= 0)) {
    const die = s.dice.find((d) => d.effect === counter(s))
    return hint(
      s.upcoming === 'armor'
        ? 'Link CRIT and reach ×' + comboGoal(s) + ' for +' + comboGoal(s) * 10 + ' points'
        : s.upcoming === 'split'
          ? 'PULSE splashes both halves for double points'
          : s.upcoming === 'boss'
            ? 'Boost a cannon to topple the king'
            : 'SPEED earns double points on kills',
      die,
    )
  }
  if (s.level === 6 || s.level === 11) {
    const frost = s.items.find((i) => i.x < 0 && i.kind === 'frost'),
      magnet = s.items.find((i) => i.x < 0 && i.kind === 'magnet')
    if (frost) return hint('Frost slows the fast bugs', frost)
    if (magnet) return hint('Magnets earn extra coins per bug', magnet)
    const special = s.dice.find((d) => d.pattern === 'row' || d.pattern === 'diagonal')
    if (
      s.level === 6 &&
      s.wave <= 3 &&
      special &&
      s.dice.every((d) => d.x < 0) &&
      s.items.some((i) => i.x >= 0 && isAttack(i))
    )
      return hint(
        special.pattern === 'row'
          ? 'Double arrows boost the entire row'
          : 'Diagonal arrows boost corner neighbors',
        special,
      )
  }
  const placed = s.dice.filter((d) => d.x >= 0)
  if (
    s.level === 21 &&
    s.wave === 1 &&
    placed.length === 2 &&
    weapons.length &&
    !weapons.some((w) => sim.links(w).length === 2)
  ) {
    const kept = weapons.flatMap((w) => sim.links(w))[0]
    const remove = placed.find((d) => d !== kept)!
    return { id: remove.id, text: 'Tap to free a slot for double boost' }
  }
  if (
    s.level === 21 &&
    s.items.some((i) => i.x >= 0 && isAttack(i)) &&
    s.dice.filter((d) => d.x >= 0).length === 1
  ) {
    // The second die must reach the SAME weapon. A horizontal die can be
    // boxed out by the first die, even with many other open tiles.
    const linked = weapons.filter((w) => sim.links(w).length && (s.wave === 1 || w.rank === 3))
    linked.sort((a, b) => b.rank - a.rank || Number(b.kind === 'cannon') - Number(a.kind === 'cannon'))
    for (const weapon of linked) {
      for (const die of s.dice) {
        if (die.x >= 0) continue
        const step = hint(
          weapon.rank === 3
            ? 'Link two dice to supercharge rank 3'
            : 'Boost the same weapon with another die',
          die,
          [weapon],
        )
        if (step) return step
      }
    }
    if (s.wave === 1) return { id: placed[0].id, text: 'Tap to remove. Try a different angle' }
  }
}
export class Layout {
  fw: number
  fh: number
  bx: number
  by: number
  bw: number
  bh: number
  scale: number
  ox: number
  oy: number
  land: boolean
  constructor(
    public w: number,
    public h: number,
  ) {
    this.land = w >= h * 1.12
    this.bh = this.land ? h : Math.min(h * 0.61, Math.max(w * 1.26, h * 0.54))
    this.bw = this.land ? Math.min(w * 0.53, Math.max(h * 0.82, w * 0.415)) : w
    this.bx = this.land ? w - this.bw : 0
    this.by = this.land ? 0 : h - this.bh
    this.fw = this.land ? this.bx : w
    this.fh = this.land ? h : this.by
    this.scale = Math.min(this.bw / 600, this.bh / 760)
    this.ox = this.bx + (this.bw - 600 * this.scale) / 2
    this.oy = this.by + (this.bh - 760 * this.scale) / 2
  }
  screen(p: Point) {
    return { x: this.ox + p.x * this.scale, y: this.oy + p.y * this.scale }
  }
  local(p: Point) {
    return { x: (p.x - this.ox) / this.scale, y: (p.y - this.oy) / this.scale }
  }
  targets(s: CoreState, help?: Help) {
    const result: InteractiveTarget[] = []
    const add = (id: string, p: Point, w: number, h: number, label = id) => {
      result.push({
        id,
        label,
        ...this.screen(p),
        radius: (this.scale * Math.min(w, h)) / 2,
        w: w * this.scale,
        h: h * this.scale,
      })
    }
    if (s.status === 'prep') {
      for (const i of s.items) {
        if (i.x < 0) add(i.id, itemAt(s, i), 102, 99, i.kind)
        else for (const tile of cells(i)) add(i.id, cell(s, tile.x, tile.y), unit(s), unit(s), i.kind)
      }
      for (const d of s.dice)
        add(d.id, diceAt(s, d), d.x < 0 ? 115 : unit(s), d.x < 0 ? 130 : unit(s), d.effect)
      add('undo', { x: 538, y: 161 }, 95, 90)
      add('buy', { x: 538, y: 298 }, 100, 116)
      if (help) add('skip', { x: 538, y: 32 }, 98, 56)
      for (let k = 0; k < s.cols * s.rows; k++) {
        const x = k % s.cols,
          y = Math.floor(k / s.cols)
        if (!unlocked(s, x, y)) continue
        add('cell-' + x + '-' + y, cell(s, x, y), unit(s), unit(s))
      }
    }
    add(
      s.status === 'prep' ? 'fight' : s.status === 'battle' ? 'speed' : s.status === 'won' ? 'next' : 'retry',
      action,
      287,
      89,
    )
    if (canRedo(s)) add('rematch', rematch, 130, 90, s.wave === 8 ? 'Replay camp' : 'Retry wave')
    const ratio = Math.min(1.12, Math.max(0.78, this.fw / this.fh / 1.18))
    result.push({
      id: 'map',
      label: 'Camp map',
      x: (113 * this.fw) / 756,
      y: (123 * this.fh * ratio) / 640,
      w: (196 * this.fw) / 756,
      h: (72 * this.fh * ratio) / 640,
      radius: (36 * this.fh * ratio) / 640,
    })
    for (const [k, id] of ['rules', 'sound', 'haptics'].entries()) {
      const w = (76 * this.fw) / 756,
        h = ((84 * this.fh) / 640) * ratio
      result.push({
        id,
        label: id,
        x: ((704 - k * 81) * this.fw) / 756,
        y: ((52 * this.fh) / 640) * ratio,
        radius: Math.min(w, h) / 2,
        w,
        h,
      })
    }
    return result
  }
}
