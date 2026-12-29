import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { campaignFields, clampLevel, loadCampaign, save, useCurrentBoard } from './progress';
import type { GameSimulation } from './core/simulation';
import { forcedChainTo } from './core/solver';
import type { CoreActionResult, DragTrackingTelemetry, Point2D as Point } from './core/types';
import { attachDebugBridge, type GameTelemetry } from './debug/debugBridge';
import { CanvasRenderer, DOCK_HOLD_MS, distance, isAlternateDock } from './render/canvasRenderer';
import { Tutorial } from './tutorial';

const sessionStart = performance.now();
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
let sim: GameSimulation;
let renderer: CanvasRenderer;
let tutorial: Tutorial;
let audio: ProceduralAudio;
let haptics: HapticsController;

function saveCheckpoint() {
  save.patch(campaignFields(sim));
}

function setHapticsEnabled(enabled: boolean) {
  haptics.setEnabled(enabled);
  save.patch({ hapticsEnabled: enabled });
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
    coreActionButtons: 0,
    oneFingerCompleteLoop: true,
    onboardingSpotlight: renderer.getOnboardingSpotlight(),
    impactJuice: { ...renderer.getImpactTelemetry(), ...audio.getImpactTelemetry() },
    rulesOpen: renderer.rulesOpen,
    levelsOpen: renderer.levelsOpen,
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

function unlockFeedback() {
  audio.unlock();
  haptics.flushOnGesture();
}

function clearFeedback() {
  audio.clearPending();
  haptics.clearPending();
}

function handleLevelMenu(id: string): CoreActionResult {
  const before = sim.getState();
  if (before.status === 'charm_select') return uiResult(false);
  cancelGesture();
  suppressHoverAt = lastPointerPos && { ...lastPointerPos };
  if (id === 'ui_levels') {
    renderer.showLevels(before.chapter);
  } else if (id.startsWith('ui_chapter:')) {
    if (!renderer.showLevels(Number(id.split(':')[1]))) return uiResult(false);
  } else {
    if (id.startsWith('ui_select_level:')) {
      const level = Number(id.split(':')[1]);
      if (!renderer.canSelectLevel(level)) return uiResult(false);
      useCurrentBoard();
      if (!sim.selectLevel(level)) return uiResult(false);
      clearFeedback();
      renderer.beginNight();
      renderer.onAction(before);
      audio.setLevelKey(level);
      saveCheckpoint();
    } else if (id !== 'ui_levels_close' && id !== 'ui_levels_resume') {
      return uiResult(false);
    }
    renderer.closeLevels();
    lastTime = performance.now();
  }
  audio.playClick();
  haptics.trigger('tap', undefined, id);
  return uiResult(true);
}

function applyAction(id: string, glideDuration?: number): CoreActionResult {
  const replayTutorial = id === 'ui_replay_tutorial';
  const leaveRules = id === 'ui_help_close' || replayTutorial;
  if (renderer.rulesOpen !== leaveRules) return uiResult(false);
  cancelAutoSail();
  if (id === 'ui_levels' || renderer.levelsOpen) return handleLevelMenu(id);
  const before = sim.getState();
  if (id === 'ui_help' || leaveRules || id === 'ui_tutorial_skip') {
    cancelGesture();
    suppressHoverAt = lastPointerPos && { ...lastPointerPos };
    if (id === 'ui_tutorial_skip') {
      if (!renderer.tutorialActive) return uiResult(false);
      tutorial.record('skip');
      renderer.refreshTutorial();
    } else {
      renderer.setRulesOpen(!leaveRules);
      if (leaveRules) lastTime = performance.now();
    }
    if (!replayTutorial) {
      audio.playClick();
      haptics.trigger('tap', undefined, id);
      return uiResult(true);
    }
    tutorial.record('replay');
    useCurrentBoard();
  }
  if (id === 'ui_reset' && before.status !== 'charm_select') useCurrentBoard();
  let result: CoreActionResult;
  const replay = replayTutorial || (id === 'ui_next' && before.status === 'won' && before.level === before.maxLevels);
  if (id === 'ui_mute' || id === 'ui_haptics' || replay || id.startsWith('tag:')) {
    if (id === 'ui_mute') save.patch({ soundEnabled: !audio.toggleUserMuted() });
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
  if (s.level !== before.level || replayTutorial || (result.accepted && id.startsWith('level:'))) renderer.beginNight();
  // A modal closes on press. Its release must not point at a bridge underneath.
  const leftModal = (before.status === 'won' || before.status === 'charm_select') && s.status === 'playing';
  if (leftModal || s.level !== before.level) {
    renderer.setPointer();
    suppressHoverAt = lastPointerPos && { ...lastPointerPos };
  }
  if (before.lastEvent.seq !== s.lastEvent.seq) renderer.onAction(before, glideDuration);
  if (!result.accepted) return result;
  const changed = s.lastEvent.seq !== before.lastEvent.seq;
  if (s.level !== before.level || id === 'ui_next' || id === 'ui_retry_alt_dock' ||
      (changed && s.lastEvent.type === 'reset')) clearFeedback();
  const tap = replayTutorial || ['ui_retry_alt_dock', 'ui_hint', 'ui_reset', 'ui_next'].includes(id);
  if (tap || id === 'ui_mute' || id === 'ui_haptics') audio.playClick();
  if (tap) haptics.trigger('tap', undefined, id);
  if (!changed) return result;
  const { edgeId, type } = s.lastEvent;
  if (type === 'reset' || s.level !== before.level) audio.setLevelKey(s.level);
  // Retry and Undo also leave a win, even when the Night number stays the same.
  if (type === 'win' || type === 'charm' || before.status === 'won' || s.level !== before.level || replayTutorial) {
    saveCheckpoint();
  }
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
      : bridge.op === 'div' ? audio.playWhirlpoolDiv(result.combo)
      : bridge.op === 'sub' ? audio.playFogSub(result.combo) : audio.playWindChimeMul(bridge.value, result.combo);
    if (payouts) audio.playCharmProc(payouts, bridgeStart);
    const unlocked = before.score < s.targetScore && s.score >= s.targetScore;
    if (unlocked) audio.playThresholdUnlock();

    // A finishing bridge still sounds, but the outcome owns the vibration.
    if (type === 'move') {
      const kind = bridge.op === 'add' ? 'charge' : bridge.op === 'mul' ? 'combo' : 'hit';
      if (unlocked) haptics.triggerThresholdUnlock(edgeId);
      else if (bridge.op === 'div') haptics.triggerDiv(edgeId);
      else if (payouts) haptics.triggerCharmProc(kind);
      else if (kind === 'combo') haptics.triggerCombo(bridge.value >= 3, edgeId);
      else haptics.trigger(kind, undefined, edgeId);
    }
  }
  if (type === 'win') {
    if (s.level === 1) tutorial.record('complete');
    audio.playWin(s.isMasterDock, result.combo);
    haptics.triggerWin(s.isMasterDock);
  } else if (type === 'lose') {
    audio.playDizzy();
    haptics.trigger('fail', undefined, s.lossReason);
  }
  return result;
}

interface Gesture {
  id: number;
  downPos: Point;
  downTarget: string;
  downTime: number;
  holdDock?: string;
  hasDragged: boolean;
  arrival?: { edgeId: string; nearest: number };
  lastTime: number;
  blocked?: string;
}
let gesture: Gesture | undefined;
const tracking: DragTrackingTelemetry & { minCommitT: number | null } = {
  minCommitT: null,
  samplesCount: 0, maxLagT: 0, maxJumpDeltaT: 0, commitProgressT: null, lastCommitProgressT: null,
  activeEdgeId: null, activePointerT: null, activeBoatT: null,
};

function endSegment() {
  tracking.activeEdgeId = null;
  tracking.activePointerT = tracking.activeBoatT = null;
  renderer.setDragPreview();
}

function cancelGesture() {
  if (gesture && canvas.hasPointerCapture(gesture.id)) canvas.releasePointerCapture(gesture.id);
  gesture = undefined;
  endSegment();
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

function keyDown(event: KeyboardEvent) {
  unlockFeedback();
  cancelAutoSail();
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (renderer.levelsOpen) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) applyAction('ui_levels_close');
    }
    return;
  }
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
}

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
    const curve = curves[edge.id];
    const { dist, progress } = curve.closest(p, currentNodeId);
    const snap = distance(p, nodes[dest]) <= Math.min(28, curve.length * 0.14);
    const blocked = edge.directed && edge.to === currentNodeId && !reverse;
    return { edgeId: edge.id, dest, reverse, dist, progress, snap, blocked };
  }).sort((a, b) => a.dist - b.dist);
}

