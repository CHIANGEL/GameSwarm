import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { LEVELS, previousCircuit } from './core/levels';
import { GameSimulation } from './core/simulation';
import { forcedChainTo } from './core/solver';
import type { CampaignCheckpoint, CoreActionResult, CoreState, LevelDef, Point2D as Point } from './core/types';
import { attachDebugBridge, type GameTelemetry } from './debug/debugBridge';
import { CanvasRenderer, distance, isAlternateDock } from './render/canvasRenderer';
import { Tutorial } from './tutorial';

const sessionStart = performance.now();
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const sim = new GameSimulation();
const CHECKPOINT_KEY = 'firefly-canals:checkpoint:v1';
let revisedBoard: LevelDef | undefined;

function useCurrentBoard() {
  if (!revisedBoard) return;
  LEVELS[revisedBoard.level - 1] = revisedBoard;
  revisedBoard = undefined;
}

function resume(checkpoint: CampaignCheckpoint) {
  if (sim.restoreCheckpoint(checkpoint) || !checkpoint?.completedState) return;
  // Keep an older win or pending charm deal on its original board until
  // Retry or Next. Use the same strict replay validation for every version.
  const previous = previousCircuit(checkpoint.level, checkpoint.completedState.steps);
  if (!previous) return;
  const index = previous.level - 1;
  revisedBoard = LEVELS[index];
  LEVELS[index] = previous;
  if (!sim.restoreCheckpoint(checkpoint)) useCurrentBoard();
}

try {
  const saved = localStorage.getItem(CHECKPOINT_KEY);
  if (saved) resume(JSON.parse(saved));
} catch {
  useCurrentBoard();
  // Corrupt JSON or denied storage leaves the fresh campaign intact.
}

function saveCheckpoint() {
  try {
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(sim.getCheckpoint()));
  } catch {
    // Play can continue in memory in sandboxed embeds.
  }
}

const tutorial = new Tutorial();
const renderer = new CanvasRenderer(canvas, sim, tutorial);
const audio = new ProceduralAudio();
audio.setLevelKey(sim.getState().level);
audio.prepare();
const haptics = new HapticsController(() => audio.isAutoMuted());

// Vibration is a persistent preference independent of the sound switch.
const HAPTICS_KEY = 'firefly-canals:haptics';
try {
  haptics.setEnabled(localStorage.getItem(HAPTICS_KEY) !== 'false');
} catch {
  // Embedded games may have no storage access.
}

function setHapticsEnabled(enabled: boolean) {
  haptics.setEnabled(enabled);
  try {
    localStorage.setItem(HAPTICS_KEY, String(enabled));
  } catch {
    // Keep the preference in memory for this session.
  }
}

const frameDeltas: number[] = [];
let frameCount = 0;
let undoCount = 0;
let dragBackUndoCount = 0;
let misclickCount = 0;
let firstRewardSec: number | null = null;

function getTelemetry(): GameTelemetry {
  // Sort a snapshot on demand so sampling takes constant time per frame.
  const sorted = frameDeltas.slice().sort((a, b) => a - b);
  const round = (ms: number) => Math.round(ms * 100) / 100;
  const percentile = (p: number) => round(sorted[Math.ceil(sorted.length * p) - 1] ?? 0);
  return {
    rulesOpen: renderer.rulesOpen,
    tutorialActive: renderer.tutorialActive,
    tutorialStep: renderer.tutorialStep,
    frameCount,
    p50FrameMs: percentile(0.5),
    p95FrameMs: percentile(0.95),
    avgFrameMs: round(sorted.reduce((sum, ms) => sum + ms, 0) / (sorted.length || 1)),
    undoCount, dragBackUndoCount, misclickCount, firstRewardSec,
    hapticsEnabled: haptics.isEnabled(),
    audioMuted: audio.isMuted(),
    userMuted: audio.isUserMuted(),
    autoMuted: audio.isAutoMuted(),
  };
}

