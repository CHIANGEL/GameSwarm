import '@fontsource/fredoka/latin-700.css';
import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { GameSimulation, HZ } from './core/simulation';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer } from './render/canvasRenderer';
import type { UI, Action } from './render/ui';

const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  coins: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
  gateGuideSeen: false,
  fast: false,
};
export type Progress = typeof defaults;
const levelNum = (n: number) => Math.max(1, Math.min(30, Math.trunc(n) || 1));
const save = new SaveManager<Progress>({
  gameId: '022-paw-terminal',
  schemaVersion: 1,
  defaults,
  normalize(d) {
    d.currentLevel = levelNum(d.currentLevel);
    d.highestUnlockedLevel = Math.max(d.currentLevel, levelNum(d.highestUnlockedLevel));
    d.bestScore = Math.max(0, Math.trunc(d.bestScore));
    d.coins = Math.max(0, Math.trunc(d.coins));
    return d;
  },
});

async function start() {
  await save.init();
  await document.fonts.load('700 24px Fredoka').catch(() => {});
  const canvas = document.querySelector('canvas')!;
  canvas.tabIndex = -1;
  const sim = new GameSimulation(save.get().currentLevel);
  const view = new CanvasRenderer(canvas);
  const audio = new ProceduralAudio(),
    haptic = new HapticsController();
  const ui: UI = {
    help: false,
    sound: true,
    haptics: true,
    fast: false,
    guide: false,
    guideStart: 0,
    seconds: 0,
    celebration: 0,
    toast: '',
    best: 0,
  };
  let last = performance.now(),
    hidden = document.hidden || !document.hasFocus();
  let noticeUntil = 0,
    firstInput = -1,
    firstHit = -1,
    misses = 0,
    blocked = 0,
    restarts = 0;
  const frames: number[] = [];
  const feedback: { timeMs: number; kind: string }[] = [];
  const draw = () => view.render(sim, ui);
  function sync() {
    const d = save.get();
    ui.sound = d.soundEnabled;
    ui.fast = d.fast;
    ui.haptics = d.hapticsEnabled;
    ui.best = d.bestScore;
    audio.mute(hidden || !ui.sound);
    haptic.setEnabled(!hidden && ui.haptics);
  }
  function reset(level = sim.state.level) {
    sim.reset(levelNum(level));
    view.reset();
    sync();
    ui.retryTip = undefined;
    ui.guideStart = 0;
    ui.guide =
      (level === 1 && !save.get().tutorialCompleted) || (level === 2 && !save.get().gateGuideSeen);
    ui.help = false;
    ui.seconds = 0;
    ui.celebration = 0;
    ui.toast = '';
    noticeUntil = 0;
    last = performance.now();
    draw();
  }
  function loadLevel(level: number) {
    save.patch({ currentLevel: levelNum(level) });
    reset(save.get().currentLevel);
  }
  function taught() {
    if (ui.guide && sim.state.level === 1) save.patch({ tutorialCompleted: true });
    if (ui.guide && sim.state.level === 2) save.patch({ gateGuideSeen: true });
    ui.guide = false;
  }
  function visibility(away: boolean) {
    hidden = away;
    last = performance.now();
    sync();
  }
  document.addEventListener('visibilitychange', () =>
    visibility(document.hidden || !document.hasFocus()),
  );
  window.addEventListener('blur', () => visibility(true));
  window.addEventListener('focus', () => visibility(document.hidden));
  window.addEventListener('pagehide', () => visibility(true));
  window.addEventListener('pageshow', () => visibility(document.hidden || !document.hasFocus()));
  window.addEventListener('resize', () => {
    view.resize();
    draw();
  });
  function notice(text: string) {
    ui.toast = text;
    noticeUntil = sim.state.time + HZ;
  }
  sim.onEvent = (e) => {
    const s = sim.state,
      now = Math.round(performance.now());
    feedback.push({ timeMs: now, kind: e.kind });
    if (feedback.length > 800) feedback.shift();
    view.event(e, s);
    switch (e.kind) {
      case 'taxi':
        if (firstInput < 0) firstInput = now;
        ui.toast = '';
        audio.play('taxi');
        haptic.trigger('tap');
        break;
      case 'dock':
        audio.play('dock');
        haptic.trigger('charge');
        break;
      case 'run':
        audio.play('run');
        break;
      case 'seat':
        audio.play('seat', e.plane.seats + Math.min(5, s.combo));
        if (e.pet?.color === -1) audio.play('vip');
        if (e.plane.seats === 2) haptic.trigger('hit');
        break;
      case 'launch':
        if (firstHit < 0) firstHit = now;
        audio.play('launch', s.combo);
        haptic.trigger('combo', s.combo === 1 ? [16] : [22]);
        break;
      case 'lose':
        taught();
        ui.toast = '';
        audio.play('blocked');
        haptic.trigger('fail', undefined, true);
        break;
      case 'win':
        taught();
        audio.play('win');
        haptic.trigger('win');
        ui.best = Math.max(ui.best, s.best);
        save.patch({
          currentLevel: levelNum(s.level + 1),
          bestScore: ui.best,
          coins: save.get().coins + s.total,
        });
    }
  };
  function button(id: Action) {
    switch (id) {
      case 'help':
        ui.help = !ui.help;
        last = performance.now();
        break;
      case 'speed':
        save.patch({ fast: !ui.fast });
        break;
      case 'sound':
        save.patch({ soundEnabled: !ui.sound });
        break;
      case 'haptics':
        save.patch({ hapticsEnabled: !ui.haptics });
        break;
      case 'skip':
        taught();
        break;
      case 'tutorial':
        ui.help = false;
        ui.guide = true;
        ui.guideStart = sim.state.flights;
        last = performance.now();
        break;
      case 'next':
        loadLevel((sim.state.level % 30) + 1);
        break;
      case 'reset':
      case 'retry': {
        const hint = sim.state.review;
        restarts++;
        reset();
        ui.retryTip = hint;
        break;
      }
      case 'save':
        view.download(sim.state, ui);
        break;
    }
    sync();
    audio.unlock();
    audio.play('click');
    haptic.trigger('tap');
    draw();
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointermove', (ev) => {
    if (ev.pointerType !== 'mouse') return;
    const hit = view.hit(ev.clientX, ev.clientY, sim.state);
    view.hover = hit.plane?.id ?? -1;
    canvas.style.cursor = hit.button || (!ui.help && hit.plane) ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerdown', (ev) => {
    if (!ev.isPrimary || ev.button !== 0) return;
    // An unfocused iframe receives pointerdown before the browser would
    // transfer focus. Claim it on the user's gesture before cancelling that
    // default action so the very first tap also dispatches its plane.
    if (ev.isTrusted && !document.hidden && !document.hasFocus()) {
      canvas.focus({ preventScroll: true });
    }
    ev.preventDefault();
    if (hidden && !document.hidden && document.hasFocus()) visibility(false);
    if (hidden) return;
    const s = sim.state;
    const { button: id, lane, plane } = view.hit(ev.clientX, ev.clientY, s);
    if (id) {
      button(id);
      return;
    }
    if (ui.help || s.status !== 'playing') return;
    audio.unlock();
    if (!plane) {
      misses++;
      return;
    }
    if (!sim.dispatch(plane.id)) {
      blocked++;
      view.nudge = lane;
      view.nudgeTime = s.time;
      if (s.apron.length === 5) notice('All gates busy • Boarding!');
      else if (plane !== s.lanes[lane][0]) {
        notice('Front planes first!');
        audio.play('blocked');
        haptic.trigger('fail');
      }
    }
    draw();
  });
  reset();
  const interactive = Math.round(performance.now());
  attachDebugBridge({
    version: '2.1',
    loadLevel,
    resetLevel: () => reset(),
    getState: () =>
      structuredClone({
        ...sim.state,
        paused: ui.help || hidden,
        ...ui,
        buttons: view.buttons.map((b) => ({
          id: b.id,
          x: b.x * view.l.scale,
          y: b.y * view.l.scale,
        })),
      }),
    getInteractiveTargets: () => view.targets(sim, ui),
    getAudioLog: () => audio.getLog(),
    getHapticsLog: () => haptic.getLog(),
    getTelemetry() {
      const sorted = [...frames].sort((a, b) => a - b);
      const percentile = (p: number) => sorted[Math.floor(sorted.length * p)] ?? 0;
      return {
        timeToInteractiveMs: interactive,
        timeToFirstInputMs: firstInput,
        timeToFirstDopamineHitMs: firstHit,
        firstRewardSec: firstHit < 0 ? null : firstHit / 1000,
        p50FrameMs: percentile(0.5),
        p95FrameMs: percentile(0.95),
        misses,
        blocked,
        restarts,
        muted: audio.muted,
        paused: hidden || ui.help,
        events: feedback.slice(),
      };
    },
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      jumpToLevel: loadLevel,
      patch(changes) {
        if (save.patch(changes)) {
          if (changes.currentLevel !== undefined) reset(save.get().currentLevel);
          else sync();
        }
      },
      reset() {
        save.reset();
        reset(1);
      },
      flush: () => save.flush(),
    },
  });
  function loop(now: number) {
    const elapsed = Math.max(0, now - last);
    const dt = Math.min(elapsed / 1000, 0.05);
    last = now;
    if (!hidden && !ui.help && sim.state.status === 'playing') {
      if (elapsed > 0) frames.push(elapsed);
      if (frames.length > 1800) frames.shift();
      const s = sim.state;
      if (s.start >= 0) ui.seconds += elapsed / 1000;
      sim.tick(dt * (ui.fast ? 2 : 1));
      if (s.time >= noticeUntil) ui.toast = '';
      if (
        ui.guide &&
        s.flights > ui.guideStart &&
        (s.flights > ui.guideStart + 1 || s.time - s.lastFlight > 158)
      )
        taught();
      draw();
    } else if (!hidden && !ui.help && sim.state.status !== 'playing' && ui.celebration < 4) {
      // Keep presenting the result as the confetti lands. No changes to the
      // simulation, score, button bounds or round clock after the final flight.
      ui.celebration = Math.min(4, ui.celebration + dt);
      draw();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
void start();
