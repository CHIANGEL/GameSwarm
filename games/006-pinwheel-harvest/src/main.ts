import { HapticsController, type HapticKind } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { GameSimulation } from './core/simulation';
import { hasCell, sameCell } from './core/solver';
import type { ActionResult, CellPos, CoreState, InputMode } from './core/types';
import { attachDebugBridge, Telemetry } from './debug/debugBridge';
import { CanvasRenderer, coachAction, hitControl, type Modal, type Progress, type View } from './render/canvasRenderer';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const sim = new GameSimulation();
const renderer = new CanvasRenderer(canvas);
const audio = new ProceduralAudio();
const haptics = new HapticsController();
const telemetry = new Telemetry();
const today = () => new Date().toISOString().slice(0, 10);
const PROGRESS = 'pinwheel_harvest_progress_v1';
const DAILY = 'pinwheel_harvest_daily_v1';
const PREFS = 'pinwheel_harvest_prefs_v1';
const ONBOARDED = 'pinwheel_harvest_onboarded_v1';

// The live game always owns these values. Persistence is optional in restricted frames.
function read(key: string) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* Storage blocked or invalid JSON. */ }
  return {};
}

function save(key: string, value: object | number) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Keep playing in memory. */ }
}

function needsTutorial() {
  try { return localStorage.getItem(ONBOARDED) !== '1'; } catch { return true; }
}

const progress: Progress = {};
for (const [id, entry] of Object.entries(read(PROGRESS))) {
  const best = entry as Progress[string];
  if (/^(\d{1,2}|\d{4}-\d{2}-\d{2})$/.test(id) && Number.isInteger(best?.score) &&
      Number.isInteger(best.stars) && best.stars >= 1 && best.stars <= 3) progress[id] = best;
}
const daily = read(DAILY);
const prefs = read(PREFS);
sim.setAutoX(prefs.autoX !== false);
audio.setUserMuted(prefs.muted === true);
const view: View = {
  modal: 'none', progress, today: today(),
  dailyStreak: Number.isInteger(daily.streak) ? daily.streak : 0,
  muted: audio.isUserMuted(), haptics: prefs.haptics !== false,
  onboardingActive: needsTutorial(), onboardingSkipped: false, lv6TipDismissed: false,
  preview: null, previewKind: 'guide',
};

function savePrefs() {
  view.muted = audio.isUserMuted();
  save(PREFS, { autoX: sim.getState().autoX, muted: view.muted, haptics: view.haptics });
}

// Touch browsers grant activation on pointerup. Even vibrate(0) is rejected
// before that, so keep the preference in memory until a gesture unlocks it.
const activated = () => navigator.userActivation?.hasBeenActive !== false;
function unlock() {
  if (!activated()) return;
  audio.unlock();
  haptics.setEnabled(view.haptics);
}

function buzz(kind: HapticKind) {
  if (!background && view.haptics && activated()) haptics.trigger(kind);
}

// The board wins immediately. Only the card waits for the last harvest burst.
let lastTime = performance.now();
let winBeat: { started: number; left: number } | null = null;
function tickWinBeat(now: number) {
  if (!winBeat || view.modal !== 'none') return;
  // Both the winning tap and the return from a menu can fall between frames.
  const ms = now - Math.max(lastTime, winBeat.started);
  winBeat.left -= Math.min(0.05, Math.max(0, ms) / 1000);
}

// Only changing the board or showing the card consumes a pending victory.
function endWinBeat(modal: 'none' | 'win') {
  winBeat = null;
  view.modal = modal;
}

function openOverlay(modal: 'levels' | 'rules') {
  tickWinBeat(performance.now()); // Count the partial frame up to the tap.
  view.modal = modal;
  view.preview = null;
  tap();
}

function returnFromOverlay(modal: Modal) {
  if (view.modal === 'none') return;
  view.modal = modal;
  if (winBeat && modal === 'none') winBeat.started = performance.now();
  guide();
  tap();
}