function saveProgress(s: Readonly<CoreState>) {
  try {
    const key = 'firefly-canals:stars:' + s.level;
    const best = Number(localStorage.getItem(key)) || 0;
    const furthest = Number(localStorage.getItem('firefly-canals:night')) || 1;
    localStorage.setItem(key, String(Math.max(best, s.starsEarned)));
    localStorage.setItem('firefly-canals:night', String(Math.max(furthest, Math.min(s.level + 1, s.maxLevels))));
  } catch {
    // A sandboxed iframe can deny even a read. The current run stays in memory.
  }
}

let lastPointerPos: Point | undefined;
let suppressHoverAt: Point | undefined;
const SAIL_INTERVAL_MS = 135;
let sailTimer: number | undefined;

function cancelAutoSail() {
  if (sailTimer === undefined) return;
  window.clearTimeout(sailTimer);
  sailTimer = undefined;
}

function autoSail(chain: string[], index = 0) {
  const id = chain[index];
  if (sim.getState().status !== 'playing' || !sim.canTraverseEdge(id)) return;
  const more = index + 1 < chain.length;
  const result = applyAction('edge:' + id, more ? SAIL_INTERVAL_MS / 1000 : undefined);
  if (more && result.accepted) {
    sailTimer = window.setTimeout(() => autoSail(chain, index + 1), SAIL_INTERVAL_MS);
  }
}

function uiResult(accepted: boolean): CoreActionResult {
  const { score, status, combo } = sim.getState();
  return { accepted, score, status, combo, clearedCount: 0 };
}

function applyAction(id: string, glideDuration?: number): CoreActionResult {
  const replayTutorial = id === 'ui_replay_tutorial';
  const leaveRules = id === 'ui_help_close' || replayTutorial;
  if (renderer.rulesOpen !== leaveRules) return uiResult(false);
  cancelAutoSail();
  const before = sim.getState();
  if (id === 'ui_help' || leaveRules || id === 'ui_tutorial_skip') {
    cancelGesture();
    suppressHoverAt = lastPointerPos && { ...lastPointerPos };
    if (id === 'ui_tutorial_skip') {
      if (!renderer.tutorialActive) return uiResult(false);
      renderer.skipTutorial();
    } else {
      renderer.setRulesOpen(!leaveRules);
      if (leaveRules) lastTime = performance.now();
    }
    audio.playClick();
    haptics.trigger('tap', undefined, id);
    if (!replayTutorial) return uiResult(true);
    tutorial.record('replay');
    useCurrentBoard();
  }
  if (id === 'ui_reset' && before.status !== 'charm_select') useCurrentBoard();
  let result: CoreActionResult;
  const replay = replayTutorial || (id === 'ui_next' && before.status === 'won' && before.level === before.maxLevels);
  if (id === 'ui_mute' || id === 'ui_haptics' || replay || id.startsWith('tag:')) {
    if (id === 'ui_mute') audio.toggleUserMuted();
    if (id === 'ui_haptics') setHapticsEnabled(!haptics.isEnabled());
    if (id.startsWith('tag:')) renderer.toggleTag(id);
    if (replay) sim.reset(1, true);
    result = uiResult(true);
  } else {
    result = id.startsWith('edge:') ? sim.tryTraverseEdge(id.slice(5)) : sim.applyAction(id);
  }
  if (result.accepted && result.bridgeOp) firstRewardSec ??= Math.round(performance.now() - sessionStart) / 1000;
  const s = sim.getState();
  if (s.level !== before.level) useCurrentBoard();
  // A modal closes on press. Its release must not point at a bridge underneath.
  const leftModal = (before.status === 'won' || before.status === 'charm_select') && s.status === 'playing';
  if (leftModal || s.level !== before.level) {
    renderer.setPointer();
    suppressHoverAt = lastPointerPos && { ...lastPointerPos };
  }
  if (before.lastEvent.seq !== s.lastEvent.seq) renderer.onAction(before, glideDuration);
  if (!result.accepted) return result;
  if (['ui_mute', 'ui_haptics', 'ui_reset', 'ui_retry_alt_dock', 'ui_next', 'ui_hint'].includes(id)) audio.playClick();
  if (id === 'ui_retry_alt_dock') haptics.trigger('tap', undefined, id);
  if (before.lastEvent.seq === s.lastEvent.seq) return result;
  const { edgeId, type } = s.lastEvent;
  if (type === 'reset' || s.level !== before.level) audio.setLevelKey(s.level);
  if (type === 'reset') haptics.stop();
  // Retry and Undo also leave a win, even when the Night number stays the same.
  if (type === 'win' || before.status === 'won' || s.level !== before.level || replayTutorial) saveCheckpoint();
  if (type === 'undo' || id === 'ui_rewind_hint') {
    undoCount += before.moves - s.moves;
    audio.playUndo();
    haptics.trigger('hit', undefined, 'undo');
  }
  if (type === 'start_change') audio.playWaterSplash();
  if (id.startsWith('charm:')) {
    audio.playCharmPick();
    haptics.triggerCharmPick();
  }
  if (result.bridgeOp) {
    const { bridge } = sim.getCurrentLevel().edges.find(e => e.id === edgeId)!;
    const payouts = s.steps.at(-1)!.triggeredCharms.length;
    const bridgeStart = bridge.op === 'add' ? audio.playMarimbaAdd(result.combo)
      : bridge.op === 'sub' ? audio.playFogSub() : audio.playWindChimeMul(bridge.value, result.combo);
    if (payouts) audio.playCharmProc(payouts, bridgeStart);

    // A finishing bridge still sounds, but the outcome owns the vibration.
    if (type === 'move') {
      const kind = bridge.op === 'add' ? 'charge' : bridge.op === 'sub' ? 'hit' : 'combo';
      if (payouts) haptics.triggerCharmProc(kind);
      else if (kind === 'combo') haptics.triggerCombo(bridge.value >= 3, edgeId);
      else haptics.trigger(kind, undefined, edgeId);
    }
  }
  if (type === 'win') {
    if (s.level === 1) tutorial.record('complete');
    audio.playWin(s.isMasterDock, result.combo);
    haptics.triggerWin(s.isMasterDock);
    saveProgress(s);
  } else if (type === 'lose') {
    audio.playDizzy();
    haptics.trigger('fail', undefined, s.lossReason);
  }
  return result;
}

