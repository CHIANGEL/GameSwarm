import { SaveManager } from '../../../shared/save-sdk';
import { HapticsEngine, type HapticEventName } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { getLevel, LEVELS } from './core/levels';
import { slotForColor } from './core/rules';
import { GameSimulation, railTemporarilyFull } from './core/simulation';
import type { BoardBlock, Position, SimEvent } from './core/types';
import { attachDebugBridge, type GameTelemetry } from './debug/debugBridge';
import { CanvasRenderer, isSuperMerge, MECHANIC_TOAST_SEC, type TutorialView } from './render/canvasRenderer';

export interface Progress {
  currentLevel: number;
  highestUnlockedLevel: number;
  bestScore: number;
  totalStars: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  tutorialCompleted: boolean;
  seenFlags: string;
  levelRecordsJson: string;
}

const defaults: Progress = {
  currentLevel: 1, highestUnlockedLevel: 1, bestScore: 0, totalStars: 0,
  soundEnabled: true, hapticsEnabled: true, tutorialCompleted: false,
  seenFlags: '', levelRecordsJson: '{}',
};

type Records = CanvasRenderer['records'];

function readRecords(raw: string, legacy = false): Records {
  const records: Records = {};
  let saved: unknown;
  try { saved = JSON.parse(raw); } catch { return records; }
  if (!saved || typeof saved !== 'object' || (!legacy && Array.isArray(saved))) return records;
  for (const { level } of LEVELS) {
    // Early saves only recorded completed IDs. Keep one star until the next clear.
    const entry = Array.isArray(saved) ? (saved.includes(level) ? { stars: 1, bestScore: 0 } : null)
      : (saved as Record<number, unknown>)[level];
    if (!entry || typeof entry !== 'object') continue;
    const { stars, bestScore, bestMoves } = entry as Record<string, unknown>;
    if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 3 ||
        typeof bestScore !== 'number' || !Number.isSafeInteger(bestScore) || bestScore < 0) continue;
    records[level] = typeof bestMoves === 'number' && Number.isSafeInteger(bestMoves) && bestMoves > 0
      ? { stars, bestScore, bestMoves } : { stars, bestScore };
  }
  return records;
}

function recordProgress(records: Records) {
  const wins = Object.values(records);
  return {
    levelRecordsJson: JSON.stringify(records),
    totalStars: wins.reduce((sum, r) => sum + r.stars, 0),
    bestScore: Math.max(0, ...wins.map(r => r.bestScore)),
  };
}

const save = new SaveManager<Progress>({
  gameId: '001-alchemy-cannon-jam',
  schemaVersion: 1,
  defaults,
  normalize(d) {
    d.currentLevel = getLevel(d.currentLevel).level;
    d.highestUnlockedLevel = Math.max(d.currentLevel, getLevel(d.highestUnlockedLevel).level);
    d.bestScore = Math.max(0, Math.trunc(d.bestScore));
    d.totalStars = Math.max(0, Math.min(LEVELS.length * 3, Math.trunc(d.totalStars)));
    d.levelRecordsJson = JSON.stringify(readRecords(d.levelRecordsJson));
    return d;
  },
  legacyMigrate(readLocal) {
    const records = readRecords(readLocal('juicy-critter-jam:completed') ?? '{}', true);
    const tutorialCompleted = readLocal('juicy-critter-jam:tutorial_v5_done') === '1' ||
      readLocal('juicy-critter-jam:tutorial_v4_done') === '1';
    const last = Math.max(0, ...Object.keys(records).map(Number));
    if (!last && !tutorialCompleted) return null;
    const currentLevel = getLevel(last + 1).level;
    return { ...recordProgress(records), currentLevel, highestUnlockedLevel: currentLevel, tutorialCompleted };
  },
});

const sessionStart = performance.now();
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const audio = new ProceduralAudio();
const haptics = new HapticsEngine();
let hapticsEnabled = defaults.hapticsEnabled;
const hasGesture = () => navigator.userActivation?.hasBeenActive ?? true;

