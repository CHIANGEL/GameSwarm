import { LEVELS, counter, mission } from '../core/campaign'
import { countersWave } from '../core/simulation'
import {
  type C,
  ink,
  cream,
  at,
  path,
  box,
  label,
  oval,
  stud,
  grad,
  wooden,
  roundButton,
  coin,
  gear,
  star,
  draw,
  arrow,
} from './paint'
import {
  type Drag,
  type Help,
  TOP,
  cell,
  unit,
  left,
  tray,
  itemAt,
  diceAt,
  rack,
  action,
  snap,
  GRID,
} from './layout'
import type { CoreState } from '../core/types'
import {
  type GameSimulation,
  bossStrikes,
  PRICE,
  cells,
  dieLabel,
  pointsAt,
  isAttack,
  unlocked,
} from '../core/simulation'
import { toy, die, dieNames, dieColors } from './toys'

let cache: HTMLCanvasElement | undefined
function wood() {
  if (cache) return cache
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 1600
  const c = canvas.getContext('2d')!
  c.scale(2, 2)
  c.fillStyle = grad(c, 0, 800, '#a05428', '#d6904f', '#e4a45d', '#c77e41', '#95502d')
  c.fillRect(0, 0, 800, 800)
  for (let j = 0; j < 115; j++) {
    const y = j * 7
    c.beginPath()
    c.moveTo(-10, y)
    c.bezierCurveTo(
      180,
      y + Math.sin(j * 0.3) * 42,
      450,
      y + Math.cos(j * 0.2) * 37,
      810,
      y - 10 * Math.sin(j),
    )
    c.bezierCurveTo(421, y + Math.cos(j * 0.2) * 37 + 5, 196, y + Math.sin(j * 0.3) * 41, -10, y + 4)
    draw(c, j % 3 === 2 ? '#fff2b21c' : '#6b29121c', '')
  }
  for (const [x, y] of [
    [120, 454],
    [665, 529],
    [177, 157],
    [482, 722],
  ]) {
    for (let r = 1; r < 5; r++) oval(c, x, y, 14 * r, 3 * r, '', '#833a181f', 2.7)
  }
  cache = canvas
  return cache
}
function stitch(c: C, x: number, y: number, w: number, h: number, r: number) {
  c.setLineDash([6, 6])
  box(c, x, y + 1, w, h, r, '', '#ffdfa166', 2.7)
  box(c, x, y - 1, w, h, r, '', '#753919b0', 2)
  c.setLineDash([])
}
function leather(c: C, x: number, y: number, w: number, h: number) {
  box(c, x, y + 4, w, h, 11, '#5723128f', '')
  box(c, x, y, w, h, 11, grad(c, y, y + h, '#cc874f', '#904524', '#713219', '#a35c2e'), ink, 3)
  box(c, x + 3, y + 3, w - 6, h - 6, 9, '', '#ffbd7477', 2)
  stitch(c, x + 8, y + 7, w - 16, h - 14, 6)
}
function pack(c: C, s: CoreState) {
  const u = unit(s),
    x = left(s) - 22,
    y = TOP - 22,
    w = u * s.cols + 44,
    h = GRID + 44
  box(c, x - 5, y + 10, w + 10, h + 5, 34, '#5825104a', '')
  box(c, x - 1, y + 6, w + 2, h + 2, 34, '#81411d', ink, 3)
  box(c, x, y, w, h, 32, grad(c, y, y + h, '#fff6ce', '#dfb279', '#ffdaa0', '#c78b4e'), '#64331b', 3)
  stitch(c, x + 10, y + 10, w - 20, h - 20, 22)
  box(
    c,
    x + 18,
    y + 18,
    w - 36,
    h - 36,
    16,
    grad(c, y, y + h, '#b58254', '#e5b072', '#b27c4d'),
    '#734520',
    2.7,
  )
  for (let k = 0; k < s.rows * s.cols; k++) {
    const p = cell(s, k % s.cols, Math.floor(k / s.cols)),
      d = u / 2 - 3
    box(c, p.x - d, p.y - d + 2, d * 2, d * 2, 8, '#efbe80', '')
    box(
      c,
      p.x - d,
      p.y - d,
      d * 2,
      d * 2,
      8,
      grad(c, p.y - d, p.y + d, '#61331b', '#844c29', '#915632'),
      '#542615',
      1.8,
    )
    box(c, p.x - d + 3, p.y - d + 3, d * 2 - 6, d * 2 - 6, 6, '', '#42170b26', 3)
    for (let i = -1; i < 2; i++)
      path(
        c,
        [p.x - d + 4, p.y + i * 14, p.x + 10, p.y + i * 14 + 3, p.x + d - 3, p.y + i * 14 + 1],
        '',
        '#431b0e20',
        1.6,
      )
    if (!unlocked(s, k % s.cols, Math.floor(k / s.cols))) {
      box(c, p.x - d, p.y - d, d * 2, d * 2, 8, '#35180870', '')
      oval(c, p.x, p.y - 5, 8, 10, '', '#d3955a', 4)
      box(c, p.x - 12, p.y - 4, 24, 19, 4, '#d3955a', '#7b4526')
      oval(c, p.x, p.y + 5, 3, 4, '#643416', '')
    }
  }
  for (const ax of [-1, 1])
    for (const ay of [-1, 1]) {
      c.save()
      c.translate(ax < 0 ? x : x + w, ay < 0 ? y : y + h)
      c.scale(-ax, -ay)
      c.beginPath()
      c.moveTo(0, 40)
      c.quadraticCurveTo(0, 0, 29, 0)
      c.lineTo(46, 0)
      c.quadraticCurveTo(45, 20, 30, 24)
      c.quadraticCurveTo(21, 26, 20, 36)
      c.quadraticCurveTo(16, 45, 0, 46)
      c.closePath()
      draw(c, grad(c, 0, 42, '#c78749', '#8f5129', '#b87939'), ink, 2.3)
      stud(c, 18, 17, 6)
      c.restore()
    }
}
function glove(c: C, x: number, y: number, angle: number) {
  at(
    c,
    x,
    y,
    () => {
      c.beginPath()
      c.moveTo(-7, 26)
      c.lineTo(-7, 1)
      c.bezierCurveTo(-7, -9, 7, -9, 7, 0)
      c.lineTo(7, 20)
      c.quadraticCurveTo(13, 12, 19, 20)
      c.quadraticCurveTo(27, 15, 31, 25)
      c.quadraticCurveTo(43, 19, 42, 35)
      c.lineTo(39, 52)
      c.quadraticCurveTo(16, 73, 3, 58)
      c.lineTo(-20, 35)
      c.quadraticCurveTo(-23, 21, -7, 30)
      c.closePath()
      draw(c, grad(c, 10, 63, '#fffefa', '#fff3d5', '#e6a866'), ink, 4)
      box(c, 4, 54, 37, 13, 6, '#62baff', ink, 4)
      path(c, [8, 21, 8, 29], '', '#ae744e', 2)
      path(c, [20, 21, 20, 29], '', '#ae744e', 2)
    },
    0.86,
    angle,
  )
}
export type View = {
  sim: GameSimulation
  drag?: Drag
  help?: Help
  undo: boolean
  speed: number
  muted: boolean
  haptics: boolean
  t: number
  roll: number
  flash: Record<string, number>
  note: string
  noteLife: number
}
export function bench(c: C, v: View) {
  const { sim, t, help } = v,
    s = sim.s,
    u = unit(s),
    drag = v.drag?.active ? v.drag : undefined
  const prep = s.status === 'prep',
    current = drag && snap(sim, drag),
    result = current && drag && sim.check(drag.id, current.x, current.y)
  const pick = s.dice.find((d) => d.id === drag?.id)
  const selected = pick && current && result === 'put' ? { ...pick, ...current } : undefined
  const shadow = s.items.find((i) => i.id === drag?.id)
  const active = help && !drag && !v.noteLife
  c.drawImage(wood(), -140, -15, 880, 820)
  leather(c, -260, 0, 1120, 64)
  pack(c, s)
  const accessories = prep
    ? s.items.filter((i) => i.x < 0)
    : s.items
        .filter((i) => i.x >= 0)
        .sort((a, b) => b.rank - a.rank)
        .slice(0, 3)
  const center = 300
  if (prep) {
    leather(c, 10, 92, 105, 337)
    for (let k = 0; k < 3; k++) {
      const p = rack(k)
      box(c, p.x - 43, p.y - 47, 86, 94, 14, '#582a19', '#dd9455', 2.3)
      if (!accessories[k]) path(c, [p.x - 10, p.y, p.x + 10, p.y], '', '#905335', 4)
    }
    roundButton(c, 538, 154, 36)
    c.save()
    if (!v.undo) c.globalAlpha = 0.45
    c.beginPath()
    c.arc(538, 156, 15, -2.5, 1.8)
    draw(c, '', ink, 5)
    path(c, [519, 137, 518, 154, 536, 152], ink, ink, 2, true)
    c.restore()
    label(c, 'UNDO', 538, 199, 21, cream, ink, 4)
    const canBuy = s.coins >= PRICE && accessories.length < 3 && s.buys < 2
    wooden(c, 490, 239, 96, 111, 16, canBuy)
    if (s.buys >= 2) {
      label(c, 'SOLD', 538, 284, 24)
      label(c, 'OUT', 538, 310, 22)
    } else {
      toy(
        c,
        { kind: s.buys ? 'coil' : 'cannon', x: 0, y: 0, rank: 1, id: 'shop' },
        537,
        276,
        57,
        t,
        false,
        true,
      )
      label(c, '+', 567, 258, 29, '#afed58', ink, 4)
      coin(c, 519, 326, 14)
      label(c, '' + PRICE, 552, 326, 26, canBuy ? '#ffea74' : cream)
    }
    label(c, 'SHOP', 538, 366, 21)
  } else {
    leather(c, 10, 93, 104, 338)
    label(c, 'PACK', 62, 124, 23)
    accessories.forEach((i, k) => toy(c, i, 62, 189 + 88 * k, 72, t, false, true))
    leather(c, 489, 126, 99, 279)
    gear(c, 539, 179, 26, t)
    label(c, 'KILLS', 539, 222, 20)
    label(c, '' + s.kills, 539, 257, 38, '#ffdf42', ink, 5)
    label(c, 'GUARD', 539, 318, 20)
    label(c, '' + s.guards, 539, 355, 35)
  }
  if (prep)
    accessories.forEach((i, k) => {
      const p = rack(k),
        hot = active && help.id === i.id
      if (i.id === drag?.id) c.globalAlpha = 0.35
      if (hot) box(c, p.x - 47, p.y - 48, 94, 96, 15, '#ffe3364d', '#ffed59', 5)
      toy(c, i, p.x, p.y, 85, t, !!hot, true)
      c.globalAlpha = 1
    })
  for (const i of s.items) {
    if (i.x < 0) continue
    const p = itemAt(s, i),
      speed = sim.links(i).length,
      preview = selected && cells(i).some((tile) => pointsAt(selected, tile))
    if (i.id === drag?.id) c.globalAlpha = 0.35
    const flash = v.flash[i.id] || 0
    toy(c, i, p.x, p.y, u * (1 + 0.07 * flash), t * (speed || preview ? 5 : 1), !!(speed || preview))
    if (flash) star(c, p.x + u * 0.23, p.y - u * 0.28, flash * 23, '#fff5a4')
    c.globalAlpha = 1
  }
  wooden(c, 87, 477, 426, 144, 28)
  box(c, 98, 486, 404, 124, 22, grad(c, 486, 610, '#582615', '#88452a', '#72341d'), '#552515', 2.2)
  for (const [k, d] of s.dice.entries()) {
    const p = tray(k),
      placed = d.x >= 0,
      hot = active && help.id === d.id
    if (prep && (s.level > 1 || s.wave > 2) && d.effect === counter(s)) {
      box(c, p.x - 56, 488, 112, 120, 18, '#ffc33130', countersWave(sim) ? '#96fd60' : '#ffeb5b', 4)
      star(c, p.x + 44, 503, 14, '#ffdf3f')
    }
    if (hot) oval(c, p.x, p.y - 5, 58, 56, '#ffdc261a', '#ffe54e', 4)
    if (placed || drag?.id === d.id) c.globalAlpha = 0.35
    at(c, p.x, p.y - 11, () => die(c, d, 0, 0, 77, t, !!hot), 1, v.roll * Math.PI * 2 * (k % 2 ? -1 : 1))
    c.globalAlpha = 1
    label(
      c,
      placed ? (s.items.some((i) => sim.links(i).includes(d)) ? 'LINKED' : 'NO LINK') : dieNames[d.effect],
      p.x,
      594,
      21,
      placed ? '#ffd344' : dieColors[d.effect][0],
      ink,
      3,
    )
  }
  for (const d of [
    ...s.dice.filter((o) => o.x >= 0 && o !== pick && !(selected && s.slots === 1)),
    ...(selected ? [selected] : []),
  ]) {
    const p = cell(s, d.x, d.y)
    const connected = s.items.filter((i) => i.x >= 0 && cells(i).some((tile) => pointsAt(d, tile)))
    for (const i of connected) {
      const dest = cells(i).find((tile) => pointsAt(d, tile))!,
        q = cell(s, dest.x, dest.y)
      const a = Math.atan2(q.y - p.y, q.x - p.x)
      c.save()
      c.lineDashOffset = -t * 48
      c.setLineDash([6, 5])
      path(c, [p.x, p.y, q.x, q.y], '', '#ffe635', 6)
      c.restore()
      arrow(c, p.x + (q.x - p.x) * 0.58, p.y + (q.y - p.y) * 0.58, u * 0.24, a, '#fffbc3', '#efa01d')
    }
    die(c, d, p.x, p.y, u, t, true)
    if (connected.length) {
      const y = p.y + (d.y === s.rows - 1 ? -0.56 : 0.57) * u
      const dual = connected.some((i) => i.rank === 3 && sim.links(i).length === 2)
      const badge = dual
        ? 'MAX!'
        : connected.some(isAttack)
          ? dieLabel(d)
          : connected[0].kind === 'shield'
            ? '+1 BLOCK'
            : '+1 COIN'
      label(c, badge, p.x, y, s.slots === 2 ? 18 : 22, '#fff486', '#682904', 5, s.slots === 2 ? u - 1 : 108)
    }
  }
  if (drag && current) {
    const valid = result !== 'bad'
    if (current.x >= 0 && sim.valid(current.x, current.y)) {
      for (const q of shadow ? cells({ ...shadow, ...current }) : [current]) {
        if (!sim.valid(q.x, q.y)) continue
        const p = cell(s, q.x, q.y)
        box(
          c,
          p.x - u / 2 + 2,
          p.y - u / 2 + 2,
          u - 4,
          u - 4,
          9,
          valid ? '#c4ff893d' : '#ff382978',
          valid ? '#ceff83' : '#fc6346',
          4,
        )
      }
    }
    c.save()
    c.globalAlpha = 0.85
    if (shadow) toy(c, shadow, drag.x, drag.y - 39, u, t, true)
    if (pick && !selected) die(c, pick, drag.x, drag.y - 26, u, t, true)
    c.restore()
  }
  const won = s.status === 'won',
    lost = s.status === 'lost'
  const go = prep
    ? 'FIGHT!'
    : won
      ? s.wave === 8
        ? s.level === LEVELS
          ? 'ENDLESS!'
          : 'NEXT CAMP'
        : 'NEXT WAVE'
      : lost
        ? 'RETRY'
        : 'SPEED  ×' + v.speed
  const pulse = active && help.id === 'fight' ? Math.sin(t * 5) * 0.03 : 0
  at(
    c,
    action.x,
    action.y,
    () => {
      wooden(c, -144, -46, 288, 92, 29)
      const shades = lost
        ? ['#ffb243', '#fa6926', '#d83819']
        : s.status === 'battle'
          ? ['#7be7fc', '#319af3', '#2659c8']
          : ['#adf444', '#54cc28', '#239a1c']
      box(c, -134, -36, 268, 77, 23, lost ? '#922e0b' : '#184826', ink, 3)
      box(c, -134, -38, 268, 73, 22, grad(c, -38, 36, ...shades), '#273b13', 2.6)
      box(c, -130, -35, 260, 66, 20, '', '#ffff995f', 3)
      path(c, [-120, -18, -115, -24, -110, -26], '', '#ffffbf', 5)
      label(c, go, 0, 1, prep ? 46 : 37, '#fffdef', lost ? '#7d230c' : '#173519', 6, 236)
    },
    1 + pulse,
  )
  let phrase =
    help?.text ??
    (prep
      ? s.slots === 2
        ? 'Pack two dice for resonance'
        : 'Drag toys • Pick one die'
      : won
        ? 'Wave clear!  +15 coins'
        : lost
          ? 'Try merging two matching toys'
          : 'Toys fire automatically!')
  if (prep && !help && s.items.some((i) => i.x < 0)) phrase = 'Drag to fit or tap to auto-pack'
  if (prep && !help && s.items.every((i) => i.x >= 0) && s.dice.every((d) => d.x < 0))
    phrase = s.slots === 2 ? 'Link two dice • Match their arrows' : 'Choose one die • Aim at toys'
  if (prep && !help && !s.items.some((i) => i.x < 0) && s.dice.some((d) => d.x >= 0))
    phrase =
      s.slots === 2 && s.dice.filter((d) => d.x >= 0).length === 1
        ? 'Pick a second die'
        : 'Ready! Defend your camp'
  if (
    prep &&
    !help &&
    s.dice.some((d) => d.x >= 0) &&
    !s.items.some((i) => isAttack(i) && sim.links(i).length)
  )
    phrase = 'Aim arrows at a weapon to boost it'
  if (
    prep &&
    !help &&
    s.items.some(
      (i) =>
        i.x >= 0 &&
        i.rank < 3 &&
        s.items.some((j) => j !== i && j.x >= 0 && j.kind === i.kind && j.rank === i.rank),
    )
  )
    phrase = 'Stack matching toys to upgrade'
  if (s.status === 'battle' && s.combo > 2) phrase = 'Windup combo  ×' + s.combo + '!'
  if (won) phrase = (s.hearts === 3 ? 'Perfect!  +50 bonus   •   ' : '') + 'Score  ' + s.score
  if (won && s.wave === 8) phrase = 'Perfect waves  ' + s.perfect + '/8   •   Counters  ' + s.counters + '/8'
  if (prep && !help && s.level >= 3) {
    if (s.wave === 1 && !s.items.some((i) => isAttack(i) && i.x >= 0)) phrase = mission(s.level).tip
    else if (s.dice.some((d) => d.x >= 0) && !countersWave(sim))
      phrase = 'Aim ' + dieNames[counter(s)] + ' at a weapon for bonus damage'
    else if (countersWave(sim))
      phrase =
        s.slots === 2 && s.dice.filter((d) => d.x >= 0).length === 1
          ? 'Counter ready! Aim a second die'
          : 'Counter active! Boost your strongest weapon'
  }
  if (s.wave === 8 && s.level >= 10) {
    if (prep && !help)
      phrase = s.items.some((i) => i.x >= 0 && i.rank === 3 && sim.links(i).length === 2 && isAttack(i))
        ? 'Resonance! Beat the boss before it strikes'
        : s.slots === 2
          ? 'Boss pierces shields! Double-link a rank 3 weapon'
          : 'Piercing king! Link ' + dieNames[counter(s)] + ' to a cannon'
    const king = s.enemies.find((e) => e.kind === 'boss')
    if (king && s.status === 'battle')
      phrase = king.p < bossStrikes[1] ? 'Boss charging a piercing strike!' : 'Last stand! Stop the boss!'
  }
  if (lost) phrase = 'Retry this wave or restart from ?'
  if (drag)
    phrase =
      result === 'merge'
        ? 'Release to upgrade!'
        : result === 'return'
          ? 'Return to tray'
          : result === 'put'
            ? selected
              ? dieLabel(selected) + '  •  Release to link'
              : 'Release to pack'
            : 'Find an open space'
  if (v.noteLife) phrase = v.note
  label(c, phrase, help ? 251 : center, 33, 27, '#fff5cf', '#54200e', 4, help ? 446 : 520)
  if (help) {
    box(c, 490, 11, 95, 43, 14, '#fbd491', '#55260e', 2.6)
    label(c, 'Skip', 538, 33, 25, ink, ink, 0)
  }
  if (active && help.id) {
    const i = s.items.find((a) => a.id === help.id),
      d = s.dice.find((a) => a.id === help.id)
    const a = i
      ? itemAt(s, i)
      : d
        ? diceAt(s, d)
        : help.id === 'buy'
          ? { x: 538, y: 290 }
          : { x: 350, y: 685 }
    const b = help.to ? cell(s, help.to.x, help.to.y) : a
    if (help.to) {
      const tiles = i ? cells({ ...i, ...help.to }) : [help.to]
      for (const tile of tiles) {
        const q = cell(s, tile.x, tile.y)
        if (!sim.valid(tile.x, tile.y)) continue
        box(c, q.x - u * 0.48, q.y - u * 0.48, u * 0.96, u * 0.96, 12, '#ffdf3e42', '#ffe564', 3.3)
      }
      c.save()
      c.setLineDash([4, 10])
      c.lineDashOffset = -t * 40
      path(c, [a.x, a.y, b.x, b.y], '', '#fff6b4', 5)
      c.restore()
    }
    const phase = (t * 0.61) % 1,
      p = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (phase - 0.2) * 1.65)))
    c.save()
    c.globalAlpha = Math.min(1, (1 - phase) * 6)
    const halo = c.createRadialGradient(a.x, a.y, 25, a.x, a.y, 86)
    halo.addColorStop(0, '#ffed6100')
    halo.addColorStop(0.51, '#ffe75137')
    halo.addColorStop(1, '#ffda2300')
    oval(c, a.x, a.y, 86, 86, halo, '')
    oval(c, a.x, a.y, 49 + 4 * Math.sin(t * 6), 49 + 4 * Math.sin(t * 6), '', '#fff592', 3)
    glove(c, a.x + (b.x - a.x) * p + 7, a.y + (b.y - a.y) * p + 7 + 5 * Math.sin(t * 6), -0.35)
    c.restore()
  }
}
