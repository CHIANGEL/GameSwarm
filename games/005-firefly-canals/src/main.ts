import { ProceduralAudio } from './audio/synth';
import { GameSimulation } from './core/simulation';
import type { CoreActionResult, CoreState, Point2D as Point } from './core/types';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer, distance } from './render/canvasRenderer';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const sim = new GameSimulation();
const renderer = new CanvasRenderer(canvas, sim);
const audio = new ProceduralAudio();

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

function applyAction(id: string): CoreActionResult {
  const before = sim.getState();
  let result: CoreActionResult;
  if (id === 'ui_mute' || (id === 'ui_next' && before.status === 'won' && before.level === before.maxLevels)) {
    if (id === 'ui_mute') audio.toggleUserMuted();
    else sim.reset(1, true);
    const { score, status, combo } = sim.getState();
    result = { accepted: true, score, status, combo, clearedCount: 0 };
  } else {
    result = id.startsWith('edge:') ? sim.tryTraverseEdge(id.slice(5)) : sim.applyAction(id);
  }
  const s = sim.getState();
  if (before.lastEvent.seq !== s.lastEvent.seq) renderer.onAction(before);
  if (id === 'ui_mute' || id === 'ui_reset' || id === 'ui_next' || id === 'ui_hint') audio.playClick();
  if (!result.accepted || id === 'ui_mute') return result;

  const { edgeId, type } = s.lastEvent;
  if (type === 'undo') audio.playUndo();
  if (type === 'start_change') audio.playWaterSplash();
  if (id.startsWith('charm:')) audio.playCharmPick();
  if (result.bridgeOp === 'add') audio.playMarimbaAdd(result.combo);
  if (result.bridgeOp === 'sub') audio.playFogSub();
  if (result.bridgeOp === 'mul') {
    const edge = sim.getCurrentLevel().edges.find(e => e.id === edgeId)!;
    audio.playWindChimeMul(edge.bridge.value, result.combo);
  }
  if (type === 'win') {
    audio.playWin();
    saveProgress(s);
  } else if (type === 'lose') {
    audio.playDizzy();
  }
  return result;
}

interface Gesture {
  id: number;
  dragging: boolean;
  // At the midpoint the same pointer is already halfway back along the
  // return curve. Require fresh travel before accepting a reversal.
  lock?: { edgeId: string; until: number; nearest: number };
}
let gesture: Gesture | undefined;

function cancelGesture() {
  if (gesture && canvas.hasPointerCapture(gesture.id)) canvas.releasePointerCapture(gesture.id);
  gesture = undefined;
  renderer.setPointer();
}

function syncAutoMute() {
  const away = document.hidden || !document.hasFocus();
  audio.setAutoMuted(away);
  if (away) cancelGesture();
}
document.addEventListener('visibilitychange', syncAutoMute);
window.addEventListener('focus', syncAutoMute);
window.addEventListener('pageshow', syncAutoMute);
for (const type of ['blur', 'pagehide']) {
  window.addEventListener(type, () => {
    audio.setAutoMuted(true);
    cancelGesture();
  });
}
window.addEventListener('resize', () => {
  cancelGesture();
  renderer.resize();
});
window.addEventListener('keydown', () => audio.unlock());
syncAutoMute();

