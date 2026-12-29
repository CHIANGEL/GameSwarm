import './style.css'
import { cacheRuleIcon } from './render/rules'
import { version } from '../package.json'
import { drawTrophy } from './render/trophy'
import { openMap, chapters } from './map'
import { save, recordWin, type Progress } from './progress'
import lilita from '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2?url'
import nunito from '@fontsource/nunito/files/nunito-latin-900-normal.woff2?url'

import { GameSimulation, LEVELS, HZ } from './core/simulation'
import { attachDebugBridge } from './debug/debugBridge'
import { hasLesson, lesson } from './render/guide'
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
    .then(() => {
      for (const icon of Array.from(document.querySelectorAll<SVGSVGElement>('#rules svg')))
        void cacheRuleIcon(icon).catch(() => {})
    })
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
    canvas.style.cursor = 'default'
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
      if (g.forecast >= 0 && g.crossed) {
        // The thumb can cover the slot label during a drag.
        const target = laneName(g.forecast)
        label = 'NEXT · ' + target + ' slot! ' + (g.counterRisk ? 'Block the counter.' : 'Catch ×3 now!')
      } else if (view.drag && view.pick(view.drag.x, view.drag.y, true) === g.route && g.crossed)
        label = 'Release to launch!'
      else if (hintTime > 0) label = previousHint
      else if (!g.started) label = tutorial ? lesson(g) : g.moving ? 'Drag blue to gold. Watch for NEXT!' : ''
      else if (g.crownLeft)
        label =
          g.level === 2 ? 'Drag back fast for a triple gust!' : 'Tower down! Drag back for another whale!'
      else if (g.crossed && !g.hp[g.lane]) label = 'Tower down! Drag blue to gold.'
      else if (g.crossed) label = 'Untangle! Drag blue to gold.'
      else if (g.hurry) label = g.forecast >= 0 ? 'Caught it! Here comes ×3!' : 'Get ready for NEXT!'
      else if (tutorial) {
        if (g.level === 1) {
          if (g.turn)
            label =
              g.whales === 2 ? 'Twin whales! Sink the last tower!' : 'One tower left. Keep the line clear!'
          else if (g.elapsedSec < 1.9) label = 'Watch the whale triple!'
          else label = 'Sink red towers. Protect blue HP!'
        } else if (g.level === 2) {
          label = g.gustReady
            ? 'Gust charged! Keep your line clear.'
            : g.gusts
              ? 'Gust launched! Five boosts refill it.'
              : lesson(g)
        } else if (g.elapsedSec < 1.8) {
          label = g.level === 3 ? 'Red gates steal five fish.' : lesson(g)
        } else if (g.rings && !g.whales) label = 'Three blue rings summon a whale!'
        else if (g.storm) label = 'Storm! More fish in every wave.'
        else if (g.hp.filter(Boolean).length === 1) label = 'Finish the last tower!'
        else label = 'Watch the timer. Switch on NEXT!'
      } else if (g.elapsedSec >= 54) label = 'Red reinforcements incoming!'
    }
    view.tutorial = tutorial
    const caption = byId('caption')
    const tips = byId('tips')
    const skip = byId('skip')
    const showSkip = tutorial && g.status === 'playing'
    if (skip.hidden === showSkip) skip.hidden = !showSkip
    if (tips.hidden === !!label) tips.hidden = !label
    tips.classList.toggle('urgent', g.forecast >= 0 && g.crossed)
    tips.classList.toggle('intro', !g.started && tutorial)
    if (caption.textContent !== label) {
      caption.textContent = label
      byId('tips').style.fontSize = ''
      if (label && caption.offsetWidth + 12 > innerWidth) byId('tips').style.fontSize = 'min(3.6vw, 2.8vh)'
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
    tutorial = restore?.tutorial ?? hasLesson(game.level)
    byId('map').setAttribute(
      'aria-label',
      'Stage ' + game.level + ' · ' + chapters[game.chapter - 1] + '. Choose stage',
    )
    byId<HTMLButtonElement>('map').disabled = !!suspended
    byId('skip').setAttribute('aria-label', suspended ? 'Skip and return' : 'Skip')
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
      audio.play(e.kind, Math.max(1, e.combo), e.n)
      switch (e.kind) {
        case 'pop':
          pulse ??= 'hit'
          break
        case 'gust':
          if (pulse !== 'break') pulse = 'charge'
          if (game.hurry || (tutorial && game.ticks < 105)) break
          if (game.rescued && game.gusts === 1) {
            toast('Triple gust! 24 fish total, 16 extra!', 1.85)
            break
          }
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
          if (e.combo === 1 || e.combo % 5 === 0) pulse ??= 'combo'
          break
        case 'whale':
          pulse = 'combo'
          break
        case 'hit':
          pulse ??= 'hit'
          if (!e.p && hintTime <= 0) toast(laneName(e.lane) + ' birds! −' + e.n + ' blue HP', 0.83)
          break
        case 'wind':
          hintTime = 0
          if (e.n)
            toast(e.n > 0 ? 'Counter! Catch NEXT before the swap.' : 'Late! Birds diving at your port.', 1)
          if (game.crossed) pulse ??= 'charge'
          break
        case 'break':
          pulse = 'break'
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
  const trophy = byId<HTMLCanvasElement>('trophy')
  const card = byId<HTMLButtonElement>('save-card')
  card.onclick = () => {
    const link = document.createElement('a')
    link.download = 'Kite-Harbor-Clash-' + game.level + '-' + game.ticks + '.png'
    link.href = trophy.toDataURL('image/png')
    link.click()
  }
  function challenge() {
    if (!game.crownWindow)
      return (
        game.earlyMoves +
        (game.earlyMoves === 1 ? ' early swap  ·  ' : ' early swaps  ·  ') +
        game.whales +
        (game.whales === 1 ? ' whale' : ' whales')
      )
    if (game.whales !== 2) {
      const last = game.swapTicks < 0 ? '' : 'Swap ' + (game.swapTicks / HZ).toFixed(2) + 's  ·  '
      return last + 'Release under ' + game.crownWindow / HZ + 's for twins!'
    }
    return (
      'Swap ' +
      (game.swapTicks / HZ).toFixed(2) +
      's  ·  ' +
      (game.level === 1 ? 'Next swap under 1.6s!' : '+16 extra! Three towers next!')
    )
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
      ? game.score + ' pts  ·  ' + game.kills + ' birds  ·  +' + game.speedBonus + ' speed'
      : lossName + ' lane cost ' + game.leaks[lossLane] + ' HP.'
    const need = Math.ceil(game.maxHull * (game.stars === 1 ? 0.32 : 0.68))
    byId('goal').textContent = won
      ? game.stars === 3
        ? challenge()
        : game.stars === 2 && game.counters > 1 && game.hull >= need
          ? game.counters + ' counters! Allow at most one for 3 stars.'
          : game.hull + ' HP left. Keep ' + need + ' for ' + (game.stars + 1) + ' stars.'
      : !game.moving
        ? 'Swap to gold when a tower falls.'
        : game.badDrops >= 2
          ? 'Knots released birds. Use gold or NEXT.'
          : game.lateSwaps || game.missedGates
            ? 'Drag to NEXT before the timer runs out.'
            : game.gustReady
              ? 'Untangle to release the automatic gust.'
              : 'Switch to gold as soon as a tower falls.'
    card.hidden = !won
    if (won) drawTrophy(trophy, game)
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
    view.guide.clear()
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
      canvas.style.cursor = i === game.lane ? 'grab' : i >= 0 ? 'pointer' : 'default'
    }
  }
  canvas.onpointerup = (e) => {
    if (e.pointerId !== livePointer) return
    livePointer = null
    canvas.style.cursor = 'default'
    view.selected = false
    const lane = view.pick(e.clientX, e.clientY, true)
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
      guide: structuredClone(view.guide.frame),
      audio: audio.getTelemetry(),
      impact: view.getImpactTelemetry(),
      flightCount: game.flights.length,
      kites: game.flights.reduce((n, f) => n + f.count, 0),
    }
  }
  attachDebugBridge({
    version,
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
      audio.sample()
      haptics.flushVictory()
      if (endDelay > 0 && (endDelay -= dt) <= 0) showOutcome()
    }
    requestAnimationFrame(frame)
  }
  load(game.level)
  requestAnimationFrame(frame)
}
void start()