function finishTutorial(skipped: boolean) {
  view.onboardingActive = false;
  view.onboardingSkipped = skipped;
  save(ONBOARDED, 1);
}

function complete(s: CoreState) {
  if (!s.isDaily && s.level === 1 && view.onboardingActive) finishTutorial(false);
  const key = s.dailyDate ?? s.level;
  const best = progress[key];
  progress[key] = { score: Math.max(s.score, best?.score ?? 0), stars: Math.max(s.stars, best?.stars ?? 0) };
  save(PROGRESS, progress);
  if (s.dailyDate && (!daily.date || s.dailyDate > daily.date)) {
    const days = (Date.parse(s.dailyDate) - Date.parse(daily.date)) / 86400000;
    view.dailyStreak = days === 1 ? view.dailyStreak + 1 : 1;
    daily.date = s.dailyDate;
    daily.streak = view.dailyStreak;
    save(DAILY, daily);
  }
  winBeat = { started: performance.now(), left: 0.35 };
  audio.playWin(s.stars || 1);
  buzz('win');
}

function guide() {
  view.preview = null;
  view.previewKind = 'guide';
  const s = sim.getState();
  if (view.modal !== 'none' || s.hint || s.inputMode !== 'pig' || (s.userMarks.length && !view.onboardingActive)) return;
  const p = s.tutorialFocus;
  if (p) view.preview = sim.previewPlacement(p.r, p.c);
}

function preview(p: CellPos | null, kind: 'hover' | 'hold') {
  if (view.modal !== 'none') return;
  if (!p) {
    if (view.previewKind !== 'guide') guide();
    return;
  }
  if (view.preview && view.previewKind === kind && sameCell(view.preview, p)) return;
  const info = sim.previewPlacement(p.r, p.c);
  if (!info.canPlace && !info.isConflict) { guide(); return; }
  view.preview = info;
  view.previewKind = kind;
  if (kind === 'hold') buzz('charge');
}

function tap() {
  audio.playTap();
  buzz('tap');
}

// All input paths (including the bridge) consume the very same accepted events.
function apply(result: ActionResult, dragStep = 0) {
  if (!result.accepted) return result;
  const { event, combo } = result;
  const s = sim.getState();
  telemetry.action(result, dragStep);
  renderer.onEvent(event);
  endWinBeat('none');
  switch (event.kind) {
    case 'mark_added':
    case 'mark_removed':
      audio.playMark(event.kind === 'mark_added', dragStep);
      buzz('mark');
      break;
    case 'pig_conflict':
      audio.playConflict();
      buzz('fail');
      break;
    case 'undo':
    case 'redo':
      if (s.status === 'won') {
        complete(s);
        break;
      }
      audio.playUndo();
      buzz('tap');
      break;
    case 'pig_removed':
      tap();
      break;
    case 'pig_placed':
    case 'pig_pinwheel':
    case 'win':
      if (event.newlyExcluded) {
        audio.playPigPlace(combo, event.newlyExcluded.length);
        if (event.isPinwheel) audio.playPinwheelDouble(combo);
        if (event.goldenExcluded?.length) audio.playGoldenGrain();
        if (event.kind !== 'win') buzz(event.isPinwheel || combo >= 4 ? 'combo' : 'hit');
      }
      if (event.kind === 'win') complete(s);
      break;
  }
  if (event.crossedStar) audio.playStar(event.crossedStar);
  if (!dragStep) guide();
  return result;
}

function start(load: () => void) {
  cancelGesture();
  load();
  endWinBeat('none');
  sim.setInputMode('pig');
  const s = sim.getState();
  renderer.resize(coachAction(s, view));
  renderer.onEvent(s.lastEvent);
  guide();
  tap();
}

// Help can also be invoked from the level selector or during the win beat.
// Keep that context intact until PLAY, including the remaining celebration.
let beforeRules: Exclude<Modal, 'rules'> = 'none';
function openRules() {
  if (view.modal === 'rules') return;
  cancelGesture();
  beforeRules = view.modal;
  openOverlay('rules');
}