interface Gesture {
  id: number;
  dragging: boolean;
  // At the midpoint the same pointer is already halfway back along the
  // return curve. Require fresh travel before accepting a reversal.
  lock?: { edgeId: string; justCommittedAt: number; nearest: number; leftMidpointDeadband: boolean };
  blocked?: string;
}
let gesture: Gesture | undefined;

function cancelGesture() {
  if (gesture && canvas.hasPointerCapture(gesture.id)) canvas.releasePointerCapture(gesture.id);
  gesture = undefined;
  renderer.setPointer();
}

function setAutoMuted(away: boolean) {
  audio.setAutoMuted(away);
  if (away) {
    cancelAutoSail();
    haptics.stop();
    cancelGesture();
  }
}
function syncAutoMute() {
  setAutoMuted(document.hidden || !document.hasFocus());
}
document.addEventListener('visibilitychange', syncAutoMute);
window.addEventListener('focus', syncAutoMute);
window.addEventListener('pageshow', syncAutoMute);
for (const type of ['blur', 'pagehide']) {
  window.addEventListener(type, () => setAutoMuted(true));
}
window.addEventListener('resize', () => {
  cancelAutoSail();
  cancelGesture();
  renderer.resize();
});
window.addEventListener('keydown', event => {
  cancelAutoSail();
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  audio.unlock();
  if (event.key === '?' || event.key === 'F1' || (event.key === 'Escape' && renderer.rulesOpen)) {
    event.preventDefault();
    if (!event.repeat) applyAction(renderer.rulesOpen ? 'ui_help_close' : 'ui_help');
    return;
  }
  if (renderer.rulesOpen) return;
  let action: string;
  switch (event.key.toLowerCase()) {
    case 'z':
    case 'backspace': action = 'ui_undo'; break;
    case 'r': action = 'ui_reset'; break;
    case 'h': action = 'ui_hint'; break;
    case 'm': action = 'ui_mute'; break;
    case 'enter':
    case ' ':
      if (sim.getState().status !== 'won') return;
      action = 'ui_next';
      break;
    default: return;
  }
  event.preventDefault();
  if (event.repeat) return;
  if (sim.getState().status === 'won' && !renderer.isWinCardInteractive() && action !== 'ui_mute') return;
  cancelGesture();
  applyAction(action);
});
syncAutoMute();

