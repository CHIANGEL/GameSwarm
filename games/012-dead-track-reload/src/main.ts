import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { TOTAL_LEVELS } from './core/levels';
import { DeadTrackSimulation } from './core/simulation';
import type { FireResult, LaneIndex, SimEventType } from './core/types';
import { attachDebugBridge, FrameStats } from './debug/debugBridge';
import { ThreeGameRenderer } from './render/threeRenderer';
import { GameHud } from './ui/hud';

const safeStorage = {
  available: true,
  memory: new Map<string, number>(),
  read(key: string, fallback = 0) {
    if (this.available) {
      try {
        const raw = window.localStorage.getItem('dead-track.' + key);
        if (raw !== null && Number.isSafeInteger(+raw) && +raw >= 0) this.memory.set(key, +raw);
      } catch { this.available = false; }
    }
    return this.memory.get(key) ?? fallback;
  },
  write(key: string, value: number) {
    this.memory.set(key, value);
    if (this.available) {
      try { window.localStorage.setItem('dead-track.' + key, String(value)); }
      catch { this.available = false; }
    }
  },
};

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const root = document.getElementById('hud')!;
const audio = new ProceduralAudio();
const haptics = new HapticsController();
const sim = new DeadTrackSimulation(1, safeStorage.read('best'));
const renderer = new ThreeGameRenderer(canvas);
const stars = Array.from({ length: TOTAL_LEVELS }, (_, i) => Math.min(3, safeStorage.read('stars.' + (i + 1))));
const hud = new GameHud(root, stars);
const frames = new FrameStats();
const inputs = { swipeCount: 0, tapFireCount: 0, misTapCount: 0 };
const rewards = new Set<SimEventType>([
  'kill_zombie', 'kill_brute', 'kill_boss', 'crystal_ricochet', 'ammo_pickup', 'weapon_evolve',
]);

let state = sim.getState();
let firstRewardSec: number | null = null;
let userMuted = Boolean(safeStorage.read('muted'));
const hasFocus = () => typeof document.hasFocus === 'function' ? document.hasFocus() : true;
let windowFocused = hasFocus();
let pageHidden = document.hidden;
const isBackgrounded = (): boolean => pageHidden || !windowFocused;
let systemPaused = false;
let manualPaused = false;
let rulesModalOpen = false;
let keyboardNavigation = false;
let pointerArmed = false;
let spaceArmed = false;
let gesture: { id: number; x: number; y: number; start: number; swiped: boolean; moved: boolean } | null = null;
let lastTime = performance.now();
let lastFrame = 0;
let needsRender = true;
audio.setUserMuted(userMuted);
haptics.setEnabled(!!safeStorage.read('haptics', 1));
hud.setPreferences(userMuted, haptics.isEnabled());

function clearGesture() {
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
    if (event.type === 'level_won' && state.starsEarned > stars[state.level - 1]) {
      stars[state.level - 1] = state.starsEarned;
      safeStorage.write('stars.' + state.level, state.starsEarned);
    }
  }
  if (state.bestScore > previous.bestScore) safeStorage.write('best', state.bestScore);
  if (state.tutorial.completed && !previous.tutorial.completed) safeStorage.write('guided', 1);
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
function loadLevel(level: number) {
  const skipIntro = level === 1 && safeStorage.read('guided');
  start(() => sim.startCampaign(level, skipIntro ? false : undefined));
}
function loadEndless() { start(() => sim.startEndless()); }
function resetLevel() { start(() => sim.resetLevel()); }
function replayTutorial() {
  safeStorage.write('guided', 0);
  start(() => sim.replayTutorial());
}
function skipTutorial() {
  if (isBackgrounded()) return;
  sim.skipTutorial();
  sync();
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
    case 'btn-play': loadLevel(1); break;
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
    case 'btn-audio':
      userMuted = !userMuted;
      audio.setUserMuted(userMuted);
      safeStorage.write('muted', +userMuted);
      hud.setPreferences(userMuted, haptics.isEnabled());
      break;
    case 'btn-haptics':
      haptics.setEnabled(!haptics.isEnabled());
      safeStorage.write('haptics', +haptics.isEnabled());
      hud.setPreferences(userMuted, haptics.isEnabled());
      break;
    default:
      if (button.dataset.level) loadLevel(Number(button.dataset.level));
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
window.addEventListener('pointerdown', () => {
  pointerArmed = true;
  keyboardNavigation = false;
  audio.unlock();
}, { capture: true });
root.addEventListener('click', event => {
  // A press interrupted by blur must not turn into a click after focus returns.
  if (event.detail > 0 && !pointerArmed) return event.preventDefault();
  const button = (event.target as Element).closest('button');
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
  if (sim.getState().phase !== 'playing') return;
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
    keyboardNavigation = pointerArmed = spaceArmed = false;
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
  getState: () => sim.getState(),
  getInteractiveTargets: () => hud.targets(state, renderer),
  loadLevel, loadEndless, resetLevel, setLane, fire, setPaused, skipTutorial,
  openRulesModal, closeRulesModal,
  getAudioLog: () => audio.getAudioLog(),
  getHapticsLog: () => haptics.getLog(),
  getTelemetry: () => ({
    ...frames.read(), ...inputs, firstRewardSec, rulesModalOpen, manualPaused,
    systemPaused: systemPaused || isBackgrounded(), backgrounded: isBackgrounded(),
    autoMuted: isBackgrounded(), userMuted, hapticsEnabled: haptics.isEnabled(), storageAvailable: safeStorage.available,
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