function closeRules() {
  if (view.modal !== 'rules') return;
  cancelGesture();
  returnFromOverlay(beforeRules);
}

function skipOnboarding() {
  if (coachAction(sim.getState(), view) !== 'skip_onboarding') return;
  cancelGesture();
  finishTutorial(true);
  guide();
  tap();
}

function replayTutorial() {
  view.onboardingActive = true;
  view.onboardingSkipped = false;
  start(() => sim.loadLevel(1));
}

const actions = {
  openRules, closeRules, skipOnboarding, replayTutorial,
  loadLevel: (level: number) => start(() => sim.loadLevel(level)),
  loadDaily: (date?: string) => start(() => sim.loadDaily(date)),
  resetLevel: () => start(() => sim.reset()),
  placePig: (r: number, c: number) => apply(sim.placePig(r, c)),
  removePig: (r: number, c: number) => apply(sim.removePig(r, c)),
  toggleMark: (r: number, c: number, force?: boolean) => apply(sim.toggleMark(r, c, force)),
  setInputMode(mode: InputMode) {
    if (!['pig', 'mark', 'cycle'].includes(mode)) return;
    sim.setInputMode(mode);
    guide();
    tap();
  },
  setAutoX(enabled: boolean) {
    sim.setAutoX(enabled);
    savePrefs();
    tap();
  },
  undo: () => apply(sim.undo()),
  redo: () => apply(sim.redo()),
  hint() {
    const hint = sim.requestHint();
    if (hint) {
      view.preview = null;
      audio.playHint(hint.stage);
      buzz('charge');
    }
    return hint;
  },
};

function levels() {
  view.today = today();
  openOverlay('levels');
}

function control(id: string) {
  const s = sim.getState();
  switch (id) {
    case 'help':
      if (view.modal === 'rules') closeRules();
      else openRules();
      break;
    case 'rules_close':
    case 'rules_play': closeRules(); break;
    case 'rules_tutorial': replayTutorial(); break;
    case 'skip_onboarding': skipOnboarding(); break;
    case 'dismiss_lv6':
      view.lv6TipDismissed = true;
      tap();
      break;
    case 'levels': levels(); break;
    case 'close': returnFromOverlay('none'); break;
    case 'restart':
    case 'replay': actions.resetLevel(); break;
    case 'next':
      if (s.isDaily || s.level >= s.levelCount) levels();
      else actions.loadLevel(s.level + 1);
      break;
    case 'daily': actions.loadDaily(view.today); break;
    case 'undo': actions.undo(); break;
    case 'redo': actions.redo(); break;
    case 'mode': actions.setInputMode(s.inputMode === 'mark' ? 'pig' : 'mark'); break;
    case 'pig':
    case 'cycle': actions.setInputMode(id); break;
    case 'autox': actions.setAutoX(!s.autoX); break;
    case 'hint':
      if (s.status === 'won') endWinBeat('win');
      else actions.hint();
      break;
    case 'audio':
      audio.setUserMuted(!audio.isUserMuted());
      unlock();
      savePrefs();
      tap();
      break;
    case 'haptics':
      view.haptics = !view.haptics;
      if (activated()) haptics.setEnabled(view.haptics);
      savePrefs();
      tap();
      break;
    default:
      if (id.startsWith('level-')) actions.loadLevel(Number(id.slice(6)));
  }
}

type Point = { x: number; y: number };
interface Gesture {
  id: number;
  origin: Point;
  last: Point;
  maxTravel: number;
  button?: string;
  cell: CellPos | null;
  paint: boolean;
  dragging: boolean;
  steps: number;
  pigs: number;
  holdTimer?: number;
  leftBoard: boolean;
}
let gesture: Gesture | null = null;

