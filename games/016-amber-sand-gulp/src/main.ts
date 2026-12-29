import '@fontsource/nunito/latin-1000.css'
import '@fontsource/nunito/latin-700.css'
import { ProceduralAudio } from './audio/synth'
import { HapticsController } from './audio/haptics'
import { GameSimulation } from './core/simulation'
import { LEVELS } from './core/levels'
import { clamp, type Point, type Pulse } from './core/types'
import { attachDebugBridge } from './debug/debugBridge'
import { CanvasRenderer } from './render/canvasRenderer'

const el = (id: string) => document.getElementById(id)!
const button = (id: string) => el(id) as HTMLButtonElement
const modal = (id: string) => el(id) as HTMLDialogElement
const canvas = el('game-canvas') as HTMLCanvasElement
const renderer = new CanvasRenderer(canvas)
const audio = new ProceduralAudio(),
  haptics = new HapticsController()
const frames: number[] = []
const history: ReturnType<GameSimulation['snapshot']>[] = []
const get = (key: string) => {
  try {
    return localStorage.getItem('amber-bay-' + key)
  } catch {
    return null
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem('amber-bay-' + key, value)
  } catch {
    /* session-only progress */
  }
}
const stars = Array.from({ length: LEVELS }, (_, i) => clamp(Number(get('stars-' + i)) || 0, 0, 3))
let unlocked = Math.max(1, stars.findIndex((n) => !n) + 1 || LEVELS)
audio.muted = get('mute') === '1'
haptics.enabled = get('haptic') !== '0'
let sim = new GameSimulation(Math.min(unlocked, Number(get('level')) || 1))
let guide = false,
  skipped = false,
  idle = 0,
  endTime = 0,
  meter = 0
let pointer: Point | null = null,
  pointerId = -1,
  dragLength = 0,
  charged = false
let focusLost = document.hidden,
  hidden = false,
  paused = false
let firstRewardSec: number | null = null,
  misclicks = 0,
  undos = 0,
  interrupted = 0
let sessionStart = performance.now(),
  last = sessionStart,
  firstInput = 0,
  firstInputRewardMs: number | null = null
let lastHUD = '',
  prevStage = '',
  progressKey = ''
const tutorial = new Set([1, 5, 7, 9, 13, 15, 17])

