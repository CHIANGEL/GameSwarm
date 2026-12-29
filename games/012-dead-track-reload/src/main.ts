import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { TOTAL_LEVELS } from './core/levels';
import { DeadTrackSimulation } from './core/simulation';
import type { FireResult, LaneIndex, SimEventType } from './core/types';
import { attachDebugBridge, FrameStats } from './debug/debugBridge';
import { ThreeGameRenderer } from './render/threeRenderer';
import { GameHud } from './ui/hud';

const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  endlessBestScore: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  crateHintSeen: false,
  levelStars: '0'.repeat(TOTAL_LEVELS),
};
export type Progress = typeof defaults;

function levelNumber(n: number) {
  return Math.max(1, Math.min(TOTAL_LEVELS, Math.trunc(n) || 1));
}

function nextUnlocked(stars: string) {
  return levelNumber(stars.replace(/0+$/, '').length + 1);
}

const save = new SaveManager<Progress>({
  gameId: '012-dead-track-reload',
  schemaVersion: 1,
  defaults,
  legacyMigrate(readLocal) {
    let found = false;
    function read(key: string) {
      const raw = readLocal('dead-track.' + key);
      if (raw !== null) found = true;
      return raw;
    }
    const best = Number(read('best'));
    const levelStars = Array.from({ length: TOTAL_LEVELS }, (_, i) => {
      const n = Number(read('stars.' + (i + 1)));
      return Number.isSafeInteger(n) ? Math.min(3, Math.max(0, n)) : 0;
    }).join('');
    const currentLevel = nextUnlocked(levelStars);
    const soundEnabled = read('muted') !== '1';
    const hapticsEnabled = read('haptics') !== '0';
    const tutorialCompleted = read('guided') === '1';
    return found ? {
      bestScore: Number.isSafeInteger(best) ? best : 0,
      levelStars, currentLevel, highestUnlockedLevel: currentLevel,
      soundEnabled, hapticsEnabled, tutorialCompleted,
    } : null;
  },
  normalize(data) {
    data.levelStars = data.levelStars.slice(0, TOTAL_LEVELS).replace(/[^0-3]/g, '0').padEnd(TOTAL_LEVELS, '0');
    data.currentLevel = levelNumber(data.currentLevel);
    data.highestUnlockedLevel = Math.max(data.currentLevel, levelNumber(data.highestUnlockedLevel),
      nextUnlocked(data.levelStars));
    data.bestScore = Math.max(0, Math.trunc(data.bestScore));
    data.endlessBestScore = Math.max(0, Math.trunc(data.endlessBestScore));
    return data;
  },
});

function campaign(p: Readonly<Progress>, play: boolean) {
  const sim = new DeadTrackSimulation(p.currentLevel, p.bestScore);
  if (play) sim.startCampaign(p.currentLevel);
  if (p.currentLevel === 1 && p.tutorialCompleted) sim.skipTutorial();
  return sim;
}

function endless(p: Readonly<Progress>) {
  const sim = new DeadTrackSimulation(1, p.endlessBestScore);
  sim.startEndless();
  return sim;
}

