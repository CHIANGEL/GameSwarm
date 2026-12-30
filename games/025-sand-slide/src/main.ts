import './style.css';
import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { GameSimulation, maxLevels } from './core/simulation';
import type { Pour } from './core/types';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer, postcard } from './render/canvasRenderer';

const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  coins: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  fast: false,
};
export type Progress = typeof defaults;
const levelNumber = (n: number) => Math.max(1, Math.min(maxLevels, Math.trunc(n)));
const save = new SaveManager<Progress>({
  gameId: '025-sand-slide',
  schemaVersion: 1,
  defaults,
  normalize(data) {
    data.currentLevel = levelNumber(data.currentLevel);
    data.highestUnlockedLevel = Math.max(data.currentLevel, levelNumber(data.highestUnlockedLevel));
    data.bestScore = Math.max(0, Math.trunc(data.bestScore));
    data.coins = Math.max(0, Math.trunc(data.coins));
    return data;
  },
});
const el = (id: string) => document.getElementById(id)!;
async function start() {
  const loadFace = async (name: string, url: string, weight: string) => {
    const face = new FontFace(name, 'url("' + url + '")', { weight });
    document.fonts.add(await face.load());
  };
  // Start local font reads alongside the storage adapter handshake.
  const fonts = Promise.allSettled([
    loadFace(
      'Lilita One',
      new URL(
        '../node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2',
        import.meta.url,
      ).href,
      '400',
    ),
    loadFace(
      'Baloo 2',
      new URL('../node_modules/@fontsource/baloo-2/files/baloo-2-latin-700-normal.woff2', import.meta.url)
        .href,
      '700',
    ),
  ]);
  await save.init();
  await fonts;
  const canvas = el('game') as HTMLCanvasElement,
    card = el('card') as HTMLCanvasElement;
  const win = el('win') as HTMLDialogElement,
    rules = el('rules') as HTMLDialogElement;
  const audio = new ProceduralAudio(),
    buzz = new HapticsController();
  let sim = new GameSimulation(save.get().currentLevel);
  const view = new CanvasRenderer(canvas, sim);
  let inactive = document.hidden || !document.hasFocus(),
    tutorial = false,
    speed = 1;
  let pointer: number | null = null,
    charged = false,
    misses = 0,
    rebounds = 0;
  let firstInput: number | null = null,
    firstReward: number | null = null;
  let frames: number[] = [],
    layers: number[] = [];
  // A tutorial requested mid-campaign is a practice tray. Keep the exact
  // suspended run here and never put practice progress in the save adapter.
  let suspended: { game: GameSimulation; layers: number[] } | null = null;
  let last = performance.now(),
    lastVibration = -1000;
  function preferences() {
    const p = save.get();
    audio.setMuted(!p.soundEnabled || inactive || rules.open);
    buzz.setEnabled(p.hapticsEnabled && !inactive && !rules.open);
    speed = p.fast ? 2 : 1;
    el('speed').classList.toggle('fast', p.fast);
    el('speed').textContent = speed + '×';
    el('sound').setAttribute('aria-pressed', String(p.soundEnabled));
    el('buzz').setAttribute('aria-pressed', String(p.hapticsEnabled));
    tutorial = !!suspended || (sim.state.level === 1 && !p.tutorialCompleted);
  }
  function cancel() {
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer = null;
    sim.cancel();
  }
  function showGame(game: GameSimulation, collected: number[] = []) {
    cancel();
    win.close();
    rules.close();
    sim = game;
    view.sim = game;
    layers = collected;
    preferences();
    view.resize();
    view.draw(0, tutorial, layers);
    last = performance.now();
  }
  function loadLevel(level: number) {
    suspended = null;
    save.patch({ currentLevel: levelNumber(level) });
    showGame(new GameSimulation(save.get().currentLevel));
  }
  function restart() {
    if (suspended) showGame(new GameSimulation(1));
    else loadLevel(sim.state.level);
  }
  function returnToGame() {
    if (!suspended) return;
    const active = suspended;
    suspended = null;
    showGame(active.game, active.layers);
  }
  function visibility(hidden: boolean) {
    inactive = hidden;
    if (inactive) cancel();
    last = performance.now();
    preferences();
  }
  window.addEventListener('blur', () => visibility(true));
  window.addEventListener('focus', () => visibility(document.hidden));
  document.addEventListener('visibilitychange', () => visibility(document.hidden || !document.hasFocus()));
  window.addEventListener('pagehide', () => visibility(true));
  window.addEventListener('pageshow', () => visibility(document.hidden || !document.hasFocus()));
  window.addEventListener('resize', () => {
    cancel();
    view.resize();
    view.draw(0, tutorial, layers);
  });
  // Some mobile browsers drop the compatibility click just after a swipe.
  // Activate short, stationary taps on touchend, keeping mouse and keyboard
  // on the normal click path. Never turn a board swipe into a button press.
  let tap: { button: HTMLButtonElement; x: number; y: number } | undefined;
  document.addEventListener(
    'touchstart',
    (ev) => {
      const button = ev.target instanceof Element && ev.target.closest('button');
      const t = ev.touches[0];
      tap = button && ev.touches.length === 1 ? { button, x: t.clientX, y: t.clientY } : undefined;
    },
    { passive: true },
  );
  document.addEventListener('touchcancel', () => {
    tap = undefined;
  });
  document.addEventListener(
    'touchend',
    (ev) => {
      const start = tap;
      tap = undefined;
      if (!start || !ev.cancelable || ev.touches.length) return;
      ev.preventDefault();
      const t = ev.changedTouches[0];
      if (
        Math.hypot(t.clientX - start.x, t.clientY - start.y) < 18 &&
        start.button.contains(document.elementFromPoint(t.clientX, t.clientY))
      )
        start.button.click();
    },
    { passive: false },
  );
  // A host can keep focus until *after* the first pointerdown. A touch
  // drag may never synthesize a click. Focus only our local control, only
  // on a real press, before deciding whether play and feedback may resume.
  canvas.tabIndex = -1;
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (ev.isTrusted && ev.isPrimary && !document.hidden && !document.hasFocus()) {
        const button = ev.target instanceof Element && ev.target.closest('button');
        (button || canvas).focus({ preventScroll: true });
        if (inactive && document.hasFocus()) visibility(false);
      }
      audio.unlock();
    },
    true,
  );
  document.addEventListener('pointerup', () => audio.unlock(), true);
  function drain(e: Pour) {
    firstReward ??= Math.round(performance.now());
    layers.push(e.piece.color);
    audio.pour(e.combo, speed);
    buzz.trigger(e.combo > 1 ? 'combo' : 'hit');
    cancel();
  }
  canvas.onpointerdown = (ev) => {
    if (pointer !== null || inactive || rules.open || win.open || ev.button !== 0 || !ev.isPrimary) return;
    const p = sim.begin(view.board(ev.clientX, ev.clientY));
    if (!p) {
      misses++;
      return;
    }
    firstInput ??= Math.round(performance.now());
    pointer = ev.pointerId;
    canvas.setPointerCapture(pointer);
    charged = false;
    audio.tap();
    if (performance.now() - lastVibration > 130) {
      buzz.trigger('tap');
      lastVibration = performance.now();
    }
  };
  canvas.onpointermove = (ev) => {
    if (ev.pointerId !== pointer || !sim.grab) return;
    const g = sim.grab,
      travel = g.travel;
    const e = sim.move(view.board(ev.clientX, ev.clientY));
    if (e) {
      drain(e);
      return;
    }
    if (g.travel > travel + 0.003) audio.slide();
    if (g.travel > 0.31 && !charged) {
      charged = true;
      if (performance.now() - lastVibration > 60) buzz.trigger('charge');
    }
  };
  canvas.onpointerup = (ev) => {
    if (ev.pointerId !== pointer) return;
    const held = sim.grab;
    const e = sim.move(view.board(ev.clientX, ev.clientY)) ?? sim.release();
    if (typeof e === 'object') drain(e);
    else if (e === 'blocked') {
      view.rebound = held?.p.id;
      rebounds++;
      audio.blocked();
      buzz.trigger('fail');
      lastVibration = performance.now();
      sim.blocked = true;
      sim.idle = 3.15;
    } else if (e === 'park' && held) view.showGap(held.origin, held.p);
    else if (e === 'tap') sim.idle = 3.35;
    cancel();
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (ev) => {
    if (ev.pointerId === pointer) cancel();
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  function toggle(key: 'soundEnabled' | 'hapticsEnabled' | 'fast') {
    save.patch({ [key]: !save.get()[key] });
    preferences();
    audio.unlock();
    audio.tap();
    if (key === 'hapticsEnabled') buzz.trigger('tap');
  }
  el('sound').onclick = () => toggle('soundEnabled');
  el('buzz').onclick = () => toggle('hapticsEnabled');
  el('speed').onclick = () => toggle('fast');
  el('reset').onclick = el('again').onclick = restart;
  el('skip').onclick = () => {
    if (suspended) return returnToGame();
    save.patch({ tutorialCompleted: true });
    sim.idle = 0;
    preferences();
  };
  el('next').onclick = () => (suspended ? returnToGame() : loadLevel((sim.state.level % maxLevels) + 1));
  el('help').onclick = () => {
    cancel();
    rules.showModal();
    preferences();
  };
  el('close').onclick = () => rules.close();
  rules.onclose = () => {
    last = performance.now();
    preferences();
  };
  el('replay').onclick = () => {
    if (!suspended && sim.state.level === 1) {
      save.patch({ tutorialCompleted: false });
      loadLevel(1);
    } else {
      suspended ??= { game: sim, layers };
      showGame(new GameSimulation(1));
    }
  };
  el('share').onclick = () => {
    const a = document.createElement('a');
    a.download = 'Sand-Slide-Level-' + sim.state.level + '.png';
    a.href = card.toDataURL('image/png');
    a.click();
  };
  function finish() {
    const s = sim.state,
      p = save.get();
    if (!suspended)
      save.patch({
        currentLevel: Math.min(s.level + 1, maxLevels),
        tutorialCompleted: true,
        highestUnlockedLevel: Math.max(p.highestUnlockedLevel, Math.min(maxLevels, s.level + 1)),
        bestScore: Math.max(s.score, p.bestScore),
      });
    audio.win();
    buzz.trigger('win');
    postcard(card, s, layers);
    el('next').textContent = suspended
      ? 'Back to level ' + suspended.game.state.level
      : s.level === maxLevels
        ? 'Play from level 1'
        : 'Next level';
    win.showModal();
  }
  preferences();
  view.draw(0, tutorial, layers);
  const timeToInteractiveMs = Math.round(performance.now());
  attachDebugBridge({
    version: '2.0',
    getState: () => ({ ...sim.state, paused: inactive || rules.open, tutorial, speed }),
    getInteractiveTargets: () => view.targets(),
    loadLevel,
    resetLevel: restart,
    getAudioLog: () => audio.getLog(),
    getHapticsLog: () => buzz.getLog(),
    getTelemetry() {
      const a = [...frames].sort((a, b) => a - b);
      return {
        timeToInteractiveMs,
        timeToFirstInputMs: firstInput,
        timeToFirstDopamineHitMs: firstReward,
        firstRewardSec: firstReward === null ? null : firstReward / 1000,
        frameMs: { p50: a[Math.floor(a.length * 0.5)], p95: a[Math.floor(a.length * 0.95)] },
        misses,
        rebounds,
        audio: audio.status(),
        audioPeakPerSecond: audio.peaks,
        haptics: buzz.isEnabled(),
        paused: inactive || rules.open,
      };
    },
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      jumpToLevel: loadLevel,
      patch(changes) {
        if (save.patch(changes)) {
          if (changes.currentLevel !== undefined) loadLevel(save.get().currentLevel);
          else preferences();
        }
      },
      reset() {
        save.reset();
        loadLevel(1);
      },
      flush: () => save.flush(),
    },
  });
  function loop(now: number) {
    const ms = Math.max(0, now - last),
      dt = Math.min(ms / 1000, 0.05);
    last = now;
    // Keep the cold-start gesture visible while the parent page owns focus.
    if (inactive && !document.hidden && !rules.open && !win.open && firstInput === null && tutorial) {
      view.draw(dt, tutorial, layers);
    }
    if (!inactive && !rules.open) {
      audio.sample();
      if (!win.open) {
        frames.push(ms);
        if (frames.length > 900) frames.shift();
        sim.tick(dt, speed);
        view.draw(dt, tutorial, layers);
        if (sim.state.status === 'won') finish();
      }
    }
    requestAnimationFrame(loop);
  }
  win.oncancel = (ev) => ev.preventDefault();
  requestAnimationFrame(loop);
}
void start();