function pointer(event: PointerEvent): Point {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function branches(p: Point, includeBack: boolean) {
  const { nodes, curves } = renderer.geometry;
  const { currentNodeId, steps, visitedEdgeIds } = sim.getState();
  const options = sim.getAvailableOutgoingEdges();
  for (const edge of sim.getCurrentLevel().edges) {
    if (edge.directed && edge.to === currentNodeId && !visitedEdgeIds.includes(edge.id)) {
      options.push(edge);
    }
  }
  const back = steps.at(-1);
  if (includeBack && back) options.push(curves[back.edgeId].edge);
  return options.map(edge => {
    const dest = edge.from === currentNodeId ? edge.to : edge.from;
    const reverse = edge.id === back?.edgeId;
    const { dist, progress } = curves[edge.id].closest(p, currentNodeId);
    const snap = distance(p, nodes[dest]) <= 36;
    const blocked = edge.directed && edge.to === currentNodeId && !reverse;
    return { edgeId: edge.id, dest, reverse, dist, progress, snap, blocked };
  }).sort((a, b) => a.dist - b.dist);
}

function hitTest(p: Point) {
  const ui = renderer.controlAt(p);
  if (ui || renderer.rulesOpen) return ui;
  const s = sim.getState();
  const { nodes, curves, boat, canal } = renderer.geometry;
  if (s.status !== 'playing') return;
  const choices = branches(p, false);
  const bridge = choices.find(q => distance(p, curves[q.edgeId].mid) <= 10 ||
    distance(p, curves[q.edgeId].deck) <= 10);
  if (bridge) return 'edge:' + bridge.edgeId;
  const label = renderer.edgeLabelAt(p);
  if (label) return 'edge:' + label;
  const closest = Object.keys(nodes).sort((a, b) => distance(p, nodes[a]) - distance(p, nodes[b]))[0];
  const d = distance(p, nodes[closest]);
  const level = sim.getCurrentLevel();
  if (closest === s.currentNodeId && d <= Math.max(44, boat * 46)) return 'node:' + closest;
  // Before crossing, non-adjacent anchored docks relocate the launch dock while
  // directly connected docks stay sail destinations consistent with Night 1.
  if (isAlternateDock(s, closest, level) && d <= Math.max(30, canal * 0.6)) return 'node:' + closest;
  if (d <= 36) {
    // Closing a forced loop can land on the previous dock (e.g. Night 1
    // after A → B). Only a complete return takes precedence over tap-to-undo.
    if (closest === s.steps.at(-1)?.fromNodeId) {
      const finish = forcedChainTo(level, s, 'node', closest);
      if (finish && finish.length >= 2 && finish.length + s.moves === s.totalEdges) return 'chain:' + finish.join(',');
      return 'ui_undo';
    }
    const edge = choices.find(q => q.dest === closest);
    if (edge) return 'edge:' + edge.edgeId;
    if (!s.moves) return 'node:' + closest;
  }
  if (choices.length && choices[0].dist <= Math.max(30, canal * 0.62)) return 'edge:' + choices[0].edgeId;
  // Skip the distant curve tests altogether at forks and dead ends.
  if (choices.filter(q => !q.blocked).length !== 1) return;
  if (d <= 36) {
    const chain = forcedChainTo(level, s, 'node', closest);
    if (chain && chain.length >= 2) return 'chain:' + chain.join(',');
  }
  let nearest = Math.max(28, canal * 0.58);
  let hit: string | undefined;
  for (const { id, from, to } of level.edges) {
    if (from === s.currentNodeId || to === s.currentNodeId || s.visitedEdgeIds.includes(id)) continue;
    const curve = curves[id];
    const dist = Math.min(distance(p, curve.mid), distance(p, curve.deck), curve.closest(p, from).dist);
    if (dist > nearest) continue;
    const chain = forcedChainTo(level, s, 'edge', id);
    if (chain && chain.length >= 2) {
      nearest = dist;
      hit = 'chain:' + chain.join(',');
    }
  }
  return hit;
}

function rejectCurrent(edgeId: string) {
  renderer.blockCurrent(edgeId);
  audio.playFogSub();
  haptics.trigger('fail', undefined, 'blocked_current');
}

function cross(p: Point, edgeId: string, reverse: boolean) {
  if (!gesture) return;
  const result = applyAction(reverse ? 'ui_undo' : 'edge:' + edgeId);
  if (!result.accepted) return;
  if (reverse) dragBackUndoCount++;
  const curve = renderer.geometry.curves[edgeId];
  const nearest = curve.closest(p, sim.getState().currentNodeId).progress;
  gesture.lock = { edgeId, nearest, justCommittedAt: performance.now(), leftMidpointDeadband: nearest <= 0.42 };
  renderer.setPointer(undefined, undefined, true);
}

function dragTo(p: Point) {
  if (!gesture?.dragging) return;
  const s = sim.getState();
  if (s.status === 'won' || s.status === 'charm_select') return;
  const options = branches(p, true);
  const lock = gesture.lock;
  const same = lock && options.find(q => q.edgeId === lock.edgeId);
  if (lock && same) {
    lock.nearest = Math.min(lock.nearest, same.progress);
    if (lock.nearest <= 0.42) lock.leftMidpointDeadband = true;
  }
  const branch = options.find(q => q.snap || q.dist <= (q.reverse ? 48 : 46));
  if (!branch || branch.progress < 0.035) {
    gesture.blocked = undefined;
    renderer.setDragPreview();
    return;
  }
  if (branch.blocked) {
    if (branch.progress >= 0.24 && gesture.blocked !== branch.edgeId) {
      gesture.blocked = branch.edgeId;
      rejectCurrent(branch.edgeId);
    }
    renderer.setDragPreview();
    return;
  }
  gesture.blocked = undefined;
  // Committing at 46% projects the very same sample to 54% in reverse.
  // Arm on the far side, or on a decisive retreat past the near side if
  // the player turned mid-span. Snapping to a dock always takes priority.
  if (!branch.snap && lock && branch === same && !lock.leftMidpointDeadband) {
    const { a, b } = renderer.geometry.curves[branch.edgeId];
    // A full ±8 CSS-pixel wobble can span more than 10% of a short canal.
    if ((branch.progress - lock.nearest) * distance(a, b) <= 16) {
      renderer.setDragPreview();
      return;
    }
  }
  renderer.setDragPreview(branch.edgeId, branch.progress, p);
  if (branch.snap || branch.progress >= (branch.reverse || branch === same ? 0.52 : 0.46)) {
    cross(p, branch.edgeId, branch.reverse);
  }
}

window.addEventListener('pointerdown', cancelAutoSail, true);
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  const p = pointer(event);
  // A second finger can open help and cancel an in-progress drag. Presses
  // inside the book never reach the board, even between animation frames.
  const id = hitTest(p);
  if (renderer.rulesOpen || id === 'ui_help' || id === 'ui_tutorial_skip') {
    event.preventDefault();
    if (id && (event.isPrimary || id === 'ui_help')) {
      audio.unlock();
      lastPointerPos = p;
      applyAction(id);
    }
    return;
  }
  if (!event.isPrimary || gesture) return;
  const playing = sim.getState().status === 'playing';
  if (playing) renderer.dismissLaunchIntro();
  audio.unlock();
  lastPointerPos = p;
  if (playing) suppressHoverAt = undefined;
  if (!id?.startsWith('tag:') && renderer.dismissTag(id ? p : undefined)) return;
  if (!id) {
    if (sim.getState().status === 'won' && !renderer.isWinCardInteractive()) return;
    misclickCount++;
    return;
  }
  event.preventDefault();
  if (id.startsWith('edge:') && !sim.canTraverseEdge(id.slice(5))) {
    rejectCurrent(id.slice(5));
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  if (id.startsWith('node:') || id === 'ui_hint' || id === 'ui_reset' || id === 'ui_next') {
    haptics.trigger('tap', undefined, id);
  }
  const dragging = id.startsWith('edge:') || id.startsWith('node:');
  gesture = { id: event.pointerId, dragging };
  if (id.startsWith('chain:')) {
    renderer.setPointer();
    suppressHoverAt = p;
    autoSail(id.slice(6).split(','));
    return;
  }
  renderer.setPointer(id, id, dragging);
  if (dragging) {
    if (id.startsWith('node:') && id.slice(5) !== sim.getState().currentNodeId) {
      applyAction('start:' + id.slice(5));
    } else if (id.startsWith('edge:')) {
      cross(p, id.slice(5), false);
    } else {
      audio.playWaterSplash();
    }
  } else {
    applyAction(id);
  }
});

