import './style.css'
import { ProceduralAudio } from './audio/synth'
import { HapticsController } from './audio/haptics'
import { GameSimulation, PRICE, cells } from './core/simulation'
import type { GameEvent, InteractiveTarget, Point } from './core/types'
import { attachDebugBridge } from './debug/debugBridge'
import { CanvasRenderer } from './render/canvasRenderer'
import type { View } from './render/bench'
import { canRedo, cell, guide, suggested, snap, unit, left, TOP } from './render/layout'

import { CampMap } from './render/campMap'
import { LEVELS, mission, counter, counterPower, starsEarned } from './core/campaign'
import { atGate, gatePlates, countersWave, isAttack, recap } from './core/simulation'
import { save, readRun, writeRun, saveDebug } from './progress'

async function startCamp() {
  await save.init()
  const canvas = document.querySelector('canvas')!
  const rules = document.querySelector('dialog')!
  const renderer = new CanvasRenderer(canvas),
    audio = new ProceduralAudio(),
    buzz = new HapticsController()
  const map = new CampMap(
    (n) => {
      level(n)
      skipped = n === 1 && save.get().tutorialCompleted
      sync()
      persist()
      audio.unlock()
      audio.play('roll')
      buzz.trigger('charge')
    },
    () => syncPause(),
  )
  const history: string[] = []
  const fresh = (level: number) => new GameSimulation(level, Math.floor(Math.random() * 0xffffffff))
  const v: View = {
    sim: readRun() ?? fresh(save.get().currentLevel),
    t: 0,
    guideStart: 0,
    roll: 1,
    undo: false,
    speed: 1,
    muted: false,
    haptics: true,
    flash: {},
    previousBest: 0,
    note: '',
    noteLife: 0,
  }
  let hidden = document.hidden,
    blurred = !document.hasFocus(),
    skipped = false,
    practice: GameSimulation | undefined
  let returnState: { skipped: boolean; speed: number; history: string[] } | undefined
  let last = performance.now(),
    boot = last,
    firstRewardSec: number | null = null,
    firstInput = 0
  let blockedActions = 0,
    invalidDrops = 0,
    undos = 0,
    cancelled = 0,
    placements = 0,
    merges = 0,
    won = 0,
    lost = 0
  const frames: number[] = []
  let button: { id: string; pointer: number } | undefined
  const paused = () => rules.open || map.dialog.open || hidden || blurred
  function persist() {
    if (!practice) writeRun(v.sim)
    save.patch({
      soundEnabled: !v.muted,
      hapticsEnabled: v.haptics,
      tutorialCompleted: save.get().tutorialCompleted || (!practice && v.sim.s.level === 1 && skipped),
    })
  }
  function applyPreferences() {
    const p = save.get()
    v.muted = !p.soundEnabled
    v.haptics = p.hapticsEnabled
    buzz.setEnabled(v.haptics)
    audio.setUserMuted(v.muted)
  }
  function hydrated(reload: boolean) {
    if (reload) {
      practice = returnState = undefined
      if (rules.open) rules.close()
      if (map.dialog.open) map.close()
      v.sim = readRun() ?? fresh(save.get().currentLevel)
      v.speed = 1
    }
    applyPreferences()
    if (!practice && v.sim.s.level === 1) skipped = save.get().tutorialCompleted
    else if (reload) skipped = false
    if (reload) {
      refresh()
      syncPause()
    } else sync()
  }
  function saveWin() {
    if (practice) return
    const s = v.sim.s
    const p = save.get()
    const stars = p.stars.split('')
    const offset = (s.level - 1) * 5
    let campRecords = p.campRecords
    if (s.wave === 8 && s.level <= LEVELS) {
      v.previousBest = Number(campRecords.slice(offset, offset + 5))
      if (s.score > v.previousBest)
        campRecords =
          campRecords.slice(0, offset) +
          String(Math.min(99999, s.score)).padStart(5, '0') +
          campRecords.slice(offset + 5)
    }
    if (s.wave === 8 && s.level <= LEVELS)
      stars[s.level - 1] = String(Math.max(+stars[s.level - 1], starsEarned(s)))
    save.patch({
      stars: stars.join(''),
      campRecords,
      bestScore: Math.max(p.bestScore, s.score),
      tutorialCompleted: p.tutorialCompleted || (s.level === 1 && s.wave >= 3),
    })
    // Save the next playable checkpoint while leaving the victory screen intact.
    const next = new GameSimulation(s.level, s.seed)
    next.s = JSON.parse(JSON.stringify(s))
    next.next()
    writeRun(next)
  }
  applyPreferences()
  skipped = v.sim.s.level === 1 && save.get().tutorialCompleted
  function show(text: string, duration = 1.25) {
    v.note = text
    v.noteLife = duration
  }
  function reward() {
    if (firstRewardSec === null) firstRewardSec = (performance.now() - boot) / 1000
  }
  function block(reason: string) {
    // Let first-time players recover a faded hint after a rejected drop.
    if (v.help) v.guideStart = v.t + 1.25
    blockedActions++
    show(reason)
    audio.play('blocked')
    buzz.trigger('fail')
  }
  function sync() {
    const help = guide(v.sim, skipped)
    if (v.help?.id !== help?.id || v.help?.text !== help?.text) v.guideStart = v.t + v.noteLife
    v.help = help
    v.undo = history.length > 0
    v.sim.onEvent = event
  }
  function refresh() {
    v.drag = undefined
    button = undefined
    history.length = 0
    v.flash = {}
    v.noteLife = 0
    v.roll = 1
    v.guideStart = v.t
    renderer.clear()
    sync()
    last = performance.now()
  }
  function endPractice() {
    if (!practice || !returnState) return
    v.sim = practice
    skipped = returnState.skipped
    v.speed = returnState.speed
    practice = undefined
    refresh()
    history.push(...returnState.history)
    returnState = undefined
    sync()
    persist()
  }
  function level(n: number) {
    if (!Number.isFinite(n)) return
    practice = returnState = undefined
    skipped = false
    v.sim = fresh(Math.max(1, Math.floor(n)))
    v.speed = 1
    refresh()
  }
  function record(snapshot: string) {
    history.push(snapshot)
    if (history.length > 48) history.shift()
    sync()
    persist()
  }
  function event(e: GameEvent) {
    const s = v.sim.s
    renderer.event(e, s)
    switch (e.type) {
      case 'shoot': {
        v.flash[e.id] = 1
        const kind = s.items.find((i) => i.id === e.id)?.kind
        audio.play(kind === 'cannon' ? 'shot' : kind === 'fan' ? 'whirr' : 'zap', e.combo)
        audio.play('salvo', e.combo)
        audio.play('ratchet', e.combo)
        if (s.shots % 8 === 0) buzz.queue('burst')
        break
      }
      case 'hit':
        audio.play(e.crit ? 'crit' : 'hit', e.combo)
        if (e.bug === 'armor' && e.crit) audio.play('crack', e.combo)
        if (e.crit) buzz.queue('combo')
        else if (s.hits % 7 === 1) buzz.queue('hit')
        break
      case 'kill':
        reward()
        audio.play('coin', e.combo)
        audio.play('shatter', e.combo)
        if (e.bug === 'armor') {
          audio.play('crack', e.combo)
          buzz.queue('armor')
        } else if (e.bug === 'boss') buzz.queue('boss')
        else if (!e.crit && e.combo % 3 === 1) buzz.queue('hit')
        break
      case 'hurt':
        audio.play('hurt')
        buzz.queue('fail')
        break
      case 'block':
        audio.play('snap')
        buzz.queue('hit')
        break
      case 'win':
        audio.play('win')
        buzz.queue('win')
        saveWin()
        won++
        reward()
        break
      case 'fail':
        audio.play('fail')
        buzz.queue('fail')
        lost++
        break
    }
  }
  function drop(id: string, p?: Point) {
    const sim = v.sim,
      s = sim.s,
      prev = sim.snapshot()
    if (!p) {
      block('Make space or merge matching toys')
      return
    }
    const item = s.items.find((i) => i.id === id)
    const plates = gatePlates(s)
    const action = sim.place(id, p.x, p.y)
    if (action === 'bad') {
      invalidDrops++
      block('Try an open slot')
      return
    }
    v.noteLife = 0
    if (atGate(s)) {
      if (!item) {
        renderer.opening.pack(sim, undefined, v.t)
        if (id === 'die0' && s.items.filter((i) => isAttack(i) && sim.links(i).length).length === 2) {
          audio.play('salvo', 6)
          audio.play('whirr', 4)
        }
      } else if (gatePlates(s) !== plates) {
        renderer.opening.pack(sim, item.kind, v.t)
        if (item.x >= 0) {
          audio.play(item.kind === 'fan' ? 'whirr' : 'shot')
          audio.play('ratchet')
        }
      }
    }
    const match = sim.itemAt(p.x, p.y)
    const linked = !item && s.items.some((i) => sim.links(i).some((d) => d.id === id))
    const counterHit =
      (s.level >= 3 || (s.level === 1 && s.wave > 1)) &&
      !item &&
      s.items.some((i) => isAttack(i) && sim.links(i).some((d) => d.id === id && d.effect === counter(s)))
    if (action === 'merge') {
      merges++
      show('Upgrade!  Rank ' + match!.rank, 0.56)
      audio.play('merge', match!.rank)
      buzz.trigger('combo')
    } else {
      audio.play(linked ? 'link' : 'snap', linked ? 3 : 1)
      buzz.trigger(linked ? 'charge' : 'hit')
      const dual = linked && s.items.find((i) => isAttack(i) && sim.links(i).length === 2)
      if (dual)
        show(dual.rank === 3 ? 'Resonance! Rank 3 supercharged' : 'Double boost! Two dice on one weapon', 1.1)
      else if (counterHit) show('Counter!  +' + Math.round((counterPower(s) - 1) * 100) + '% damage', 0.62)
      if (!item && !linked && action === 'put') show('Aim arrows at toys for a boost')
    }
    if (action !== 'return') {
      reward()
      placements++
      renderer.burst(cell(s, p.x, p.y), action === 'merge', counterHit)
      v.flash[match?.id ?? id] = 1
    }
    record(prev)
  }
  function auto(id: string) {
    const s = v.sim.s
    const i = s.items.find((o) => o.id === id),
      d = s.dice.find((o) => o.id === id)
    if (i && i.x >= 0) {
      const match = s.items.find(
        (j) => j !== i && j.x >= 0 && j.rank === i.rank && j.kind === i.kind && i.rank < 3,
      )
      if (match) return drop(id, match)
      if (s.items.filter((j) => j.x < 0).length >= 3) {
        block('Tray full. Drag to move')
        return
      }
      drop(id, { x: -1, y: -1 })
      return
    }
    if (d && d.x >= 0) {
      drop(id, { x: -1, y: -1 })
      return
    }
    // Use the exact square demonstrated by the hand, including constrained double links.
    drop(id, v.help?.id === id && v.help.to ? v.help.to : suggested(v.sim, id))
  }
  const restart = document.getElementById('restart')!
  function resume() {
    rules.close()
    syncPause()
  }
  function open() {
    restart.textContent = practice ? 'End practice' : 'Restart level'

    if (!rules.open) rules.showModal()
    syncPause()
  }
  function handle(id: string) {
    const sim = v.sim,
      s = sim.s
    v.noteLife = 0
    if (id === 'map') {
      if (practice) {
        show('Finish practice to open the map')
        return
      }
      map.open(s.level, [0, ...save.get().stars.split('').map(Number)])
      syncPause()
      return
    }
    if (id === 'rules') {
      open()
      return
    }
    if (id === 'sound') {
      v.muted = !v.muted
      audio.setUserMuted(v.muted)
      audio.play('tap')
      persist()
      return
    }
    if (id === 'haptics') {
      v.haptics = !v.haptics
      buzz.setEnabled(v.haptics)
      buzz.trigger('tap')
      audio.play('tap')
      persist()
      return
    }
    if (id === 'skip') {
      skipped = true
      audio.play('tap')
      buzz.trigger('tap')
      sync()
      persist()
      return
    }
    if (id === 'buy') {
      const prev = sim.snapshot()
      if (!sim.buy()) {
        block(
          s.buys >= 2
            ? 'Shop restocks next wave'
            : s.coins < PRICE
              ? 'Earn coins by defeating bugs'
              : 'Pack a toy to clear the tray',
        )
        return
      }
      audio.play('coin')
      buzz.trigger('charge')
      record(prev)
      return
    }
    if (id === 'undo') {
      const prev = history.pop()
      if (!prev) {
        show('Pack a toy before undoing')
        return
      }
      sim.restore(prev)
      undos++
      v.flash = {}
      renderer.clear()
      audio.play('wind')
      buzz.trigger('tap')
      sync()
      persist()
      return
    }
    if (id === 'fight') {
      persist()
      if (!sim.start()) {
        block('Pack a weapon first')
        return
      }
      v.help = undefined
      audio.play('fight')
      audio.play('ratchet', 0)
      buzz.trigger('charge')
      return
    }
    if (id === 'speed') {
      v.speed = v.speed === 1 ? 2 : v.speed === 2 ? 4 : 1
      audio.play('tap')
      buzz.trigger('tap')
      return
    }
    if (id === 'rematch' && canRedo(s)) {
      // Replace this attempt with a replay of the same rolls. No rewards carry over.
      if (s.wave === 8) {
        v.sim = new GameSimulation(s.level, s.seed)
        skipped = true
      } else sim.retry()
      refresh()
      persist()
      audio.play('roll')
      buzz.trigger('tap')
      return
    }
    if (id === 'retry') {
      sim.retry()
      v.flash = {}
      renderer.clear()
      sync()
      audio.play('roll')
      buzz.trigger('tap')
      persist()
      return
    }
    if (id === 'next') {
      if (practice && s.wave === 2) {
        endPractice()
        return
      }
      if (s.wave === 8) skipped = false
      if (s.level === 1 && s.wave === 1 && v.speed === 1) v.speed = 2
      sim.next()
      refresh()
      audio.play('roll')
      buzz.trigger('charge')
      persist()
      return
    }
  }
  function targets() {
    if (!rules.open && !map.dialog.open) return renderer.layout.targets(v.sim.s, v.help)
    const dialog = map.dialog.open ? map.dialog : rules
    return Array.from(dialog.querySelectorAll('button:enabled'), (el) => el.id).map((id) => {
      const el = document.getElementById(id)!,
        r = el.getBoundingClientRect()
      return {
        id,
        label: el.getAttribute('aria-label') || el.innerText,
        x: r.x + r.width / 2,
        y: r.y + r.height / 2,
        w: r.width,
        h: r.height,
        radius: r.height / 2,
      }
    })
  }
  const pick = (p: Point): InteractiveTarget | undefined =>
    targets().find((a) => Math.abs(a.x - p.x) <= a.w / 2 && Math.abs(a.y - p.y) <= a.h / 2)
  const screen = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
  function cancel() {
    if (v.drag?.active) cancelled++
    v.drag = undefined
    button = undefined
  }
  function syncPause() {
    if (paused()) cancel()
    audio.setAutoMuted(paused())
    buzz.setAutoMuted(paused())
    last = performance.now()
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || v.drag || button || paused()) return
    audio.unlock()
    firstInput ||= performance.now()
    const point = screen(e),
      a = pick(point),
      s = v.sim.s
    if (!a || a.id.startsWith('cell-')) return
    canvas.setPointerCapture(e.pointerId)
    const p = renderer.layout.local(point)
    const i = s.items.find((i) => i.id === a.id),
      d = s.dice.find((d) => d.id === a.id)
    if (i || d) {
      const on = i && i.x >= 0
      const dx = on ? i.x + 0.5 - (p.x - left(s)) / unit(s) : 0,
        dy = on ? i.y + 0.5 - (p.y - TOP) / unit(s) : 0
      v.drag = { id: a.id, start: p, ...p, dx, dy, active: false, pointer: e.pointerId }
      v.noteLife = 0
      audio.play('wind')
      // The release or drag supplies the haptic cue. Very short taps can
      // otherwise request two motor patterns in one browser frame.
    } else button = { id: a.id, pointer: e.pointerId }
  })
  canvas.addEventListener('pointermove', (e) => {
    const d = v.drag
    if (!d || d.pointer !== e.pointerId) return
    const p = renderer.layout.local(screen(e))
    d.x = p.x
    d.y = p.y
    if (!d.active && Math.hypot(p.x - d.start.x, p.y - d.start.y) > 8 / renderer.layout.scale) {
      d.active = true
      audio.play('tap')
      buzz.trigger('charge')
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    if (paused()) return
    if (button?.pointer === e.pointerId) {
      const { id } = button
      button = undefined
      if (pick(screen(e))?.id === id) handle(id)
    }
    const d = v.drag
    if (!d || d.pointer !== e.pointerId) return
    v.drag = undefined
    const p = renderer.layout.local(screen(e))
    if (!d.active && Math.hypot(p.x - d.start.x, p.y - d.start.y) <= 8 / renderer.layout.scale) auto(d.id)
    else {
      const q = snap(v.sim, { ...d, ...p }, v.help)
      if (p.x < 0 || p.x > 600 || p.y < 64 || p.y > 623) {
        invalidDrops++
        block('Drop inside the pack')
      } else drop(d.id, q)
    }
  })
  canvas.addEventListener('pointercancel', (e) => {
    if (e.isPrimary) cancel()
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  window.addEventListener('blur', () => {
    blurred = true
    syncPause()
  })
  window.addEventListener('focus', () => {
    blurred = false
    syncPause()
  })
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden
    syncPause()
  })
  window.addEventListener('pagehide', () => {
    hidden = true
    syncPause()
  })
  window.addEventListener('pageshow', () => {
    hidden = document.hidden
    syncPause()
  })
  window.addEventListener('resize', () => {
    cancel()
    renderer.resize()
    renderer.render(v, 0)
  })
  window.addEventListener('keydown', (e) => {
    if (e.repeat || map.dialog.open) return
    if (e.key === 'h' || e.key === '?') rules.open ? resume() : open()
  })
  rules.addEventListener('cancel', (e) => {
    e.preventDefault()
    resume()
  })
  document.getElementById('resume')!.onclick = resume
  document.getElementById('close')!.onclick = resume
  restart.onclick = () => {
    if (practice) {
      endPractice()
      resume()
      return
    }
    if (restart.textContent !== 'Confirm?') {
      restart.textContent = 'Confirm?'
      return
    }
    level(v.sim.s.level)
    persist()
    resume()
    audio.unlock()
    audio.play('roll')
  }
  document.getElementById('replay')!.onclick = () => {
    const original = practice ?? v.sim
    const back = returnState ?? { skipped, speed: v.speed, history: history.slice() }
    level(1)
    returnState = back
    practice = original
    resume()
    audio.unlock()
    audio.play('roll')
  }
  attachDebugBridge({
    version: '3.1.0',
    save: saveDebug(hydrated),
    getState: () => ({
      ...JSON.parse(JSON.stringify(v.sim.s)),
      paused: paused(),
      rulesOpen: rules.open,
      mapOpen: map.dialog.open,
      stars: save.get().stars,
      mission: mission(v.sim.s.level),
      counter: counter(v.sim.s),
      counterActive: countersWave(v.sim),
      gatePlates: gatePlates(v.sim.s),
      previousBest: v.previousBest,
      recap: v.sim.s.status === 'lost' ? recap(v.sim) : '',
      speed: v.speed,
      practice: !!practice,
      tutorial: v.help ?? null,
      muted: audio.isMuted(),
      haptics: v.haptics,
      historyDepth: history.length,
      links: v.sim.s.items.map((i) => ({ id: i.id, cells: cells(i), dice: v.sim.links(i).map((d) => d.id) })),
    }),
    getInteractiveTargets: targets,
    loadLevel: (n) => {
      level(n)
      persist()
    },
    resetLevel: () => {
      level(v.sim.s.level)
      persist()
    },
    getAudioLog: () => audio.getLog(),
    getHapticsLog: () => buzz.getLog(),
    getTelemetry: () => {
      const f = frames.slice().sort((a, b) => a - b)
      const pct = (p: number) => Number((f[Math.floor(f.length * p)] ?? 0).toFixed(2))
      return {
        guide: v.help && !v.drag && renderer.guide?.id === v.help.id ? renderer.guide : null,
        audio: audio.getStats(),
        effects: renderer.stats(),
        frameMs: { p50: pct(0.5), p95: pct(0.95), samples: f.length },
        invalidDrops,
        blockedActions,
        undos,
        cancelled,
        placements,
        merges,
        won,
        lost,
        firstRewardSec,
        feedbackMs:
          firstInput && firstRewardSec !== null
            ? Math.round(boot + 1000 * firstRewardSec - firstInput)
            : null,
        paused: paused(),
        muted: audio.isMuted(),
      }
    },
  })
  function loop(now: number) {
    const ms = Math.max(0, now - last),
      dt = Math.min(0.05, ms / 1000)
    last = now
    if (!paused()) {
      if (ms > 0) {
        frames.push(ms)
        if (frames.length > 600) frames.shift()
      }
      v.t += dt
      v.roll = Math.max(0, v.roll - 2.8 * dt)
      v.noteLife = Math.max(0, v.noteLife - dt)
      for (const id in v.flash) v.flash[id] = Math.max(0, v.flash[id] - dt * 5)
      if (v.sim.s.status === 'prep' && renderer.opening.tick(v.t)) {
        audio.play('crack', 2 - gatePlates(v.sim.s))
        audio.play('hit')
        buzz.queue('armor')
      }
      for (let n = 0; n < v.speed; n++) v.sim.tick(dt)
      buzz.flush()
      audio.sample()
      renderer.render(v, dt)
    }
    requestAnimationFrame(loop)
  }
  refresh()
  syncPause()
  Promise.allSettled([document.fonts.load('24px "Lilita One"'), document.fonts.load('900 14px Nunito')]).then(
    () => {
      last = performance.now()
      renderer.render(v, 0)
      requestAnimationFrame(loop)
    },
  )
}
void startCamp()
