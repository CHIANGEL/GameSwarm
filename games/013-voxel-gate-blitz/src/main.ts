import './ui/styles.css';
import { SaveManager, type SaveDebug } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { MAX_CAMPAIGN_LEVELS, PLAYER_MAX_X, PLAYER_MIN_X, PLAYER_FIRE_Y } from './core/constants';
import { GameSimulation } from './core/simulation';
import type { CoreState, GameEvent } from './core/types';
import { createBossStructure, createWallStructure } from './core/voxelTemplates';
import { attachDebugBridge, buttonTargets } from './debug/debugBridge';
import { ThreeRenderer } from './render/threeRenderer';
import { Hud } from './ui/hud';
import { Onboarding } from './ui/onboarding';
import { createRulesModal } from './ui/rulesModal';
import { drawLevelSelect, drawScreen } from './ui/screens';

export interface Progress {
  currentLevel: number;
  highestUnlockedLevel: number;
  bestScore: number;
  endlessBest: number;
  starsCompact: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  tutorialCompleted: boolean;
}

function levelNumber(n: number): number {
  return Math.max(1, Math.min(MAX_CAMPAIGN_LEVELS, Math.trunc(n) || 1));
}

const save = new SaveManager<Progress>({
  gameId: '013-voxel-gate-blitz',
  schemaVersion: 1,
  defaults: {
    currentLevel: 1, highestUnlockedLevel: 1, bestScore: 0, endlessBest: 0,
    starsCompact: '0'.repeat(MAX_CAMPAIGN_LEVELS),
    soundEnabled: true, hapticsEnabled: true, tutorialCompleted: false,
  },
  legacyMigrate(readLocal) {
    const sound = readLocal('voxel-gate-blitz.sound');
    const haptics = readLocal('voxel-gate-blitz.haptics');
    if (sound === null && haptics === null) return null;
    return { soundEnabled: sound !== 'false', hapticsEnabled: haptics !== 'false' };
  },
  normalize(d) {
    d.currentLevel = levelNumber(d.currentLevel);
    d.highestUnlockedLevel = Math.max(d.currentLevel, levelNumber(d.highestUnlockedLevel));
    d.bestScore = Math.max(0, Math.trunc(d.bestScore));
    d.endlessBest = Math.max(0, Math.trunc(d.endlessBest));
    d.starsCompact = d.starsCompact.slice(0, MAX_CAMPAIGN_LEVELS).replace(/[^0-3]/g, '0')
      .padEnd(MAX_CAMPAIGN_LEVELS, '0');
    return d;
  },
});

function saveResult(s: Readonly<CoreState>): void {
  const progress = save.get();
  if (s.mode === 'endless') {
    if (s.score > progress.endlessBest) save.patch({ endlessBest: s.score });
    return;
  }
  if (s.status !== 'won') return;
  const i = s.level - 1;
  const stars = progress.starsCompact;
  const earned = Math.max(Number(stars[i]), s.stars);
  // Replaying the tutorial from Help shouldn't rewind a later campaign.
  const currentLevel = Math.max(progress.currentLevel, levelNumber(s.level + 1));
  save.patch({
    currentLevel,
    highestUnlockedLevel: Math.max(progress.highestUnlockedLevel, currentLevel),
    starsCompact: stars.slice(0, i) + earned + stars.slice(i + 1),
    bestScore: Math.max(progress.bestScore, s.score),
    tutorialCompleted: progress.tutorialCompleted || s.level === 1,
  });
}