function hitTest(p: Point) {
  const ui = renderer.controlAt(p);
  if (ui || renderer.paused) return ui;
  const s = sim.getState();
  const { nodes, curves, boat, canal, lift } = renderer.geometry;
  if (s.status !== 'playing') return;
  const closest = Object.keys(nodes).sort((a, b) => distance(p, nodes[a]) - distance(p, nodes[b]))[0];
  const d = distance(p, nodes[closest]);
  const level = sim.getCurrentLevel();
  // A crowded fork's preview must never steal a press on the dock itself.
  if (d <= 18 && (closest === s.currentNodeId || isAlternateDock(s, closest, level))) return 'node:' + closest;
  const dock = nodes[s.currentNodeId];
  const face = { x: dock.x, y: dock.y - lift[s.currentNodeId] - 16 * boat };
  if (distance(p, face) <= 26 * boat) return 'node:' + s.currentNodeId;
  const choices = branches(p, false);
  const adjacent = choices.find(q => q.dest === closest && !q.blocked);
  if (d <= 18 && adjacent) return 'edge:' + adjacent.edgeId;
  const bridge = choices.find(q => distance(p, curves[q.edgeId].mid) <= 10 ||
    distance(p, curves[q.edgeId].deck) <= 10);
  if (bridge) return 'edge:' + bridge.edgeId;
  const label = renderer.edgeLabelAt(p);
  if (label) return 'edge:' + label;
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

function dragTo(p: Point, now: number) {
  if (!gesture) return;
  const g = gesture;
  if (!g.hasDragged) {
    if (distance(p, g.downPos) < 10) return;
    g.hasDragged = true;
    tracking.samplesCount = tracking.maxLagT = tracking.maxJumpDeltaT = 0;
    tracking.minCommitT = tracking.commitProgressT = null;
    renderer.setPointer(undefined, undefined, true);
    haptics.trigger('tap', undefined, 'drag_start');
  }
  const s = sim.getState();
  if (s.status === 'won' || s.status === 'charm_select') return;
  const options = branches(p, true);
  const nearest = options[0];
  if (!nearest) return;
  const active = options.find(q => q.edgeId === tracking.activeEdgeId);
  // Widen only an established stroke. A fresh fork selection and a deliberate
  // turn back toward the dock retain the original, tighter acquisition radius.
  const locked = active && (tracking.activePointerT ?? 0) >= 0.22;
  const branch = active && active.dist <= nearest.dist + (locked ? 9 : 2) ? active : nearest;
  const reach = locked && branch === active ? 58 : 48;
  if (!active && branch.dist > reach) return;
  const { edgeId, reverse, progress: pointerT } = branch;
  if (g.arrival) {
    // Samples still approaching the dock on the incoming canal aren't an undo.
    const gap = distance(p, renderer.geometry.nodes[s.currentNodeId]);
    g.arrival.nearest = Math.min(gap, g.arrival.nearest);
    if (gap <= 18 || pointerT < 0.08 || (edgeId === g.arrival.edgeId && gap <= g.arrival.nearest + 3)) {
      renderer.approachDock(edgeId === g.arrival.edgeId ? 1 - pointerT : 1);
      return;
    }
  }
  if (branch.blocked) {
    if (pointerT >= 0.24 && g.blocked !== edgeId) {
      g.blocked = edgeId;
      rejectCurrent(edgeId);
    }
    endSegment();
    return;
  }
  g.arrival = undefined;
  g.blocked = undefined;
  const previous = tracking.activeEdgeId === edgeId ? tracking.activeBoatT : null;
  const delta = Math.abs(pointerT - (previous ?? 0));
  const seconds = Math.max(1, now - g.lastTime) / 1000;
  const speed = Math.min(1, delta / seconds / 4);
  g.lastTime = now;
  const boatT = renderer.setDragPreview(edgeId, pointerT, p, speed);
  if (delta > 0) audio.playWaterGlide(speed);
  tracking.samplesCount++;
  tracking.activeEdgeId = edgeId;
  tracking.activePointerT = pointerT;
  tracking.activeBoatT = boatT;
  tracking.maxLagT = Math.max(tracking.maxLagT, Math.abs(boatT - pointerT));
  if (previous !== null) {
    tracking.maxJumpDeltaT = Math.max(tracking.maxJumpDeltaT, Math.abs(boatT - previous));
  }
  if (branch.dist > reach || pointerT < (branch.snap ? 0.85 : 0.90)) return;
  if (!applyAction(reverse ? 'ui_undo' : 'edge:' + edgeId, 0).accepted) return;
  if (reverse) dragBackUndoCount++;
  tracking.lastCommitProgressT = tracking.commitProgressT = pointerT;
  tracking.minCommitT = Math.min(tracking.minCommitT ?? 1, pointerT);
  g.arrival = { edgeId, nearest: distance(p, renderer.geometry.nodes[branch.dest]) };
  endSegment();
  renderer.approachDock(pointerT, edgeId, speed);
}

let lastTime: number;
function loop(now: number) {
  const rawMs = Math.max(0, now - lastTime);
  lastTime = now;
  frameDeltas[frameCount % 240] = Math.min(rawMs, 250);
  frameCount++;
  const dt = renderer.paused ? 0 : Math.min(rawMs / 1000, 0.05);
  if (!renderer.paused) sim.tick(dt);
  renderer.render(dt, audio.isUserMuted(), haptics.isEnabled());
  requestAnimationFrame(loop);
}

function pointerDown(event: PointerEvent) {
  unlockFeedback();
  if (event.button === 2 && event.pointerType === 'mouse' && !renderer.paused) {
    cancelGesture();
    applyAction('ui_undo');
    return;
  }
  if (event.button !== 0) return;
  const p = pointer(event);
  // A second finger can open either panel and cancel an in-progress drag.
  // Panel presses never reach the board, even between animation frames.
  const id = hitTest(p);
  const opensPanel = id === 'ui_help' || id === 'ui_levels';
  if (renderer.paused || opensPanel || id === 'ui_tutorial_skip') {
    event.preventDefault();
    if (id && (event.isPrimary || opensPanel)) {
      lastPointerPos = p;
      applyAction(id);
    }
    return;
  }
  if (!event.isPrimary || gesture) return;
  const playing = sim.getState().status === 'playing';
  if (playing) renderer.dismissLaunchIntro();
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
  const boardTarget = id.startsWith('edge:') || id.startsWith('node:') || id.startsWith('chain:');
  if (!boardTarget) {
    renderer.setPointer(id, id);
    applyAction(id);
    return;
  }
  const s = sim.getState();
  // A short tap sails to a neighbour. Holding that dock before the first
  // crossing also makes adjacent Euler starts reachable on touch screens.
  const holdDock = !s.moves && id.startsWith('edge:') ? s.validStartNodeIds.find(dock =>
    dock !== s.currentNodeId && distance(p, renderer.geometry.nodes[dock]) <= 24) : undefined;
  gesture = {
    id: event.pointerId, downPos: p, downTarget: id, downTime: event.timeStamp, holdDock,
    hasDragged: false, lastTime: event.timeStamp,
  };
  renderer.setPointer(id, id);
  if (holdDock) renderer.showDockHold(holdDock);
}

function pointerMove(event: PointerEvent) {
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
  } else {
    const samples = event.getCoalescedEvents?.();
    if (samples?.length) for (const sample of samples) dragTo(pointer(sample), sample.timeStamp);
    else dragTo(p, event.timeStamp);
  }
}