function point(e: PointerEvent): Point {
  const bounds = canvas.getBoundingClientRect();
  return { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
}

function cellAt(p: Point) {
  return view.modal === 'none' && !winBeat ? renderer.cellAt(p.x, p.y, sim.getState().size) : null;
}

function buttonAt(p: Point) {
  return hitControl(renderer.getControlRects(sim.getState(), view), p.x, p.y);
}

function cancelGesture() {
  const g = gesture;
  gesture = null;
  view.pressed = undefined;
  if (g) {
    clearTimeout(g.holdTimer);
    if (g.dragging) {
      sim.endDragStroke();
      telemetry.stroke(g.pigs, sim.getState().pigs.length);
    }
    if (canvas.hasPointerCapture(g.id)) canvas.releasePointerCapture(g.id);
  }
  guide();
}

function paintCell(g: Gesture, p: CellPos) {
  const result = sim.applyDragCell(p.r, p.c, g.paint);
  if (result.accepted) apply(result, ++g.steps);
}

// Sample the intervals between grid-line crossings, even if the browser delivered
// just one event for a whole swipe. A diagonal touching a corner skips its sides.
function trace(g: Gesture, to: Point) {
  const from = g.last;
  const n = sim.getState().size;
  const origin = renderer.getCellCenter(0, 0, n)!;
  const cuts = [0, 1];
  for (const axis of ['x', 'y'] as const) {
    const delta = to[axis] - from[axis];
    if (!delta) continue;
    for (let i = 0; i <= n; i++) {
      const t = (origin[axis] + (i - 0.5) * origin.size - from[axis]) / delta;
      if (t > 0 && t < 1) cuts.push(t);
    }
  }
  cuts.sort((a, b) => a - b);
  function visit(p: CellPos | null) {
    if (!p || !g.cell) return;
    if (!g.dragging) {
      if (sameCell(g.cell, p)) return;
      clearTimeout(g.holdTimer);
      view.preview = null;
      g.dragging = true;
      sim.beginDragStroke();
      paintCell(g, g.cell);
    }
    paintCell(g, p);
  }
  for (let i = 1; i < cuts.length; i++) {
    if (cuts[i] - cuts[i - 1] < 1e-7) continue;
    const t = (cuts[i - 1] + cuts[i]) / 2;
    visit(cellAt({ x: from.x + t * (to.x - from.x), y: from.y + t * (to.y - from.y) }));
  }
  visit(cellAt(to));
}

function move(g: Gesture, to: Point) {
  g.maxTravel = Math.max(g.maxTravel, Math.hypot(to.x - g.origin.x, to.y - g.origin.y));
  if (g.button) {
    view.pressed = buttonAt(to) === g.button ? g.button : undefined;
  } else if (g.cell) {
    const cell = cellAt(to);
    if (!cell) g.leftBoard = true;
    if (g.leftBoard || g.maxTravel >= 12) {
      clearTimeout(g.holdTimer);
      view.preview = null;
    }
    if (g.dragging || !cell || !sameCell(g.cell, cell)) trace(g, to);
  }
  g.last = to;
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  syncLayout();
  if (gesture || !e.isPrimary) {
    if (gesture && e.pointerId !== gesture.id) cancelGesture();
    return;
  }
  if (e.button !== 0 && e.button !== 2) return;
  unlock();
  const pos = point(e);
  const cell = cellAt(pos);
  if (e.button === 2) {
    if (cell) actions.toggleMark(cell.r, cell.c);
    return;
  }
  const button = buttonAt(pos);
  if (!button && !cell) return;
  canvas.setPointerCapture(e.pointerId);
  const s = sim.getState();
  const g: Gesture = {
    id: e.pointerId, origin: pos, last: pos, maxTravel: 0, cell, button,
    paint: !cell || !hasCell(s.userMarks, cell), dragging: false, steps: 0, pigs: s.pigs.length, leftBoard: false,
  };
  gesture = g;
  view.pressed = button;
  if (cell && e.pointerType !== 'mouse') {
    g.holdTimer = window.setTimeout(() => {
      if (gesture === g && !g.dragging && !g.leftBoard && g.maxTravel < 12) preview(cell, 'hold');
    }, 200);
  }
});

