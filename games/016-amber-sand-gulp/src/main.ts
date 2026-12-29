import '@fontsource/nunito/latin-1000.css'
import '@fontsource/nunito/latin-700.css'
import { ProceduralAudio } from './audio/synth'
import { HapticsController } from './audio/haptics'
import { GameSimulation } from './core/simulation'
import { touchBrush } from './core/brush'
import { paintCard, downloadCard } from './render/postcard'
import { LEVELS, makeLevel } from './core/levels'
import { clamp, type Point, type Pulse } from './core/types'
import { attachDebugBridge } from './debug/debugBridge'
import { lodgedEgg } from './render/spotlight'
import { CanvasRenderer } from './render/canvasRenderer'

import { save } from './progress'
import { drawAtlas, updateBadge } from './atlas'

async function start() {
  await save.init()
  const progress = save.get()
  const el = (id: string) => document.getElementById(id)!
  const button = (id: string) => el(id) as HTMLButtonElement
  const modal = (id: string) => el(id) as HTMLDialogElement
  const canvas = el('game-canvas') as HTMLCanvasElement
  const renderer = new CanvasRenderer(canvas)
  const audio = new ProceduralAudio(),
    haptics = new HapticsController()
  const frames: number[] = []
  const history: ReturnType<GameSimulation['snapshot']>[] = []
  let stars = Array.from(progress.stars, Number)
  let unlocked = progress.highestUnlockedLevel
  audio.muted = !progress.soundEnabled
  haptics.enabled = progress.hapticsEnabled
  let sim = new GameSimulation(progress.currentLevel)
  type Guide = boolean | 'intro'
  let excursion: { sim: GameSimulation; history: typeof history; guide: Guide } | undefined
  let guide: Guide = false,
    idle = 0,
    endTime = 0,
    meter = 0
  let pointer: Point | null = null,
    pointerId = -1,
    dragLength = 0,
    charged = false
  let outside = false,
    lift = 0,
    samples = 0,
    strokeCount = 0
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
  let mirrorTime = 0
  const tutorial = new Set([1, 2, 3, 6, 7, 10, 11, 16, 21, 31, 41])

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
    if (s.size > 1 && sim.map.mills.some((p, i) => !p.teal && sim.charge[i] > 0))
      return 'Finish yellow pinwheels before moving on'
    if (guide && sim.route === 'egg' && sim.eggsFalling) return 'Here come the eggs!'
    if (guide && idle > 1.4 && sim.route === 'egg' && lodgedEgg(sim)) return 'Dig under the stuck egg'
    if (guide && idle > 7 && s.moves && s.energy > 0 && sim.route === 'amber')
      return 'Widen the slope under the pearls'
    switch (sim.route) {
      case 'stone':
        return 'Drop gray stone into the outlined pit first'
      case 'egg':
        return 'Sweep under the eggs, then down!'
      case 'medium':
        return m.mills.some((w) => w.teal)
          ? 'Feed teal pearls through the teal pinwheel'
          : 'Grow again with the big teal pearls'
      case 'second':
        return m.mills.some((w) => !w.teal)
          ? 'Charge the other pinwheel with gold'
          : 'Wake the white pearls on the other side'
      case 'amber':
        if (m.level === 3) return 'Avoid blue whirlpools. Wake white pearls!'
        if (m.moving) return 'Lead the moving ring. Beat the clock!'
        if (m.ring) return 'Double glowing pearls through the rainbow'
        if (m.mills.some((w) => !w.teal)) return 'Send gold through the numbered pinwheel'
        if (m.level === 10) return 'Plan first. Digging starts the clock!'
        if (m.split) return 'Light white pearls on both sides'
        if (m.middle) return 'Gold first. Keep teal pearls for later'
        if (s.level > 2) return 'Only 18 gold! Wake whites to grow'
        return s.energy
          ? 'Keep feeding gold to grow the ring'
          : 'Drag gold through white pearls to the ring'
    }
  }

  function lesson(reason: string) {
    const tips: Record<string, string> = {
      'Time ran out': 'Plan every slope before starting the clock.',
      'Teal too soon': 'Finish the small pearls before releasing teal.',
      'Grow the ring first': 'Wait for the egg icon before digging up top.',
      'Stone missed': 'Dig from the gray stone straight to its pit.',
      'Plug the pit first': 'Seal the outlined pit before opening this channel.',
      'Gold mill missed': 'Run glowing pearls through every yellow pinwheel.',
      'Teal mill missed': 'Route the big pearls through the teal pinwheel.',
      'Save more big amber': 'Keep the teal stream away from hazards.',
      'Too few pearls left': sim.map.ring
        ? 'Light whites before crossing the rainbow.'
        : sim.map.split
          ? 'Light the white pearls on both sides.'
          : 'Steer gold through white pearls before feeding.',
      'Aim ahead of the ring': 'Aim the exit at the middle of its swing.',
      Whirlpool: 'Curve around blue whirlpools to reach the white pearls.',
      'Lost to the tide': 'Curve around whirlpools and exit in the center.',
      'Watch the spikes': 'Bend the channel away from red spikes.',
    }
    return tips[reason] || 'Widen the last bend to free the eggs.'
  }

  function writeText(id: string, text: string) {
    const target = el(id)
    if (target.textContent !== text) target.textContent = text
  }

  function refresh() {
    const s = sim.state
    const value = sim.route === 'egg' ? s.eggs : s.energy
    const rival = s.level === 2 ? mirrorTime : 0
    const stalled = s.moves > 0 && idle > 4 && !guide && s.status === 'playing'
    const key = [
      s.level,
      s.size,
      value,
      s.goal,
      sim.route,
      guide,
      guideText(),
      stalled,
      s.status,
      history.length,
      Math.ceil(s.remainingSec || 0),
      rival,
    ].join()
    if (key === lastHUD) return
    lastHUD = key
    const nextKey = s.level + '-' + s.size
    if (progressKey !== nextKey) {
      meter = 0
      progressKey = nextKey
      el('fill').style.transform = 'scaleX(0.001)'
    }
    updateBadge(s.level)
    writeText('level', String(s.level))
    writeText('count', value + '/' + s.goal)
    const goal = sim.route === 'egg' ? '#shell' : s.size === 1 ? '#orb' : '#big'
    if (el('goal').getAttribute('href') !== goal) el('goal').setAttribute('href', goal)
    writeText('size', 'SIZE Lv.' + s.size)
    el('timer').hidden = !sim.map.limit && !rival
    el('timer').classList.toggle('rival', !!rival)
    writeText(
      'timer',
      rival ? 'Beat ' + (rival / 100).toFixed(2) + 's' : Math.ceil(s.remainingSec || 0) + 's',
    )
    writeText('tip', guideText())
    el('guide').hidden = !guide || s.status !== 'playing'
    button('undo').disabled = !history.length
    button('hint').classList.toggle('nudge', stalled)
    button('hint').title = guide ? 'Hide hint' : 'Show a hint'
  }

  function reset(level: number, practice = false) {
    if (!practice) excursion = undefined
    release()
    audio.silence()
    haptics.cancel()
    sim = new GameSimulation(level)
    mirrorTime = Number(save.get().bestTimes.split(',')[0])
    history.length = 0
    prevStage = sim.route
    guide =
      tutorial.has(sim.state.level) &&
      (practice || sim.state.level !== 1 || !save.get().tutorialCompleted)
    if ([3, 10].includes(sim.state.level)) guide = 'intro'
    lastHUD = progressKey = ''
    endTime = idle = meter = 0
    firstRewardSec = firstInputRewardMs = null
    sessionStart = performance.now()
    firstInput = 0
    renderer.reset()
    closeDialogs()
    if (!practice && sim.state.level !== save.get().currentLevel) {
      unlocked = Math.max(unlocked, sim.state.level)
      save.patch({ currentLevel: sim.state.level, highestUnlockedLevel: unlocked })
    }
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
    drawAtlas(sim.state.level, stars, unlocked, reset)
    openDialog('atlas')
  }

  function resumeExcursion() {
    if (!excursion) return
    release()
    audio.silence()
    haptics.cancel()
    sim = excursion.sim
    history.splice(0, history.length, ...excursion.history)
    guide = excursion.guide
    excursion = undefined
    renderer.reset()
    endTime = idle = 0
    lastHUD = progressKey = ''
    prevStage = sim.route
    closeDialogs()
    refresh()
    renderer.render(sim, 0, guide, null)
  }

  let newBest = false
  function recordWin() {
    newBest = false
    if (excursion) return
    const s = sim.state
    unlocked = Math.max(unlocked, Math.min(LEVELS, s.level + 1))
    const i = s.level - 1
    stars[i] = Math.max(stars[i], s.stars)
    const times = save.get().bestTimes.split(',')
    const cs = Math.round(s.elapsedSec * 100)
    if (s.stars === 3 && (!Number(times[i]) || cs < Number(times[i]))) {
      times[i] = String(cs)
      newBest = true
    }
    save.patch({
      stars: stars.join(''),
      bestTimes: times.join(','),
      highestUnlockedLevel: unlocked,
      bestScore: Math.max(save.get().bestScore, s.score),
      tutorialCompleted: true,
    })
  }
  function preview(level: number) {
    if (level === 2)
      return Number(save.get().bestTimes.split(',')[0])
        ? 'Mirror run! Can you beat your time?'
        : 'Mirror run! Catch every pearl'
    const m = makeLevel(level)
    if (m.boss) return 'Boss! ' + m.eggs + ' eggs in ' + m.limit + 's for double points'
    if (m.bonus) return 'Grab double points on a wider trail'
    if (m.hard) return 'Hard! Catch all four eggs'
    if (m.moving) return 'Aim ahead of a moving target'
    if (m.stone) return 'Plug a pit with a boulder'
    if (m.ring) return 'Double your haul through a rainbow'
    if (m.mills.length) return 'Spin the pinwheels to free the eggs'
    if (m.split) return 'Wake both banks of white pearls'
    if (m.middle) return 'Grow twice to eat the eggs'
    return 'Dodge whirlpools to reach ' + m.quota + ' pearls'
  }

  const card = el('card') as HTMLCanvasElement
  el('download').onclick = () => downloadCard(card, sim.state.level)
  function endScreen() {
    const s = sim.state,
      won = s.status === 'won'
    el('stars').innerHTML = won
      ? [1, 2, 3]
          .map((i) => '<svg class="' + (i > s.stars ? 'empty' : '') + '"><use href="#sun"/></svg>')
          .join('')
      : ''
    el('result-title').textContent = won
      ? s.level === LEVELS
        ? 'Bay complete!'
        : sim.map.boss
          ? 'Chapter cleared!'
          : sim.map.bonus
            ? 'Double points!'
            : s.stars === 3
              ? 'Three stars!'
              : 'Eggs gobbled!'
      : s.reason
    modal('result').classList.toggle('won', won)
    card.hidden = el('download').hidden = !won
    const upcoming = won && !excursion && s.level < LEVELS
    el('up-next').hidden = !upcoming
    if (upcoming) writeText('up-next', 'Lv ' + (s.level + 1) + ' · ' + preview(s.level + 1))
    if (won) {
      const cs = Math.round(s.elapsedSec * 100)
      const seconds = (cs / 100).toFixed(2)
      if (s.level === 2) {
        const first = mirrorTime
        if (first)
          writeText(
            'result-title',
            cs < first
              ? 'Faster by ' + ((first - cs) / 100).toFixed(2) + 's!'
              : cs === first
                ? 'Perfect tie!'
                : ((cs - first) / 100).toFixed(2) + 's off Lv 1!',
          )
      }
      paintCard(card, s, seconds)
      card.setAttribute(
        'aria-label',
        'Level ' +
          s.level +
          ', ' +
          s.bestCombo +
          ' gulp streak in ' +
          seconds +
          ' seconds, ' +
          s.eggs +
          ' eggs in ' +
          (s.elapsedSec - s.firstEggSec).toFixed(2) +
          ' seconds, ' +
          s.moves +
          ' digs, ' +
          s.score +
          ' points',
      )
      const best = Number(save.get().bestTimes.split(',')[s.level - 1])
      writeText(
        'tally',
        excursion
          ? 'Practice run'
          : best
            ? (newBest ? 'New ' : '') + '3-star best  ' + (best / 100).toFixed(2) + 's'
            : 'Try a no-miss run!',
      )
    } else writeText('tally', lesson(s.reason))
    el('again').textContent = won ? 'Replay' : 'Undo'
    el('next').textContent =
      won && excursion ? 'Resume' : won ? (s.level === LEVELS ? 'Levels' : 'Next level') : 'Retry'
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
  document
    .querySelectorAll('.close,.close-map')
    .forEach((b) => b.addEventListener('click', closeDialogs))
  el('replay').onclick = () => {
    if (!excursion && (sim.state.level > 1 || sim.state.moves))
      excursion = { sim, history: history.slice(), guide }
    reset(1, true)
  }
  el('skip').onclick = () => {
    if (excursion) return resumeExcursion()
    if (sim.state.level === 1) save.patch({ tutorialCompleted: true })
    guide = false
    renderer.spotlight.reset()
    refresh()
    tap()
  }
  el('hint').onclick = () => {
    guide = !guide
    renderer.spotlight.reset()
    idle = 0
    refresh()
    tap()
  }
  el('retry').onclick = () => {
    reset(sim.state.level, !!excursion)
    tap()
  }
  el('undo').onclick = () => {
    undo()
    tap()
  }
  el('again').onclick = () => {
    if (sim.state.status === 'won') reset(sim.state.level, !!excursion)
    else undo()
    tap()
  }
  el('next').onclick = () => {
    const s = sim.state
    if (s.status === 'won' && excursion) return resumeExcursion()
    if (s.status === 'won' && s.level === LEVELS) {
      closeDialogs()
      atlas()
      return
    }
    reset(s.level + (s.status === 'won' ? 1 : 0), !!excursion)
    tap()
  }
  el('sound').onclick = () => {
    audio.muted = !audio.muted
    save.patch({ soundEnabled: !audio.muted })
    sync()
    if (!audio.muted) tap()
  }
  el('buzz').onclick = () => {
    haptics.enabled = !haptics.enabled
    save.patch({ hapticsEnabled: haptics.enabled })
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
    const brush = e.pointerType === 'touch' ? touchBrush(sim.map, p) : p
    lift = p.y - brush.y
    return brush
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (paused || pointer || !e.isPrimary || e.button !== 0 || sim.state.status !== 'playing') return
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
    outside = false
    strokeCount++
    samples++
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
    if (p.x < -30 || p.x > 430 || p.y < 48 || p.y > 685) {
      if (!outside) interrupted++
      outside = true
      return
    }
    const previous = outside ? p : pointer
    const length = Math.hypot(p.x - previous.x, p.y - previous.y)
    if (!outside && length < 0.5) return
    if (outside) sim.resumeStroke(p)
    outside = false
    samples++
    dragLength += length
    pointer = p
    if (sim.dig(p)) {
      renderer.gravel(p, sim.brushRadius, previous)
      audio.play('sand')
    }
    if (!charged && dragLength > 55) {
      charged = haptics.trigger('charge')
    }
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId) return
    for (const sample of e.getCoalescedEvents?.() ?? []) move(sample)
    move(e)
  })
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
    if (e.type === 'win') recordWin()
    renderer.react(e)
    const { type, combo } = e
    if (type === 'gulp') {
      firstRewardSec ??= (performance.now() - sessionStart) / 1000
      firstInputRewardMs ??= Math.round(performance.now() - firstInput)
      idle = 0
      audio.play(e.kind === 'egg' ? 'egg' : 'gulp', combo)
      if (
        (sim.state.size === sim.map.maxSize || sim.state.goal - sim.state.energy > 1) &&
        !sim.events.some((p) => p.type === 'win' || p.type === 'grow')
      )
        haptics.trigger(e.kind === 'egg' ? 'egg' : combo >= 12 ? 'rush' : combo > 2 ? 'combo' : 'hit')
    } else if (type === 'clink') {
      audio.play('clink', combo, e.strength)
      if ((e.strength ?? 0) > 0.67 && !sim.events.some((p) => p.type === 'gulp' || p.type === 'grow'))
        haptics.trigger('roll')
    } else if (type !== 'reject') {
      audio.play(type)
      if (type === 'grow' || type === 'win') haptics.trigger(type)
      if (type === 'lose') haptics.trigger('fail')
      if (type === 'plug' || type === 'open') haptics.trigger('gate')
      if (type === 'bounce') haptics.trigger('hit')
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
      audio: audio.stats(),
      guide: renderer.spotlight.telemetry,
      impact: renderer.telemetry,
      controls: {
        buttons: 0,
        strokeCount,
        samples,
        lift,
        dragLength,
        captured: pointerId >= 0,
        outside: pointerId >= 0 && outside,
        brush: pointer && { ...pointer },
      },
      muted: audio.muted || paused,
      hapticsEnabled: haptics.enabled && !paused,
    }
  }
  function applyProgress(force = false) {
    const p = save.get()
    stars = Array.from(p.stars, Number)
    unlocked = p.highestUnlockedLevel
    audio.muted = !p.soundEnabled
    haptics.enabled = p.hapticsEnabled
    if (!haptics.enabled) haptics.cancel()
    if (force || sim.state.level !== p.currentLevel) reset(p.currentLevel)
    else sync()
  }
  attachDebugBridge({
    version: '3.1.0',
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      flush: () => save.flush(),
      jumpToLevel: reset,
      patch(changes) {
        if (save.patch(changes)) applyProgress()
      },
      reset() {
        save.reset()
        applyProgress(true)
      },
    },
    getState: () => ({
      ...sim.state,
      mouth: { ...sim.state.mouth },
      paused,
      route: sim.route,
      tutorial: !!guide,
      tip: guide && sim.state.status === 'playing' ? guideText() : '',
      eggsFalling: sim.eggsFalling,
      plugged: sim.plugged,
      gateOpen: sim.gateOpen,
      chapter: sim.map.chapter,
      hard: sim.map.hard,
      boss: sim.map.boss,
      bonus: sim.map.bonus,
      par: sim.par,
      mills: sim.map.mills.map((p, i) => ({ ...p, left: sim.charge[i] })),
      pits: sim.map.pits.map((p) => ({ ...p })),
      ring: sim.map.ring && { ...sim.map.ring },
      review: sim.state.reason ? lesson(sim.state.reason) : '',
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
    getMixLog: () => audio.getMixLog(),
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
      audio.measure()
      const s = sim.state
      if (prevStage !== sim.route) {
        idle = 0
        prevStage = sim.route
      }
      if (pointer) idle = 0
      else idle += dt
      if (guide === 'intro' && (idle >= 2.2 || s.moves)) guide = false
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
      const transform = 'scaleX(' + Math.max(0.001, +meter.toFixed(3)) + ')'
      if (el('fill').style.transform !== transform) el('fill').style.transform = transform
      renderer.render(sim, dt, guide, outside ? null : pointer)
    }
    requestAnimationFrame(frame)
  }
  reset(sim.state.level)
  document.body.removeAttribute('aria-busy')
  requestAnimationFrame(frame)
}
void start()