function pointerUp(event: PointerEvent) {
  // On touch the release may be the first activated event, even for HUD
  // controls that handled the whole action on press and created no gesture.
  unlockFeedback();
  if (!gesture && event.isPrimary && canvas.hasPointerCapture(event.pointerId)) {
    renderer.setPointer();
    return;
  }
  if (gesture?.id !== event.pointerId) return;
  const p = pointer(event);
  if (!lastPointerPos || distance(p, lastPointerPos) > 0.01) dragTo(p, event.timeStamp);
  const { hasDragged, downTarget, holdDock, downTime } = gesture;
  if (hasDragged) renderer.settleDrag();
  cancelGesture();
  if (!hasDragged) {
    if (holdDock && event.timeStamp - downTime >= DOCK_HOLD_MS) {
      applyAction('start:' + holdDock);
    } else if (downTarget.startsWith('chain:')) {
      suppressHoverAt = p;
      autoSail(downTarget.slice(6).split(','));
    } else if (downTarget.startsWith('node:')) {
      const dock = downTarget.slice(5);
      haptics.trigger('tap', undefined, downTarget);
      if (dock === sim.getState().currentNodeId) audio.playWaterSplash();
      else applyAction('start:' + dock);
    } else applyAction(downTarget);
  }
  if (event.pointerType === 'mouse' && !suppressHoverAt) {
    renderer.setMouseHover(p, hitTest(p));
  }
}

