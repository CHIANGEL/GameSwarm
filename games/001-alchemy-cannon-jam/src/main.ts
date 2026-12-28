import { ProceduralAudio } from './audio/synth';
import { GameSimulation } from './core/simulation';
import type { BoardBlock, Position, SimEvent } from './core/types';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer } from './render/canvasRenderer';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const sim = new GameSimulation();
const audio = new ProceduralAudio();
let state = sim.getState();
const renderer = new CanvasRenderer(canvas, state);
const saveKey = 'alchemy-cannon-jam:completed';
try {
  const saved: unknown = JSON.parse(localStorage.getItem(saveKey) ?? '[]');
  if (Array.isArray(saved)) {
    for (const level of saved) if (Number.isInteger(level) && level > 0 && level <= state.maxLevels) renderer.stars.add(level);
  }
} catch { /* Storage may be disabled in embedded games. Keep stars in memory. */ }

function playEvents(events: SimEvent[]) {
  // Each shot is followed by its own shatter, including simultaneous salvos.
  let combo = state.combo;
  for (const ev of events) {
    switch (ev.type) {
      case 'block_moved': audio.playSlide(); break;
      case 'sand_drain': audio.playSandPour(0.32); break;
      case 'cannon_charged': audio.playCannonReady(); break;
      case 'cannon_fire':
        combo = ev.combo;
        audio.playCannonShot(combo);
        break;
      case 'voxel_shatter': audio.playVoxelShatter(combo); break;
      case 'ice_melt': audio.playIceMelt(); break;
      case 'gate_unlock': audio.playKeyUnlock(); break;
      case 'slot_jam_warn': audio.playSlotWarn(); break;
      case 'level_won':
        audio.playWin();
        renderer.stars.add(ev.level);
        try { localStorage.setItem(saveKey, JSON.stringify([...renderer.stars])); } catch { /* Session only. */ }
        break;
      case 'level_lost': audio.playLose(); break;
    }
  }
}

interface Press {
  pointer: number;
  x: number;
  y: number;
  button?: string;
  block?: BoardBlock;
  anchor: Position;
  moved: boolean;
}
let press: Press | undefined;
let fastForward = false;