function setHapticsEnabled(enabled: boolean) {
  hapticsEnabled = enabled;
  // Disabling a motor also calls vibrate(0), which Chromium blocks before
  // activation. Keep the preference live and sync the motor on first input.
  if (hasGesture()) haptics.setEnabled(enabled);
}

let sim: GameSimulation;
let state: ReturnType<GameSimulation['getState']>;
let renderer: CanvasRenderer;
const seen = new Set<string>();
let lessonPending = false;
let completed = false, skipped = false;
const tutorial: TutorialView = { step: 0, age: 0, mechanicToast: null, celebrate: false };

function restoreSeen(flags: string) {
  lessonPending = false;
  seen.clear();
  for (const flag of flags.split(',')) if (flag) seen.add(flag);
}

function restoreProgress(p: Readonly<Progress>) {
  renderer.records = readRecords(p.levelRecordsJson);
  completed = p.tutorialCompleted;
  skipped = false;
  restoreSeen(p.seenFlags);
  audio.setUserMuted(!p.soundEnabled);
  setHapticsEnabled(p.hapticsEnabled);
}

function getTutorialState() {
  const { step, mechanicToast } = tutorial;
  const ids = ['done', 'load', 'front_fire', 'rotate_3d'] as const;
  return { active: !!step, step, stepId: ids[step], completed, skipped, mechanicToast };
}

function tutorialStep(step: TutorialView['step']) {
  tutorial.step = step;
  tutorial.age = 0;
  tutorial.celebrate = false;
  tutorial.target = undefined;
  tutorial.mechanicToast = null;
  tutorial.mechanicBlockId = tutorial.mechanicGateId = undefined;
}

function startTutorial() {
  tutorialStep(state.level === 1 && !completed ? 1 : 0);
  if (state.level === 1) return;
  const { blocks, gates } = state;
  const showOnce = (name: string, message: string, block?: BoardBlock, gateId?: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    lessonPending = true;
    tutorial.mechanicToast = message;
    tutorial.mechanicBlockId = block?.id;
    tutorial.mechanicGateId = gateId;
  };
  // Level 8 teaches unlocking even though the key's color starts buried.
  const key = blocks.find(b => b.hasKey);
  const ice = blocks.find(b => b.iceCount > 0);
  const rail = blocks.find(b => b.axisLock);
  const lock = gates.find(g => g.locked);
  const colors = new Set(gates.map(g => g.color));
  if (rail || (colors.size === 6 && colors.has('purple'))) {
    showOnce('rail', 'SLIDE ALONG ARROWS! ALL 6 COLORS ACTIVE!', rail);
  } else if (ice && state.level !== 8 && !(key && state.exposedColorCounts[key.color] && sim.findDrainPath(key.id))) {
    showOnce('ice', 'CLEAR BLOCKS TO THAW ICE COUNTDOWN!', ice);
  } else if (key || lock) {
    showOnce('key', 'SLIDE KEY BLOCK OUT TO UNLOCK GATE!', key, lock?.id);
  } else if (colors.has('purple')) {
    showOnce('purple', 'GRAPE FOX! MATCH PURPLE TO ITS GATE!');
  } else if (colors.has('cocoa')) {
    showOnce('cocoa', 'COCOA BEAR! CHECK EXPOSED 3D COLORS FIRST!', blocks.find(b => b.color === 'cocoa'));
  }
}

function finishTutorial(skip: boolean) {
  if (!tutorial.step) return;
  tutorialStep(0);
  skipped = skip;
  completed = true;
  tutorial.celebrate = !skip;
  // The win event saves completion together with the new star record.
  if (state.status !== 'won') save.patch({ tutorialCompleted: true });
}