function release() {
  if (pointerId >= 0 && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
  pointerId = -1
  pointer = null
  sim.endStroke()
}
function sync() {
  paused = focusLost || hidden || document.hidden || modal('rules').open || modal('atlas').open
  audio.paused = haptics.paused = paused
  audio.sync()
  if (paused) {
    release()
    haptics.cancel()
  }
  last = performance.now()
  button('sound').setAttribute('aria-pressed', String(!audio.muted))
  button('buzz').setAttribute('aria-pressed', String(haptics.enabled))
}
function closeDialogs() {
  for (const dialog of document.querySelectorAll('dialog[open]') as NodeListOf<HTMLDialogElement>)
    dialog.close()
  sync()
}
function openDialog(id: string) {
  release()
  modal(id).showModal()
  sync()
}
function guideText() {
  const s = sim.state,
    m = sim.map
  if (s.reason) return s.reason
  if (idle > 7 && s.moves && guide) return 'Widen the path or undo your last dig'
  switch (sim.route) {
    case 'stone':
      return 'Drop the stone to plug the lava pit'
    case 'egg':
      return 'Ring ready! Drag the eggs down'
    case 'medium':
      return 'Now feed the big teal pearls'
    case 'amber':
      if (m.moving) return 'Lead the moving ring. Beat the clock!'
      if (m.lava) return 'Steer clear of the spikes'
      if (m.ring) return 'Dig through the rainbow to double pearls'
      if (m.gate) return 'Feed gold to open the gate'
      if (m.middle) return 'Feed gold first. Avoid the whirlpool'
      return s.energy
        ? 'Keep feeding gold to grow the ring'
        : 'Drag gold through white pearls to the ring'
  }
}

function refresh() {
  const s = sim.state
  const value = sim.route === 'egg' ? s.eggs : s.energy
  const key = [
    s.level,
    s.size,
    value,
    s.goal,
    sim.route,
    guide,
    guideText(),
    s.status,
    history.length,
    Math.ceil(s.remainingSec || 0),
  ].join()
  if (key === lastHUD) return
  lastHUD = key
  const nextKey = s.level + '-' + s.size
  if (progressKey !== nextKey) {
    meter = 0
    progressKey = nextKey
    el('fill').style.width = '0%'
  }
  el('level').textContent = String(s.level)
  el('count').textContent = value + '/' + s.goal
  el('goal').setAttribute('href', sim.route === 'egg' ? '#shell' : s.size === 1 ? '#orb' : '#big')
  el('size').textContent = 'SIZE Lv.' + s.size
  el('timer').hidden = !sim.map.moving
  el('timer').textContent = Math.ceil(s.remainingSec || 0) + 's'
  el('tip').textContent = guideText()
  el('guide').hidden = !guide || s.status !== 'playing'
  button('undo').disabled = !history.length
  button('hint').title = guide ? 'Hide hint' : 'Show a hint'
}

function reset(level: number) {
  release()
  audio.silence()
  haptics.cancel()
  sim = new GameSimulation(level)
  history.length = 0
  prevStage = sim.route
  guide = tutorial.has(sim.state.level)
  skipped = false
  lastHUD = progressKey = ''
  endTime = idle = meter = 0
  firstRewardSec = firstInputRewardMs = null
  sessionStart = performance.now()
  firstInput = 0
  renderer.reset()
  closeDialogs()
  if (sim.state.level <= unlocked) store('level', String(sim.state.level))
  refresh()
  renderer.render(sim, 0, guide, null)
}
function undo() {
  const snapshot = history.pop()
  if (!snapshot) return
  release()
  undos++
  sim.restore(snapshot)
  renderer.reset()
  audio.silence()
  haptics.cancel()
  prevStage = sim.route
  progressKey = ''
  endTime = idle = 0
  closeDialogs()
  refresh()
}

function atlas() {
  const map = el('map')
  map.replaceChildren()
  for (let i = 0; i < LEVELS; i++) {
    const b = document.createElement('button')
    b.className = sim.state.level === i + 1 ? 'active' : ''
    b.disabled = i >= unlocked
    b.innerHTML =
      i +
      1 +
      '<span>' +
      '<svg width="12" height="12"><use href="#sun"/></svg>'.repeat(stars[i]) +
      '</span>'
    b.onclick = () => reset(i + 1)
    map.appendChild(b)
  }
  openDialog('atlas')
}
function endScreen() {
  const s = sim.state,
    won = s.status === 'won'
  if (won) {
    unlocked = Math.max(unlocked, Math.min(LEVELS, s.level + 1))
    const i = s.level - 1
    stars[i] = Math.max(stars[i], s.stars)
    store('stars-' + i, String(stars[i]))
  }
  el('stars').innerHTML = won
    ? [1, 2, 3]
        .map((i) => '<svg class="' + (i > s.stars ? 'empty' : '') + '"><use href="#sun"/></svg>')
        .join('')
    : ''
  el('result-title').textContent = won
    ? s.level === LEVELS
      ? 'Bay complete!'
      : 'Eggs gobbled!'
    : s.reason
  el('tally').textContent = won
    ? s.eggs + ' eggs  •  ' + s.score + ' points  •  ' + s.moves + ' digs'
    : s.reason === 'Grow the ring first'
      ? 'Feed the smaller pearls before the eggs.'
      : 'Try a new slope to the ring.'
  el('again').textContent = won ? 'Replay' : 'Undo'
  el('next').textContent = won ? (s.level === LEVELS ? 'Levels' : 'Next level') : 'Retry'
  modal('result').showModal()
}
function tap() {
  if (paused) return
  audio.unlock()
  audio.play('tap')
  haptics.trigger('tap')
}
el('levels').onclick = atlas
el('help').onclick = () => openDialog('rules')
el('resume').onclick = closeDialogs
document.querySelectorAll('.close,.close-map').forEach((b) => b.addEventListener('click', closeDialogs))
el('replay').onclick = () => reset(1)
el('skip').onclick = () => {
  skipped = true
  guide = false
  refresh()
  tap()
}
el('hint').onclick = () => {
  guide = !guide
  skipped = !guide
  idle = 0
  refresh()
  tap()
}
el('retry').onclick = () => {
  reset(sim.state.level)
  tap()
}
el('undo').onclick = () => {
  undo()
  tap()
}
el('again').onclick = () => {
  if (sim.state.status === 'won') reset(sim.state.level)
  else undo()
  tap()
}
el('next').onclick = () => {
  const s = sim.state
  if (s.status === 'won' && s.level === LEVELS) {
    closeDialogs()
    atlas()
    return
  }
  reset(s.level + (s.status === 'won' ? 1 : 0))
  tap()
}
el('sound').onclick = () => {
  audio.muted = !audio.muted
  store('mute', audio.muted ? '1' : '0')
  sync()
  if (!audio.muted) tap()
}
el('buzz').onclick = () => {
  haptics.enabled = !haptics.enabled
  store('haptic', haptics.enabled ? '1' : '0')
  if (!haptics.enabled) haptics.cancel()
  else tap()
  sync()
}
document.querySelectorAll('dialog').forEach((d) =>
  d.addEventListener('cancel', (e) => {
    e.preventDefault()
    if (d.id !== 'result') closeDialogs()
  }),
)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) focusLost = !document.hasFocus()
  sync()
})
window.addEventListener('blur', () => {
  focusLost = true
  sync()
})
window.addEventListener('focus', () => {
  focusLost = false
  sync()
})
window.addEventListener('pagehide', () => {
  hidden = true
  sync()
})
window.addEventListener('pageshow', () => {
  hidden = false
  sync()
})
window.addEventListener('resize', () => {
  release()
  renderer.resize()
  renderer.render(sim, 0, guide, null)
  last = performance.now()
})
canvas.oncontextmenu = (e) => e.preventDefault()
function input(e: PointerEvent) {
  const p = renderer.world(e.clientX, e.clientY)
  if (e.pointerType === 'touch') p.y -= 5
  return p
}
canvas.addEventListener('pointerdown', (e) => {
  if (paused || pointer || e.button !== 0 || sim.state.status !== 'playing') return
  audio.unlock()
  const p = input(e)
  const snapshot = sim.snapshot()
  if (!sim.beginStroke(p)) {
    misclicks++
    return
  }
  if (!firstInput) firstInput = performance.now()
  history.push(snapshot)
  if (history.length > 20) history.shift()
  idle = dragLength = 0
  charged = false
  pointer = p
  pointerId = e.pointerId
  canvas.setPointerCapture(e.pointerId)
  renderer.gravel(p, sim.brushRadius)
  tap()
  audio.play('sand')
  refresh()
})
function move(e: PointerEvent) {
  if (paused || !pointer || e.pointerId !== pointerId) return
  const p = input(e)
  const length = Math.hypot(p.x - pointer.x, p.y - pointer.y)
  if (length < 0.5) return
  if (p.x < -30 || p.x > 430 || p.y < 48 || p.y > 685) {
    interrupted++
    release()
    return
  }
  dragLength += length
  pointer = p
  if (sim.dig(p)) {
    renderer.gravel(p, sim.brushRadius)
    audio.play('sand')
  }
  if (!charged && dragLength > 55) {
    haptics.trigger('charge')
    charged = true
  }
}
canvas.addEventListener('pointermove', move)
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerId === pointerId) {
    move(e)
    release()
  }
})
canvas.addEventListener('pointercancel', (e) => {
  if (e.pointerId === pointerId) {
    interrupted++
    release()
  }
})
canvas.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === pointerId) release()
})