function release() {
  const id = press?.pointer;
  press = undefined;
  renderer.drag = undefined;
  renderer.pressed = '';
  if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

function paint(dt = 0) {
  const events = sim.drainEvents();
  state = sim.getState();
  if (state.status !== 'playing' && renderer.drag) release();
  playEvents(events);
  renderer.render(state, dt, events, audio.isMuted());
}

function loadLevel(level: number) {
  release();
  fastForward = false;
  sim.reset(level);
  renderer.reset(sim.getState());
  paint();
}

function action(id: string) {
  if (id.startsWith('level:')) return loadLevel(Number(id.slice(6)));
  if (id === 'ui:next') return loadLevel(state.level === state.maxLevels ? 1 : state.level + 1);
  if (id === 'ui:retry') return loadLevel(state.level);
  if (id === 'ui:levels' || id === 'ui:close') renderer.selecting = !renderer.selecting;
  else if (id === 'ui:mute') audio.toggleMute();
  else if (id === 'ui:fast') fastForward = true;
  else {
    const result = sim.applyAction(id);
    if (result.accepted && id.startsWith('tool:')) audio.playToolUse();
    if (result.accepted && id === 'tool:undo') {
      fastForward = false;
      renderer.reset(sim.getState());
    }
  }
  paint();
}

function pointerPosition(e: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

canvas.addEventListener('pointerdown', e => {
  if (press || !e.isPrimary || e.button !== 0) return;
  audio.unlock();
  const { x, y } = pointerPosition(e);
  const button = renderer.controlAt(x, y);
  if (!button && renderer.selecting) {
    if (renderer.outsideModal(x, y)) action('ui:close');
    return;
  }
  const block = button ? undefined : renderer.blockAt(x, y);
  if (!button && (!block || block.iceCount || block.draining)) return;
  canvas.setPointerCapture(e.pointerId);
  press = {
    x, y, pointer: e.pointerId, block, button: button?.id, moved: false,
    anchor: { r: block?.r ?? 0, c: block?.c ?? 0 },
  };
  if (button) renderer.pressed = button.id;
  if (block) {
    const reachable = sim.getReachablePositions(block.id);
    renderer.drag = { id: block.id, r: block.r, c: block.c, reachable, gateId: sim.findDrainPath(block.id)?.gateId };
  }
});

// Consume long pointer jumps one edge at a time. Membership in the flood fill alone
// cannot prevent crossing a wall when its far side is reachable via a detour.
function dragTo(e: PointerEvent) {
  const p = press, drag = renderer.drag;
  if (!p?.block || !drag || e.pointerId !== p.pointer) return;
  const { block, anchor } = p;
  const { x, y } = pointerPosition(e);
  const dx = x - p.x, dy = y - p.y;
  if (!p.moved && Math.hypot(dx, dy) < 10) return;
  p.moved = true;
  const col = block.c + dx / renderer.cell, row = block.r + dy / renderer.cell;
  const valid = (r: number, c: number) => drag.reachable.some(a => a.r === r && a.c === c);
  const tryDrain = (entered: boolean) => {
    if (!state.cannons.includes(null)) return false;
    const gate = sim.findMatchingGateAt(block, anchor.r, anchor.c);
    if (!gate) return false;
    const outward = { left: -dx, right: dx, top: -dy, bottom: dy }[gate.side];
    if (!entered && outward < 10) return false;
    release();
    action('drain:' + block.id + ':' + gate.id);
    return true;
  };
  if (tryDrain(false)) return;
  drag.r = anchor.r;
  drag.c = anchor.c;
  for (;;) {
    const dr = row - anchor.r, dc = col - anchor.c;
    const vr = dr !== 0 && valid(anchor.r + Math.sign(dr), anchor.c);
    const vc = dc !== 0 && valid(anchor.r, anchor.c + Math.sign(dc));
    if (!vr && !vc) break;
    const horizontal = vc && (!vr || Math.abs(dc) >= Math.abs(dr));
    const delta = horizontal ? dc : dr;
    const axis = horizontal ? 'c' : 'r';
    if (Math.abs(delta) <= 0.5) {
      drag[axis] = anchor[axis] + delta;
      break;
    }
    anchor[axis] += Math.sign(delta);
    drag[axis] = anchor[axis];
    if (tryDrain(true)) return;
  }
}

canvas.addEventListener('pointermove', e => {
  if (!press && e.pointerType === 'mouse') {
    const { x, y } = pointerPosition(e);
    const b = renderer.blockAt(x, y);
    canvas.style.cursor = renderer.controlAt(x, y) ? 'pointer' : b && !b.iceCount ? 'grab' : 'default';
  }
  dragTo(e);
});
canvas.addEventListener('pointerup', e => {
  if (press?.pointer !== e.pointerId) return;
  dragTo(e);
  if (!press) return; // Drained on the last segment.
  const { button, block, anchor, moved } = press;
  release();
  if (button) {
    const { x, y } = pointerPosition(e);
    if (renderer.controlAt(x, y)?.id === button) action(button);
  } else if (block) {
    if (!moved) action('tap_block:' + block.id);
    else if (block.r !== anchor.r || block.c !== anchor.c) action('slide:' + block.id + ':' + anchor.r + ':' + anchor.c);
  }
});
for (const name of ['pointercancel', 'lostpointercapture'] as const) {
  canvas.addEventListener(name, e => { if (press?.pointer === e.pointerId) release(); });
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
function autoMute() {
  release();
  audio.setAutoMuted(true);
}
function syncMute() {
  if (document.hidden || !document.hasFocus()) autoMute();
  else audio.setAutoMuted(false);
}
window.addEventListener('pagehide', autoMute);
window.addEventListener('blur', autoMute);
window.addEventListener('focus', syncMute);
window.addEventListener('pageshow', syncMute);
document.addEventListener('visibilitychange', syncMute);
window.addEventListener('resize', () => {
  release();
  renderer.resize();
  paint();
});
syncMute();
paint();
attachDebugBridge(sim, renderer, canvas, loadLevel);

let lastTime = performance.now();
function loop(now: number) {
  const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
  lastTime = now;
  if (!renderer.selecting && !document.hidden) {
    sim.tick(dt);
    if (fastForward && !state.blocks.length) sim.tick(dt);
  }
  paint(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