function interruptPlay() {
  cancelAutoSail();
  cancelGesture();
  suppressHoverAt = lastPointerPos = undefined;
  clearFeedback();
}

function jumpToLevel(level: number, clearCharms = false) {
  interruptPlay();
  if (renderer.rulesOpen) renderer.setRulesOpen(false);
  if (renderer.levelsOpen) renderer.closeLevels();
  useCurrentBoard();
  const before = sim.getState();
  sim.reset(clampLevel(level), clearCharms);
  renderer.beginNight();
  audio.setLevelKey(sim.getState().level);
  saveCheckpoint();
  renderer.onAction(before);
}

function hydrate(followCheckpoint = false) {
  const p = save.get();
  sim = loadCampaign(p, followCheckpoint);
  audio.setLevelKey(sim.getState().level);
  audio.setUserMuted(!p.soundEnabled);
  haptics.setEnabled(p.hapticsEnabled);
  renderer = new CanvasRenderer(canvas, sim, tutorial);
  lastTime = performance.now();
}

async function start() {
  await save.init();
  if (save.meta().pending) save.flush();
  audio = new ProceduralAudio();
  haptics = new HapticsController(() => audio.isAutoMuted());
  tutorial = new Tutorial(save);
  hydrate();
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
  window.addEventListener('keydown', keyDown);
  window.addEventListener('touchend', unlockFeedback, { passive: true });
  window.addEventListener('click', unlockFeedback);
  syncAutoMute();

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  window.addEventListener('pointerdown', cancelAutoSail, true);
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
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
    save: {
      get: () => save.get(),
      getState: () => save.get(),
      isDirty: () => save.meta().pending,
      getLastSavedAt: () => save.getLastSavedAt(),
      meta: () => save.meta(),
      flush: () => save.flush(),
      jumpToLevel: level => jumpToLevel(level),
      patch(changes) {
        const before = save.get();
        if (!save.patch(changes)) return;
        const p = save.get();
        if (p.currentLevel !== before.currentLevel || p.checkpointJson !== before.checkpointJson ||
            p.highestUnlockedLevel !== before.highestUnlockedLevel) {
          interruptPlay();
          hydrate(changes.currentLevel === undefined && changes.checkpointJson !== undefined);
          saveCheckpoint();
          return;
        }
        if (p.soundEnabled !== before.soundEnabled) audio.setUserMuted(!p.soundEnabled);
        if (p.hapticsEnabled !== before.hapticsEnabled) haptics.setEnabled(p.hapticsEnabled);
        if (p.tutorialCompleted !== before.tutorialCompleted || p.tutorialSkipped !== before.tutorialSkipped) {
          renderer.refreshTutorial();
        }
      },
      reset() {
        interruptPlay();
        save.reset();
        hydrate();
      },
    },
    getHapticsLog: () => haptics.getLog(),
    getAudioLog: () => audio.getAudioLog(),
    getTelemetry,
    getDragTrackingTelemetry: () => ({ ...tracking }),
    setHapticsEnabled,
    getState: () => sim.getState(),
    getInteractiveTargets: () => renderer.getInteractiveTargets(),
    getOptimalRoute: () => renderer.getOptimalRoute(),
    loadLevel(level) {
      if (renderer.paused) return;
      jumpToLevel(level, true);
    },
    resetLevel() { cancelGesture(); applyAction('ui_reset'); },
    applyAction(id) { cancelGesture(); return applyAction(id); },
  });
  requestAnimationFrame(loop);
}

void start();