canvas.addEventListener('pointermove', e => {
  if (gesture) {
    if (gesture.id !== e.pointerId) return;
    for (const sample of e.getCoalescedEvents?.() ?? []) move(gesture, point(sample));
    move(gesture, point(e));
  } else if (e.pointerType === 'mouse' && !e.buttons) {
    const p = point(e);
    const cell = cellAt(p);
    canvas.style.cursor = cell || buttonAt(p) ? 'pointer' : 'default';
    preview(cell, 'hover');
  }
});

canvas.addEventListener('pointerup', e => {
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  if (e.pointerType !== 'mouse') unlock();
  const end = point(e);
  move(g, end);
  const cell = cellAt(end);
  const button = buttonAt(end);
  cancelGesture();
  if (g.dragging || g.leftBoard || g.maxTravel >= 12) return;
  if (g.button && g.button === button) control(button);
  else if (cell && g.cell && sameCell(cell, g.cell)) apply(sim.tapCell(cell.r, cell.c));
});
canvas.addEventListener('pointerleave', () => { if (!gesture) guide(); });
function abortPointer(e: PointerEvent) {
  if (e.pointerId === gesture?.id) cancelGesture();
}
canvas.addEventListener('pointercancel', abortPointer);
canvas.addEventListener('lostpointercapture', abortPointer);

window.addEventListener('keydown', e => {
  if (e.altKey) return;
  const key = e.key.toLowerCase();
  const modifier = e.ctrlKey || e.metaKey;
  const keys: Record<string, string> = { r: 'restart', h: 'hint', m: 'audio', x: 'mode', tab: 'mode', escape: 'close' };
  let id = key === '?' || (e.shiftKey && key === '/') ? 'help' : keys[key];
  if (modifier && (key === 'y' || (key === 'z' && e.shiftKey))) id = 'redo';
  else if (key === 'z' && !e.shiftKey) id = 'undo';
  else if (modifier) return;
  if (view.modal === 'rules' && id === 'close') id = 'rules_close';
  if (view.modal === 'rules' && id !== 'rules_close' && id !== 'help') return;
  if (!id || (view.modal !== 'none' && !['close', 'audio', 'restart', 'help', 'rules_close'].includes(id)
      && !(view.modal === 'win' && id === 'undo'))) return;
  e.preventDefault();
  if (e.repeat) return;
  cancelGesture();
  unlock();
  control(id);
});

let blurred = !document.hasFocus();
let background = false;
function syncBackground() {
  background = document.hidden || blurred;
  audio.setAutoMuted(background);
  if (!background || activated()) haptics.setBackgrounded(background);
  if (background) cancelGesture();
  lastTime = performance.now();
}
document.addEventListener('visibilitychange', syncBackground);
window.addEventListener('blur', () => { blurred = true; syncBackground(); });
window.addEventListener('focus', () => { blurred = false; syncBackground(); });
window.addEventListener('pagehide', () => { blurred = true; syncBackground(); });
window.addEventListener('pageshow', () => { blurred = !document.hasFocus(); syncBackground(); });
// Some embedded browsers expose the new viewport before dispatching resize.
function syncLayout() {
  if (!renderer.resize()) return;
  cancelGesture();
  renderer.render(sim.getState(), view, 0);
}
window.addEventListener('resize', syncLayout);

syncBackground();
guide();
renderer.resize(coachAction(sim.getState(), view));
attachDebugBridge(sim, renderer, view, actions, audio, haptics, telemetry, syncLayout);
renderer.render(sim.getState(), view, 0);

function loop(now: number) {
  if (!background) {
    const ms = Math.max(now - lastTime, 0);
    const dt = Math.min(ms / 1000, 0.05);
    telemetry.frame(ms);
    if (view.modal === 'none') {
      sim.tick(dt);
      tickWinBeat(now);
      if (winBeat && winBeat.left <= 0) endWinBeat('win');
    }
    lastTime = now;
    renderer.render(sim.getState(), view, winBeat && view.modal !== 'none' ? 0 : dt);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