canvas.addEventListener('pointermove', event => {
  if (!event.isPrimary || (gesture && event.pointerId !== gesture.id)) return;
  const p = pointer(event);
  lastPointerPos = p;
  if (!gesture) {
    // A touch that started off a target can slide over a dock, but cannot hover.
    if (event.buttons === 0 && event.pointerType !== 'touch') {
      if (suppressHoverAt && distance(p, suppressHoverAt) < 10) return;
      suppressHoverAt = undefined;
      if (event.pointerType === 'mouse') renderer.setMouseHover(p, hitTest(p));
      else renderer.setPointer(hitTest(p));
    }
  } else if (gesture.dragging) {
    const samples = event.getCoalescedEvents?.();
    if (samples?.length) for (const sample of samples) dragTo(pointer(sample));
    else dragTo(p);
  }
});
canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  cancelGesture();
  if (event.pointerType === 'mouse' && !suppressHoverAt) {
    const p = pointer(event);
    renderer.setMouseHover(p, hitTest(p));
  }
});
for (const type of ['pointercancel', 'lostpointercapture'] as const) {
  canvas.addEventListener(type, event => {
    if (event.pointerId === gesture?.id) cancelGesture();
  });
}
canvas.addEventListener('pointerleave', () => {
  suppressHoverAt = undefined;
  lastPointerPos = undefined;
  if (!gesture) renderer.setPointer();
});

