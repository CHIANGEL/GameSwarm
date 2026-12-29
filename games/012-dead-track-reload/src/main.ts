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
  if (p.tutorialCompleted) sim.skipTutorial();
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
  const frames = new FrameStats();
  const inputs = { swipeCount: 0, tapFireCount: 0, misTapCount: 0 };
  const rewards = new Set<SimEventType>([
    'kill_zombie', 'kill_brute', 'kill_boss', 'crystal_ricochet', 'ammo_pickup', 'weapon_evolve',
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
  let deckPress: { id: number; button: HTMLButtonElement } | null = null;
  let suppressClickButton: HTMLButtonElement | null = null;
  let suppressClickUntil = 0;
  let gesture: { id: number; x: number; y: number; start: number; swiped: boolean; moved: boolean } | null = null;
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
    finishDeckPress();
    const id = gesture?.id;
    gesture = null;
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  // Drain each event once. Immediate input and the frame loop share this path so
  // a shot updates the rack, audio log and haptics even before the next RAF.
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
      if (event.type === 'tutorial_advance' && state.tutorial.completed) {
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
    if (isBackgrounded() || state.mode !== 'campaign' || state.level !== 1) return;
    sim.skipTutorial();
    save.patch({ tutorialCompleted: true });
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
      if (progress.tutorialCompleted && !before.tutorialCompleted) sim.skipTutorial();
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
    if (isBackgrounded()) return { moved: false, lane: state.lane };
    const result = sim.setLane(lane);
    sync();
    return result;
  }
  function shiftLane(delta: -1 | 1) {
    sim.shiftLane(delta);
    sync();
  }
  function fire(): FireResult {
    if (isBackgrounded()) return { fired: false, reason: 'not_playing', ammoLeft: state.ammo, tier: state.weaponTier };
    const result = sim.fire();
    sync();
    return result;
  }
  function tapFire() {
    inputs.tapFireCount++;
    fire();
  }

  function activate(button: HTMLButtonElement) {
    if (isBackgrounded() || button.disabled) return;
    switch (button.id) {
      case 'btn-left': return shiftLane(-1);
      case 'btn-right': return shiftLane(1);
      case 'btn-fire': return tapFire();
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
  // A quick swipe can suppress the next touch's click. Commit on release instead.
  root.addEventListener('pointerdown', event => {
    if (isBackgrounded() || !event.isPrimary || event.button !== 0) return;
    const button = (event.target as Element).closest<HTMLButtonElement>('#btn-fire, #btn-left, #btn-right');
    if (!button || button.disabled) return;
    deckPress = { id: event.pointerId, button };
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events may have no active pointer to capture.
    }
  });
  function finishDeckPress(event?: PointerEvent) {
    if (!deckPress || (event && event.pointerId !== deckPress.id)) return;
    const { id, button } = deckPress;
    deckPress = null;
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    if (event?.type !== 'pointerup' || isBackgrounded() || button.disabled) {
      // A cancelled press can stay down longer than the click suppression window.
      if (armedPointerId === id) armedPointerId = null;
      return;
    }
    // A compatibility click can follow even a release outside the captured button.
    suppressClickButton = button;
    suppressClickUntil = performance.now() + 500;
    const rect = button.getBoundingClientRect();
    const pad = 12;
    if (event.clientX >= rect.left - pad && event.clientX <= rect.right + pad &&
        event.clientY >= rect.top - pad && event.clientY <= rect.bottom + pad) {
      activate(button);
    }
  }
  window.addEventListener('pointerup', finishDeckPress);
  window.addEventListener('pointercancel', finishDeckPress);
  window.addEventListener('lostpointercapture', finishDeckPress);
  root.addEventListener('click', event => {
    // A pre-blur click can arrive after the next press. Keep its suppression intact.
    if (event.detail > 0 && (armedPointerId === null ||
        (event.pointerId > 0 && event.pointerId !== armedPointerId))) return event.preventDefault();
    const button = (event.target as Element).closest('button');
    if (button && button === suppressClickButton && performance.now() <= suppressClickUntil && event.detail > 0) {
      suppressClickButton = null;
      return;
    }
    if (button) activate(button);
  });
  root.querySelector('dialog')!.addEventListener('cancel', event => {
    event.preventDefault();
    closeRulesModal();
  });

  function trackPointer(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.id || gesture.swiped) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.abs(dx) >= 22 || Math.abs(dy) >= 22) gesture.moved = true;
    if (Math.abs(dx) >= 26 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      gesture.swiped = true;
      inputs.swipeCount++;
      shiftLane(dx > 0 ? 1 : -1);
    }
  }
  canvas.addEventListener('pointerdown', event => {
    if (state.phase !== 'playing' || gesture || event.button !== 0 || !event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      start: event.timeStamp, swiped: false, moved: false,
    };
  });
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerup', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    trackPointer(event);
    const tap = gesture;
    gesture = null;
    if (tap.swiped || event.timeStamp - tap.start >= 320) return;
    if (tap.moved) {
      inputs.misTapCount++;
      return;
    }
    const lane = hud.laneZones(state, renderer).find(zone =>
      Math.hypot(zone.x - tap.x, zone.y - tap.y) <= zone.radius);
    if (lane && lane.lane !== state.lane) setLane(lane.lane);
    else tapFire();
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
    const confirm = ['Enter', 'Space', 'KeyW', 'ArrowUp'].includes(code);
    const help = code === 'KeyH' || event.key === '?';
    const pause = code === 'Escape' || code === 'KeyP';
    if (!confirm && !help && !pause && !['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyR'].includes(code)) return;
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
      if (state.phase === 'playing') fire();
      else hud.primaryButton(state).click();
      return;
    }
    if (code === 'KeyR' && (state.phase === 'playing' || state.phase === 'failed')) return resetLevel();
    if (state.phase !== 'playing') return;
    shiftLane(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1);
  });
  window.addEventListener('keyup', event => {
    if (event.code !== 'Space') return;
    if (!spaceArmed) event.preventDefault();
    spaceArmed = false;
  });

  function pauseForSystem() {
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
  window.addEventListener('resize', () => {
    renderer.resize();
    needsRender = true;
  });
  syncBackgroundGuard();

  attachDebugBridge({
    version: '2.0',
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
    getInteractiveTargets: () => hud.targets(state, renderer),
    loadLevel, loadEndless, resetLevel, setLane, fire, setPaused, skipTutorial,
    openRulesModal, closeRulesModal,
    getAudioLog: () => audio.getAudioLog(),
    getHapticsLog: () => haptics.getLog(),
    getTelemetry: () => ({
      ...frames.read(), ...inputs, firstRewardSec, rulesModalOpen, manualPaused,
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
      if (!frozen) sim.tick(dt);
      sync(frozen ? 0 : dt);
      needsRender = false;
    } else lastFrame = 0; // Paused RAF callbacks are not rendered frames.
    requestAnimationFrame(loop);
  }
  sync();
  requestAnimationFrame(loop);
}

void boot();