async function boot(): Promise<void> {
  await save.init();
  const p = save.get();

  // A WebView with no font provider cannot resolve CSS font fallbacks by itself.
  // Register the bundled system subset only if the browser has no default glyphs.
  if (document.createElement('canvas').getContext('2d')?.measureText('PLAY').width === 0) {
    const source = getComputedStyle(document.documentElement).getPropertyValue('--fallback');
    const fallback = new FontFace('Blitz Fallback', source, { weight: '700 1000' });
    // SVG text must have a font on its first rulebook pre-paint in headless Chromium.
    document.fonts.add(await fallback.load());
  }

  const app = document.querySelector<HTMLElement>('#app')!;
  const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
  const screen = document.querySelector<HTMLElement>('#screen')!;
  const rules = document.querySelector<HTMLDialogElement>('#rules')!;
  let sim = new GameSimulation(p.currentLevel, true);
  const renderer = new ThreeRenderer(canvas);
  const gl = canvas.getContext('webgl2');
  const rendererInfo = gl?.getExtension('WEBGL_debug_renderer_info');
  const isSoftwareWebGL = gl ? /SwiftShader|llvmpipe|Software/i.test(
    gl.getParameter(rendererInfo?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
  ) : undefined;
  const audio = new ProceduralAudio();
  const haptics = new HapticsController();
  const hud = new Hud(document.getElementById('hud')!);
  const guideRoot = document.getElementById('guide')!;
  const guide = new Onboarding(guideRoot, renderer);
  const showRules = createRulesModal(rules, closeRules);

  // Stage the title shot with real models, separate from the untouched first run.
  function titlePreview(): CoreState {
    const s = new GameSimulation(5).getState();
    const row = s.gateRows[0];
    const barrel = s.barrels[0];
    return {
      ...s, playerX: -.92, weaponTier: 3, drones: 4,
      gateRows: [{ ...row, z: 6, splitX: .7, panels: [
        { ...row.panels[0], maxX: .7, value: 14 },
        { ...row.panels[1], minX: .7, value: -2 },
      ] }],
      barrels: [{ ...barrel, x: 2.4, z: 11 }],
      walls: [-2.65, 2.65].map(centerX => createWallStructure('preview' + centerX,
        { centerX, cols: 5, rows: 5, depth: 1, z: 16, voxelHp: 1 })),
      boss: createBossStructure('preview', { name: 'Soda-Bot', preset: 'mega_bot', z: 18, voxelHp: 1, advanceSpeed: 0 }),
    };
  }
  const preview = titlePreview();

  function applySettings(progress: Readonly<Progress>): void {
    audio.setUserMuted(!progress.soundEnabled);
    haptics.setEnabled(progress.hapticsEnabled);
    hud.settings(progress.soundEnabled, progress.hapticsEnabled);
  }
  applySettings(p);

  let choosing = false;
  let previousBest = p.bestScore;
  let finaleUntil = 0;
  let autoMuted = false;
  let firstRewardSec: number | null = null;
  let lastTime = performance.now();
  const held = new Set<string>();
  const span = PLAYER_MAX_X - PLAYER_MIN_X;
  let drag: {
    id: number; startClientX: number; startPlayerX: number; unitsPerPixel: number;
    lastX: number; moved: boolean; rail: boolean;
  } | null = null;
  let previousDirection = 0;
  let gestures = emptyGestures();

  function emptyGestures() {
    return { dragStarts: 0, dragMoves: 0, dragCancels: 0, edgeClamps: 0, directionReversals: 0 };
  }

  function recordSteering(rawX: number, dx: number): void {
    if (rawX < PLAYER_MIN_X || rawX > PLAYER_MAX_X) gestures.edgeClamps++;
    if (Math.abs(dx) < .04) return;
    const direction = Math.sign(dx);
    if (previousDirection * direction < 0) gestures.directionReversals++;
    previousDirection = direction;
  }

  function interruptDrag(): void {
    if (!drag) return;
    gestures.dragCancels++;
    drag = null;
  }

  function stopInput(): void {
    held.clear();
    interruptDrag();
  }

  function syncScreen(): void {
    const s = sim.getState();
    app.dataset.status = s.status;
    hud.setPlaying(s.status === 'playing');
    guideRoot.inert = s.status !== 'playing' || !guideRoot.classList.contains('active');
    if (choosing) drawLevelSelect(screen, save.get());
    else if (!finaleUntil) drawScreen(screen, s, previousBest);
    if (s.status !== 'playing') stopInput();
  }

  function openRules(): void {
    const s = sim.getState();
    if (s.rulesModalOpen) return;
    stopInput();
    sim.setRulesModalOpen(true);
    app.classList.add('frozen');
    showRules(s.status === 'title' ? 'PLAY' : s.status === 'won' || s.status === 'lost' ? 'BACK' : 'RESUME');
  }

  function closeRules(): void {
    sim.setRulesModalOpen(false);
    rules.close();
    rules.inert = true;
    app.classList.remove('frozen');
    lastTime = performance.now();
  }

  function start(setup: () => void): void {
    if (rules.open) closeRules();
    stopInput();
    choosing = false;
    finaleUntil = 0;
    setup();
    renderer.clearEffects();
    hud.reset();
    firstRewardSec = null;
    gestures = emptyGestures();
    previousDirection = 0;
    syncScreen();
    const s = sim.getState();
    if (s.status === 'playing') {
      hud.update(s, [], 0);
      guide.update(s);
    } else if (isSoftwareWebGL) paint(0, []);
    lastTime = performance.now();
  }

  function loadLevel(level: number, autoStart = true): void {
    const currentLevel = levelNumber(level);
    save.patch({ currentLevel, highestUnlockedLevel: Math.max(save.get().highestUnlockedLevel, currentLevel) });
    start(() => sim.loadLevel(currentLevel, autoStart));
  }
  function resetLevel(): void { start(() => sim.resetLevel()); }
  function startCampaign(level = save.get().currentLevel): void { loadLevel(level); }
  function startEndless(): void { start(() => sim.startEndless()); }
  function replayTutorial(): void { start(() => sim.replayOnboarding()); }

  function pause(paused: boolean): void {
    sim.setPaused(paused);
    syncScreen();
    lastTime = performance.now();
  }

  function levelPanel(open: boolean): void {
    choosing = open;
    syncScreen();
  }

  function playFromRules(): void {
    closeRules();
    if (sim.getState().status === 'title') startCampaign();
    else if (sim.getState().status === 'paused') {
      choosing = false;
      pause(false);
    }
  }

  function patchProgress(changes: Partial<Progress>): void {
    if (!save.patch(changes)) return;
    const progress = save.get();
    applySettings(progress);
    if (changes.currentLevel !== undefined &&
        (progress.currentLevel !== sim.getState().level || sim.getState().mode === 'endless')) {
      start(() => sim.loadLevel(progress.currentLevel, sim.getState().status === 'playing'));
    } else if (choosing && (changes.starsCompact !== undefined || changes.highestUnlockedLevel !== undefined)) {
      drawLevelSelect(screen, progress);
    }
  }

  const saveDebug: SaveDebug<Progress> = {
    get: () => save.get(),
    meta: () => save.meta(),
    jumpToLevel: level => loadLevel(level, sim.getState().status === 'playing'),
    patch: patchProgress,
    reset() {
      save.reset();
      applySettings(save.get());
      // A new simulation also clears the skip flag and best score carried by loadLevel.
      start(() => { sim = new GameSimulation(1, true); });
    },
    flush: () => save.flush(),
  };

  async function copyChallenge(): Promise<void> {
    const s = sim.getState();
    const button = screen.querySelector<HTMLButtonElement>('[data-ui-id=share-challenge]');
    if (!button || s.status !== 'won') return;
    const text = `⚡ Voxel Gate Blitz · LVL ${s.level} ${'★'.repeat(s.stars)} · ${s.score} PTS · ${s.maxCombo} COMBO — Beat my run!`;
    try {
      if (!navigator.clipboard?.writeText) return;
      await navigator.clipboard.writeText(text);
      button.textContent = 'COPIED!';
    } catch {
      // Some portal iframes deny clipboard access. Leave the challenge visible.
    }
  }

  const actions = {
    'share-challenge': copyChallenge,
    play: () => startCampaign(),
    endless: startEndless,
    next: () => loadLevel(sim.getState().level + 1),
    replay: resetLevel,
    reset: resetLevel,
    restart: resetLevel,
    retry: resetLevel,
    home: () => start(() => sim.loadLevel(save.get().currentLevel, false)),
    levels: () => levelPanel(true),
    back: () => levelPanel(false),
    pause: () => pause(true),
    resume: () => pause(false),
    help: openRules,
    'how-to-play': openRules,
    'close-rules': closeRules,
    'rules-play': playFromRules,
    'replay-tutorial': replayTutorial,
    skip: () => {
      sim.skipOnboarding();
      guide.update(sim.getState());
    },
    sound: () => patchProgress({ soundEnabled: audio.isUserMuted() }),
    haptics: () => patchProgress({ hapticsEnabled: !haptics.isEnabled() }),
  };

  function tap(): void {
    audio.playUiTap();
    haptics.trigger('tap');
  }

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button[data-ui-id]');
    if (!button || button.disabled) return;
    const id = button.dataset.uiId!;
    if (event.detail) button.blur();
    if (id.startsWith('level-')) loadLevel(Number(id.slice(6)));
    else if (id.startsWith('chapter-')) drawLevelSelect(screen, save.get(), Number(id.slice(8)));
    else if (Object.hasOwn(actions, id)) actions[id as keyof typeof actions]();
    else return;
    tap();
  });

  function playing(): boolean {
    const s = sim.getState();
    return s.status === 'playing' && !s.rulesModalOpen;
  }

  document.addEventListener('pointerdown', event => {
    audio.unlock();
    const target = event.target;
    if (event.button !== 0 || !(target instanceof Element) || target.closest('button')) return;
    // The dialog backdrop targets the dialog itself. Keep blocked track
    // attempts distinct from interactions with controls inside a menu.
    const rail = !!target.closest('.rail');
    if (!playing() || rules.open) {
      if (target === rules || target === screen || target === canvas || rail) gestures.dragCancels++;
      return;
    }
    if (!app.contains(target)) return;
    if (drag) {
      gestures.dragCancels++;
      return;
    }
    gestures.dragStarts++;
    const startPlayerX = sim.getState().playerX;
    const unitsPerPixel = span / (innerWidth * (innerWidth < innerHeight ? .48 : .52));
    drag = { id: event.pointerId, startClientX: event.clientX, startPlayerX,
      unitsPerPixel, lastX: startPlayerX, rail, moved: false };
    // The cue, HUD labels and badges can change underneath a held finger.
    if (event.isTrusted) canvas.setPointerCapture(event.pointerId);
  });

  document.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || !playing()) return;
    const delta = event.clientX - drag.startClientX;
    if (!drag.moved && Math.abs(delta) < 2) return;
    drag.moved = true;
    gestures.dragMoves++;
    const rawX = drag.startPlayerX + delta * drag.unitsPerPixel;
    recordSteering(rawX, rawX - drag.lastX);
    drag.lastX = rawX;
    sim.setTargetX(rawX);
  });

  // For a mouse click, interpolate the track edges at the depth of the pointer.
  // Touch always stays relative, so lifting and re-gripping cannot teleport aim.
  function clickAim(x: number, y: number, rail: boolean): void {
    if (rail) {
      const box = document.querySelector('.rail-groove')!.getBoundingClientRect();
      sim.setTargetX(PLAYER_MIN_X + span * (x - box.left) / box.width);
      return;
    }
    const z = sim.getState().playerZ;
    function edge(lane: number): number {
      const near = renderer.worldToScreen(lane, PLAYER_FIRE_Y, z, z);
      const far = renderer.worldToScreen(lane, PLAYER_FIRE_Y, z + 46, z);
      const depth = Math.max(0, Math.min(1, (near.y - y) / (near.y - far.y)));
      return near.x + depth * (far.x - near.x);
    }
    const left = edge(PLAYER_MIN_X);
    sim.setTargetX(PLAYER_MIN_X + span * (x - left) / (edge(PLAYER_MAX_X) - left));
  }

  document.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    if (!drag.moved && event.pointerType === 'mouse' && playing()) clickAim(event.clientX, event.clientY, drag.rail);
    drag = null;
  });
  function cancelDrag(event: PointerEvent): void {
    if (drag?.id === event.pointerId) interruptDrag();
  }
  document.addEventListener('pointercancel', cancelDrag);
  document.addEventListener('lostpointercapture', cancelDrag);
  canvas.addEventListener('contextmenu', event => event.preventDefault());

  const steering = ['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'];
  window.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    audio.unlock();
    if (steering.includes(event.code)) {
      if (playing()) {
        if (!event.repeat) held.add(event.code);
        event.preventDefault();
      }
      return;
    }
    if (event.repeat) {
      if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
      return;
    }
    const key = event.key.toLowerCase();
    const help = key === '?' || key === 'h' || (event.code === 'Slash' && event.shiftKey);
    if (key === 'escape' || key === 'p' || help) {
      if (rules.open) closeRules();
      else if (help) openRules();
      else if (choosing) levelPanel(false);
      else if (playing() || sim.getState().status === 'paused') pause(playing());
      else return;
    } else if (key === 'r' && !rules.open) {
      resetLevel();
    } else if (key === 'enter' || key === ' ') {
      if (event.target instanceof HTMLButtonElement) return; // Native keyboard activation.
      const primary = (rules.open ? rules : screen).querySelector<HTMLButtonElement>('.primary, .numbers .gold');
      if (!primary) return;
      event.preventDefault();
      primary.click();
      return;
    } else return;
    tap();
    event.preventDefault();
  });

  function background(muted: boolean): void {
    autoMuted = muted;
    audio.setAutoMuted(muted);
    haptics.setAutoSuppressed(muted);
    if (muted) stopInput();
    lastTime = performance.now();
  }
  function syncFocus(): void { background(document.hidden || !document.hasFocus()); }
  document.addEventListener('visibilitychange', syncFocus);
  window.addEventListener('blur', () => background(true));
  window.addEventListener('pagehide', () => background(true));
  window.addEventListener('focus', () => background(document.hidden));
  window.addEventListener('pageshow', syncFocus);
  syncFocus();

  const frameTimes: number[] = [];
  let frameCount = 0;
  attachDebugBridge({
    version: '1.0',
    save: saveDebug,
    getState: () => sim.getState(),
    getInteractiveTargets: () => rules.open ? buttonTargets(rules)
      : playing() ? renderer.getInteractiveTargets(sim.getState()) : buttonTargets(screen),
    loadLevel, resetLevel, startCampaign, startEndless,
    setPlayerX: x => sim.setPlayerXImmediate(x),
    setTargetX: x => sim.setTargetX(x),
    openRulesModal: openRules,
    closeRulesModal: closeRules,
    skipTutorial: actions.skip,
    replayTutorial,
    getAudioLog: () => audio.getAudioLog(),
    getHapticsLog: () => haptics.getLog(),
    getTelemetry: () => {
      const times = [...frameTimes].sort((a, b) => a - b);
      const p50FrameMs = times[Math.floor(times.length * .5)] ?? 0;
      const p95FrameMs = times[Math.floor(times.length * .95)] ?? 0;
      // Height tracks the drawing buffer scale even when the title stretches the canvas horizontally.
      const height = canvas.clientHeight;
      const pixelRatio = height ? Math.round(canvas.height / height * 100) / 100 : undefined;
      return {
        p50FrameMs, p95FrameMs, fpsEstimate: p50FrameMs ? 1000 / p50FrameMs : 0,
        frameCount, firstRewardSec, autoMuted,
        ...gestures, telemetryResetBoundary: 'level_start_or_reset',
        pixelRatio, isSoftwareWebGL,
        userMuted: audio.isUserMuted(), hapticsEnabled: haptics.isEnabled(),
        combatActionButtons: 0, autoFireEnabled: true,
        onboarding: guide.getTelemetry(sim.getState()),
        juice: renderer.getJuiceStats(),
        audioPool: audio.getPoolStats?.() ?? { activeVoices: 0, peakConcurrentVoices: 0, maxVoices: 16 },
      };
    },
  });

  function rewarded(event: GameEvent): boolean {
    return event.type === 'gate_tick' || event.type === 'barrel_destroyed' ||
      event.type === 'voxel_destroyed' || (event.type === 'gate_passed' && event.isPositive);
  }

  function paint(dt: number, events: GameEvent[]): void {
    const s = sim.getState();
    renderer.render(s.status === 'title' ? preview : s, dt);
    if (s.status === 'playing') {
      hud.update(s, events, dt);
      guide.update(s);
    }
  }

  function loop(now: number): void {
    requestAnimationFrame(loop);
    const s = sim.getState();
    // On software the initial, transition and resize paints suffice for menus.
    if (document.hidden || s.rulesModalOpen || s.status === 'paused' ||
        (isSoftwareWebGL && s.status !== 'playing' && !finaleUntil)) {
      lastTime = now;
      return;
    }
    // An input handler can reset the clock after this frame was scheduled.
    // Use actual time since that input without charging for paused time.
    if (now <= lastTime) now = performance.now();
    const ms = now - lastTime;
    lastTime = now;
    frameTimes[frameCount++ % 240] = ms;
    const dt = Math.min(ms / 1000, .05);
    // Keep animating the burst on software WebGL too. A restart or level
    // change clears the deadline so a late card cannot cover a new run.
    if (finaleUntil) {
      paint(dt, []);
      if (performance.now() >= finaleUntil) {
        finaleUntil = 0;
        syncScreen();
      }
      return;
    }
    const direction = Number(held.has('ArrowRight') || held.has('KeyD')) - Number(held.has('ArrowLeft') || held.has('KeyA'));
    if (direction) {
      const dx = direction * dt * 10;
      recordSteering(s.targetX + dx, dx);
      sim.nudgeTargetX(dx);
    }
    const events = sim.tick(dt);
    const current = sim.getState(); // Endless victory creates a new state during tick.
    if (current !== s) renderer.clearEffects();
    if (events.length) {
      // On wave clear, s still holds the finished wave's score while current is the next wave.
      if (s.status === 'won' && s.mode === 'campaign') {
        previousBest = save.get().bestScore;
        finaleUntil = performance.now() + 420;
      }
      if (s.status === 'won' || s.status === 'lost') saveResult(s);
      if (firstRewardSec === null && events.some(rewarded)) firstRewardSec = s.elapsedSec;
      renderer.handleEvents(events, current);
      audio.handleEvents(events, s.combo);
      haptics.handleEvents(events);
    }
    if (current.status !== app.dataset.status) syncScreen();
    paint(dt, events);
  }

  window.addEventListener('resize', () => {
    stopInput();
    renderer.resize();
    paint(0, []);
  });
  hud.update(sim.getState(), [], 0);
  guide.update(sim.getState());
  syncScreen();
  paint(0, []);
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

// Give the inline skyway a paint before the synchronous WebGL warmup.
if (document.hidden) void boot();
else requestAnimationFrame(() => setTimeout(boot, 0));
