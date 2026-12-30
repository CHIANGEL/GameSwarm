import './style.css';
import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { GameSimulation, position } from './core/simulation';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer } from './render/canvasRenderer';
import { retryTip, type Fork } from './core/plan';
import { review } from './render/review';
import { result } from './render/result';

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
const clamp = (n: number) => Math.min(30, Math.max(1, Math.trunc(n)));
const save = new SaveManager<Progress>({
  gameId: '024-bolt-drop',
  schemaVersion: 1,
  defaults,
  normalize(d) {
    d.currentLevel = clamp(d.currentLevel);
    d.highestUnlockedLevel = Math.max(d.currentLevel, clamp(d.highestUnlockedLevel));
    d.bestScore = Math.max(0, Math.trunc(d.bestScore));
    return d;
  },
});
const el = (id: string) => document.getElementById(id)!;
const midpoint = (id: string) => {
  const { x, y, width, height } = el(id).getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
};

async function start() {
  await save.init();
  const canvas = el('game-canvas') as HTMLCanvasElement;
  const audio = new ProceduralAudio(),
    haptics = new HapticsController();
  const view = new CanvasRenderer(canvas, (kind, combo) => {
    audio.play(kind, combo);
    if (kind !== 'land') {
      firstReward ??= Math.round(performance.now());
      haptics.trigger(kind === 'impact' ? 'hit' : 'combo');
    }
  });
  let sim = new GameSimulation(save.get().currentLevel);
  let suspended = document.hidden || !document.hasFocus(),
    paused = false,
    guide = false,
    fast = false;
  let returned: { sim: GameSimulation; seconds: number } | undefined;
  let finishedAt = 0,
    seconds = 0,
    firstInput: number | undefined,
    firstReward: number | undefined;
  let misses = 0,
    blocked = 0,
    restarts = 0,
    last = performance.now();
  const frames: number[] = [];
  let tip: Fork | undefined;
  const full = el('full'),
    warning = el('warning');
  const win = el('win'),
    rules = el('rules'),
    card = el('card') as HTMLCanvasElement;
  const live = () => win.hidden && !paused && sim.state.status === 'playing';
  function sync() {
    const p = save.get();
    fast = p.fast;
    audio.setUserMuted(!p.soundEnabled);
    audio.setAutoMuted(suspended || paused);
    haptics.setEnabled(p.hapticsEnabled && !suspended && !paused);
    el('sound').setAttribute('aria-pressed', String(p.soundEnabled));
    el('haptics').setAttribute('aria-pressed', String(p.hapticsEnabled));
    el('speed').textContent = fast ? '2×' : '1×';
    el('speed').classList.toggle('fast', fast);
    rules.hidden = !paused;
    el('guide').hidden = !guide || !live();
    const { spare, level, removed } = sim.state;
    warning.hidden = !live() || guide || spare.length < 3;
    warning.textContent = spare.length === 4 ? 'Last hole! Match a box.' : 'Two holes left · Check NEXT';
    el('hint').textContent =
      level === 2
        ? removed === 0
          ? 'Match the open boxes!'
          : 'Keep one spare hole free!'
        : [
            'Tap a blue bolt!',
            'Last bolt drops the glass!',
            'Three blues fill a box!',
            'Drop all the glass!',
          ][Math.min(3, sim.state.removed)];
  }
  function begin(level: number, tutorial = false, retry = false) {
    sim = new GameSimulation(clamp(level));
    finishedAt = 0;
    seconds = 0;
    paused = false;
    win.hidden = true;
    full.hidden = true;
    if (!retry) tip = undefined;
    guide = tutorial || (level === 1 && !save.get().tutorialCompleted) || (level === 2 && !retry);
    view.reset();
    sync();
    last = performance.now();
    view.render(sim.state, 0, guide, tip?.pick.id);
  }
  function loadLevel(level: number) {
    returned = undefined;
    save.patch({ currentLevel: clamp(level) });
    begin(save.get().currentLevel);
  }
  function resume() {
    if (!returned) return;
    sim = returned.sim;
    seconds = returned.seconds;
    returned = undefined;
    win.hidden = true;
    guide = false;
    view.reset();
    sync();
    last = performance.now();
  }
  function reset() {
    restarts++;
    begin(sim.state.level, !!returned, true);
  }
  function complete() {
    const s = sim.state;
    if (!returned)
      save.patch({
        currentLevel: Math.min(s.level + 1, 30),
        tutorialCompleted: true,
        bestScore: Math.max(save.get().bestScore, s.bestCombo),
      });
    result(card, s, seconds);
    el('next').textContent = returned
      ? 'Resume level ' + returned.sim.state.level
      : s.level === 30
        ? 'Play from level 1'
        : 'Next level';
    card.setAttribute(
      'aria-label',
      'Level ' +
        s.level +
        ' clear, ' +
        s.bestCombo +
        ' combo, ' +
        s.drops +
        ' drops in ' +
        seconds.toFixed(1) +
        ' seconds',
    );
    view.celebrate();
    audio.play('win');
    haptics.trigger('win');
    win.hidden = false;
  }
  const bind = (id: string, handler: () => void) => el(id).addEventListener('click', handler);
  bind('speed', () => {
    save.patch({ fast: !fast });
    sync();
  });
  bind('sound', () => {
    save.patch({ soundEnabled: !save.get().soundEnabled });
    sync();
    audio.play('land');
  });
  bind('haptics', () => {
    save.patch({ hapticsEnabled: !save.get().hapticsEnabled });
    sync();
    haptics.trigger('tap');
  });
  bind('reset', reset);
  bind('retry', reset);
  bind('skip', () => {
    guide = false;
    save.patch({ tutorialCompleted: true });
    if (returned) resume();
    else sync();
  });
  bind('help', () => {
    if (live()) {
      paused = true;
      sync();
      el('close').focus({ preventScroll: true });
    }
  });
  function close() {
    paused = false;
    sync();
    last = performance.now();
  }
  bind('close', close);
  rules.addEventListener('click', (e) => {
    if (e.target === rules) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && paused) close();
  });
  bind('tutorial', () => {
    if (sim.state.level !== 1) returned = { sim, seconds };
    begin(1, true);
  });
  bind('again', () => {
    if (!returned) save.patch({ currentLevel: sim.state.level });
    reset();
  });
  bind('next', () => {
    if (returned) resume();
    else loadLevel((sim.state.level % 30) + 1);
  });
  bind('share', () => {
    const link = document.createElement('a');
    link.download = 'Bolt-Drop-Level-' + sim.state.level + '.png';
    link.href = card.toDataURL('image/png');
    link.click();
  });
  function background(off: boolean) {
    suspended = off;
    last = performance.now();
    sync();
  }
  window.addEventListener('blur', () => background(true));
  window.addEventListener('focus', () => background(document.hidden));
  window.addEventListener('pagehide', () => background(true));
  const checkFocus = () => background(document.hidden || !document.hasFocus());
  document.addEventListener('visibilitychange', checkFocus);
  window.addEventListener('pageshow', checkFocus);
  window.addEventListener('resize', () => {
    view.resize();
    view.render(sim.state, 0, guide, tip?.pick.id);
  });
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isTrusted && !document.hidden && suspended && self !== parent) {
        window.focus();
        checkFocus();
      }
      audio.unlock();
    },
    true,
  );
  function nearest(e: PointerEvent) {
    const ts = view.getTargets(sim.state);
    const distance = (p: { x: number; y: number }) => Math.hypot(e.clientX - p.x, e.clientY - p.y);
    return ts.filter((t) => distance(t) <= t.radius).sort((a, b) => distance(a) - distance(b))[0];
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') canvas.style.cursor = live() && nearest(e) ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (!live() || !e.isPrimary || e.button !== 0 || suspended) return;
    const target = nearest(e),
      s = sim.state;
    if (!target) {
      misses++;
      for (const p of s.plates)
        for (const b of p.bolts) {
          const at = view.world(position(p, b));
          if (!b.removed && Math.hypot(e.clientX - at.x, e.clientY - at.y) < 24) {
            blocked++;
            audio.play('blocked');
            haptics.trigger('fail');
            return;
          }
        }
      return;
    }
    const hit = sim.tap(target.id);
    if (!hit) return;
    firstInput ??= Math.round(performance.now());
    audio.play('turn', hit.combo);
    audio.play('pop', hit.combo);
    haptics.trigger(
      s.status === 'full' ? 'fail' : hit.drop ? 'charge' : hit.combo % 3 === 0 ? 'hit' : 'tap',
      undefined,
      s.status === 'full',
    );
    view.launch(s.plates[target.plate], hit.t, hit.route, hit.combo);
    if (guide && (s.level === 2 ? s.removed >= 2 : s.removed >= 5 || target.id !== s.removed - 1)) {
      guide = false;
      save.patch({ tutorialCompleted: true });
    }
    if (s.status === 'won') {
      finishedAt = s.time;
      guide = false;
    }
    if (s.status === 'full') {
      audio.play('blocked');
      tip = retryTip(s.level, sim.moves);
      guide = false;
      el('fork').hidden = !tip;
      el('step').textContent = tip ? 'Replay move ' + (tip.index + 1) : '';
      el('advice').textContent = tip
        ? review(el('fork') as HTMLCanvasElement, s.level, sim.moves, tip)
        : 'Match an open box before taking a spare.';
      full.hidden = false;
    }
    if (guide || !el('guide').hidden || s.spare.length >= 3 || !warning.hidden) sync();
  });
  begin(sim.state.level);
  const interactive = Math.round(performance.now());
  attachDebugBridge({
    version: '3.0',
    getState: () => ({
      ...sim.state,
      paused,
      suspended,
      guide,
      fast,
      readyToAdvance: !win.hidden,
      readyToRetry: !full.hidden,
      retryTip: tip,
      retryButton: midpoint('retry'),
      nextButton: midpoint('next'),
      buttons: Object.fromEntries(
        ['speed', 'help', 'haptics', 'sound', 'reset', 'retry', 'tutorial', 'skip', 'close', 'share'].map(
          (id) => [id, midpoint(id)],
        ),
      ),
    }),
    getInteractiveTargets: () => (live() ? view.getTargets(sim.state) : []),
    getHapticsLog: () => haptics.getLog(),
    getAudioLog: () => audio.getLog(),
    getTelemetry: () => {
      const sorted = frames.slice().sort((a, b) => a - b);
      const percentile = (f: number) => Math.round((sorted[Math.floor(sorted.length * f)] ?? 0) * 100) / 100;
      const p50 = percentile(0.5),
        p95 = percentile(0.95);
      return {
        p50,
        p95,
        frameMs: { p50, p95 },
        misses,
        blocked,
        restarts,
        dragRollbacks: 0,
        muted: audio.isMuted(),
        firstRewardSec: firstReward == null ? null : firstReward / 1000,
        timeToFirstDopamineHitMs: firstReward ?? null,
        timeToInteractiveMs: interactive,
        timeToFirstInputMs: firstInput ?? null,
        eventsPerSecond: Array.from(
          { length: Math.max(16, audio.counts.length) },
          (_, i) => audio.counts[i] ?? 0,
        ),
        audioPeakPerSecond: Array.from(
          { length: Math.max(16, audio.counts.length) },
          (_, i) => audio.peaks[i] ?? 0,
        ),
      };
    },
    loadLevel,
    resetLevel: reset,
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      jumpToLevel: loadLevel,
      patch(changes) {
        if (save.patch(changes)) {
          if ('currentLevel' in changes) loadLevel(save.get().currentLevel);
          else sync();
        }
      },
      reset() {
        save.reset();
        returned = undefined;
        begin(1);
      },
      flush: () => save.flush(),
    },
  });
  function loop(now: number) {
    const elapsed = Math.max(0, now - last);
    last = now;
    if (!suspended && !paused) {
      audio.measure();
      frames.push(elapsed);
      if (frames.length > 900) frames.shift();
      const raw = Math.min(0.05, elapsed / 1000),
        dt = raw * (fast ? 2 : 1);
      if (sim.state.removed > 0 && live()) seconds += elapsed * 0.001;
      sim.tick(dt, raw);
      if (sim.state.status === 'won' && win.hidden && sim.state.time - finishedAt >= 0.92) complete();
      view.render(sim.state, dt, guide, tip?.pick.id);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
void start();
