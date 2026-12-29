import './style.css'
import { HapticsController } from './audio/haptics'
import { ProceduralAudio } from './audio/synth'
import { GameSimulation, remaining } from './core/simulation'
import { aimAt, preview, snap } from './core/physics'
import { GUN, LIMIT } from './core/levels'
import type { Impact, InteractiveTarget, Point } from './core/types'
import { attachDebugBridge } from './debug/debugBridge'
import { CanvasRenderer, controls } from './render/canvasRenderer'
import { lesson } from './render/guide'

import { renderAlbum } from './album'
import { readScores, save, scores } from './progress'

async function start() {
  await save.init()
  const progress = save.get()
  const el = (id: string) => document.getElementById(id)!
  const canvas = el('game-canvas') as HTMLCanvasElement
  const rules = el('rules') as HTMLDialogElement,
    waves = el('waves') as HTMLDialogElement
  const view = new CanvasRenderer(canvas)
  const audio = new ProceduralAudio(),
    haptics = new HapticsController()
  const memory = {
    mute: !progress.soundEnabled,
    vibrate: progress.hapticsEnabled,
    stars: [...progress.stars].map(Number),
    scores: readScores(progress.topRuns),
  }
  audio.setUserMuted(memory.mute)
  haptics.setEnabled(memory.vibrate)
  let sim = new GameSimulation(progress.currentLevel, false, 0, effect)
  let angle = snap(sim.state, aimAt(lesson(sim.state)?.target ?? sim.state.pegs[8])),
    skip = false,
    paused = false
  let blurred = !document.hasFocus(),
    hidden = false,
    fast = false
  let drag:
    | {
        id: number
        start: Point
        current: Point
        moved: boolean
        previous: number
        cancelled: boolean
        pull: boolean
      }
    | undefined
  let launches = 0,
    accelerations = 0
  let lastTime = performance.now(),
    sessionStart = lastTime,
    firstRewardSec: number | null = null
  let resultAge = 0
  let cancels = 0,
    misses = 0,
    shots = 0,
    frameTimes: number[] = [],
    shown = false
  const learned = new Set<number>()
  const guide = () =>
    skip || learned.has(sim.state.level) || sim.state.endless ? undefined : lesson(sim.state)
  if (progress.tutorialCompleted) learned.add(1)
  const mayFire = () => !paused && sim.state.status === 'playing' && !sim.state.firing

  function effect(e: Impact) {
    view.impact(e)
    const { type, combo } = e
    if (type === 'drop' || type === 'bounce') return
    if (type === 'launch' || type === 'fire') launches++
    if (type !== 'fire' && type !== 'launch' && firstRewardSec === null)
      firstRewardSec = (performance.now() - sessionStart) / 1000
    audio.play(type === 'gold' ? 'boss' : type, combo)
    if (type === 'launch') return
    if (type === 'win' || type === 'fail' || type === 'refresh' || type === 'armor' || type === 'boss')
      haptics.trigger(type)
    else if (type === 'fire') haptics.trigger('charge')
    else if (type === 'gold' || type === 'bolt' || (combo >= 16 && type === 'break')) haptics.trigger('burst')
    else if (combo > 4) haptics.trigger('combo')
    else haptics.trigger('hit')
  }

  function syncControls() {
    el('skip').hidden = !guide() || !!drag
    el('sound').setAttribute('aria-label', memory.mute ? 'Enable sound' : 'Mute sound')
    el('volume').textContent = 'Sound ' + (memory.mute ? 'Off' : 'On')
    el('haptics').textContent = 'Vibration ' + (memory.vibrate ? 'On' : 'Off')
  }
  function resize() {
    view.resize()
    for (const [id, p] of Object.entries(controls)) {
      const screen = view.screen(p),
        target = el(id)
      const side = Math.min(Math.max(view.scale * 80, 40), view.scale * 109)
      const width =
        id === 'skip'
          ? 150 * view.scale
          : id === 'wave'
            ? side * 1.3
            : id === 'sound'
              ? Math.min(side, 75 * view.scale)
              : side
      Object.assign(target.style, {
        left: screen.x + 'px',
        top: screen.y + 'px',
        width: width + 'px',
        height: side + 'px',
      })
    }
    draw(0)
  }
  function cancel() {
    if (drag) {
      angle = drag.previous
      cancels++
    }
    drag = undefined
    syncControls()
  }
  function syncPause() {
    paused = blurred || hidden || document.hidden || rules.open || waves.open
    if (paused) cancel()
    audio.setAutoMuted(paused)
    haptics.setPaused(paused)
    lastTime = performance.now()
  }
  window.addEventListener('blur', () => {
    blurred = true
    syncPause()
  })
  window.addEventListener('focus', () => {
    blurred = false
    syncPause()
  })
  window.addEventListener('pagehide', () => {
    hidden = true
    syncPause()
  })
  window.addEventListener('pageshow', () => {
    hidden = false
    blurred = !document.hasFocus()
    syncPause()
  })
  document.addEventListener('visibilitychange', () => {
    blurred = !document.hasFocus()
    syncPause()
  })
  window.addEventListener('resize', () => {
    cancel()
    resize()
  })
  document.addEventListener('contextmenu', (e) => e.preventDefault())
  // Touch grants activation on release. Capture it before the canvas fires the volley.
  document.addEventListener(
    'pointerdown',
    (e) => {
      // A portal can start with focus on its parent page. Touching the canvas
      // generates no compatibility click, so focus it before checking paused.
      if (
        e.target === canvas &&
        e.isTrusted &&
        e.isPrimary &&
        e.button === 0 &&
        blurred &&
        !hidden &&
        !document.hidden &&
        !rules.open &&
        !waves.open
      ) {
        canvas.focus({ preventScroll: true })
        if (blurred && document.hasFocus()) {
          blurred = false
          syncPause()
        }
      }
      if (e.pointerType === 'mouse' || navigator.userActivation?.hasBeenActive) audio.unlock()
    },
    true,
  )
  document.addEventListener('pointerup', () => audio.unlock(), true)
  document.addEventListener('touchend', () => audio.unlock(), { capture: true, passive: true })

  // A long speed-up press may end over a newly mounted result button. Stop
  // touch compatibility clicks on the playfield, including their focus shift.
  canvas.addEventListener(
    'touchend',
    (e) => {
      if (e.cancelable) e.preventDefault()
    },
    { passive: false },
  )
  // Require a fresh press on the same result action. Keyboard and assistive
  // activation have click.detail === 0 and need no pointer sequence.
  let resultPress: EventTarget | null = null
  const result = el('result')
  result.addEventListener('pointerdown', (e) => {
    resultPress = e.isPrimary && e.button === 0 ? e.target : null
  })
  result.addEventListener('pointercancel', () => {
    resultPress = null
  })
  result.addEventListener(
    'click',
    (e) => {
      const valid = e.detail === 0 || resultPress === e.target
      resultPress = null
      if (!valid) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
    true,
  )

  function lossTip() {
    const s = sim.state
    const targets = remaining(s)
    if (!s.shots) return 'Aim at the lowest jelly before it drops.'
    if (s.locked) return 'Hit a rainbow first to open the locks.'
    if (targets.some((k) => k.plate)) return 'Bank around the silver plate to hit its side.'
    if (s.pegs.some((p) => p.kind === 'bolt' && p.active) && !s.bolts)
      return 'Hit lightning to clear the bottom lane.'
    if (s.bricks.some((k) => k.hp && (k.shield || k.kind === 'anchor')))
      return 'Power up with a star to pierce armor.'
    if (s.goal === 'boss' && s.bestCombo < 16) return 'Chain 16 hits to double record damage.'
    if (targets.length === 1) return 'Drag until the last target glows green.'
    return 'Bank off a wall to hit both sides.'
  }

  function renderResult() {
    const s = sim.state,
      win = s.status === 'won'
    resultPress = null
    shown = true
    resultAge = 0
    el('result').hidden = false
    el('result').classList.toggle('lost', !win)
    if (win) {
      learned.add(s.level)
      if (!s.endless) {
        memory.stars[s.level - 1] = Math.max(memory.stars[s.level - 1], s.stars)
        save.patch({
          currentLevel: Math.min(s.level + 1, LIMIT),
          stars: memory.stars.join(''),
          tutorialCompleted: s.level === 1 || save.get().tutorialCompleted,
          highestUnlockedLevel: Math.max(save.get().highestUnlockedLevel, s.level + 1),
        })
      }
    }
    if (s.endless && !win) memory.scores = scores([...memory.scores, s.score])
    save.patch({ topRuns: memory.scores.join(','), bestScore: Math.max(s.score, save.get().bestScore) })
    el('verdict').textContent = win
      ? !s.endless && s.level === LIMIT
        ? 'Album Complete!'
        : !s.endless && s.level % 10 === 0
          ? 'Chapter ' + (s.chapter + 1) + ' Clear!'
          : 'Wave ' + s.level + ' Clear!'
      : s.shots
        ? 'Out of Shots!'
        : 'Line Reached!'
    const left = remaining(s).length
    el('summary').textContent = win
      ? s.score.toLocaleString('en-US') + ' points  •  ' + s.bestCombo + '× best combo'
      : left +
        ' ' +
        (s.goal === 'boss' ? 'record' : s.goal === 'core' ? 'music key' : 'jelly') +
        (left === 1 ? '' : s.goal === 'clear' ? ' blocks' : 's') +
        ' left  •  ' +
        s.score.toLocaleString('en-US') +
        ' points'
    el('tip').hidden = win
    el('tip').textContent = win ? '' : lossTip()
    el('stars').replaceChildren()
    if (win)
      for (let i = 1; i <= 3; i++) {
        const item = document.createElement('i')
        if (i > s.stars) item.className = 'empty'
        el('stars').append(item)
      }
    el('advance').textContent = win
      ? s.level === LIMIT && !s.endless
        ? 'Play Endless'
        : 'Next Wave'
      : s.endless
        ? 'New Run'
        : 'Try Again'
    syncControls()
  }
  function closeDialogs() {
    rules.close()
    waves.close()
    syncPause()
  }
  function load(level: number, endless = false, score = 0) {
    cancel()
    closeDialogs()
    view.reset()
    fast = false
    sim = new GameSimulation(level, endless, score, effect)
    if (!endless) save.patch({ currentLevel: sim.state.level })
    skip = false
    shown = false
    el('result').hidden = true
    angle = snap(sim.state, aimAt(guide()?.target ?? sim.state.pegs[8]))
    syncControls()
    draw(0)
  }
  function reset() {
    const s = sim.state
    load(s.endless ? 1 : s.level, s.endless, 0)
  }
  function showWaves() {
    renderAlbum(sim.state.endless ? 1 : sim.state.level, memory.stars, (n) => load(n))
    el('best').textContent = 'Top runs  •  ' + (memory.scores.join('   /   ') || 'No scores yet')
    waves.showModal()
    syncPause()
  }
  function showRules() {
    rules.showModal()
    syncPause()
  }
  function sound() {
    memory.mute = !memory.mute
    audio.setUserMuted(memory.mute)
    if (!memory.mute) audio.play('tap')
    syncControls()
    save.patch({ soundEnabled: !memory.mute })
    draw(0)
  }
  el('help').onclick = showRules
  el('wave').onclick = el('menu').onclick = el('select').onclick = showWaves
  el('sound').onclick = el('volume').onclick = sound
  el('haptics').onclick = () => {
    memory.vibrate = !memory.vibrate
    haptics.setEnabled(memory.vibrate)
    syncControls()
    save.patch({ hapticsEnabled: memory.vibrate })
  }
  el('retry').onclick = reset
  el('skip').onclick = () => {
    skip = true
    learned.add(sim.state.level)
    syncControls()
    draw(0)
    audio.play('tap')
    haptics.trigger('tap')
  }
  el('advance').onclick = () => {
    const s = sim.state
    if (s.status === 'lost') reset()
    else if (!s.endless && s.level === LIMIT) load(1, true)
    else load(s.level + 1, s.endless, s.endless ? s.score : 0)
  }
  el('endless').onclick = () => load(1, true)
  el('replay').onclick = () => {
    learned.clear()
    load(1)
  }
  el('resume').onclick = closeDialogs
  for (const dialog of [rules, waves]) {
    dialog.querySelector('button')!.onclick = closeDialogs
    dialog.onclose = syncPause
  }
  function fire() {
    if (!mayFire() || !sim.fire(angle)) return
    shots++
    syncControls()
  }
  function updateAim(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const p = view.world(e.clientX, e.clientY)
    const dx = p.x - drag.start.x,
      dy = p.y - drag.start.y,
      d = Math.hypot(dx, dy)
    if (!drag.moved && d * view.scale >= 7) {
      drag.moved = true
      audio.play('charge')
      haptics.trigger('charge')
    }
    drag.cancelled = drag.moved && d * view.scale < 5
    if (drag.cancelled) {
      angle = drag.previous
      return
    }
    drag.current = p
    if (drag.moved) {
      // The same displacement aims identically at every origin. Use a dead
      // band near horizontal so a slight wobble cannot flip across the board.
      if (Math.abs(dy) > 0.16 * d) drag.pull = dy > 0
      angle = (Math.atan2(drag.pull ? -dx : dx, Math.abs(dy)) * 180) / Math.PI
    } else if (p.y < GUN.y) angle = aimAt(p)
    angle = snap(sim.state, angle)
  }
  canvas.onpointerdown = (e) => {
    if (paused || drag || e.button !== 0 || !e.isPrimary || sim.state.status !== 'playing') return
    const p = view.world(e.clientX, e.clientY)
    canvas.setPointerCapture(e.pointerId)
    if (sim.state.firing) {
      if (!fast) accelerations++
      fast = true
      return
    }
    drag = {
      id: e.pointerId,
      start: p,
      current: p,
      moved: false,
      previous: angle,
      cancelled: false,
      pull: true,
    }
    audio.play('tap')
    haptics.trigger('tap')
    syncControls()
    updateAim(e)
  }
  canvas.onpointermove = updateAim
  canvas.onpointerup = (e) => {
    if (e.pointerId !== drag?.id) return
    updateAim(e)
    if (
      drag.cancelled ||
      e.clientX < 0 ||
      e.clientY < 0 ||
      e.clientX > innerWidth ||
      e.clientY > innerHeight
    ) {
      cancel()
      return
    }
    if (!drag.moved && drag.start.y > 1150) {
      misses++
      cancel()
      return
    }
    drag = undefined
    fire()
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (e.pointerId === drag?.id) cancel()
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !paused) {
      if (drag) cancel()
      else showWaves()
      return
    }
    if (paused || drag) return
    if (e.key === '?') showRules()
    if (e.key === 'm') sound()
    if (!mayFire()) return
    if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) {
      e.preventDefault()
      angle = snap(sim.state, angle + (e.key === 'ArrowLeft' || e.key === 'a' ? -0.5 : 0.5))
    }
    if (e.code === 'Space' && !(document.activeElement instanceof HTMLButtonElement)) {
      e.preventDefault()
      audio.unlock()
      fire()
    }
  })

  function targets(): InteractiveTarget[] {
    if (!mayFire()) return []
    const s = sim.state
    const items = [...remaining(s), ...s.pegs.filter((p) => p.active)]
    const prompt = guide()
    const out: InteractiveTarget[] = items.map((p) => ({
      ...view.screen(p),
      radius: 32 * view.scale,
      id: p.kind + p.id,
      label: p.kind,
    }))
    if (prompt)
      out.unshift({
        ...view.screen(prompt.target),
        radius: 32 * view.scale,
        id: 'tutorial',
        label: prompt.text,
      })
    return out
  }
  function draw(dt: number) {
    view.render(sim.state, dt, {
      angle,
      guide: guide(),
      dragging: !!drag,
      muted: memory.mute,
      best: memory.scores[0] || 0,
      fast,
      pull: drag?.moved && !drag.cancelled ? drag : undefined,
    })
  }
  function frame(now: number) {
    const ms = now - lastTime
    lastTime = now
    const dt = Math.min(Math.max(ms / 1000, 0), 0.05)
    if (!paused) audio.sample()
    if (!paused && !shown) {
      if (ms > 0) {
        frameTimes.push(ms)
        if (frameTimes.length > 900) frameTimes.shift()
      }
      const flying = sim.state.firing
      sim.tick(dt)
      if (fast && sim.state.firing) sim.tick(dt)
      if (fast && sim.state.firing) sim.tick(dt)
      if (flying && !sim.state.firing) {
        fast = false
        syncControls()
        const prompt = guide()
        if (prompt) angle = snap(sim.state, aimAt(prompt.target))
      }
      draw(dt)
      if (sim.state.status !== 'playing') renderResult()
    }
    if (shown && !paused && resultAge < 0.55) {
      resultAge += dt
      const p = sim.state.status === 'lost' ? 1 : Math.min(resultAge / 0.36, 1)
      const scale = 1 + 2.1 * (p - 1) ** 3 + 1.1 * (p - 1) ** 2
      const panel = el('result').querySelector<HTMLElement>('section')!
      panel.style.transform = 'translateY(' + (1 - p) * 20 + 'px) scale(' + (0.87 + scale * 0.13) + ')'
      el('stars')
        .querySelectorAll('i')
        .forEach((item, i) => {
          const f = Math.min(1, Math.max(0, (resultAge - i * 0.105) / 0.23))
          item.style.transform = 'scale(' + (f + 0.35 * Math.sin(f * Math.PI)) + ')'
        })
    }
    requestAnimationFrame(frame)
  }

  function applySave(restart: boolean) {
    const p = save.get()
    memory.stars = [...p.stars].map(Number)
    memory.scores = readScores(p.topRuns)
    memory.mute = !p.soundEnabled
    memory.vibrate = p.hapticsEnabled
    audio.setUserMuted(memory.mute)
    haptics.setEnabled(memory.vibrate)
    if (restart) learned.clear()
    if (p.tutorialCompleted) learned.add(1)
    else learned.delete(1)
    if (restart) load(p.currentLevel)
    syncControls()
    draw(0)
  }
  attachDebugBridge({
    version: '3.0',
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      flush: () => save.flush(),
      jumpToLevel: (n) => load(n),
      patch(changes) {
        if (save.patch(changes)) applySave('currentLevel' in changes)
      },
      reset() {
        save.reset()
        applySave(true)
      },
    },
    loadLevel: (n) => load(n),
    resetLevel: reset,
    getInteractiveTargets: targets,
    getAudioLog: () => audio.getLog(),
    getAudioStats: () => audio.getStats(),
    getEffects: () => view.getEffects(),
    getHapticsLog: () => haptics.getLog(),
    getState: () =>
      structuredClone({
        ...sim.state,
        paused,
        muted: audio.isMuted(),
        hapticsEnabled: haptics.isEnabled(),
        modal: rules.open ? 'rules' : waves.open ? 'waves' : null,
        guide: drag ? undefined : guide()?.text,
        fastForward: fast,
        angle,
        dragging: !!drag,
        gun: view.screen(GUN),
        scale: view.scale,
        trajectory: preview(sim.state, angle).map((p) => view.screen(p)),
        controls: Object.fromEntries(Object.entries(controls).map(([k, p]) => [k, view.screen(p)])),
      }),
    getTelemetry: () => {
      const times = frameTimes.slice().sort((a, b) => a - b)
      const pct = (p: number) => +(times[Math.max(0, Math.ceil(times.length * p) - 1)] || 0).toFixed(2)
      return {
        frameMs: { p50: pct(0.5), p95: pct(0.95) },
        samples: times.length,
        firstRewardSec,
        dragCancels: cancels,
        misTaps: misses,
        launches,
        accelerations,
        shots,
        paused,
        muted: audio.isMuted(),
        hapticsEnabled: haptics.isEnabled(),
      }
    },
  })
  syncControls()
  syncPause()
  resize()
  void document.fonts.ready.then(resize)
  requestAnimationFrame(frame)
}
void start()
