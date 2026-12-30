import { SaveManager } from '../../../shared/save-sdk';
import { HapticsController } from './audio/haptics';
import { ProceduralAudio } from './audio/synth';
import { GameSimulation } from './core/simulation';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer } from './render/canvasRenderer';

const maxLevels = 15;
const defaults = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  bestScore: 0,
  coins: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  tutorialCompleted: false,
};
export type Progress = typeof defaults;

function levelNumber(n: number): number {
  return Math.max(1, Math.min(maxLevels, Math.trunc(n)));
}

const save = new SaveManager<Progress>({
  gameId: '023-pixel-car-peel',
  schemaVersion: 1,
  defaults,
  normalize(data) {
    data.currentLevel = levelNumber(data.currentLevel);
    data.highestUnlockedLevel = Math.max(data.currentLevel, levelNumber(data.highestUnlockedLevel));
    data.coins = Math.max(0, Math.trunc(data.coins));
    data.bestScore = Math.max(0, Math.trunc(data.bestScore));
    return data;
  },
});

async function start(): Promise<void> {
  await save.init();
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const sim = new GameSimulation(save.get().currentLevel, maxLevels);
  const renderer = new CanvasRenderer(canvas);
  const audio = new ProceduralAudio();
  const haptics = new HapticsController();

  function applyProgress(restart = false): void {
    const progress = save.get();
    if (restart || sim.getState().level !== progress.currentLevel) sim.reset(progress.currentLevel);
    audio.setUserMuted(!progress.soundEnabled);
    haptics.setEnabled(progress.hapticsEnabled);
  }
  applyProgress();

  function loadLevel(currentLevel: number): void {
    save.patch({ currentLevel });
    applyProgress(true);
  }

  // Mandatory CrazyGames / Poki auto-mute on background / blur
  function syncAutoMute(): void {
    audio.setAutoMuted(document.hidden || !document.hasFocus());
  }
  syncAutoMute();
  document.addEventListener('visibilitychange', syncAutoMute);
  window.addEventListener('blur', () => audio.setAutoMuted(true));
  window.addEventListener('focus', () => audio.setAutoMuted(document.hidden));
  window.addEventListener('pagehide', () => audio.setAutoMuted(true));
  window.addEventListener('resize', () => renderer.resize());

  canvas.addEventListener('pointerdown', (ev) => {
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const px = ev.clientX - rect.left;
    const py = ev.clientY - rect.top;

    for (const target of renderer.getInteractiveTargets()) {
      const dist = Math.hypot(px - target.x, py - target.y);
      if (dist <= target.radius) {
        const res = sim.applyAction(target.id);
        if (res.accepted) {
          audio.playPop(res.combo);
          haptics.trigger('tap');
          const { score, level } = sim.getState();
          if (score > save.get().bestScore) save.patch({ bestScore: score });
          if (res.status === 'won') loadLevel(level + 1);
        }
        break;
      }
    }
  });

  attachDebugBridge({
    version: '1.1',
    getState: () => sim.getState(),
    getInteractiveTargets: () => renderer.getInteractiveTargets(),
    getHapticsLog: () => haptics.getLog(),
    loadLevel,
    save: {
      get: () => save.get(),
      meta: () => save.meta(),
      jumpToLevel: loadLevel,
      patch(changes) {
        if (save.patch(changes)) applyProgress();
      },
      reset() {
        save.reset();
        applyProgress(true);
      },
      flush: () => save.flush(),
    },
    resetLevel: () => sim.reset(),
  });

  // DeltaTime-clamped main loop (frame-rate independent for 60Hz/120Hz/165Hz displays)
  let lastTime = performance.now();
  function loop(now: number): void {
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
    lastTime = now;
    sim.tick(dt);
    renderer.render(sim.getState(), dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

void start();