function feedback(e: Pulse) {
  renderer.react(e)
  const { type, combo } = e
  if (type === 'gulp') {
    firstRewardSec ??= (performance.now() - sessionStart) / 1000
    firstInputRewardMs ??= Math.round(performance.now() - firstInput)
    idle = 0
    audio.play(e.kind === 'egg' ? 'egg' : 'gulp', combo)
    if (!sim.events.some((p) => p.type === 'win' || p.type === 'grow'))
      haptics.trigger(combo > 2 ? 'combo' : 'hit')
  } else if (type !== 'reject') {
    audio.play(type)
    if (type === 'grow' || type === 'win') haptics.trigger(type)
    if (type === 'lose') haptics.trigger('fail')
    if (type === 'bounce' || type === 'plug') haptics.trigger('hit')
  }
}
const paths = () =>
  Object.fromEntries(
    Object.entries(sim.map.paths).map(([name, path]) => [name, path.map((p) => renderer.screen(p))]),
  )
function telemetry() {
  const sorted = frames.slice().sort((a, b) => a - b)
  const pct = (p: number) => Math.round((sorted[Math.floor(p * sorted.length)] || 0) * 10) / 10
  return {
    p50FrameMs: pct(0.5),
    p95FrameMs: pct(0.95),
    frames: sorted.length,
    firstRewardSec,
    firstInputRewardMs,
    misclicks,
    undos,
    interrupted,
    paused,
    audioState: audio.state,
    muted: audio.muted || paused,
    hapticsEnabled: haptics.enabled && !paused,
  }
}
attachDebugBridge({
  version: '1.0.0',
  getState: () => ({
    ...sim.state,
    mouth: { ...sim.state.mouth },
    paused,
    route: sim.route,
    tutorial: guide,
    tip: guide && sim.state.status === 'playing' ? guideText() : '',
    plugged: sim.plugged,
    balls: sim.balls.filter((b) => !b.gone).map((b) => ({ ...b, screen: renderer.screen(b) })),
  }),
  getInteractiveTargets: () =>
    paths()[sim.route].map((p, i) => ({
      ...p,
      id: sim.route + '-' + i,
      label: 'Dig ' + sim.route,
      radius: 24,
    })),
  getSolutionPaths: paths,
  loadLevel: reset,
  resetLevel: () => reset(sim.state.level),
  getAudioLog: () => audio.getLog(),
  getHapticsLog: () => haptics.getLog(),
  getTelemetry: telemetry,
})

function frame(now: number) {
  const ms = now - last,
    dt = clamp(ms / 1000, 0, 0.05)
  last = now
  if (!paused) {
    if (ms > 0) {
      frames.push(ms)
      if (frames.length > 720) frames.shift()
    }
    sim.tick(dt)
    for (const e of sim.events) feedback(e)
    sim.events.length = 0
    const s = sim.state
    if (prevStage !== sim.route) {
      idle = 0
      prevStage = sim.route
    }
    if (pointer) idle = 0
    else idle += dt
    if (!skipped && idle > 5.5) guide = true
    if (s.status !== 'playing' && !modal('result').open) {
      endTime += dt
      if (endTime > (s.status === 'won' ? 0.72 : 0.03)) {
        release()
        endScreen()
      }
    }
    refresh()
    const ratio = (sim.route === 'egg' ? s.eggs : s.energy) / s.goal
    meter += (ratio - meter) * (1 - Math.exp(-dt * 16))
    const width = +(meter * 100).toFixed(1) + '%'
    if (el('fill').style.width !== width) el('fill').style.width = width
    renderer.render(sim, dt, guide, pointer)
  }
  requestAnimationFrame(frame)
}
reset(sim.state.level)
requestAnimationFrame(frame)
