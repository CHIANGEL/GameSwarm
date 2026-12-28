import { HapticsEngine, type HapticEventName } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { slotForColor } from './core/rules';
import { GameSimulation, railTemporarilyFull } from './core/simulation';
import type { BoardBlock, Position, SimEvent } from './core/types';
import { attachDebugBridge, type GameTelemetry } from './debug/debugBridge';
import { CanvasRenderer, MECHANIC_TOAST_SEC, type TutorialView } from './render/canvasRenderer';

const sessionStart = performance.now();
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const sim = new GameSimulation();
const audio = new ProceduralAudio();
const haptics = new HapticsEngine();
let state = sim.getState();
const tutorialKey = 'juicy-critter-jam:tutorial_v5_done';
const seen = new Set<string>();
function flagged(key: string) {
  try { if (localStorage.getItem(key) === '1') seen.add(key); } catch { /* In-memory fallback. */ }
  return seen.has(key);
}
function flag(key: string, value = true) {
  if (value) seen.add(key);
  else seen.delete(key);
  try {
    if (value) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch { /* Session only. */ }
}

let completed = flagged(tutorialKey), skipped = false;
const tutorial: TutorialView = { step: 0, age: 0, slot: 0, mechanicToast: null, celebrate: false };
const renderer = new CanvasRenderer(canvas, state, tutorial);

function getTutorialState() {
  const { step, mechanicToast } = tutorial;
  const ids = ['done', 'load', 'front_fire', 'rotate_3d'] as const;
  return { active: !!step, step, stepId: ids[step], completed, skipped, mechanicToast };
}

function tutorialStep(step: TutorialView['step']) {
  tutorial.step = step;
  tutorial.age = 0;
  tutorial.celebrate = false;
  tutorial.mechanicToast = null;
}

function startTutorial() {
  tutorialStep(state.level === 1 && !completed ? 1 : 0);
  const showOnce = (name: string, message: string) => {
    const key = 'juicy-critter-jam:v5_seen_' + name;
    if (flagged(key)) return;
    flag(key);
    tutorial.mechanicToast = message;
  };
  // Jumping ahead in level select must not consume the earlier lessons.
  if (state.blocks.some(b => b.axisLock)) showOnce('rail', 'SLIDE ALONG ARROWS! 5TH COLOR: GRAPE FOX!');
  else if (state.blocks.some(b => b.hasKey)) showOnce('key', 'SLIDE KEY BLOCK OUT TO UNLOCK GATE!');
  else if (state.blocks.some(b => b.iceCount)) showOnce('ice', 'CLEAR BLOCKS TO THAW ICE COUNTDOWN!');
}

function finishTutorial(skip: boolean) {
  if (!tutorial.step) return;
  tutorialStep(0);
  skipped = skip;
  completed = true;
  tutorial.celebrate = !skip;
  flag(tutorialKey);
}

function updateTutorial(events: SimEvent[], dt: number) {
  tutorial.age += dt;
  // 60 capped updates of 0.05 s can sum to just below three seconds.
  if (tutorial.age + 1e-9 >= MECHANIC_TOAST_SEC || state.moves || state.meltsUsed) tutorial.mechanicToast = null;
  if (tutorial.age >= 1.4) tutorial.celebrate = false;
  if (!tutorial.step) return;
  if (state.status === 'won') return finishTutorial(false);
  for (const ev of events) {
    if (ev.type !== 'sand_drain') continue;
    if (tutorial.step === 1) {
      tutorial.slot = ev.slotIndex;
      tutorialStep(2);
    } else if (tutorial.step === 2) tutorialStep(3);
  }
  if (tutorial.step === 2 && tutorial.age >= 1.8) tutorialStep(3);
}
startTutorial();
const saveKey = 'juicy-critter-jam:completed';
try {
  const saved: unknown = JSON.parse(localStorage.getItem(saveKey) ?? '[]');
  // Legacy arrays only proved completion. Award one star until the next clear.
  for (let level = 1; level <= state.maxLevels; level++) {
    const entry = Array.isArray(saved) ? (saved.includes(level) ? { stars: 1, bestScore: 0 } : null)
      : saved && typeof saved === 'object' ? (saved as Record<number, unknown>)[level] : null;
    if (!entry || typeof entry !== 'object') continue;
    const { stars, bestScore, bestMoves } = entry as Record<string, unknown>;
    if (typeof stars === 'number' && typeof bestScore === 'number'
        && Number.isInteger(stars) && stars >= 1 && stars <= 3 && Number.isSafeInteger(bestScore) && bestScore >= 0) {
      const record = { stars, bestScore };
      renderer.records[level] = typeof bestMoves === 'number' && Number.isSafeInteger(bestMoves) && bestMoves > 0
        ? { ...record, bestMoves } : record;
    }
  }
} catch { /* Storage may be disabled in embedded games. Keep stars in memory. */ }

// Session metrics survive retries and level changes. Sort only when QA reads a snapshot.
const frameSamplesMs: number[] = [];
let nextSample = 0;
let firstRewardSec: number | null = null;
const actions = { dragAttempts: 0, dragSuccesses: 0, dragMissteps: 0, undoCount: 0, totalActions: 0 };

function getTelemetry(): GameTelemetry {
  const samples = [...frameSamplesMs].sort((a, b) => a - b);
  const sampleCount = samples.length;
  const elapsed = samples.reduce((sum, ms) => sum + ms, 0);
  const percentile = (p: number) => {
    if (!sampleCount) return 0;
    const index = (sampleCount - 1) * p, lo = Math.floor(index);
    return samples[lo] + (samples[Math.ceil(index)] - samples[lo]) * (index - lo);
  };
  return {
    ...actions, firstRewardSec, sampleCount, p50FrameMs: percentile(0.5), p95FrameMs: percentile(0.95),
    fpsEstimate: elapsed ? 1000 * sampleCount / elapsed : 0,
    webglActive: renderer.isWebGLActive(),
    audioUnlocked: audio.isUnlocked(), hapticsEnabled: haptics.isEnabled(), muted: audio.isMuted(),
  };
}

function playEvents(events: SimEvent[], tap: boolean, { pours, spawns }: ReturnType<CanvasRenderer['update']>) {
  if (!events.length && !tap && !pours && !spawns.length) return;
  const pulses: HapticEventName[] = [];
  for (const ev of spawns) {
    pulses.push('spawn');
    audio.playBlockSpawn(ev.ammo);
  }
  let combo = state.combo, melts = 0, unlock = false, poured = false, ready = false, warning = false;
  for (const ev of events) {
    if (firstRewardSec === null && (ev.type === 'sand_drain' || ev.type === 'voxel_shatter')) {
      firstRewardSec = (performance.now() - sessionStart) / 1000;
    }
    switch (ev.type) {
      case 'block_moved':
      case 'sand_drain':
        if (ev.type === 'sand_drain') {
          poured = true;
          if (ev.merged) {
            pulses.push('merge');
            audio.playCannonMerge(ev.ammo);
          }
        }
        if (ev.slideSec > 0) { pulses.push('slide'); audio.playSlide(); }
        break;
      case 'cannon_charged': ready = true; break;
      case 'cannon_fire':
        combo = ev.combo;
        pulses.push(combo >= 4 ? 'combo' : 'hit');
        audio.playCannonShot(combo);
        break;
      case 'voxel_shatter': audio.playVoxelShatter(combo); break;
      case 'ice_melt': melts++; break;
      case 'gate_unlock': unlock = true; break;
      case 'slot_jam_warn': warning = true; break;
      case 'level_won': {
        pulses.push('win');
        audio.playWin();
        const old = renderer.records[ev.level];
        renderer.records[ev.level] = {
          stars: Math.max(old?.stars ?? 0, state.starsEarned),
          bestScore: Math.max(old?.bestScore ?? 0, ev.score),
          bestMoves: Math.min(old?.bestMoves ?? state.moves, state.moves),
        };
        renderer.justCompletedAll = !old && Object.keys(renderer.records).length === state.maxLevels;
        try { localStorage.setItem(saveKey, JSON.stringify(renderer.records)); } catch { /* Session only. */ }
        break;
      }
      case 'level_lost': pulses.push('fail'); audio.playLose(); break;
    }
  }
  for (let i = 0; i < pours; i++) {
    pulses.push('charge');
    audio.playSandPour(0.18);
  }
  if (melts) { pulses.push('ice_melt'); audio.playIceMelt(melts); }
  if (unlock) { pulses.push('unlock'); audio.playKeyUnlock(poured ? 0.08 : 0); }
  if (state.status === 'playing') {
    if (warning) { pulses.push('warn'); audio.playSlotWarn(); }
    else if (ready) audio.playCannonReady();
  }
  // Include the release in the action batch so it cannot mask a stronger pulse.
  if (tap) pulses.push('tap');
  haptics.triggerBatch(pulses);
}

interface Press {
  pointer: number;
  x: number;
  y: number;
  button?: string;
  block?: BoardBlock;
  turn?: { timeMs: number; speed: number; interval: number; radians: number };
  anchor: Position;
  moved: boolean;
}
let press: Press | undefined;
let fastForward = false;
let spin = 0;

function release() {
  const id = press?.pointer;
  if (press?.turn && state.status === 'playing') sim.rotateTurntableBy(0);
  press = undefined;
  renderer.drag = undefined;
  renderer.pressed = '';
  if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

function syncSimulation(dt = 0, reset = false, tap = false, viaDrag = false) {
  // A drain also emits block_moved. Animate and sonify it only once.
  // A hand drag has already shown the path, including its chosen gate cell.
  const batch = sim.drainEvents();
  const events = batch.filter(ev => ev.type !== 'block_moved' ||
    !batch.some(d => d.type === 'sand_drain' && d.blockId === ev.blockId));
  if (viaDrag) {
    for (const ev of events) {
      if (ev.type !== 'block_moved' && ev.type !== 'sand_drain') continue;
      ev.path = ev.path.slice(-1);
      ev.slideSec = 0;
    }
  }
  state = sim.getState();
  if (reset) {
    renderer.reset(state);
    if (!tap) startTutorial();
    else if (tutorial.step && state.remainingVoxels === state.totalVoxels && state.cannons.every(c => !c)) tutorialStep(1);
  }
  if (reset || state.status !== 'playing' || renderer.selecting) spin = 0;
  if (state.status !== 'playing' && (renderer.drag || press?.turn)) release();
  updateTutorial(events, dt);
  const effects = renderer.update(state, dt, events);
  playEvents(events, tap, effects);
}

function redraw(reset = false) {
  syncSimulation(0, reset);
  renderer.render(audio.isMuted(), haptics.isEnabled());
}

function loadLevel(level: number) {
  release();
  fastForward = false;
  haptics.resetCombo();
  sim.reset(level);
  redraw(true);
}

function setRulesOpen(open: boolean) {
  if (renderer.rulesOpen === open) return;
  release();
  renderer.rulesOpen = open;
  lastTime = undefined;
  redraw();
}

function action(id: string) {
  actions.totalActions++;
  if (id !== 'ui:haptics' && id !== 'ui:autorotate' && (id.startsWith('ui:') || id.startsWith('level:'))) {
    haptics.trigger('tap');
  }
  if (id === 'ui:rules') return setRulesOpen(true);
  if (id === 'ui:close_rules' || id === 'ui:rules_x') return setRulesOpen(false);
  if (id === 'ui:replay_tutorial') {
    completed = skipped = false;
    flag(tutorialKey, false);
    return loadLevel(1);
  }
  if (id.startsWith('level:')) return loadLevel(Number(id.slice(6)));
  if (id === 'ui:next') return loadLevel(state.level === state.maxLevels ? 1 : state.level + 1);
  if (id === 'ui:retry') return loadLevel(state.level);
  if (id === 'ui:tutorial_skip') finishTutorial(true);
  else if (id === 'ui:skip') renderer.skipReveal();
  else if (id === 'ui:levels' || id === 'ui:close') renderer.selecting = !renderer.selecting;
  else if (id === 'ui:mute') audio.toggleMute();
  else if (id === 'ui:haptics') haptics.toggle();
  else if (id === 'ui:fast') fastForward = true;
  else {
    const result = sim.applyAction(id);
    if (id.startsWith('slide:') || id.startsWith('drain:')) {
      actions.dragAttempts++;
      if (result.accepted) actions.dragSuccesses++;
      else actions.dragMissteps++;
    }
    if (!result.accepted) {
      if (id.startsWith('tap_block:')) {
        const block = state.blocks.find(b => b.id === id.slice('tap_block:'.length));
        if (block && sim.findDrainPath(block.id)) warnIfFull(block);
      }
      return;
    }
    if (id.startsWith('tool:')) audio.playToolUse();
    if (id === 'ui:autorotate') spin = 0;
    if (id === 'tool:hint') renderer.pulseHint();
    if (id === 'tool:undo') {
      actions.undoCount++;
      fastForward = false;
    }
    return syncSimulation(0, id === 'tool:undo', true, id.startsWith('slide:') || id.startsWith('drain:'));
  }
  syncSimulation();
}

function warnIfFull(block: BoardBlock) {
  if (!railTemporarilyFull(state, block.color)) return;
  renderer.waitForSlot(block.color);
  haptics.trigger('warn');
}

function isOutsideViewport(x: number, y: number, rect: DOMRect): boolean {
  return x < 0 || y < 0 || x > rect.width || y > rect.height;
}

function pointerPosition(e: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  return { x, y, outside: isOutsideViewport(x, y, rect) };
}

function onStage(x: number, y: number) {
  const r = renderer.stageRect;
  return state.status === 'playing' && !renderer.selecting && !renderer.rulesOpen && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

function turnTo(p: Press, x: number, y: number, timeMs: number) {
  if (!p.turn) return;
  const angle = (x - p.x) * 0.011;
  if (angle) {
    sim.rotateTurntableBy(angle);
    p.turn.radians += angle;
    if (tutorial.step === 2) tutorialStep(3);
    if (tutorial.step === 3 && Math.abs(p.turn.radians) >= 0.175) finishTutorial(false);
  }
  if (y !== p.y) renderer.adjustPitch((y - p.y) * 0.8 / renderer.stageRect.h);
  // Smooth movement over 40 ms. Allow one input interval for a release
  // at the same coordinates, even on devices delivering sparse events.
  const elapsed = Math.max(1, timeMs - p.turn.timeMs);
  if (x === p.x && y === p.y) {
    const hold = Math.max(0, elapsed - Math.min(210, p.turn.interval));
    p.turn.speed *= elapsed > 280 ? 0 : Math.exp(-hold / 40);
  } else {
    p.turn.speed += (angle * 1000 / elapsed - p.turn.speed) * (1 - Math.exp(-elapsed / 40));
    p.turn.interval = elapsed;
  }
  p.turn.timeMs = timeMs;
  p.x = x;
  p.y = y;
}

function advanceTurntable(dt: number) {
  if (press?.turn) {
    // A long hold pauses the platter without changing the user's auto-rotate setting.
    if (state.autoRotateResumeIn <= dt) sim.rotateTurntableBy(0);
  } else if (spin) {
    // Integrate the exponential exactly. Only direct manipulation resets the 1.8 s timer.
    const damping = 5.5;
    const next = spin * Math.exp(-damping * dt);
    sim.setTurntableAngle(sim.getTurntableAngle() + (spin - next) / damping);
    spin = Math.abs(next) < 0.01 ? 0 : next;
  }
}

canvas.addEventListener('pointerdown', e => {
  if (press || !e.isPrimary || e.button !== 0) return;
  audio.unlock();
  const { x, y } = pointerPosition(e);
  const button = renderer.controlAt(x, y);
  if (!button && renderer.rulesOpen) {
    if (renderer.outsideRules(x, y)) action('ui:close_rules');
    return;
  }
  if (!button && renderer.selecting) {
    if (renderer.outsideModal(x, y)) action('ui:close');
    return;
  }
  const block = button ? undefined : renderer.blockAt(x, y);
  const turning = !button && !block && onStage(x, y);
  if (button && !renderer.enabled(button.id)) return;
  // Only bind a press to what was visible on down. A later spawn cannot claim its release.
  if (!button && !turning && (!block || block.draining)) return;
  if (block?.iceCount) {
    renderer.knock(block);
    audio.playIceBlocked();
    haptics.trigger('warn');
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  press = {
    x, y, pointer: e.pointerId, block, button: button?.id, moved: false,
    anchor: { r: block?.r ?? 0, c: block?.c ?? 0 },
  };
  if (button) renderer.pressed = button.id;
  if (turning) {
    spin = 0;
    sim.rotateTurntableBy(0);
    press.turn = { timeMs: e.timeStamp, speed: 0, interval: 0, radians: 0 };
  }
  if (block) {
    const reachable = sim.getReachablePositions(block.id);
    renderer.drag = { id: block.id, r: block.r, c: block.c, reachable, gateId: sim.findDrainPath(block.id)?.gateId };
  }
});

// Consume long pointer jumps one edge at a time. Membership in the flood fill alone
// cannot prevent crossing a wall when its far side is reachable via a detour.
function dragTo(p: Press, { x, y, outside }: ReturnType<typeof pointerPosition>) {
  const drag = renderer.drag;
  if (!p.block || !drag) return;
  const { block, anchor } = p;
  drag.outside = outside;
  if (outside) {
    p.moved = true;
    drag.readyGateId = undefined;
    drag.r = anchor.r = block.r;
    drag.c = anchor.c = block.c;
    return;
  }
  const dx = x - p.x, dy = y - p.y;
  const distance = Math.hypot(dx, dy);
  if (!p.moved && distance < 10) return;
  p.moved = true;
  const col = block.c + dx / renderer.cell, row = block.r + dy / renderer.cell;
  const valid = (r: number, c: number) => drag.reachable.some(a => a.r === r && a.c === c);
  drag.readyGateId = undefined;
  if (distance < 10) {
    anchor.r = block.r;
    anchor.c = block.c;
  }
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
  }

  const gate = sim.findMatchingGateAt(block, anchor.r, anchor.c);
  drag.blocked = false;
  if (!gate) return;
  const entered = anchor.r !== block.r || anchor.c !== block.c;
  const outward = { left: -dx, right: dx, top: -dy, bottom: dy }[gate.side];
  const across = gate.side === 'top' || gate.side === 'bottom' ? col - anchor.c : row - anchor.r;
  if (entered || (outward >= 10 && Math.abs(across) <= 0.6)) {
    if (slotForColor(state, block.color) >= 0) drag.readyGateId = gate.id;
    else drag.blocked = true;
  }
}

function misstep() {
  actions.totalActions++;
  actions.dragAttempts++;
  actions.dragMissteps++;
}

canvas.addEventListener('pointermove', e => {
  const pos = pointerPosition(e);
  const { x, y } = pos;
  if (press?.pointer === e.pointerId) {
    if (press.button) renderer.pressed = renderer.controlAt(x, y)?.id === press.button ? press.button : '';
    else if (press.turn) turnTo(press, x, y, e.timeStamp);
    else dragTo(press, pos);
  } else if (!press && e.pointerType === 'mouse') {
    const b = renderer.blockAt(x, y);
    const control = renderer.controlAt(x, y);
    canvas.style.cursor = control ? (renderer.enabled(control.id) ? 'pointer' : 'default')
      : b?.iceCount ? 'pointer' : b || onStage(x, y) ? 'grab' : 'default';
  }
});
canvas.addEventListener('pointerup', e => {
  if (press?.pointer !== e.pointerId) return;
  // Capture can deliver a release outside the canvas without a final move.
  const pos = pointerPosition(e);
  if (press.turn) {
    turnTo(press, pos.x, pos.y, e.timeStamp);
    const speed = press.turn.speed;
    spin = Math.abs(speed) < 0.05 ? 0 : Math.max(-8, Math.min(8, speed));
    release();
    return;
  }
  if (pos.outside) {
    if (press.block) misstep();
    release();
    return;
  }
  dragTo(press, pos);
  const { button, block, anchor, moved } = press;
  const ready = renderer.drag?.readyGateId;
  const blocked = renderer.drag?.blocked;
  const { x, y } = pos;
  release();
  if (button) {
    if (renderer.controlAt(x, y)?.id === button && renderer.enabled(button)) action(button);
  } else if (block) {
    if (blocked) warnIfFull(block);
    if (!moved) action('tap_block:' + block.id);
    else if (ready && block.r === anchor.r && block.c === anchor.c) action('drain:' + block.id + ':' + ready + ':drag');
    else if (block.r !== anchor.r || block.c !== anchor.c) action('slide:' + block.id + ':' + anchor.r + ':' + anchor.c);
    else misstep();
  }
});
for (const name of ['pointercancel', 'lostpointercapture'] as const) {
  canvas.addEventListener(name, e => {
    if (press?.pointer !== e.pointerId) return;
    if (press.moved) misstep();
    release();
  });
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
function autoMute() {
  release();
  spin = 0;
  audio.setAutoMuted(true);
  haptics.setAutoSuspended(true);
}
function syncMute() {
  if (document.hidden || !document.hasFocus()) autoMute();
  else {
    audio.setAutoMuted(false);
    haptics.setAutoSuspended(false);
  }
}
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && renderer.rulesOpen) setRulesOpen(false);
});
window.addEventListener('pagehide', autoMute);
window.addEventListener('blur', autoMute);
window.addEventListener('focus', syncMute);
window.addEventListener('pageshow', syncMute);
let lastTime: number | undefined;
document.addEventListener('visibilitychange', () => {
  lastTime = undefined;
  syncMute();
});
window.addEventListener('resize', () => {
  release();
  spin = 0;
  renderer.resize();
  redraw();
});
syncMute();
redraw();
attachDebugBridge(sim, renderer, canvas, loadLevel, {
  getHapticsLog: () => haptics.getLog(),
  getAudioLog: () => audio.getAudioLog(),
  getTelemetry,
  getTutorialState,
  openRulesModal: () => setRulesOpen(true),
  closeRulesModal: () => setRulesOpen(false),
  setHapticsEnabled: enabled => haptics.setEnabled(enabled),
  setTurntableAngle: (rad, pauseAutoSec) => {
    spin = 0;
    sim.setTurntableAngle(rad, pauseAutoSec);
    redraw();
  },
  setAutoRotate: enabled => {
    spin = 0;
    sim.setAutoRotate(enabled);
    redraw();
  },
});

function loop(now: number) {
  const raw = lastTime === undefined ? 0 : now - lastTime;
  if (raw > 0 && !document.hidden) {
    frameSamplesMs[nextSample] = raw;
    nextSample = (nextSample + 1) % 120;
  }
  const dt = Math.min(Math.max(raw / 1000, 0), 0.05);
  lastTime = now;
  if (!document.hidden && !renderer.rulesOpen) {
    if (!renderer.selecting && state.status === 'playing') {
      advanceTurntable(dt);
      const fast = fastForward && !renderer.sliding && !state.blocks.length && !press?.turn && !state.autoRotateResumeIn;
      sim.tick(fast ? dt * 2 : dt);
    }
    syncSimulation(renderer.selecting ? 0 : dt);
    renderer.render(audio.isMuted(), haptics.isEnabled());
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