async function boot(): Promise<void> {
  await save.init();
  const p = save.get();
  const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
  const root = document.getElementById('hud')!;
  const audio = new ProceduralAudio();
  const haptics = new HapticsController();
  let sim = campaign(p, false);
  const renderer = new ThreeGameRenderer(canvas);
  const hud = new GameHud(root, () => save.patch({ crateHintSeen: true }));
  const intro = renderer.isSoftwareGL
    ? campaign({ ...p, currentLevel: 1, tutorialCompleted: false }, true).getState()
    : null;
  const frames = new FrameStats();
  const inputs = { swipeCount: 0, dragSteerCount: 0, tapLaneCount: 0, misTapCount: 0 };
  const rewards = new Set<SimEventType>([
    'kill_zombie', 'kill_brute', 'kill_boss', 'crystal_ricochet', 'crate_break', 'gate_claim_blue', 'gate_flip', 'weapon_evolve',
  ]);

  let state = sim.getState();
  let firstRewardSec: number | null = null;
  let userMuted = !p.soundEnabled;
  const hasFocus = () => typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  let windowFocused = hasFocus();
  let pageHidden = document.hidden;
  const isBackgrounded = (): boolean => pageHidden || !windowFocused;
  let systemPaused = false;
  let manualPaused = false;
  let rulesModalOpen = false;
  let keyboardNavigation = false;
  let armedPointerId: number | null = null;
  let spaceArmed = false;
  const laneStep = 30; // CSS pixels per lane, independent of device pixel ratio.
  let gesture: { id: number; x: number; y: number; start: number; dragging: boolean; moved: boolean } | null = null;
  let lastTime = performance.now();
  let lastFrame = 0;
  let needsRender = true;

  function applyProgress(progress: Readonly<Progress>) {
    userMuted = !progress.soundEnabled;
    audio.setUserMuted(userMuted);
    haptics.setEnabled(progress.hapticsEnabled);
    hud.setPreferences(userMuted, progress.hapticsEnabled);
    hud.setProgress(progress);
  }
  applyProgress(p);

  function clearGesture() {
    const id = gesture?.id;
    gesture = null;
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  // Drain each event once, including steering changes between rendered frames.
  function sync(dt?: number) {
    const previous = state;
    state = sim.getState();
    const events = sim.drainEvents();
    if (events.length && !isBackgrounded()) {
      audio.playEvents(events);
      haptics.playEvents(events);
    }
    for (const event of events) {
      if (firstRewardSec === null && rewards.has(event.type)) firstRewardSec = event.time;
      if (event.type === 'level_won') {
        const stars = [...save.get().levelStars];
        const index = state.level - 1;
        stars[index] = String(Math.max(Number(stars[index]), state.starsEarned));
        // The result stays on the cleared track. A reload continues at the next one.
        save.patch({ levelStars: stars.join(''), currentLevel: levelNumber(state.level + 1) });
        hud.setProgress(save.get());
      }
      if (event.type === 'tutorial_advance' && state.level === 1 && state.tutorial.completed) {
        save.patch({ tutorialCompleted: true });
      }
    }
    // The simulation records a best on results and at endless wave boundaries.
    if (state.mode === previous.mode && state.bestScore > previous.bestScore) {
      const field = state.mode === 'endless' ? 'endlessBestScore' : 'bestScore';
      if (state.bestScore > save.get()[field]) save.patch({ [field]: state.bestScore });
    }
    if (state.phase !== 'playing') clearGesture();
    renderer.handleEvents(events, state);
    if (dt !== undefined) renderer.render(state, dt);
    hud.update(state, renderer);
  }

  function start(run: () => void) {
    if (isBackgrounded()) return;
    clearGesture();
    systemPaused = manualPaused = rulesModalOpen = false;
    hud.beginRun();
    firstRewardSec = null;
    run();
    lastTime = performance.now();
    sync();
  }
  function selectLevel(level: number, replayTutorial = false) {
    const currentLevel = levelNumber(level);
    save.patch({
      currentLevel,
      highestUnlockedLevel: Math.max(save.get().highestUnlockedLevel, currentLevel),
      ...(replayTutorial && { tutorialCompleted: false }),
    });
    const progress = save.get();
    hud.setProgress(progress);
    return progress;
  }
  function loadLevel(level: number) {
    start(() => { sim = campaign(selectLevel(level), true); });
  }
  function loadEndless() {
    start(() => { sim = endless(save.get()); });
  }
  function resetLevel() {
    if (state.mode === 'endless') loadEndless();
    else loadLevel(state.level);
  }
  function replayTutorial() {
    start(() => { sim = campaign(selectLevel(1, true), true); });
  }
  function skipTutorial() {
    if (isBackgrounded() || state.mode !== 'campaign' || state.phase !== 'playing') return;
    sim.skipTutorial();
    if (state.level === 1) save.patch({ tutorialCompleted: true });
    sync();
  }

  // Save operations must also work in an unfocused sandbox. They can replace a
  // track, but cannot release a pause or start play behind a modal.
  function restoreProgress(progress: Readonly<Progress>, mode: 'campaign' | 'endless' | 'reset' = 'campaign') {
    clearGesture();
    const play = mode !== 'reset' && state.phase !== 'title';
    sim = mode === 'endless' ? endless(progress) : campaign(progress, play);
    if (mode === 'reset') {
      systemPaused = manualPaused = rulesModalOpen = false;
      hud.beginRun();
    } else {
      hud.resetTrack();
      if (play) {
        hud.levelsOpen = false;
        if (isBackgrounded()) systemPaused = true;
      }
    }
    sim.setPaused(systemPaused || manualPaused || rulesModalOpen);
    firstRewardSec = null;
    needsRender = true;
    lastTime = performance.now();
    sync();
  }
  function patchProgress(changes: Partial<Progress>) {
    const before = save.get();
    if (!save.patch(changes)) return;
    const progress = save.get();
    applyProgress(progress);
    if (progress.currentLevel !== before.currentLevel ||
        (state.mode === 'campaign' && (progress.bestScore !== before.bestScore ||
          (!progress.tutorialCompleted && before.tutorialCompleted && state.level === 1)))) {
      restoreProgress(progress);
    } else if (state.mode === 'endless' && progress.endlessBestScore !== before.endlessBestScore) {
      restoreProgress(progress, 'endless');
    } else {
      if (state.level === 1 && progress.tutorialCompleted && !before.tutorialCompleted) sim.skipTutorial();
      sync();
    }
  }
  // Closing the rule book only releases its own pause. A system pause stays
  // latched until the player explicitly resumes in a visible, focused window.
  function applyPause() {
    sim.setPaused(systemPaused || manualPaused || rulesModalOpen);
    lastTime = performance.now();
    sync();
  }
  function setPaused(paused: boolean) {
    if (isBackgrounded() || rulesModalOpen || (state.phase !== 'playing' && state.phase !== 'paused')) return;
    manualPaused = paused;
    if (!paused) systemPaused = false;
    applyPause();
  }
  function openRulesModal() {
    if (isBackgrounded() || rulesModalOpen) return;
    rulesModalOpen = true;
    hud.setRules(true);
    applyPause();
    if (intro) hud.prepareGuide(intro, renderer);
  }
  function closeRulesModal() {
    if (isBackgrounded() || !rulesModalOpen) return;
    rulesModalOpen = false;
    hud.setRules(false);
    applyPause();
  }
  function togglePause() {
    if (rulesModalOpen) closeRulesModal();
    else if (state.phase === 'playing' || state.phase === 'paused') setPaused(state.phase === 'playing');
    else {
      hud.levelsOpen = !hud.levelsOpen;
      hud.update(state, renderer);
    }
  }
  function setLane(lane: LaneIndex) {
    if (isBackgrounded() || state.phase !== 'playing') return { moved: false, lane: state.lane };
    const result = sim.setLane(lane);
    sync();
    return result;
  }
  function steerBy(delta: number) {
    const lane = Math.max(0, Math.min(2, state.lane + delta)) as LaneIndex;
    if (lane !== state.lane) setLane(lane);
  }
  function fire(): FireResult {
    if (isBackgrounded()) return { fired: false, reason: 'not_playing', ammoLeft: state.ammo, tier: state.weaponTier };
    const result = sim.fire();
    sync();
    return result;
  }

  function activate(button: HTMLButtonElement) {
    if (isBackgrounded() || button.disabled) return;
    switch (button.id) {
      case 'btn-play': loadLevel(save.get().currentLevel); break;
      case 'btn-next': loadLevel(state.level % TOTAL_LEVELS + 1); break;
      case 'btn-replay': case 'btn-retry': case 'btn-restart': resetLevel(); break;
      case 'btn-endless': case 'btn-menu-endless': case 'btn-try-endless': loadEndless(); break;
      case 'btn-select': case 'btn-pause': case 'btn-levels': case 'btn-fail-levels': case 'btn-resume':
        togglePause();
        break;
      case 'btn-rules': case 'btn-menu-rules': openRulesModal(); break;
      case 'btn-close-rules': case 'btn-dismiss': closeRulesModal(); break;
      case 'btn-replay-tutorial': replayTutorial(); break;
      case 'btn-skip-tutorial': skipTutorial(); break;
      case 'btn-audio': patchProgress({ soundEnabled: userMuted }); break;
      case 'btn-haptics': patchProgress({ hapticsEnabled: !haptics.isEnabled() }); break;
      default:
        if (button.dataset.chapter) hud.selectChapter(Number(button.dataset.chapter), state);
        else if (button.dataset.level) loadLevel(Number(button.dataset.level));
        else return;
    }
    audio.playUiClick();
    haptics.trigger('tap');
  }

  window.addEventListener('resize', () => {
    renderer.resize();
    needsRender = true;
  });
  if (intro) {
    // SwiftShader compiles different raster paths for the rule cards, the
    // animated coach and the title. Paint each behind the inert HUD before
    // accepting input. The title simulation and save stay untouched.
    const present = async (count: number, draw?: () => void) => {
      for (let i = 0; i < count; i++) {
        draw?.();
        await new Promise<number>(resolve => requestAnimationFrame(resolve));
      }
    };
    root.inert = true;
    sync(0);
    hud.update(intro, renderer);
    root.classList.add('prime-rules');
    await present(2);
    root.classList.remove('prime-rules');
    // Composite the moving guide over the actual WebGL drawing buffers.
    await present(3, () => renderer.render(state, 0));
    sync(0);
    await present(3);
    root.inert = false;
    windowFocused = hasFocus();
    pageHidden = document.hidden;
  } else {
    sync();
  }

  // Capture before the canvas, delegated HUD buttons and native button defaults.
  // Key repeat and keyup can arrive even when the original press was in another tab.
  function blockBackgroundInput(event: Event) {
    if (!isBackgrounded()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'click', 'cancel']) {
    window.addEventListener(type, blockBackgroundInput, { capture: true });
  }
  window.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) armedPointerId = event.pointerId;
    keyboardNavigation = false;
    audio.unlock();
  }, { capture: true });
  root.addEventListener('click', event => {
    // A pre-blur click can arrive after the next press. Keep its suppression intact.
    if (event.detail > 0 && (armedPointerId === null ||
        (event.pointerId > 0 && event.pointerId !== armedPointerId))) return event.preventDefault();
    const button = (event.target as Element).closest('button');
    if (button) activate(button);
  });
  root.querySelector('dialog')!.addEventListener('cancel', event => {
    event.preventDefault();
    closeRulesModal();
  });

  function trackPointer(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    if (Math.abs(dx) >= 18 || Math.abs(event.clientY - gesture.y) >= 18) gesture.moved = true;
    const steps = Math.trunc(dx / laneStep);
    if (steps) {
      if (!gesture.dragging) inputs.swipeCount++;
      gesture.dragging = true;
      const before = state.lane;
      steerBy(steps);
      inputs.dragSteerCount += Math.abs(state.lane - before);
      // Retain sub-lane movement even when the browser coalesces pointer events.
      gesture.x += steps * laneStep;
    }
    // Discard overshoot against the road edge so reversing responds immediately.
    if (gesture.dragging && ((state.lane === 0 && dx < 0) || (state.lane === 2 && dx > 0))) {
      gesture.x = event.clientX;
    }
  }
  canvas.addEventListener('pointerdown', event => {
    if (state.phase !== 'playing' || gesture || event.button !== 0 || !event.isPrimary) return;
    if (event.isTrusted) canvas.setPointerCapture(event.pointerId);
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      start: event.timeStamp, dragging: false, moved: false,
    };
  });
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerup', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    trackPointer(event);
    const tap = gesture;
    gesture = null;
    if (tap.dragging || event.timeStamp - tap.start >= 320) return;
    if (tap.moved) {
      inputs.misTapCount++;
      return;
    }
    // The canvas covers the viewport in CSS pixels. No projection or layout read.
    const x = tap.x / window.innerWidth;
    inputs.tapLaneCount++;
    setLane(x < .34 ? 0 : x > .66 ? 2 : 1);
  });
  function cancelGesture(event: PointerEvent) {
    if (gesture?.id === event.pointerId) gesture = null;
  }
  canvas.addEventListener('lostpointercapture', cancelGesture);
  canvas.addEventListener('pointercancel', cancelGesture);

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const code = event.code;
    if (code === 'Tab') keyboardNavigation = true;
    if (event.target instanceof HTMLButtonElement && event.target.dataset.chapter &&
        (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Home' || code === 'End')) {
      event.preventDefault();
      const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-chapter]')];
      const step = code === 'ArrowLeft' ? -1 : 1;
      const next = code === 'Home' ? 0 : code === 'End' ? tabs.length - 1 :
        (tabs.indexOf(event.target) + step + tabs.length) % tabs.length;
      keyboardNavigation = true;
      tabs[next].focus();
      tabs[next].click();
      return;
    }
    const confirm = code === 'Enter' || code === 'Space';
    const direct = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
    const help = code === 'KeyH' || event.key === '?';
    const pause = code === 'Escape' || code === 'KeyP';
    if (!confirm && !help && !pause && direct < 0 && !['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyR'].includes(code)) return;
    // Guard repeats before allowing native Enter/Space activation in the dialog.
    if (event.repeat) return event.preventDefault();
    if (code === 'Space') spaceArmed = true;
    audio.unlock();
    if (rulesModalOpen && !pause && !help) return;
    if (keyboardNavigation && (code === 'Space' || code === 'Enter') &&
        event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (help) return rulesModalOpen ? closeRulesModal() : openRulesModal();
    if (pause) return togglePause();
    if (confirm) {
      if (state.phase !== 'playing') hud.primaryButton(state).click();
      return;
    }
    if (code === 'KeyR') {
      if (state.phase === 'failed') resetLevel();
      return;
    }
    if (state.phase !== 'playing') return;
    if (direct >= 0) setLane(direct as LaneIndex);
    else steerBy(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1);
  });
  window.addEventListener('keyup', event => {
    if (event.code !== 'Space') return;
    if (!spaceArmed) event.preventDefault();
    spaceArmed = false;
  });

  function pauseForSystem() {
    if (state.phase === 'paused' && rulesModalOpen) systemPaused = true;
    if (state.phase !== 'playing') return;
    systemPaused = true;
    applyPause();
  }
  function syncBackgroundGuard() {
    const backgrounded = isBackgrounded();
    audio.setAutoMuted(backgrounded);
    haptics.setAutoMuted(backgrounded);
    lastTime = performance.now();
    lastFrame = 0;
    if (backgrounded) {
      armedPointerId = null;
      keyboardNavigation = spaceArmed = false;
      clearGesture();
      pauseForSystem();
    }
  }
  window.addEventListener('blur', () => {
    windowFocused = false;
    syncBackgroundGuard();
  });
  window.addEventListener('pagehide', () => {
    pageHidden = true;
    windowFocused = false;
    syncBackgroundGuard();
  });
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.hidden;
    syncBackgroundGuard();
  });
  window.addEventListener('focus', () => {
    windowFocused = true;
    // Focus can precede visibilitychange, including on a page-cache restore.
    pageHidden ||= document.hidden;
    syncBackgroundGuard();
  });
  window.addEventListener('pageshow', () => {
    pageHidden = document.hidden;
    windowFocused = hasFocus();
    syncBackgroundGuard();
  });
  canvas.addEventListener('webglcontextlost', pauseForSystem);
  canvas.addEventListener('webglcontextrestored', () => { needsRender = true; });
  syncBackgroundGuard();

  attachDebugBridge({
    version: '3.0',
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      jumpToLevel(level) { restoreProgress(selectLevel(level)); },
      patch: patchProgress,
      reset() {
        save.reset();
        const progress = save.get();
        applyProgress(progress);
        restoreProgress(progress, 'reset');
      },
      flush: () => save.flush(),
    },
    getState: () => sim.getState(),
    getInteractiveTargets: () => hud.targets(state),
    loadLevel, loadEndless, resetLevel, setLane, fire, setPaused, skipTutorial,
    openRulesModal, closeRulesModal,
    getAudioLog: () => audio.getAudioLog(),
    getHapticsLog: () => haptics.getLog(),
    getTelemetry: () => ({
      ...frames.read(), ...inputs, firstRewardSec, rulesModalOpen, manualPaused,
      autoFireShots: state.shotsFired, tutorialSpotlight: { ...hud.tutorialSpotlight },
      systemPaused: systemPaused || isBackgrounded(), backgrounded: isBackgrounded(),
      autoMuted: isBackgrounded(), userMuted, hapticsEnabled: haptics.isEnabled(),
      storageAvailable: save.meta().adapter !== 'memory',
    }),
  });

  function loop(now: number) {
    const backgrounded = isBackgrounded();
    if (backgrounded) pauseForSystem();
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
    lastTime = now;
    const frozen = backgrounded || rulesModalOpen || hud.levelsOpen || state.phase === 'paused';
    if (!frozen || needsRender) {
      if (lastFrame) frames.record(now - lastFrame);
      lastFrame = now;
      if (!frozen) sim.step(dt);
      sync(frozen ? 0 : dt);
      needsRender = false;
    } else lastFrame = 0; // Paused RAF callbacks are not rendered frames.
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

void boot();