function updateTutorial(events: SimEvent[], dt: number) {
  tutorial.age += dt;
  // Accumulated frame deltas can fall just short of the exact timeout.
  if (tutorial.age + 1e-9 >= MECHANIC_TOAST_SEC || state.moves || state.meltsUsed) tutorial.mechanicToast = null;
  if (tutorial.age >= 1.4) tutorial.celebrate = false;
  if (!tutorial.step) return;
  if (state.status === 'won') return finishTutorial(false);
  // Only real loads advance the lesson. Recompute after undo as well.
  const loads = state.initialBlockCount + state.totalSpawnedCount - state.blocks.length;
  const step = loads === 0 ? 1 : loads === 1 ? 2 : 3;
  if (step !== tutorial.step) tutorialStep(step);
  if (step === 3 || (tutorial.target && !events.some(e => e.type === 'block_moved'))) return;
  const red = getLevel(1).tutorialHint!.blockId;
  const preferred = step === 1 ? [red] : ['6', red, '8', '2'];
  for (const id of [...preferred, ...state.blocks.map(b => b.id)]) {
    const block = state.blocks.find(b => b.id === id);
    if (!block || block.iceCount || slotForColor(state, block.color) < 0) continue;
    const path = sim.findDrainPath(id);
    if (!path) continue;
    tutorial.target = { blockId: id, gateId: path.gateId, color: block.color };
    return;
  }
  tutorial.target = undefined;
}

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
    webglActive: renderer.isWebGLActive(), shakePx: renderer.shakePx,
    audioUnlocked: audio.isUnlocked(), hapticsEnabled, muted: audio.isMuted(),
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
            pulses.push(isSuperMerge(state, ev) ? 'super_merge' : 'merge');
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
        pulses.push(state.levelTag === 'boss' ? 'boss_win' : 'win');
        audio.playWin(state.levelTag === 'boss');
        const old = renderer.records[ev.level];
        renderer.records[ev.level] = {
          stars: Math.max(old?.stars ?? 0, state.starsEarned),
          bestScore: Math.max(old?.bestScore ?? 0, ev.score),
          bestMoves: Math.min(old?.bestMoves ?? state.moves, state.moves),
        };
        renderer.justCompletedAll = !old && Object.keys(renderer.records).length === state.maxLevels;
        // Commit once after the frame has returned. The SDK owns disk scheduling.
        queueMicrotask(() => {
          const previous = save.get();
          const progress = recordProgress(renderer.records);
          save.patch({
            ...progress, bestScore: Math.max(previous.bestScore, progress.bestScore),
            highestUnlockedLevel: Math.max(previous.highestUnlockedLevel, ev.level + 1),
            tutorialCompleted: completed, seenFlags: [...seen].join(','),
          });
        });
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
  if (hasGesture()) haptics.triggerBatch(pulses);
}

interface Press {
  pointer: number;
  downMs: number;
  lowerSwipe: boolean;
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
    else tutorial.target = undefined;
  }
  if (reset || state.status !== 'playing' || renderer.selecting) spin = 0;
  if (state.status !== 'playing' && (renderer.drag || press?.turn || press?.lowerSwipe)) release();
  updateTutorial(events, dt);
  const effects = renderer.update(state, dt, events);
  playEvents(events, tap, effects);
}

function redraw(reset = false) {
  syncSimulation(0, reset);
  renderer.render(audio.isMuted(), hapticsEnabled);
}

function loadLevel(level: number) {
  release();
  fastForward = false;
  lastTime = undefined;
  haptics.resetCombo();
  const currentLevel = getLevel(level).level;
  sim.reset(currentLevel);
  redraw(true);
  save.patch({
    currentLevel, highestUnlockedLevel: Math.max(save.get().highestUnlockedLevel, currentLevel),
    seenFlags: [...seen].join(','),
  });
  lessonPending = false;
}

