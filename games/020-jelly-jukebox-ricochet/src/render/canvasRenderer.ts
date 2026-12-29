import type { CoreState, Impact, Point } from '../core/types'
import { LINE, CHAPTERS, isObjective } from '../core/levels'
import { preview } from '../core/physics'
import { forecast, GOLD_THRESHOLD, remaining, turnsLeft } from '../core/simulation'
import {
  type Ctx,
  brown,
  cream,
  disc,
  glint,
  gold,
  grad,
  label,
  navy,
  path,
  rasterContext,
  rect,
  sprite,
} from './draw'
import { backdrop, cabinet, cannon } from './cabinet'
import { clearSprites, drawBall, drawBrick, drawPeg, effectSprite, colors, keyColor } from './pieces'
import { type Guide, guideMotion, spotlight } from './guide'
import { Juice } from './juice'

interface Options {
  angle: number
  dragging: boolean
  guide?: Guide
  muted: boolean
  best: number
  challenge: number
  fast: boolean
  pull?: { start: Point; current: Point }
}
export const controls: Record<string, Point> = {
  help: { x: 640, y: 106 },
  sound: { x: 563, y: 106 },
  wave: { x: 131, y: 118 },
  skip: { x: 414, y: 106 },
  menu: { x: 141, y: 1143 },
  retry: { x: 615, y: 1143 },
}

export class CanvasRenderer {
  private c: Ctx
  private field!: HTMLCanvasElement
  private w = 0
  private h = 0
  private x = 0
  private y = 0
  scale = 1
  private time = 0
  private chapter = 0
  private prediction?: { moves: number; angle: number; after: CoreState }
  private juice = new Juice()
  private guideAge = 0
  private lastGuide?: string
  private guideFrame?: ReturnType<typeof guideMotion>
  private focus?: Point
  private burst = 0
  private streak = 0
  getEffects() {
    return structuredClone({
      guide: this.guideFrame ? { ...this.guideFrame, focus: this.focus } : null,
      juice: this.juice.getStats(),
      burst: this.burst,
      comboPulse: this.streak,
    })
  }

  constructor(private canvas: HTMLCanvasElement) {
    this.c = rasterContext(canvas, false)
    this.resize()
  }

  resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2)
    this.w = this.canvas.clientWidth
    this.h = this.canvas.clientHeight
    this.scale = Math.min(this.w / 740, this.h / 1344)
    this.x = (this.w - this.scale * 756) / 2
    this.y = (this.h - this.scale * 1344) / 2
    this.canvas.width = Math.round(this.w * ratio)
    this.canvas.height = Math.round(this.h * ratio)
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.c.lineJoin = this.c.lineCap = 'round'
    clearSprites()
    this.field = sprite(this.w, this.h, ratio, (c) => {
      backdrop(c, this.w, this.h, this.scale, this.chapter)
      c.translate(this.x, this.y)
      c.scale(this.scale, this.scale)
      cabinet(c, this.chapter)
    })
  }

  screen(p: Point) {
    return { x: this.x + p.x * this.scale, y: this.y + p.y * this.scale }
  }
  world(x: number, y: number) {
    return { x: (x - this.x) / this.scale, y: (y - this.y) / this.scale }
  }
  reset() {
    this.juice = new Juice()
    this.prediction = undefined
    this.lastGuide = undefined
    this.burst = this.streak = 0
  }
  impact(e: Impact) {
    this.juice.impact(e)
    if (e.type === 'launch' || e.type === 'fire') this.burst = 1
    if (e.type === 'break' || (e.type === 'hit' && e.combo % 8 === 0)) this.streak = 1
  }

  render(s: CoreState, dt: number, options: Options) {
    const c = this.c,
      { guide, dragging, angle, muted } = options
    if (this.chapter !== s.chapter) {
      this.chapter = s.chapter
      this.resize()
    }
    const j = this.juice
    this.time += dt
    const t = this.time
    const prompt = dragging ? undefined : guide
    if (this.lastGuide !== prompt?.text) this.guideAge = 0
    this.guideAge += dt
    this.lastGuide = prompt?.text
    this.focus = prompt?.target
    const motion = (this.guideFrame = prompt ? guideMotion(prompt, this.guideAge, s.level === 1) : undefined)
    this.burst = Math.max(0, this.burst - dt * 15)
    this.streak = Math.max(0, this.streak - dt * 5)
    j.update(dt, s.balls.at(-1)?.id ?? -1)
    c.drawImage(this.field, 0, 0, this.w, this.h)
    const goal = { clear: 'CLEAR JELLIES', core: 'BREAK NOTES', boss: 'BREAK RECORDS' }[s.goal]
    const left = remaining(s).length
    const turns = turnsLeft(s)
    const count = turns === 1 ? '1 SHOT' : turns + ' SHOTS'
    const margin = (this.w - 756 * this.scale) / 2
    const chapter = CHAPTERS[s.chapter].toUpperCase()
    if (margin >= 148) {
      const scale = Math.min(margin / 600, this.h / 1080)
      for (let i = 0; i < 2; i++) {
        c.save()
        c.translate(i ? this.w - margin / 2 : margin / 2, this.h / 2)
        c.scale(scale, scale)
        if (!i) label(c, chapter, 0, -6, 32, gold, navy, 6)
        const live = s.firing && s.combo >= 3
        if (i && live) {
          // The turntable becomes a live counter, driven only by real contacts.
          c.save()
          c.translate(0, -215)
          c.rotate(-0.09)
          const kick = 1 + this.streak * 0.08
          c.scale(kick, kick)
          const value = s.combo + '×'
          label(c, value, 0, 8, 145, '#bb3165', navy, 25, 350)
          label(c, value, 0, -3, 145, grad(c, -60, 110, cream, gold, '#ff8f15'), cream, 7, 350)
          for (let i = 0; i < 9; i++) {
            const a = t * 1.3 + (i * Math.PI * 2) / 9
            glint(c, Math.cos(a) * 190, Math.sin(a) * 172, 12 + 12 * this.streak, i % 2 ? cream : gold)
          }
          c.restore()
        }
        const title = i ? (s.endless ? 'HIGH SCORE' : live ? 'SCORE' : 'BEST COMBO') : goal
        label(c, title, 0, 46, 35, '#a3ebff', navy, 7)
        label(
          c,
          i
            ? s.endless
              ? options.best.toLocaleString('en-US')
              : live
                ? s.score.toLocaleString('en-US')
                : s.bestCombo + '×'
            : left + ' LEFT',
          0,
          113,
          66,
          cream,
          navy,
          10,
          366,
        )
        for (let k = -10; k < 11; k++) {
          const v = (1 + Math.sin(t * 5 + k * 4) + Math.sin(t * 3 + k * 7) * 0.65) * (s.firing ? 15 : 6) + 18
          rect(
            c,
            k * 16 - 5,
            216 - v,
            10,
            v,
            4,
            grad(c, 216 - v, v, i ? '#ff99b8' : '#ffe786', i ? '#ff47a1' : '#ff962d'),
          )
        }
        c.restore()
      }
    } else if (this.y > 38) {
      label(
        c,
        s.endless
          ? 'ENDLESS   •   BEST  ' + options.best
          : chapter + '   •   ' + s.level + ' / ' + s.maxLevels,
        this.w / 2,
        this.h - this.y / 2,
        Math.min(18, this.y * 0.42),
        cream,
        navy,
        4,
      )
    }
    if (margin >= 148 && motion) {
      c.fillStyle = 'rgba(6,13,59,' + 0.52 * motion.maskAlpha + ')'
      c.fillRect(0, 0, margin, this.h)
      c.fillRect(this.w - margin, 0, margin, this.h)
    }
    c.save()
    c.translate(this.x, this.y)
    c.scale(this.scale, this.scale)
    label(c, s.level, 131, 137, 61, cream, brown, 6, 82)
    label(c, '×' + s.ammo, 280, 108, 37, '#fff', navy, 3, 66)
    if (prompt) {
      rect(c, 342, 79, 144, 55, 21, grad(c, 79, 55, '#fff89f', '#ffd447', '#ff9923'), cream, 3)
      label(c, 'SKIP', 399, 108, 33, brown, cream, 2)
      path(c, 'M446 96L457 107L446 118 M459 96L470 107L459 118', null, brown, 5)
    } else
      label(
        c,
        s.score.toLocaleString('en-US'),
        414,
        108,
        43,
        grad(c, 85, 44, '#fff7ad', '#ffce5c'),
        navy,
        3,
        164,
      )
    path(c, 'M545 100H551L561 92V120L551 112H545Z', brown, brown, 2)
    path(
      c,
      muted ? 'M568 100L579 112M579 100L568 112' : 'M567 100Q574 106 567 112 M573 95Q586 106 573 117',
      null,
      brown,
      3.4,
    )
    c.save()
    rect(c, 63, 177, 630, 1104, 60, null)
    c.clip()
    c.translate(j.shake * Math.sin(t * 219), j.shake * Math.cos(t * 166))
    if (j.flash > 0)
      disc(c, 378, 840, (1 - j.flash) * 750, null, 'rgba(163,255,255,' + j.flash * 0.6 + ')', 6)
    if (s.badge) {
      const tint = s.badge === 'HARD' ? '#eb255d' : s.badge === 'BOSS' ? '#902eda' : '#058675'
      rect(c, 104, 205, 100, 34, 14, tint, gold, 2.5)
      label(c, s.badge, 154, 223, 25, cream, navy, 3, 88)
    }
    const text =
      s.goal === 'clear' ? goal + '  •  ' + left + ' LEFT' : goal + '  •  ' + left + ' LEFT   /   ' + count
    label(
      c,
      s.status === 'won' ? 'WAVE CLEAR!' : text,
      s.badge ? 430 : 378,
      223,
      25,
      turns <= 1 ? '#ff9c99' : '#d2f6ff',
      navy,
      4,
      s.badge ? 422 : 462,
    )
    if (s.goal === 'clear') {
      c.setLineDash([10, 11])
      path(c, 'M94 ' + LINE + 'H662', null, turns <= 2 ? '#ff6781' : '#ffafb991', 3)
      c.setLineDash([])
      for (const x of [93, 663]) {
        c.save()
        c.translate(x, LINE)
        c.scale(x === 93 ? 1 : -1, 1)
        path(c, 'M0 -8L14 0 0 8Z', '#ff8599')
        c.restore()
      }
    } else if (s.goal === 'boss') {
      rect(c, 175, 716, 406, 16, 8, navy, cream, 2)
      rect(c, 177, 718, 402 * Math.min(1, s.charge / GOLD_THRESHOLD), 12, 6, gold)
      label(c, 'GOLD', 378, 725, 22, cream, brown, 4)
    }
    const grow = (p: Point) => {
      if (!motion || p !== this.focus) return false
      c.save()
      c.translate(p.x, p.y)
      c.scale(motion.scale, motion.scale)
      c.translate(-p.x, -p.y)
      return true
    }
    for (const p of s.pegs) {
      const focused = grow(p)
      drawPeg(c, p, t, j.stars[p.id] || 0)
      if (focused) c.restore()
    }
    c.save()
    c.translate(0, -j.drop * j.drop * s.drop)
    if (dragging && s.shots && (this.prediction?.angle !== angle || this.prediction.moves !== s.moves)) {
      this.prediction = { moves: s.moves, angle, after: forecast(s, angle) }
    }
    const after = dragging && s.shots ? this.prediction?.after : undefined
    let damage = 0
    s.bricks.forEach((k, i) => {
      if (!k.hp) return
      const goal = isObjective(s, k)
      const focused = grow(k)
      // A rolling highlight introduces the jelly wall without faking a hit.
      const sweep =
        motion && !s.moves && s.level <= 2
          ? Math.max(0, 1 - Math.abs(k.x + 0.36 * (k.y - 278) - ((motion.seconds % 1.68) * 713 - 115)) / 155)
          : 0
      if (sweep) {
        const glow = effectSprite('bloom', colors[keyColor(k)])
        c.save()
        c.beginPath()
        c.rect(64, 240, 628, 430)
        c.clip()
        c.globalAlpha = 0.6 * sweep
        c.drawImage(glow, k.x - 85, k.y - 85, 170, 170)
        c.restore()
      }
      drawBrick(c, k, j.keys[k.id] || 0, goal && s.locked)
      if (sweep) {
        rect(c, k.x - 34, k.y - 34, 68, 68, 13, null, 'rgba(255,255,216,' + sweep + ')', 4)
        glint(c, k.x - 23, k.y - 22, sweep * 23)
      }
      if (focused) c.restore()
      if (after && goal && after.bricks[i].hp < k.hp) {
        damage += k.hp - after.bricks[i].hp
        rect(c, k.x - 37, k.y - 37, 74, 74, 12, null, '#52ff9b', 6)
        rect(c, k.x - 34, k.y - 34, 68, 68, 10, null, cream, 2)
        if (!after.bricks[i].hp) {
          disc(c, k.x + 23, k.y - 22, 15, '#0bb96b', cream, 3)
          c.save()
          c.translate(k.x + 23, k.y - 22)
          path(c, 'M-8 0 L-2 6 9 -6', null, cream, 4)
          c.restore()
        }
      }
    })
    c.restore()
    if (!s.firing && s.status === 'playing' && !prompt) this.trajectory(s, angle, dragging, t)
    cannon(c, angle, j.kick)
    if (s.firing && this.burst > 0) {
      c.save()
      c.translate(378, 1212)
      c.rotate((angle * Math.PI) / 180)
      c.translate(0, -124 + j.kick)
      c.globalAlpha = this.burst
      glint(c, 0, 0, 34, cream)
      for (const sign of [-1, 1]) path(c, 'M' + sign * 24 + ' -6l' + sign * 11 + ' -20', null, gold, 5)
      c.restore()
    }
    if (!s.firing && s.status === 'playing') {
      const a = (angle * Math.PI) / 180
      drawBall(c, 378 + Math.sin(a) * 132, 1212 - Math.cos(a) * 132, false)
    }
    if (!s.firing && s.status === 'playing' && s.shots && (!guide || dragging)) {
      const degrees = Math.abs(angle) + '°' + (angle < 0 ? ' L' : angle > 0 ? ' R' : '')
      const cue = s.locked
        ? 'Hit a rainbow to unlock'
        : remaining(s).some((k) => k.plate)
          ? 'Bank past the silver plate'
          : 'Drag to preview target hits'
      const feedback = damage
        ? 'Target hit   −' + damage
        : s.locked && !after?.locked
          ? 'Unlock!'
          : after && after.bolts > s.bolts
            ? 'Lightning!'
            : after && after.refreshes > s.refreshes
              ? 'Recharge!'
              : after && after.blocked > s.blocked
                ? 'Guarded!'
                : after && after.combo
                  ? 'Clear a lane'
                  : 'No hits'
      const tint = damage ? '#6effac' : gold
      rect(c, 157, 1012, 442, 50, 24, '#102358ec', tint, 2)
      label(
        c,
        dragging ? degrees + '   •   ' + feedback : cue,
        378,
        1039,
        30,
        dragging ? tint : cream,
        navy,
        3,
        410,
      )
    }
    for (const b of s.balls) {
      const tail = s.damage > 1 ? 84 : 55
      const x = b.x - b.dx * tail,
        y = b.y - b.dy * tail
      const trail = c.createLinearGradient(x, y, b.x, b.y)
      trail.addColorStop(0, '#ffd73500')
      trail.addColorStop(1, s.damage > 1 ? '#ffeaaaeb' : '#fff7d59c')
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(b.x, b.y)
      c.lineWidth = 19
      c.strokeStyle = trail
      c.stroke()
      c.lineWidth = 6
      c.strokeStyle = s.damage > 1 ? '#fff9b985' : '#c5ffff88'
      c.stroke()
      drawBall(c, b.x, b.y, s.damage > 1, s.ammo < 20 ? 1.3 : 1)
    }
    if (!s.firing && s.status === 'playing' && !dragging) {
      for (const p of s.pegs)
        if (p.active && p.kind !== 'note') {
          glint(c, p.x + 18, p.y - 19, 6 + 5 * Math.cos(t * 4 + p.id))
        }
    }
    j.paint(c)
    c.restore()
    if (!s.firing && s.status === 'playing' && s.endless && !s.shots && !dragging) {
      label(c, 'ENDLESS  •  BEAT ' + options.challenge + '×', 378, 1039, 33, gold, navy, 7, 495)
    }
    if (s.firing) {
      const hot = s.combo >= 16
      const color = hot ? '#ffdc56' : '#7effff'
      const w = hot ? 318 : 298
      if (s.combo >= 5) {
        c.save()
        c.translate(378, 1035)
        c.rotate(-0.055)
        const k = 1 + this.streak * 0.09
        c.scale(k, k)
        const value = s.combo + '×'
        label(c, value, -70, 5, 83, '#b32760', navy, 17, 157)
        label(c, value, -70, -2, 83, grad(c, -35, 70, '#fffdd0', gold, '#ff880b'), cream, 4, 157)
        label(c, 'COMBO', 80, 0, 38, hot ? gold : cream, navy, 10, 123)
        glint(c, 142, -21, 10 + 9 * this.streak)
        c.restore()
      } else {
        rect(c, 378 - w / 2, 1007, w, 61, 28, '#0a1650e6', color, 2 + this.streak * 2)
        label(
          c,
          s.combo > 1 ? s.combo + ' HIT COMBO' : 'ON AIR',
          378,
          1039,
          35 + this.streak * 6,
          hot ? gold : cream,
          navy,
          5,
          w - 22,
        )
      }
      if (s.damage > 1) label(c, '×' + s.damage, 165, 1038, 40, gold, brown, 6)
      const fast = options.fast || s.speed > 1
      rect(c, 548, 1010, 113, 55, 23, fast ? '#146e97' : '#132664d9', cream, 2)
      label(c, fast ? (options.fast ? 3 : s.speed) + '× »' : 'TAP »', 605, 1039, 30, cream, navy, 3, 95)
    }
    this.bottomButtons()
    if (prompt && motion) spotlight(c, prompt, motion)
    if (options.pull) {
      const { start, current } = options.pull
      const line = 'M' + start.x + ' ' + start.y + 'L' + current.x + ' ' + current.y
      c.save()
      c.globalAlpha = 0.84
      path(c, line, null, navy, 10)
      path(c, line, null, '#55fff6', 5)
      disc(c, start.x, start.y, 12, navy, cream, 3)
      disc(c, current.x, current.y, 23, '#ffcb3166', gold, 4)
      c.restore()
    }
    c.restore()
  }

  private trajectory(s: CoreState, angle: number, dragging: boolean, t: number) {
    const c = this.c
    const points = preview(s, angle)
    c.save()
    for (let i = 1; i < points.length; i++) {
      const p = points[i],
        last = points[i - 1]
      c.globalAlpha = (dragging ? 1 : 0.92) * Math.pow(0.63, i - 1)
      c.setLineDash([6, 16])
      c.lineDashOffset = -t * 40
      c.beginPath()
      c.moveTo(last.x, last.y)
      c.lineTo(p.x, p.y)
      c.lineWidth = 9
      c.strokeStyle = '#0a215785'
      c.stroke()
      c.lineWidth = 5
      c.strokeStyle = cream
      c.stroke()
      c.setLineDash([])
      disc(c, p.x, p.y, 10, '#ffcb3159', cream, 3)
    }
    c.globalAlpha = 1
    c.restore()
  }

  private bottomButtons() {
    const c = this.c
    for (const x of [141, 615]) {
      disc(c, x, 1143, 35, '#172c77', '#86c1f7', 3)
      if (x === 141) {
        for (const i of [-1, 1])
          for (const k of [-1, 1]) rect(c, x + 9 * i - 7, 1143 + 9 * k - 7, 14, 14, 3, cream)
      } else {
        path(c, 'M605 1132A16 16 0 1 1 599 1147', null, cream, 5)
        path(c, 'M597 1125L596 1140 611 1138Z', cream, cream, 2)
      }
    }
  }
}
