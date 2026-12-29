import './style.css'
import { openMap, chapters } from './map'
import { save, recordWin, type Progress } from './progress'
import lilita from '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2?url'
import nunito from '@fontsource/nunito/files/nunito-latin-900-normal.woff2?url'

import { GameSimulation, LEVELS } from './core/simulation'
import { attachDebugBridge } from './debug/debugBridge'
import { CanvasRenderer } from './render/canvasRenderer'
import { ProceduralAudio } from './audio/synth'
import { HapticsController, type HapticEvent } from './audio/haptics'
import type { InteractiveTarget } from './core/types'

// Memory-backed faces also work on hosts without a system fallback font.
async function loadFace(name: string, url: string, weight: string) {
  const data = await (await fetch(url)).arrayBuffer()
  document.fonts.add(await new FontFace(name, data, { weight }).load())
}

async function start() {
  await save.init()
  const progress = save.get()
  document.body.classList.remove('loading')
  const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
  const book = byId<HTMLDialogElement>('book'),
    finish = byId<HTMLDialogElement>('finish')
  const canvas = byId<HTMLCanvasElement>('game')
  const audio = new ProceduralAudio(),
    haptics = new HapticsController()
  let game = new GameSimulation(progress.currentLevel)
  let tutorial = false,
    muted = !progress.soundEnabled
  audio.setUserMuted(muted)
  haptics.setEnabled(progress.hapticsEnabled)
  let atlas: HTMLDialogElement | undefined
  const view = new CanvasRenderer(canvas, game)
  void Promise.all([loadFace('Lilita', lilita, '400'), loadFace('Nunito', nunito, '900')])
    .finally(() => view.invalidateLabels())
    .catch(() => {})
  let hidden = document.hidden,
    blurred = !document.hasFocus(),
    pageGone = false
  let last = performance.now(),
    firstRewardSec: number | null = null,
    activeSeconds = 0
  let rollbacks = 0,
    misdrops = 0,
    endDelay = 0,
    previousHint = '',
    hintTime = 0
  let livePointer: number | null = null,
    startX = 0,
    startY = 0,
    dragging = false
  const frames: number[] = []
  const denseFrames: number[] = []
  const sparseFrames: number[] = []
  const paused = () => hidden || blurred || pageGone || book.open || !!atlas?.open

  function buttons() {
    byId('sound').setAttribute('aria-pressed', String(!muted))
    byId('vibration').setAttribute('aria-pressed', String(haptics.isEnabled()))
  }
  buttons()
  function cancel() {
    if (livePointer !== null) {
      if (canvas.hasPointerCapture(livePointer)) canvas.releasePointerCapture(livePointer)
      livePointer = null
      rollbacks++
    }
    view.rollback()
    dragging = false
  }
  function sync() {
    const silent = paused()
    if (silent) cancel()
    audio.setAutoMuted(silent)
    haptics.setAutoMuted(silent)
    last = performance.now()
  }
  // A touch drag need not produce a synthetic click. Claim focus on pointer
  // down so the host can subsequently blur this frame, even across origins.
  canvas.tabIndex = -1
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (document.hasFocus() || document.hidden || pageGone) return
      const target = event.target instanceof Element ? event.target.closest('button') : null
      ;(target ?? canvas).focus({ preventScroll: true })
      blurred = !document.hasFocus()
      sync()
    },
    true,
  )
  window.addEventListener('blur', () => {
    blurred = true
    sync()
  })
  window.addEventListener('focus', () => {
    blurred = false
    sync()
  })
  window.addEventListener('pagehide', () => {
    pageGone = true
    sync()
  })
  window.addEventListener('pageshow', () => {
    pageGone = false
    hidden = document.hidden
    sync()
  })
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden
    sync()
  })
  window.addEventListener('resize', () => {
    cancel()
    byId('tips').style.fontSize = ''
    view.resize()
    view.render(0)
  })
  function hint() {
    const g = game
    let label = ''
    if (g.status === 'playing') {
      const raid = g.danger()
      const threat = raid.indexOf(Math.max(...raid))
      if (g.forecast >= 0 && g.crossed)
        label = g.counterRisk ? 'Take NEXT now to stop a counter!' : 'NEXT! Switch now to catch ×3.'
      else if (hintTime > 0) label = previousHint
      else if (!g.started && g.moving && tutorial) {
        if (g.gustReady)
          label =
            (
              {
                3: 'Tap lightning on the red RAID tower.',
                4: 'HARD! Stop raids. Switch early on NEXT.',
                5: 'BONUS! Storms launch extra fish.',
                8: 'Three blue rings summon a whale!',
                10: 'BOSS! Sink escorts to recharge gusts.',
                11: 'Save your gust for the next raid.',
                21: 'Storms boost every third wind!',
                31: 'Frost! Both red gates steal five.',
                41: 'Split raid! Sweep the larger flock.',
              } as Record<number, string>
            )[g.level] || 'Sweep raids. Switch early on NEXT.'
        else label = 'Go gold. Knots let birds through!'
      } else if (!g.started && g.moving)
        label = g.gustReady ? 'Plan your gust. Drag to launch.' : 'Take ×3 to launch!'
      else if (g.started && g.crossed && !g.hp[g.lane]) label = 'Tower down! Switch to gold.'
      else if (g.gustReady && raid[threat] > 0) label = 'Raid! Tap lightning to save a lane.'
      else if (g.started && g.crossed) label = 'Wind shifted! Move blue to gold.'
      else if (g.gustReady && !g.gusts && g.level === 2) label = 'Tap a tower to sweep its lane!'
      else if (tutorial) {
        if (g.crossed) label = g.level === 1 ? 'Drag blue to gold to untangle!' : 'Untangle to charge a gust!'
        else if (!g.passed) label = 'Untangled! Watch your fish triple.'
        else if (g.hurry) label = g.forecast >= 0 ? 'Ready for the new ×3!' : 'Watch for the NEXT socket!'
        else if (g.rings && !g.whales) label = 'Three blue rings summon a whale!'
        else if (g.level === 2 && !g.gusts) label = 'Five gate passes charge a gust.'
        else if (g.storm) label = 'Storm! More fish in every wave.'
        else if (g.hp.some((x) => !x)) label = 'Break the remaining red towers!'
        else if (g.moving) label = 'Old fish keep flying. Watch the timer!'
        else label = 'Sink red towers. Guard blue HP!'
      } else if (g.hurry) label = g.forecast >= 0 ? 'Wind caught!' : 'Wind shifting soon!'
      else if (g.elapsedSec >= 54) label = 'Red reinforcements incoming!'
    }
    view.tutorial = tutorial
    const caption = byId('caption')
    if (caption.textContent !== label) {
      caption.textContent = label
      byId('tips').style.fontSize = ''
    }
    byId('skip').hidden = !tutorial
    const action = suspended ? 'Skip & return' : 'Skip'
    if (byId('skip').textContent !== action) byId('skip').textContent = action
    byId('tips').hidden = !label
    if (label && caption.offsetWidth + byId('skip').offsetWidth + 16 > innerWidth) {
      byId('tips').style.fontSize = suspended ? 'min(3.45vw, 2.6vh)' : 'min(3.7vw, 2.7vh)'
    }
  }
  function toast(label: string, duration = 1) {
    previousHint = label
    hintTime = duration
    hint()
  }
  // Tutorial replays use a separate simulation. Keep an in-progress campaign in
  // memory, including its reaction metrics. Its physics clock cannot run here.
  function bookmark() {
    return {
      game,
      tutorial,
      activeSeconds,
      firstRewardSec,
      misdrops,
      rollbacks,
      frames: frames.slice(),
      dense: denseFrames.slice(),
      sparse: sparseFrames.slice(),
    }
  }
  let suspended: ReturnType<typeof bookmark> | undefined

  function load(stage: number, restore?: ReturnType<typeof bookmark>) {
    cancel()
    atlas?.remove()
    atlas = undefined
    book.close()
    finish.close()
    audio.setAutoMuted(true)
    haptics.setAutoMuted(true)
    game = restore?.game ?? new GameSimulation(stage)
    tutorial = restore?.tutorial ?? [1, 2, 3, 4, 5, 8, 10, 11, 21, 31, 41].includes(game.level)
    byId('map').setAttribute(
      'aria-label',
      'Stage ' + game.level + ' · ' + chapters[game.chapter - 1] + '. Choose stage',
    )
    byId<HTMLButtonElement>('map').disabled = !!suspended
    byId('journey').textContent =
      'Chapter ' + game.chapter + ' · ' + chapters[game.chapter - 1] + ' · ' + game.level + '/50'
    view.reset(game)
    endDelay = hintTime = 0
    activeSeconds = restore?.activeSeconds ?? 0
    misdrops = restore?.misdrops ?? 0
    rollbacks = restore?.rollbacks ?? 0
    firstRewardSec = restore?.firstRewardSec ?? null
    frames.length = 0
    denseFrames.length = sparseFrames.length = 0
    if (restore) {
      frames.push(...restore.frames)
      denseFrames.push(...restore.dense)
      sparseFrames.push(...restore.sparse)
    }
    sync()
    hint()
    view.render(0)
  }
  function consume() {
    // A frame can contain the last hit, the tower collapse and victory.
    // Send just one motor command so the result pattern plays uninterrupted.
    let pulse: HapticEvent['kind'] | undefined
    for (const e of game.effects) {
      view.event(e)
      audio.play(e.kind, Math.max(1, e.combo))
      switch (e.kind) {
        case 'gust':
          pulse = 'charge'
          toast(e.n ? 'Gust! ' + e.n + ' birds swept away!' : 'Gust! Eight bonus fish!', 0.95)
          break
        case 'snap':
          firstRewardSec ??= activeSeconds
          pulse = 'charge'
          hintTime = 0
          if (!tutorial) toast(game.storm ? 'Storm surge!' : 'Full speed!', 0.76)
          break
        case 'blocked':
          if (!e.p) {
            pulse = 'fail'
            if (!e.n) toast('Crossed! Follow the glowing socket.')
            else if (game.badge === 'BONUS') toast('Knot! +' + e.n + ' birds. Aim for gold.')
            else if (game.badDrops === 1) toast('Knot! +' + e.n + ' birds. Next knot doubles!')
            else toast('Double raid! +' + e.n + ' birds. Go gold!')
          }
          break
        case 'gate':
          if (e.combo === 1 || e.combo % 5 === 0) pulse = 'combo'
          break
        case 'whale':
          pulse = 'combo'
          break
        case 'hit':
          if (!e.p || e.combo % 3 === 0) pulse = 'hit'
          if (!e.p && hintTime <= 0) toast(laneName(e.lane) + ' birds! −' + e.n + ' blue HP', 0.83)
          break
        case 'wind':
          hintTime = 0
          if (e.n) toast('Counter! Catch NEXT before the swap.', 1)
          if (game.crossed) pulse = 'charge'
          break
        case 'break':
          pulse = 'combo'
          break
        case 'win':
        case 'fail':
          cancel()
          pulse = e.kind
          endDelay = e.kind === 'win' ? 0.34 : 0.04
          if (e.kind === 'win' && !suspended) recordWin(game.level, game.stars, game.score)
          break
      }
    }
    if (pulse) haptics.trigger(pulse)
    game.effects.length = 0
  }
  function move(lane: number) {
    if (game.move(lane)) {
      view.drag = undefined
      view.selected = false
      consume()
      hint()
      return
    }
    misdrops++
    rollbacks++
    view.rollback()
    audio.play('blocked')
    haptics.trigger('fail')
    toast('Drop blue into a glowing socket.')
  }
  function laneName(i: number) {
    return i === 0 ? 'Left' : i === game.hp.length - 1 ? 'Right' : 'Center'
  }
  function showOutcome() {
    const won = game.status === 'won',
      lastStage = game.level === LEVELS
    byId('result').textContent = won
      ? lastStage
        ? 'Harbor Hero!'
        : game.badge === 'BOSS'
          ? 'Chapter Clear!'
          : game.badge === 'HARD'
            ? 'Hard Stage Clear!'
            : 'Stage Clear!'
      : 'Harbor Lost'
    const lossLane = game.leaks.indexOf(Math.max(...game.leaks))
    const lossName = laneName(lossLane)
    byId('stars').innerHTML = won
      ? [1, 2, 3]
          .map(
            (i) =>
              `<svg viewBox="0 0 60 60" width="58" height="58" aria-hidden="true"><path d="M30 4L38 20L56 23L43 36L46 55L30 46L14 55L17 36L4 23L22 20Z" fill="${i <= game.stars ? '#ffd232' : '#ba9572'}" stroke="#9b5118" stroke-linejoin="round" stroke-width="3"/></svg>`,
          )
          .join('')
      : ''
    byId('stars').setAttribute('aria-label', game.stars + ' of 3 stars')
    byId('stats').textContent = won
      ? game.score + ' pts  ·  ' + game.kills + ' birds  ·  ' + game.elapsedSec.toFixed(1) + 's'
      : lossName + ' lane cost ' + game.leaks[lossLane] + ' HP.'
    const need = Math.ceil(game.maxHull * (game.stars === 1 ? 0.32 : 0.68))
    byId('goal').textContent = won
      ? game.stars === 3
        ? 'Three stars! ' + game.hull + ' HP' + (game.speedBonus ? ' · +' + game.speedBonus + ' speed' : '')
        : game.stars === 2 && game.counters > 1 && game.hull >= need
          ? game.counters + ' counters! Allow at most one for 3 stars.'
          : game.hull + ' HP left. Keep ' + need + ' for ' + (game.stars + 1) + ' stars.'
      : !game.moving
        ? 'Swap to gold when a tower falls.'
        : game.badDrops >= 2
          ? 'Knots released birds. Use gold or NEXT.'
          : game.gustReady
            ? 'Use your ready gust on ' + lossName.toLowerCase() + ' raids.'
            : game.counters > 1 || (game.missedGates > 2 && game.earlyMoves === 0)
              ? 'Move to NEXT before the gates swap.'
              : !game.intercepted
                ? 'Tap lightning on a RAID tower first.'
                : 'Save a gust for the ' + lossName.toLowerCase() + ' lane.'
    byId('again').hidden = !won
    byId('next').textContent = suspended
      ? 'Back to Stage ' + suspended.game.level
      : won
        ? lastStage
          ? 'Play Again'
          : 'Next Stage'
        : 'Try Again'
    finish.showModal()
    byId('next').focus()
  }
  function tap() {
    audio.unlock()
    audio.play('tap')
    haptics.trigger('tap')
  }
  function applyProgress(reload: boolean) {
    const p = save.get()
    muted = !p.soundEnabled
    audio.setUserMuted(muted)
    haptics.setEnabled(p.hapticsEnabled)
    buttons()
    if (reload) {
      suspended = undefined
      load(p.currentLevel)
    }
  }
  function jumpToLevel(currentLevel: number) {
    save.patch({ currentLevel })
    applyProgress(true)
  }
  byId('map').onclick = () => {
    if (suspended || game.status !== 'playing') return
    atlas = openMap(game.level, Array.from(save.get().stars, Number), jumpToLevel, sync)
    sync()
  }
  byId('help').onclick = () => {
    audio.unlock()
    byId('replay').textContent = game.level > 1 ? 'Replay Tutorial & Return' : 'Replay Tutorial'
    book.showModal()
    sync()
  }
  function closeBook() {
    book.close()
    sync()
  }
  byId('close').onclick = byId('resume').onclick = closeBook
  book.oncancel = (e) => {
    e.preventDefault()
    closeBook()
  }
  book.onclick = (e) => {
    if (e.target === book) closeBook()
  }
  finish.oncancel = (e) => {
    e.preventDefault()
  }
  byId('replay').onclick = () => {
    if (game.level > 1 && game.status === 'playing') suspended = bookmark()
    load(1)
  }
  function returnFromTutorial() {
    if (!suspended) return false
    const restore = suspended
    suspended = undefined
    load(restore.game.level, restore)
    return true
  }
  byId('restart').onclick = byId('again').onclick = () => load(game.level)
  byId('next').onclick = () => {
    if (returnFromTutorial()) return
    const stage = game.status === 'won' ? (game.level % LEVELS) + 1 : game.level
    save.patch({ currentLevel: stage })
    load(stage)
  }
  byId('skip').onclick = () => {
    if (returnFromTutorial()) return
    tap()
    tutorial = false
    hintTime = 0
    hint()
  }
  byId('sound').onclick = () => {
    muted = !muted
    save.patch({ soundEnabled: !muted })
    audio.setUserMuted(muted)
    if (!muted) {
      audio.unlock()
      audio.play('tap')
    }
    buttons()
  }
  byId('vibration').onclick = () => {
    haptics.setEnabled(!haptics.isEnabled())
    save.patch({ hapticsEnabled: haptics.isEnabled() })
    haptics.trigger('tap')
    buttons()
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (paused() || game.status !== 'playing' || livePointer !== null || e.button !== 0 || !e.isPrimary)
      return
    const tower = view.towerAt(e.clientX, e.clientY)
    if (tower >= 0 && game.gust(tower)) {
      audio.unlock()
      consume()
      return
    }
    const lane = view.pick(e.clientX, e.clientY)
    if (lane === game.lane) {
      tap()
      startX = e.clientX
      startY = e.clientY
      livePointer = e.pointerId
      canvas.setPointerCapture(livePointer)
      view.selected = true
      canvas.style.cursor = 'grabbing'
    } else if (lane >= 0) {
      audio.unlock()
      move(lane)
    } else if (e.clientY > innerHeight * 0.745) {
      misdrops++
      view.selected = false
      audio.unlock()
      audio.play('blocked')
      haptics.trigger('fail')
      toast('Drag the bottom blue pin.')
    }
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId === livePointer) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 6) dragging = true
      if (dragging) view.drag = { x: e.clientX, y: e.clientY }
    } else if (livePointer === null) {
      const i = view.pick(e.clientX, e.clientY)
      canvas.style.cursor =
        i === game.lane ? 'grab' : i >= 0 || view.towerAt(e.clientX, e.clientY) >= 0 ? 'pointer' : 'default'
    }
  }
  canvas.onpointerup = (e) => {
    if (e.pointerId !== livePointer) return
    livePointer = null
    canvas.style.cursor = 'default'
    const lane = view.pick(e.clientX, e.clientY)
    if (dragging && lane === game.lane) {
      view.rollback()
      rollbacks++
    } else if (dragging || lane !== game.lane) move(lane)
    dragging = false
  }
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (e.pointerId === livePointer) cancel()
  }
  function targets() {
    const list: InteractiveTarget[] =
      book.open || finish.open || atlas?.open ? [] : view.getInteractiveTargets()
    const root = atlas?.open ? atlas : book.open ? book : finish.open ? finish : document
    root.querySelectorAll('button').forEach((b) => {
      const r = b.getBoundingClientRect()
      if (r.width && !b.disabled)
        list.push({
          id: b.id,
          label: b.getAttribute('aria-label') || b.innerText,
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
          radius: Math.min(r.width, r.height) / 2,
        })
    })
    return list
  }
  function telemetry() {
    const sample = (values: number[]) => {
      const data = values.slice().sort((a, b) => a - b)
      return {
        samples: data.length,
        p50: +(data[Math.floor(data.length * 0.5)] ?? 0).toFixed(2),
        p95: +(data[Math.floor(data.length * 0.95)] ?? 0).toFixed(2),
      }
    }
    const sorted = frames.slice().sort((a, b) => a - b)
    const q = (p: number) => +(sorted[Math.floor(sorted.length * p)] ?? 0).toFixed(2)
    return {
      frameMs: { p50: q(0.5), p95: q(0.95), samples: frames.length },
      denseFrameMs: sample(denseFrames),
      sparseFrameMs: sample(sparseFrames),
      p50FrameMs: q(0.5),
      p95FrameMs: q(0.95),
      rollbacks,
      misdrops,
      firstRewardSec,
      muted: audio.isMuted(),
      hapticsEnabled: haptics.isEnabled(),
      paused: paused(),
      tutorial,
      dragging,
      flightCount: game.flights.length,
      kites: game.flights.reduce((n, f) => n + f.count, 0),
    }
  }
  attachDebugBridge({
    version: '2.0.2',
    save: {
      meta: () => save.meta(),
      get: () => save.get(),
      flush: () => save.flush(),
      reset() {
        save.reset()
        applyProgress(true)
      },
      patch(changes: Partial<Progress>) {
        save.patch(changes)
        applyProgress(changes?.currentLevel !== undefined)
      },
      jumpToLevel,
    },
    getState: () => ({
      ...game.getState(),
      paused: paused(),
      tutorial,
      helpOpen: book.open,
      mapOpen: !!atlas?.open,
      returnStage: suspended?.game.level ?? null,
      muted: audio.isMuted(),
    }),
    getInteractiveTargets: targets,
    loadLevel: jumpToLevel,
    resetLevel: () => load(game.level),
    getAudioLog: () => audio.getLog(),
    getHapticsLog: () => haptics.getLog(),
    getTelemetry: telemetry,
  })
  function frame(now: number) {
    const ms = Math.max(now - last, 0)
    const dt = Math.min(ms / 1000, 0.05)
    last = now
    if (!blurred && !document.hasFocus()) {
      blurred = true
      sync()
    }
    // Show the tutorial on initially unfocused portals, keeping combat and
    // feedback suspended until a genuine interaction focuses the frame.
    if (blurred && !hidden && !pageGone && !book.open && !atlas?.open && !game.started) view.render(dt)
    if (!paused() && !finish.open) {
      if (ms > 0) {
        if (game.started && game.status === 'playing') {
          const bucket =
            game.flights.reduce((n, f) => n + (f.whale ? 1 : f.count), 0) >= 60 ? denseFrames : sparseFrames
          if (bucket.length < 12000) bucket.push(ms)
        }
        frames.push(ms)
        if (frames.length > 600) frames.shift()
      }
      activeSeconds += dt
      hintTime = Math.max(0, hintTime - dt)
      game.tick(dt)
      consume()
      hint()
      view.render(dt)
      if (endDelay > 0 && (endDelay -= dt) <= 0) showOutcome()
    }
    requestAnimationFrame(frame)
  }
  load(game.level)
  requestAnimationFrame(frame)
}
void start()