function patchProgress(changes: Partial<Progress>) {
  const previous = save.get();
  if (!save.patch(changes)) return;
  const next = save.get();
  audio.setUserMuted(!next.soundEnabled);
  setHapticsEnabled(next.hapticsEnabled);
  if (next.seenFlags !== previous.seenFlags) restoreSeen(next.seenFlags);
  if (next.levelRecordsJson !== previous.levelRecordsJson) renderer.records = readRecords(next.levelRecordsJson);
  if (next.tutorialCompleted !== completed) {
    completed = next.tutorialCompleted;
    skipped = false;
    if (state.level === 1) tutorialStep(completed || state.moves ? 0 : 1);
  }
  if (next.currentLevel !== state.level) loadLevel(next.currentLevel);
  else redraw();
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
  if (hasGesture() && id !== 'ui:haptics' && id !== 'ui:autorotate' &&
      (id.startsWith('ui:') || id.startsWith('level:') || id.startsWith('chapter:'))) {
    haptics.trigger('tap');
  }
  if (id === 'ui:rules') return setRulesOpen(true);
  if (id === 'ui:close_rules' || id === 'ui:rules_x') return setRulesOpen(false);
  if (id === 'ui:replay_tutorial') {
    completed = skipped = false;
    save.patch({ tutorialCompleted: false });
    return loadLevel(1);
  }
  if (id.startsWith('level:')) return loadLevel(Number(id.slice(6)));
  if (id === 'ui:next') return loadLevel(state.level === state.maxLevels ? 1 : state.level + 1);
  if (id === 'ui:save_card') return renderer.saveCard();
  if (id === 'ui:retry') return loadLevel(state.level);
  if (id === 'ui:tutorial_skip') finishTutorial(true);
  else if (id === 'ui:skip') renderer.skipReveal();
  else if (id === 'ui:levels' || id === 'ui:close' || id.startsWith('chapter:')) {
    renderer.selectedChapter = id === 'ui:close' ? 0 : id === 'ui:levels' ? state.chapter : Number(id.slice(8));
    lastTime = undefined;
    return redraw();
  } else if (id === 'ui:mute') save.patch({ soundEnabled: !audio.toggleMute() });
  else if (id === 'ui:haptics') {
    setHapticsEnabled(!hapticsEnabled);
    save.patch({ hapticsEnabled });
  } else if (id === 'ui:fast') fastForward = true;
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
    // A lesson discovered while hydrating an old save stays in memory
    // until the player acts. Simply restoring a session never changes it.
    if (lessonPending) {
      save.patch({ seenFlags: [...seen].join(',') });
      lessonPending = false;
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
  if (hasGesture()) haptics.trigger('warn');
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
  if (!p.turn) {
    // Empty portrait space is inert until the thumb actually swipes.
    if (!p.lowerSwipe || Math.abs(x - p.x) < 10) return;
    spin = 0;
    p.turn = { timeMs: p.downMs, speed: 0, interval: 0, radians: 0 };
  }
  if (p.lowerSwipe) y = p.y;
  const angle = (x - p.x) * 0.011;
  if (angle) {
    sim.rotateTurntableBy(angle);
    p.turn.radians += angle;
    if (tutorial.step >= 2 && Math.abs(p.turn.radians) >= 10 * 0.011) finishTutorial(false);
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

function pointerDown(e: PointerEvent) {
  if (press || !e.isPrimary || e.button !== 0) return;
  if (hasGesture()) haptics.setEnabled(hapticsEnabled);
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
  const lowerSwipe = !button && !block && !turning && state.status === 'playing' && renderer.canSwipeBelow(y);
  if (button && !renderer.enabled(button.id)) return;
  // Only bind a press to what was visible on down. A later spawn cannot claim its release.
  if (!button && !turning && !lowerSwipe && (!block || block.draining)) return;
  if (block?.iceCount) {
    renderer.knock(block);
    audio.playIceBlocked();
    if (hasGesture()) haptics.trigger('warn');
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  press = {
    x, y, downMs: e.timeStamp, lowerSwipe, pointer: e.pointerId, block, button: button?.id, moved: false,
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
}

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

function pointerMove(e: PointerEvent) {
  const pos = pointerPosition(e);
  const { x, y } = pos;
  if (press?.pointer === e.pointerId) {
    if (press.button) renderer.pressed = renderer.controlAt(x, y)?.id === press.button ? press.button : '';
    else if (press.turn || press.lowerSwipe) turnTo(press, x, y, e.timeStamp);
    else dragTo(press, pos);
  } else if (!press && e.pointerType === 'mouse') {
    const b = renderer.blockAt(x, y);
    const control = renderer.controlAt(x, y);
    canvas.style.cursor = control ? (renderer.enabled(control.id) ? 'pointer' : 'default')
      : b?.iceCount ? 'pointer' : b || onStage(x, y) ? 'grab' : 'default';
  }
}

function pointerUp(e: PointerEvent) {
  if (press?.pointer !== e.pointerId) return;
  if (hasGesture()) haptics.setEnabled(hapticsEnabled);
  // Capture can deliver a release outside the canvas without a final move.
  const pos = pointerPosition(e);
  if (press.turn || press.lowerSwipe) {
    turnTo(press, pos.x, pos.y, e.timeStamp);
    if (press.turn) {
      const speed = press.turn.speed;
      spin = Math.abs(speed) < 0.05 ? 0 : Math.max(-8, Math.min(8, speed));
    }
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
}

function autoMute() {
  release();
  spin = 0;
  audio.setAutoMuted(true);
  if (hasGesture()) haptics.setAutoSuspended(true);
}
function syncMute() {
  if (document.hidden || !document.hasFocus()) autoMute();
  else {
    audio.setAutoMuted(false);
    haptics.setAutoSuspended(false);
  }
}

let lastTime: number | undefined;
function loop(now: number) {
  const raw = lastTime === undefined ? 0 : now - lastTime;
  if (raw > 0 && !document.hidden) {
    frameSamplesMs[nextSample] = raw;
    nextSample = (nextSample + 1) % 120;
  }
  const dt = Math.min(Math.max(raw / 1000, 0), 0.15);
  lastTime = now;
  if (!document.hidden && !renderer.rulesOpen) {
    if (!renderer.selecting && state.status === 'playing') {
      advanceTurntable(dt);
      const fast = fastForward && !renderer.sliding && !state.blocks.length && !press?.turn && !state.autoRotateResumeIn;
      sim.tick(fast ? dt * 2 : dt);
    }
    syncSimulation(renderer.selecting ? 0 : dt);
    renderer.render(audio.isMuted(), hapticsEnabled);
  }
  requestAnimationFrame(loop);
}

async function start() {
  // Give the inline artwork a paint before synchronous WebGL setup, even
  // when the local adapter hydrates in the same task.
  const painted = new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  await save.init();
  await painted;
  const p = save.get();
  sim = new GameSimulation(p.currentLevel, LEVELS.length);
  state = sim.getState();
  renderer = new CanvasRenderer(canvas, state, tutorial);
  restoreProgress(p);
  startTutorial();

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  for (const name of ['pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(name, e => {
      if (press?.pointer !== e.pointerId) return;
      if (press.moved) misstep();
      release();
    });
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (renderer.rulesOpen) setRulesOpen(false);
    else if (renderer.selecting) action('ui:close');
  });
  window.addEventListener('pagehide', autoMute);
  window.addEventListener('blur', autoMute);
  window.addEventListener('focus', syncMute);
  window.addEventListener('pageshow', syncMute);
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
  document.getElementById('boot-shell')?.remove();
  attachDebugBridge(sim, renderer, canvas, loadLevel, {
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      flush: () => save.flush(),
      jumpToLevel: loadLevel,
      patch: patchProgress,
      reset: () => {
        save.reset();
        restoreProgress(save.get());
        loadLevel(1);
      },
    },
    getHapticsLog: () => haptics.getLog(),
    getAudioLog: () => audio.getAudioLog(),
    getTelemetry,
    getTutorialState,
    openRulesModal: () => setRulesOpen(true),
    closeRulesModal: () => setRulesOpen(false),
    setHapticsEnabled: enabled => patchProgress({ hapticsEnabled: enabled }),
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
  requestAnimationFrame(loop);
}

void start();
