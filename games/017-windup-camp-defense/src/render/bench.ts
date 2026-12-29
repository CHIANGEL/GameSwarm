import { motion } from './spotlight'
import { LEVELS, comboGoal, counter, mission } from '../core/campaign'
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
  rematch,
  canRedo,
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
import { toy, die, dieNames, dieColors, rotor } from './toys'

// Keep the leather and engraved slots on a single, bounded backing surface.
// The grid changes on wave transitions, never during a volley.
let backing: { key: string; image: HTMLCanvasElement } | undefined
function table(c: C, s: CoreState) {
  const key = [s.rows, s.cols, s.locks].join('/')
  if (backing?.key !== key) {
    const image = backing?.image ?? document.createElement('canvas')
    image.width = 1760
    image.height = 1640
    const g = image.getContext('2d', { willReadFrequently: true })!
    g.scale(2, 2)
    g.translate(140, 15)
    g.lineJoin = g.lineCap = 'round'
    g.save()
    g.translate(-140, -15)
    g.scale(1.1, 1.025)
    wood(g)
    g.restore()
    leather(g, -260, 0, 1120, 64)
    pack(g, s)
    wooden(g, 87, 477, 426, 144, 28)
    box(g, 98, 486, 404, 124, 22, grad(g, 486, 610, '#582615', '#88452a', '#72341d'), '#552515', 2.2)
    backing = { key, image }
  }
  c.drawImage(backing.image, -140, -15, 880, 820)
}
function wood(c: C) {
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
export type View = {
  sim: GameSimulation
  drag?: Drag
  help?: Help
  undo: boolean
  speed: number
  muted: boolean
  haptics: boolean
  t: number
  guideStart: number
  roll: number
  flash: Record<string, number>
  previousBest: number
  note: string
  noteLife: number
}
// Equipment is locked during combat. Rasterize the wood, tray and toy plates
// once in display pixels, then animate the working parts above them.
let panel: { image: HTMLCanvasElement; state: CoreState; scale: number; wave: number } | undefined
export function bench(c: C, v: View) {
  const s = v.sim.s
  if (s.status !== 'battle') {
    if (panel) panel.wave = 0
    drawPanel(c, v)
    return
  }
  const m = c.getTransform(),
    scale = Math.min(m.a, 2)
  if (!panel || panel.state !== s || panel.wave !== s.wave || panel.scale !== scale) {
    const image = panel?.image ?? document.createElement('canvas')
    image.width = Math.ceil(880 * scale)
    image.height = Math.ceil(820 * scale)
    const g = image.getContext('2d', { willReadFrequently: true })!
    g.lineJoin = g.lineCap = 'round'
    g.scale(scale, scale)
    g.translate(140, 15)
    drawPanel(g, v)
    panel = { image, state: s, scale, wave: s.wave }
  }
  if (scale === m.a) {
    c.save()
    c.resetTransform()
    c.drawImage(panel.image, Math.round(m.e - 140 * scale), Math.round(m.f - 15 * scale))
    c.restore()
  } else c.drawImage(panel.image, -140, -15, 880, 820)
  const t = v.t,
    u = unit(s)
  for (const i of s.items) {
    if (i.x < 0 || !isAttack(i)) continue
    const p = itemAt(s, i),
      linked = v.sim.links(i).length > 0,
      flash = v.flash[i.id] || 0
    if (i.kind === 'fan') at(c, p.x, p.y, () => rotor(c, t * (linked ? 8 : 4)), u / 80)
    gear(
      c,
      p.x - u * (i.kind === 'cannon' || i.kind === 'fan' ? 0.78 : 0.29),
      p.y + u * 0.28,
      u * (0.16 + flash * 0.035),
      -t * (linked ? 12 : 7),
    )
    if (flash) star(c, p.x + u * 0.23, p.y - u * 0.28, flash * 14, '#fff5a4')
  }
  for (const d of s.dice)
    if (d.x >= 0) {
      const q = cell(s, d.x, d.y)
      for (const i of s.items) {
        if (i.x < 0) continue
        const dest = cells(i).find((tile) => pointsAt(d, tile))
        if (!dest) continue
        const p = cell(s, dest.x, dest.y),
          f = 0.42 + 0.27 * ((t * 3) % 1)
        star(c, q.x + (p.x - q.x) * f, q.y + (p.y - q.y) * f, 7 + 4 * Math.sin(t * 20), '#fffe97')
      }
    }
  gear(c, 539, 179, 28, t * 9)
  label(c, '' + s.kills, 539, 257, 38, '#ffdf42', ink, 5)
  label(c, '' + s.guards, 539, 355, 35)
  for (const x of [action.x - 67, action.x - 42]) {
    path(c, [x - 10, action.y - 16, x + 12, action.y, x - 10, action.y + 16], cream, '#184568', 3, true)
  }
  label(c, '×' + v.speed, action.x + 32, action.y + 1, 43, '#fffdef', '#173519', 6, 106)
  const king = s.wave === 8 && s.level >= 10 && s.enemies.find((e) => e.kind === 'boss')
  const text = king
    ? king.p < bossStrikes[1]
      ? 'Boss charging a piercing strike!'
      : 'Last stand! Stop the boss!'
    : s.combo > 2
      ? s.score + ' PTS   •   +' + s.bounty + ' BONUS'
      : 'Toys fire automatically!'
  label(c, v.noteLife ? v.note : text, 300, 33, 27, '#fff5cf', '#54200e', 4, 520)
}
function drawPanel(c: C, v: View) {
  const { sim, t, help } = v,
    s = sim.s,
    u = unit(s),
    drag = v.drag?.active ? v.drag : undefined
  const prep = s.status === 'prep',
    current = drag && snap(sim, drag, help),
    result = current && drag && sim.check(drag.id, current.x, current.y)
  const pick = s.dice.find((d) => d.id === drag?.id)
  const selected = pick && current && result === 'put' ? { ...pick, ...current } : undefined
  const outgoing = selected && sim.displacedDie(selected.id, selected.x, selected.y)
  const shownDice = [
    ...s.dice.filter((o) => o.x >= 0 && o !== pick && o !== outgoing),
    ...(selected ? [selected] : []),
  ]
  const shadow = s.items.find((i) => i.id === drag?.id)
  const { scale, opacity, beat } = motion(v)
  const active = help && opacity > 0
  table(c, s)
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
    c.save()
    if (active && help.id === 'buy') {
      c.translate(538, 295)
      c.scale(scale, scale)
      c.translate(-538, -295)
    }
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
    c.restore()
    label(c, 'SHOP', 538, 366, 21)
  } else {
    leather(c, 10, 93, 104, 338)
    label(c, 'PACK', 62, 124, 23)
    accessories.forEach((i, k) => toy(c, i, 62, 189 + 88 * k, 72, t, false, true))
    leather(c, 489, 126, 99, 279)
    if (s.status !== 'battle') gear(c, 539, 179, 28, t)
    label(c, 'KILLS', 539, 222, 20)
    if (s.status !== 'battle') label(c, '' + s.kills, 539, 257, 38, '#ffdf42', ink, 5)
    label(c, 'GUARD', 539, 318, 20)
    if (s.status !== 'battle') label(c, '' + s.guards, 539, 355, 35)
  }
  if (prep)
    accessories.forEach((i, k) => {
      const p = rack(k),
        hot = active && help.id === i.id
      if (i.id === drag?.id) c.globalAlpha = 0.35
      if (hot) box(c, p.x - 47, p.y - 48, 94, 96, 15, '#ffe3364d', '#ffed59', 5)
      toy(c, i, p.x, p.y, hot ? 85 * scale : 85, t, !!hot, true)
      c.globalAlpha = 1
    })
  for (const i of s.items) {
    if (i.x < 0) continue
    const p = itemAt(s, i),
      speed = sim.links(i).filter((d) => d !== pick && d !== outgoing).length,
      preview = selected && cells(i).some((tile) => pointsAt(selected, tile))
    if (i.id === drag?.id) c.globalAlpha = 0.35
    const flash = s.status === 'battle' ? 0 : v.flash[i.id] || 0
    toy(c, i, p.x, p.y, u * (1 + 0.07 * flash), t * (speed || preview ? 5 : 1), !!(speed || preview))
    if (flash) star(c, p.x + u * 0.23, p.y - u * 0.28, flash * 23, '#fff5a4')
    c.globalAlpha = 1
  }
  const used = s.dice.filter((d) => d.x >= 0).length
  if (prep) {
    label(c, 'DICE', 44, 530, 22)
    label(c, used + '/' + s.slots, 44, 559, 26, used === s.slots ? '#bfff65' : cream)
    if (used === s.slots) label(c, 'SWAP', 555, 546, 22, '#fff5b1')
  }
  for (const [k, d] of s.dice.entries()) {
    const p = tray(k),
      placed = d.x >= 0,
      hot = active && help.id === d.id
    if (prep && (s.level > 1 || s.wave > 1) && d.effect === counter(s)) {
      box(c, p.x - 56, 488, 112, 120, 18, '#ffc33130', countersWave(sim) ? '#96fd60' : '#ffeb5b', 4)
      label(c, '×2 PTS', p.x, 479, 21, '#fff465', '#782016', 5)
    }
    if (hot) oval(c, p.x, p.y - 5, 58, 56, '#ffdc261a', '#ffe54e', 4)
    if (placed || drag?.id === d.id) c.globalAlpha = 0.35
    at(
      c,
      p.x,
      p.y - 11,
      () => die(c, d, 0, 0, 77, t, !!hot),
      hot ? scale : 1,
      (prep ? v.roll : 0) * Math.PI * 2 * (k % 2 ? -1 : 1),
    )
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
  for (const d of shownDice) {
    const p = cell(s, d.x, d.y)
    const connected = s.items.filter((i) => i.x >= 0 && cells(i).some((tile) => pointsAt(d, tile)))
    for (const i of connected) {
      const dest = cells(i).find((tile) => pointsAt(d, tile))!,
        q = cell(s, dest.x, dest.y)
      const a = Math.atan2(q.y - p.y, q.x - p.x)
      c.save()
      path(c, [p.x, p.y, q.x, q.y], '', '#6d310a', 11)
      path(c, [p.x, p.y, q.x, q.y], '', '#14eee9', 6 + beat * 3)
      c.lineDashOffset = -t * (prep ? 86 : 150)
      c.setLineDash([6, 5])
      path(c, [p.x, p.y, q.x, q.y], '', '#ffe635', 6)
      c.restore()
      arrow(c, p.x + (q.x - p.x) * 0.58, p.y + (q.y - p.y) * 0.58, u * 0.24, a, '#fffbc3', '#efa01d')
    }
    die(c, d, p.x, p.y, u * (active && help.id === d.id ? scale : 1), t, true)
    if (connected.length) {
      const y = p.y + (d.y === s.rows - 1 ? -0.56 : 0.57) * u
      const dual = connected.some(
        (i) =>
          i.rank === 3 &&
          shownDice.filter((die) => cells(i).some((tile) => pointsAt(die, tile))).length === 2,
      )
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
  const pulse = active && help.id === 'fight' ? (scale - 1) * 0.55 : 0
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
      if (s.status !== 'battle')
        label(c, go, 0, 1, prep ? 46 : 37, '#fffdef', lost ? '#7d230c' : '#173519', 6, 236)
    },
    1 + pulse,
  )
  if (s.status === 'battle') return
  if (canRedo(s)) {
    const { x, y } = rematch
    wooden(c, x - 66, y - 45, 132, 90, 22)
    box(c, x - 56, y - 35, 112, 70, 16, grad(c, y - 35, y + 35, '#9695fd', '#5b36bf'), ink, 4)
    label(c, 'REPLAY', x, y - 14, 26, '#fffefa', '#391772', 4, 97)
    label(c, s.wave === 8 ? 'CAMP' : 'W' + s.wave, x, y + 14, 26, '#ffea74', '#391772', 4, 98)
  }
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
  if (won) phrase = (s.hearts === 3 ? 'No damage  +50   •   ' : '') + 'Score  ' + s.score
  if (won && s.wave === 8) phrase = 'Perfect waves  ' + s.perfect + '/8   •   Counters  ' + s.counters + '/8'
  if (prep && !help && s.level === 1 && s.wave > 1 && s.dice.some((d) => d.x >= 0)) {
    phrase = countersWave(sim)
      ? 'Linked kills score double!'
      : 'Try ' + counter(s).toUpperCase() + ' for double points'
  }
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
  }
  if (prep && !help && comboGoal(s) && s.dice.some((d) => d.x >= 0))
    phrase = countersWave(sim)
      ? 'CRIT on! Reach ×' + comboGoal(s) + ' for +' + comboGoal(s) * 10 + ' pts'
      : 'Swap to CRIT for +' + comboGoal(s) * 10 + ' pts'
  if (lost) phrase = 'Retry this wave or restart from ?'
  if (drag)
    phrase =
      result === 'merge'
        ? 'Release to upgrade!'
        : result === 'return'
          ? 'Return to tray'
          : result === 'put'
            ? selected
              ? dieLabel(selected) +
                (outgoing ? '  •  Swap out ' + dieNames[outgoing.effect] : '  •  Release to link')
              : 'Release to pack'
            : 'Find an open space'
  if (v.noteLife) phrase = v.note
  label(c, phrase, help ? 251 : center, 33, 27, '#fff5cf', '#54200e', 4, help ? 446 : 520)
  if (help) {
    box(c, 490, 11, 95, 43, 14, '#fbd491', '#55260e', 2.6)
    label(c, 'SKIP', 538, 33, 25, ink, ink, 0)
  }
}