function pointer(event: PointerEvent): Point {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function branches(p: Point, includeBack: boolean) {
  const { nodes, curves } = renderer.geometry;
  const { currentNodeId, steps } = sim.getState();
  const options = sim.getAvailableOutgoingEdges();
  const back = steps.at(-1);
  if (includeBack && back) options.push(curves[back.edgeId].edge);
  return options.map(edge => {
    const dest = edge.from === currentNodeId ? edge.to : edge.from;
    const reverse = edge.id === back?.edgeId;
    const { dist, progress } = curves[edge.id].closest(p, currentNodeId);
    const snap = distance(p, nodes[dest]) <= (reverse ? 34 : 36);
    return { edgeId: edge.id, dest, reverse, dist, progress, snap };
  }).sort((a, b) => a.dist - b.dist);
}

function hitTest(p: Point) {
  const ui = renderer.controlAt(p);
  if (ui) return ui;
  const s = sim.getState();
  const { nodes, curves, boat, canal } = renderer.geometry;
  if (s.status !== 'playing') return;
  const choices = branches(p, false);
  const bridge = choices.find(q => distance(p, curves[q.edgeId].mid) <= 10);
  if (bridge) return 'edge:' + bridge.edgeId;
  const label = renderer.edgeLabelAt(p);
  if (label) return 'edge:' + label;
  const closest = Object.keys(nodes).sort((a, b) => distance(p, nodes[a]) - distance(p, nodes[b]))[0];
  const d = distance(p, nodes[closest]);
  if (closest === s.currentNodeId && d <= Math.max(44, boat * 46)) return 'node:' + closest;
  if (d <= 36) {
    if (closest === s.steps.at(-1)?.fromNodeId) return 'ui_undo';
    const edge = choices.find(q => q.dest === closest);
    if (edge) return 'edge:' + edge.edgeId;
    if (!s.moves) return 'node:' + closest;
  }
  if (choices.length && choices[0].dist <= Math.max(30, canal * 0.62)) return 'edge:' + choices[0].edgeId;
}

function cross(p: Point, edgeId: string, reverse: boolean) {
  if (!gesture) return;
  const result = applyAction(reverse ? 'ui_undo' : 'edge:' + edgeId);
  if (!result.accepted) return;
  const curve = renderer.geometry.curves[edgeId];
  gesture.lock = {
    edgeId, until: performance.now() + (reverse ? 0 : 180),
    nearest: curve.closest(p, sim.getState().currentNodeId).progress,
  };
  renderer.setPointer(undefined, undefined, true);
}

function dragTo(p: Point) {
  if (!gesture?.dragging) return;
  const s = sim.getState();
  if (s.status === 'won' || s.status === 'charm_select') return;
  const options = branches(p, true);
  const lock = gesture.lock;
  if (lock) {
    const same = options.find(q => q.edgeId === lock.edgeId);
    if (same) lock.nearest = Math.min(lock.nearest, same.progress);
  }
  const branch = options.find(q => q.snap || q.dist <= (q.reverse ? 48 : 46));
  if (!branch || branch.progress < 0.035 ||
      (branch.edgeId === lock?.edgeId &&
       (performance.now() < lock.until || branch.progress <= lock.nearest + 0.035))) {
    renderer.setDragPreview();
    return;
  }
  renderer.setDragPreview(branch.edgeId, branch.progress);
  if (branch.snap || branch.progress >= (branch.reverse ? 0.45 : 0.46)) {
    cross(p, branch.edgeId, branch.reverse);
  }
}

canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || gesture) return;
  audio.unlock();
  const p = pointer(event);
  const id = hitTest(p);
  if (!id) return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  const dragging = id.startsWith('edge:') || id.startsWith('node:');
  gesture = { id: event.pointerId, dragging };
  renderer.setPointer(id, id, dragging);
  if (dragging) {
    if (id.startsWith('node:') && id.slice(5) !== sim.getState().currentNodeId) {
      applyAction(id);
    } else {
      audio.playWaterSplash();
      if (id.startsWith('edge:')) cross(p, id.slice(5), false);
    }
  } else {
    applyAction(id);
  }
});

canvas.addEventListener('pointermove', event => {
  if (!event.isPrimary || (gesture && event.pointerId !== gesture.id)) return;
  if (!gesture) {
    renderer.setPointer(hitTest(pointer(event)));
  } else if (gesture.dragging) {
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) dragTo(pointer(sample));
  }
});
canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  cancelGesture();
  if (event.pointerType === 'mouse') renderer.setPointer(hitTest(pointer(event)));
});
for (const type of ['pointercancel', 'lostpointercapture'] as const) {
  canvas.addEventListener(type, event => {
    if (event.pointerId === gesture?.id) cancelGesture();
  });
}
canvas.addEventListener('pointerleave', () => {
  if (!gesture) renderer.setPointer();
});

attachDebugBridge({
  version: '1.0',
  getState: () => sim.getState(),
  getInteractiveTargets: () => renderer.getInteractiveTargets(),
  getOptimalRoute: () => renderer.getOptimalRoute(),
  loadLevel(level) {
    cancelGesture();
    const before = sim.getState();
    sim.reset(level, true);
    renderer.onAction(before);
  },
  resetLevel() { cancelGesture(); applyAction('ui_reset'); },
  applyAction(id) { cancelGesture(); return applyAction(id); },
});

let lastTime = performance.now();
function loop(now: number) {
  const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
  lastTime = now;
  sim.tick(dt);
  renderer.render(dt, audio.isMuted());
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
