import './style.css'
import titleFace from '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2?inline'
import bodyFace from '@fontsource/nunito/files/nunito-latin-800-normal.woff2?inline'
import { GameSimulation, MAX_STAGE, RING, weapons } from './core/simulation'
import { flightPlan } from './core/flights'
import { CanvasRenderer, prepare, type Stick, FINALE_SECONDS } from './render/canvasRenderer'
import { ProceduralAudio } from './audio/synth'
import { HapticsController } from './audio/haptics'
import { attachDebugBridge } from './debug/debugBridge'
import { cards, clock, cost, flight, guidePanel, icon, shop, stages, trophy } from './panels'
import { save as manager, saveBridge, readProfile, persistProfile, chainRecord } from './profile'

// Decode the bundled font bytes without relying on the host's font service.
function installFont(family: string, url: string, weight: string) {
  const bytes = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))
  const face = new FontFace(family, bytes.buffer, { weight })
  document.fonts.add(face)
  return face.load()
}
const fonts = Promise.all([
  installFont('Lilita One', titleFace, '400'),
  installFont('Nunito', bodyFace, '800'),
])

async function boot() {
  await manager.init()
  const el = (id: string) => document.getElementById(id)!
  const canvas = el('game-canvas') as HTMLCanvasElement
  const renderer = new CanvasRenderer(canvas)
  const audio = new ProceduralAudio(),
    haptics = new HapticsController()
  let save = readProfile()
  let s = new GameSimulation(manager.get().currentLevel, 18, save.talents)
  let chapter = s.theme
  let showTips = true
  let breaks = 0
  let previousRecord = chainRecord(s.stage)
  let chase = linkGoal()
  function linkGoal() {
    // The second flight challenges the best of the two warm-ups.
    return 1 + Math.max(1, previousRecord, s.stage === 2 ? chainRecord(1) : 0)
  }
  function persist() {
    persistProfile(save, s.stage, s.score, s.status === 'won' || s.status === 'lost' ? s.maxChain : 0)
  }
  let tutorial = save.tutorial || s.stage !== 1 ? -1 : 0
  let teaching = tutorial >= 0
  let tutorialEnd = 0
  let noticeEnd = -1
  let celebration = 0
  let ready = false
  let blurred = !document.hasFocus()
  let inactive = document.hidden || blurred
  let speed = 1
  let last = performance.now()
  let frameTimes: number[] = [],
    firstAction = -1,
    firstReward = -1,
    cancels = 0,
    misdrags = 0,
    peak = 0
  let pointer = -1,
    stick: Stick | undefined,
    keys = new Set<string>(),
    release = false
  let heldAt = 0,
    moved = false
  let lastBurst = 0
  let spotlightUntil = 0
  const controls = { x: 0, y: 0, hold: false, release: false }
  type Panel = 'help' | 'pause' | 'shop' | 'stages' | 'choice' | 'result' | ''
  let panel: Panel = '',
    returnTo: Panel = '',
    shopFrom: Panel = 'pause'
  let stale = true
  const overlay = el('overlay')
  const freeze = () => !!panel || inactive
  function resetControls() {
    if (pointer >= 0 && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
    pointer = -1
    stick = undefined
    keys.clear()
    release = false
  }
  function soundState() {
    audio.muted = save.muted
    audio.setBlocked(inactive || ['help', 'pause', 'shop', 'stages'].includes(panel))
    haptics.enabled = save.haptics
    haptics.setBlocked(inactive || ['help', 'pause', 'shop', 'stages'].includes(panel))
    el('audio').innerHTML = icon(save.muted ? 'mute' : 'audio')
    el('audio').setAttribute('aria-label', save.muted ? 'Unmute sound' : 'Mute sound')
  }
  function button(action: string, text: string, cls = 'blue') {
    return '<button class="' + cls + '" data-action="' + action + '">' + text + '</button>'
  }
  function open(next: Panel) {
    if (next === 'help' && panel !== 'help') returnTo = panel
    if ((next === 'shop' || next === 'stages') && (panel === 'pause' || panel === 'result'))
      shopFrom = panel
    panel = next
    last = performance.now()
    resetControls()
    soundState()
    overlay.hidden = !next
    el('pause').hidden = !!next
    el('audio').hidden = !!next
    el('help').style.visibility = next && next !== 'choice' ? 'hidden' : 'visible'
    el('help').style.position = next === 'choice' ? 'relative' : ''
    el('help').style.zIndex = next === 'choice' ? '4' : ''
    el('coach').hidden = !!next
    el('skip').hidden = !!next || guideStep() < 0
    el('notice').hidden = !!next
    el('gate').hidden = !!next || !s.gateEnd
    stale = true
    if (!next) {
      overlay.replaceChildren()
      return
    }
    let title = '',
      body = ''
    switch (next) {
      case 'help':
        title = 'How to play'
        body = guidePanel(s)
        break
      case 'pause':
        title = 'Flight paused'
        body = `<p>${flight(s.stage)} · ${s.score.toLocaleString('en-US')} points</p>
    <div class="menu">${button('help', 'How to play')}${button('haptic', 'Vibration ' + (save.haptics ? 'on' : 'off'))}</div>
    <div class="menu">${button('stages', 'Stages')}${button('shop', 'Talents · ' + save.gold)}</div>
    <div class="menu">${button('retry', 'Restart')}${button('resume', 'Resume', 'gold')}</div>`
        break
      case 'choice':
        title = 'Level ' + s.rank + ' · Pick a power!'
        body = cards(s)
        if (tutorial >= 0 && s.rank === 2) body = '<div class="first-pick">' + body + '</div>'
        break
      case 'shop':
        title = 'Talents · ' + save.gold
        body = shop(save) + button('resume', 'Back', 'gold full')
        break
      case 'stages':
        title = 'Choose a sky'
        body = stages(save, chapter)
        break
      case 'result': {
        const win = s.status === 'won',
          next = s.stage === MAX_STAGE ? 'Endless' : 'Next stage'
        title = win
          ? s.plan.crown
            ? 'Chapter clear!'
            : 'Sky cleared!'
          : s.endless
            ? 'Flight complete'
            : 'So close!'
        body = `${win || s.endless ? trophy(s, previousRecord) : `<p>${flight(s.stage)} · ${clock(s.time)}</p>`}
    <div class="score-line">${icon('star', '#ffe33b')} ${s.stars} · ${s.kills} pops · +${s.coins} coins</div>
    <p>${win ? icon('star', '#ffdc31').repeat(s.rating) + (s.rating === 1 ? ' · Chain dashes for two stars!' : s.rating === 2 ? ' · Evolve for three stars!' : ' · Perfect flight!') : s.tip}</p>
    <div class="menu">${button('stages', 'Stages')}${button('shop', 'Talents')}</div>
    <div class="menu">${button('retry', 'Retry', win ? 'blue' : 'gold')}${win ? button('next', next, 'gold') : ''}</div>`
        break
      }
    }
    overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="title" class="panel ${panel}">
 <h1 id="title" class="ink">${title}</h1>${next === 'choice' || next === 'result' ? '' : button('resume', '×', 'close')}
 ${body}</section>`
    overlay.querySelector('.close')?.setAttribute('aria-label', 'Close')
  }
  function close() {
    if (panel === 'help') open(returnTo)
    else if (panel === 'shop' || panel === 'stages') open(shopFrom)
    else if (panel === 'pause') open('')
  }
  function reset(n: number, replay = false, seed = Math.floor(Math.random() * 4294967295)) {
    s = new GameSimulation(n, seed, save.talents)
    previousRecord = chainRecord(s.stage)
    chase = linkGoal()
    tutorial = n === 1 && (replay || !save.tutorial) ? 0 : -1
    teaching = tutorial >= 0
    tutorialEnd = 0
    noticeEnd = -1
    celebration = 0
    firstAction = firstReward = -1
    lastBurst = 0
    spotlightUntil = 0
    breaks = 0
    showTips = true
    chapter = s.theme
    manager.patch({ currentLevel: s.stage })
    renderer.reset()
    lastVitals = lastSlots = ''
    open('')
    hud()
    if (ready) renderer.render(s, 0, guideStep(), undefined, celebration)
  }
  function graduate() {
    tutorial = -1
    if (s.stage === 1) {
      save.tutorial = true
      persist()
    }
  }
  function start() {
    if (s.status === 'ready') {
      firstAction = performance.now()
      s.start()
    }
    s.moves++
  }
  function announce(text: string, duration = 1.4) {
    el('notice').textContent = text
    noticeEnd = s.time + duration
  }
  function handleEvents() {
    for (const e of s.events) {
      renderer.event(e)
      audio.play(e.type, e.combo)
      switch (e.type) {
        case 'start':
          haptics.trigger('tap')
          break
        case 'shatter':
          haptics.trigger('shatter')
          break
        case 'impact':
          if (s.impacts - lastBurst >= 6) {
            lastBurst = s.impacts
            haptics.trigger('burst')
          }
          break
        case 'pop':
          if (e.kind === 'king') haptics.trigger('boss')
          if (firstReward < 0 && firstAction >= 0) firstReward = (performance.now() - firstAction) / 1000
          if (
            e.kind !== 'king' &&
            e.variant !== 4 &&
            e.combo > 0 &&
            (e.combo === 1 || e.combo % 9 === 0)
          )
            haptics.trigger(e.combo > 1 ? 'combo' : 'hit')
          break
        case 'hook':
          haptics.trigger('charge')
          if (tutorial >= 0 && tutorial <= 1) tutorial = 2
          else if (tutorial < 0) announce('Release to launch!', 1.5)
          break
        case 'dash':
          haptics.trigger('combo')
          if (tutorial === 2) {
            tutorial = 3
            tutorialEnd = s.time + 3.3
          }
          if (s.chain === chase && chase > 2) announce(chase + ' LINKS · TARGET HIT!', 1.4)
          else announce(s.chain > 1 ? s.chain + ' LINKS · ×3 POWER' : '×2 POWER!', 1.06)
          break
        case 'hit':
          haptics.trigger('fail')
          break
        case 'cache':
          announce(e.value ? 'Star rush!  +1 HP' : 'Star rush!')
          break
        case 'rank':
          haptics.trigger('win')
          break
        case 'pick':
        case 'evolve':
          haptics.trigger(e.type === 'pick' ? 'tap' : 'win')
          announce(weapons[e.value][e.type === 'evolve' ? 1 : 0] + '!')
          break
        case 'boss':
          announce(s.bossName + '!', 1.95)
          haptics.trigger('charge')
          break
        case 'lost':
        case 'won':
          if (e.type === 'lost') haptics.trigger('fail')
          save.gold += s.coins
          if (e.type === 'won') {
            celebration = FINALE_SECONDS
            noticeEnd = -1
            resetControls()
            if (!save.medals.includes(s.stage)) save.medals.push(s.stage)
            save.ratings[s.stage] = Math.max(s.rating, save.ratings[s.stage])
          }
          if (s.endless) save.high = [...save.high, s.stars].sort((a, b) => b - a).slice(0, 3)
          persist()
          break
      }
    }
    if (s.breaks > breaks) {
      breaks = s.breaks
      announce('SHIELD BREAK!', 1.15)
    }
    s.events.length = 0
    if (s.status === 'choice') open('choice')
    if (s.status === 'lost') open('result')
  }
  function choose(i: number) {
    if (panel !== 'choice' || s.status !== 'choice') return
    open('')
    s.choose(i)
    if (tutorial === 3) {
      tutorial = 4
      tutorialEnd = s.time + 1.85
    }
    handleEvents()
    hud()
  }
  function dispatch(action: string, index: number) {
    if (inactive || (celebration > 0 && action === 'pause')) return
    if (action === 'choose') {
      choose(index)
      return
    }
    if (action === 'resume') {
      close()
      return
    }
    if (action === 'replay') {
      reset(1, true, 18)
      return
    }
    if (action === 'next') {
      reset((s.stage + 1) % (MAX_STAGE + 1))
      return
    }
    if (action === 'retry') {
      reset(s.stage)
      start()
      return
    }
    if (action === 'chapter') {
      chapter = index
      open('stages')
      return
    }
    if (action === 'level') {
      reset(index)
      return
    }
    if (action === 'buy') {
      const n = save.talents[index],
        price = cost(n)
      if (n < 3 && save.gold >= price) {
        save.gold -= price
        save.talents[index]++
        persist()
        open('shop')
      }
      return
    }
    if (action === 'haptic') {
      save.haptics = !save.haptics
      persist()
      open('pause')
      return
    }
    if (action === 'stages' || action === 'shop' || action === 'help' || action === 'pause') {
      open(action)
      return
    }
    if (action === 'audio') {
      save.muted = !save.muted
      soundState()
      persist()
      audio.unlock()
      audio.play('tap')
      return
    }
    if (action === 'skip') {
      showTips = false
      graduate()
      if (s.status === 'ready') start()
      haptics.trigger('tap')
      audio.play('tap')
      hud()
    }
  }
  // A choice/result can appear mid-drag. Only taps that started on that
  // same button can activate it. Preserve keyboard and accessibility clicks.
  let pressed: HTMLButtonElement | null = null
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isPrimary) pressed = (e.target as Element).closest('button')
      audio.unlock()
    },
    true,
  )
  document.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest('button')
    if (!btn || btn.disabled || (e.detail && btn !== pressed)) return
    btn.blur()
    dispatch(btn.dataset.action || btn.id, Number(btn.dataset.index))
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (freeze() || celebration > 0 || !ready || pointer !== -1 || e.button !== 0) return
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
    moved = false
    heldAt = performance.now()
    start()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (pointer !== e.pointerId || !stick) return
    const x = e.clientX - stick.x,
      y = e.clientY - stick.y,
      r = Math.hypot(x, y)
    if (r >= 5) moved = true
    // Follow an overextended thumb so a short reversal also works at a screen edge.
    if (r > 86) {
      stick.x = e.clientX - (x * 86) / r
      stick.y = e.clientY - (y * 86) / r
    }
    const k = 42 / Math.max(42, r)
    stick.dx = x * k
    stick.dy = y * k
  })
  function endPointer(e: PointerEvent) {
    if (pointer !== e.pointerId) return
    if (e.type !== 'pointerup') cancels++
    if (!moved && performance.now() - heldAt < 130 && !s.hook) misdrags++
    pointer = -1
    stick = undefined
    release = true
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(event, endPointer)
  const arrows = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft']
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || inactive || !ready || (celebration > 0 && !panel)) return
    audio.unlock()
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) {
        if (panel) close()
        else open('pause')
      }
      return
    }
    if (e.key === '?' && !e.repeat) {
      if (panel === 'help') close()
      else open('help')
      return
    }
    if (panel === 'choice' && /^[123]$/.test(e.key) && !e.repeat) {
      choose(Number(e.key) - 1)
      return
    }
    if (freeze() || e.repeat) return
    if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
      release = true
      e.preventDefault()
    }
    if (arrows.includes(e.code)) {
      e.preventDefault()
      keys.add(e.code)
      start()
    }
  })
  window.addEventListener('keyup', (e) => {
    if (keys.delete(e.code) && !keys.size) release = true
  })
  function suspend(v: boolean) {
    inactive = v || document.hidden
    if (inactive) resetControls()
    last = performance.now()
    soundState()
  }
  window.addEventListener('blur', () => {
    blurred = true
    suspend(true)
  })
  window.addEventListener('focus', () => {
    blurred = false
    suspend(false)
  })
  window.addEventListener('pagehide', () => suspend(true))
  window.addEventListener('pageshow', () => suspend(!document.hasFocus()))
  document.addEventListener('visibilitychange', () =>
    suspend(blurred || document.hidden || !document.hasFocus()),
  )
  window.addEventListener('resize', () => {
    renderer.resize()
    stale = true
  })

  let lastVitals = '',
    lastSlots = ''
  // All cue durations are simulation seconds. Opening the rule book freezes
  // both the target and the animation phase, including timed introductions.
  const lessons = [
    ['Drag to the gold ring', 'Blades fire automatically'],
    ['Keep dragging to latch', 'Follow the glowing ring'],
    ['Lift to launch!', 'Fly along the arrow'],
    ['Sweep up stars', 'Fill the bar for upgrades'],
    ['Beat the King!', 'Survive to ' + clock(flightPlan(1).bossAt)],
    ['Dodge the volley', 'Dash through the King'],
    ['Leave the red zone!', 'Drag away from lightning'],
    ['Sidestep charging bees', 'Move when they flash'],
    ['Dodge the queen', 'Slide past her charge'],
    ['Dodge the ice fan', 'Slide between shots'],
    ['Armored elite!', 'Dash or evolve to break armor'],
  ]
  const intros: Record<number, string[]> = {
    2: ['Link two dashes', 'Launch again within 4 seconds'],
    3: ['Dash to break shields', 'Drag into gold, then lift'],
    4: ['HARD · Link two dashes', 'Break the shield ring'],
    5: ['Double bounty!', 'Dash through the swarm'],
    6: ['Dodge the queen', 'Launch when she flashes'],
    10: ['Sun King · Three phases', 'Dash through the volleys'],
    11: ['Dodge the fireballs', 'Use gold rings to escape'],
    16: ['Watch for crossfire', 'Launch between the wings'],
    21: ['Link to crack shields', 'Dash twice within 4 seconds'],
    26: ['Crack armor', 'Dash or evolve a weapon'],
    31: ['Dodge lightning bolts', 'Keep linking gold rings'],
    40: ['Storm King · Final flight', 'Chain dashes for triple damage'],
    0: ['Endless · Collect stars', 'New sky every minute'],
  }
  const shieldTips = [
    ['Dash to break shields', 'Drag into gold, then lift'],
    ['Link two dashes', 'Launch twice within 4 seconds'],
  ]
  // Aim the second cue at the actual first visible threat. Ignore offscreen
  // spawns and never cover a timed shield break or an active swing.
  const reveal: Record<number, number> = { 3: 7, 6: 8, 16: 9, 26: 10 }
  function revealThreat() {
    const cue = reveal[s.stage]
    if (!cue || spotlightUntil || !showTips || s.hook || s.gateEnd || s.storm) return
    for (const m of s.mobs) {
      if (!(cue === 7 ? m.kind === 'bee' : m.kind === 'elite' && m.variant === cue - 7)) continue
      const p = renderer.screen(s, m)
      if (p.x < 40 || p.y < 145 || p.x > renderer.w - 40 || p.y > renderer.h - 80) continue
      renderer.guidance.threatId = m.id
      spotlightUntil = s.time + 1.45
      return
    }
  }
  function gateHelp() {
    return (s.stage === 3 || s.stage === 4 || s.stage === 21) && s.gateEnd > 0 && s.time < 5.85
  }
  function guideStep() {
    if (!showTips || celebration > 0) return -1
    if (s.stage === 1 && !teaching) return -1
    if (s.stage === 1 && tutorial >= 0 && s.hook) return 2
    if (s.stage === 1 && s.storm && s.time < 17.5) return 6
    if ((s.stage === 1 || s.plan.crown) && s.boss && s.bossAge < 1.65) return 5
    if (s.stage === 1 && tutorial >= 0) {
      // After the first sweep let players find more stars without covering the sky.
      return tutorial === 3 && (s.surgeAge < 2.15 || s.time >= tutorialEnd) ? -1 : tutorial
    }
    if (
      s.time < spotlightUntil &&
      !s.gateEnd &&
      !s.hook &&
      !s.storm &&
      s.mobs.some((m) => m.id === renderer.guidance.threatId)
    )
      return reveal[s.stage]
    if ((intros[s.stage] && s.time < 1.8 && s.slings === 0) || gateHelp()) return s.hook ? 2 : 1
    return -1
  }
  function hud() {
    const life = s.hp + '-' + s.maxHp
    if (life !== lastVitals) {
      lastVitals = life
      el('hearts').innerHTML = Array.from({ length: s.maxHp }, (_, i) =>
        i < s.hp ? icon('heart', '#ff5179') : icon('heart', '#163760').replace('ico', 'ico dim'),
      ).join('')
      el('hearts').setAttribute('aria-label', s.hp + ' of ' + s.maxHp + ' hearts')
    }
    const slots = s.weapons.join('-')
    if (slots !== lastSlots) {
      lastSlots = slots
      const ids = [0, 1, 2, 3, 4, 5].filter((i) => s.weapons[i] > 0)
      ids.push(7, 8)
      el('loadout').innerHTML = ids
        .slice(0, 3)
        .map((id) => {
          const n = s.weapons[id],
            superPower = id < 6 && n === 4
          return (
            '<span class="' +
            (superPower ? 'evolved' : '') +
            '" title="' +
            weapons[id][superPower ? 1 : 0] +
            '">' +
            icon(id) +
            (n ? '<b class="ink">' + n + '</b>' : '') +
            '</span>'
          )
        })
        .join('')
    }
    const update = (id: string, text: string) => {
      if (el(id).textContent !== text) el(id).textContent = text
    }
    if (el('loot').textContent !== String(s.stars))
      el('loot').innerHTML = icon('star', '#ffdf31') + s.stars
    update('timer', clock(s.time))
    update('rank', 'LV ' + s.rank)
    update(
      'flight',
      s.endless
        ? 'ENDLESS'
        : 'STAGE ' +
            s.stage +
            (s.plan.hard ? '  HARD' : s.plan.crown ? '  BOSS' : s.plan.reward ? '  BONUS' : ''),
    )
    el('flight').className = s.plan.hard ? 'hard' : s.plan.reward ? 'bonus' : ''
    const windowLeft = s.time - s.lastDash
    el('link').hidden = windowLeft >= 4
    if (windowLeft < 4) {
      const progress = chase > 2 && s.maxChain < chase ? s.chain + '/' + chase : String(s.chain)
      update(
        'link',
        progress + (progress === '1' ? ' LINK · ' : ' LINKS · ') + (4 - windowLeft).toFixed(1) + 's',
      )
    }
    const progress = Math.min(1, s.xp / s.goal)
    el('xp').style.transform = 'scaleX(' + progress + ')'
    el('spark').style.left = progress * 99 + '%'
    el('boss').hidden = !s.boss
    if (s.boss)
      (el('boss').firstElementChild as HTMLElement).style.transform =
        'scaleX(' + s.boss.hp / s.boss.max + ')'
    if (s.boss)
      update('boss-name', s.bossName.toUpperCase() + (s.plan.warmup ? '' : ' · ' + s.phase + '/3'))
    el('notice').hidden = !!panel || noticeEnd < s.time || !!s.gateEnd
    el('gate').hidden = !!panel || !s.gateEnd
    if (s.gateEnd) {
      const verb = !s.chainGate ? 'Dash' : windowLeft < 4 ? 'Dash again' : 'Dash twice'
      update('gate', verb + ' to break!  ' + (s.gateEnd - s.time).toFixed(1) + 's')
    }
    const idle = s.status === 'ready'
    const cue = guideStep()
    const coaching = cue >= 0
    el('coach').hidden = !!panel || (!coaching && !idle)
    el('skip').hidden = !!panel || celebration > 0 || (!coaching && tutorial < 0)
    el('loadout').hidden = coaching || tutorial >= 0
    if (coaching || (s.surgeAge < 2.15 && s.slings === 1 && !s.hook)) el('notice').hidden = true
    if (el('coach').hidden) return
    if (coaching) {
      const lines =
        cue === 1 && tutorial < 0
          ? gateHelp()
            ? shieldTips[+s.chainGate]
            : s.stage === 2 && chase > 2
              ? ['Chase ' + chase + ' links!', 'Launch again within 4 seconds']
              : intros[s.stage]
          : lessons[cue]
      update('hint', lines[0])
      update('goal', lines[1])
    } else {
      update(
        'hint',
        s.plan.hard
          ? 'HARD · Chain two dashes'
          : s.plan.crown
            ? 'Boss · Double bounty'
            : s.plan.reward
              ? 'Bonus · Double bounty'
              : 'Drag to glide',
      )
      update(
        'goal',
        s.endless
          ? 'Endless · Chase your best star run'
          : flight(s.stage) + ' · Boss ' + clock(s.plan.bossAt),
      )
    }
  }
  function step(dt: number) {
    const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    controls.x = stick ? stick.dx / 40 : down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    controls.y = stick ? stick.dy / 40 : down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp')
    controls.hold = !!stick || keys.size > 0
    controls.release = release
    if (tutorial === 0 && Math.hypot(controls.x, controls.y) > 0.1) tutorial = 1
    const before = s.ticks
    s.tick(dt, controls)
    if (s.ticks !== before) release = false
    if (tutorial === 4 && s.time >= tutorialEnd) graduate()
    if (tutorial === 3 && s.rank > 1 && s.status !== 'choice') {
      tutorial = 4
      tutorialEnd = s.time + 1.85
    }
    revealThreat()
    peak = Math.max(peak, s.mobs.length)
    handleEvents()
  }
  function loop(now: number) {
    const ms = Math.max(0, now - last)
    last = now
    const dt = Math.min(ms / 1000, 0.05)
    if (!freeze()) {
      if (ms > 0 && s.status === 'playing') {
        frameTimes.push(ms)
        if (frameTimes.length > 900) frameTimes.shift()
      }
      if (celebration > 0) {
        celebration = Math.max(0, celebration - dt)
        if (!celebration) open('result')
      } else for (let i = 0; i < speed && !freeze() && !celebration; i++) step(dt)
      hud()
      renderer.render(s, dt, guideStep(), stick, celebration)
      stale = false
    } else if (stale) {
      renderer.render(s, 0, guideStep(), undefined, celebration)
      stale = false
    }
    requestAnimationFrame(loop)
  }

  function targets() {
    const items = Array.from(document.querySelectorAll('button')).flatMap((btn) => {
      if (
        btn.disabled ||
        !btn.offsetWidth ||
        getComputedStyle(btn).visibility === 'hidden' ||
        (panel && !overlay.contains(btn) && btn.id !== 'help')
      )
        return []
      const r = btn.getBoundingClientRect()
      return [
        {
          id: btn.id || btn.dataset.action + (btn.dataset.index || ''),
          label: btn.getAttribute('aria-label') || btn.textContent || '',
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
          radius: r.height / 2,
        },
      ]
    })
    if (!panel)
      items.unshift({
        id: 'glide',
        label: 'Drag toward anchor',
        ...renderer.screen(s, renderer.nearest(s)),
        radius: RING * renderer.scale,
      })
    return items
  }
  attachDebugBridge({
    version: '3.1',
    save: saveBridge((restart) => {
      save = readProfile()
      if (restart) reset(manager.get().currentLevel)
      else {
        if (s.status === 'ready') {
          previousRecord = chainRecord(s.stage)
          chase = linkGoal()
        }
        soundState()
        if (panel === 'pause' || panel === 'shop' || panel === 'stages') open(panel)
        hud()
      }
    }),
    getInteractiveTargets: targets,
    loadLevel: (n, seed) => reset(n, false, seed),
    resetLevel: () => reset(s.stage),
    setTimeScale: (n) => {
      speed = Number.isFinite(n) ? Math.min(24, Math.max(1, Math.round(n))) : 1
    },
    getState: () => ({
      level: s.stage,
      maxLevels: MAX_STAGE,
      plan: { ...s.plan },
      theme: s.theme,
      gateRemaining: Math.max(0, s.gateEnd - s.time),
      chainGate: s.chainGate,
      shieldsBroken: s.breaks,
      bestChain: s.maxChain,
      priorBest: previousRecord,
      linkTarget: chase,
      surge: s.surgeAge < 2.15 ? { age: s.surgeAge, kills: s.surgePops, stars: s.surgeStars } : null,
      tip: s.tip,
      rating: s.rating,
      rank: s.rank,
      status: s.status,
      paused: freeze(),
      panel,
      elapsedSec: s.time,
      ticks: s.ticks,
      score: s.score,
      moves: s.moves,
      combo: s.combo,
      kills: s.kills,
      stars: s.stars,
      xp: s.xp,
      xpGoal: s.goal,
      hp: s.hp,
      maxHp: s.maxHp,
      player: { x: s.x, y: s.y, vx: s.vx, vy: s.vy, screenX: renderer.cx, screenY: renderer.cy },
      scale: renderer.scale,
      anchors: s.anchors.map((a) => ({ ...a, screen: renderer.screen(s, a), radius: RING })),
      nearestAnchor: renderer.nearest(s),
      hooked: !!s.hook,
      held: s.held,
      dash: s.dash,
      slings: s.slings,
      chain: s.chain,
      invulnerable: s.invincible > 0,
      weapons: s.weapons.slice(),
      choices: s.choices.slice(),
      enemies: s.mobs.length,
      bullets: s.bullets.length,
      storm: s.storm,
      boss: s.boss && {
        x: s.boss.x,
        y: s.boss.y,
        hp: s.boss.hp,
        max: s.boss.max,
        phase: s.phase,
        name: s.bossName,
      },
      tutorialStep: tutorial,
      guide: showTips ? renderer.guidance.metrics() : null,
      shots: s.shots,
      impacts: s.impacts,
      shotsPerSecond: 60 / s.fireInterval,
      muted: audio.silent,
      haptics: save.haptics,
      firstUpgradeSec: s.firstRank,
      firstEvolutionSec: s.firstEvo,
      speed,
      save: structuredClone(save),
    }),
    getAudioLog: () => audio.getLog(),
    getHapticsLog: () => haptics.getLog(),
    getTelemetry: () => {
      const samples = frameTimes.slice().sort((a, b) => a - b)
      const percentile = (p: number) => Number((samples[Math.floor(samples.length * p)] || 0).toFixed(2))
      return {
        p50FrameMs: percentile(0.5),
        p95FrameMs: percentile(0.95),
        samples: samples.length,
        dragCancels: cancels,
        misdrags,
        firstRewardSec: firstReward,
        firstKillGameSec: s.firstKill,
        peakEnemies: peak,
        muted: audio.silent,
        audioState: audio.state,
        audio: audio.metrics(),
        impact: renderer.impactMetrics(),
        guide: showTips ? renderer.guidance.metrics() : null,
        inactive,
        storage: manager.meta().adapter !== 'memory',
      }
    },
  })
  el('pause').innerHTML = icon('pause')
  soundState()
  hud()
  await Promise.all([fonts, prepare()])
  ready = true
  last = performance.now()
  requestAnimationFrame(loop)
}
void boot()