attachDebugBridge({
  version: '1.0',
  getHapticsLog: () => haptics.getLog(),
  getAudioLog: () => audio.getAudioLog(),
  getTelemetry,
  setHapticsEnabled,
  getState: () => sim.getState(),
  getInteractiveTargets: () => renderer.getInteractiveTargets(),
  getOptimalRoute: () => renderer.getOptimalRoute(),
  loadLevel(level) {
    if (renderer.rulesOpen) return;
    cancelAutoSail();
    cancelGesture();
    suppressHoverAt = undefined;
    lastPointerPos = undefined;
    haptics.stop();
    useCurrentBoard();
    const before = sim.getState();
    sim.reset(level, true);
    renderer.resetLaunchIntro();
    audio.setLevelKey(sim.getState().level);
    saveCheckpoint();
    renderer.onAction(before);
  },
  resetLevel() { cancelGesture(); applyAction('ui_reset'); },
  applyAction(id) { cancelGesture(); return applyAction(id); },
});

let lastTime = performance.now();
function loop(now: number) {
  const rawMs = Math.max(0, now - lastTime);
  lastTime = now;
  frameDeltas[frameCount % 240] = Math.min(rawMs, 250);
  frameCount++;
  const dt = renderer.rulesOpen ? 0 : Math.min(rawMs / 1000, 0.05);
  if (!renderer.rulesOpen) sim.tick(dt);
  renderer.render(dt, audio.isUserMuted(), haptics.isEnabled());
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
