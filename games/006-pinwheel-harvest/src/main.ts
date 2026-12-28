import { ProceduralAudio } from './audio/synth';
import { GameSimulation } from './core/simulation';
import { attachDebugBridge } from './debug/debugBridge';
import { CanvasRenderer } from './render/canvasRenderer';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const sim = new GameSimulation(1, 15);
const renderer = new CanvasRenderer(canvas);
const audio = new ProceduralAudio();

// Safe localStorage wrapper (never crash inside strict third-party iframes)
function safeSaveBest(score: number): void {
  try {
    const prev = Number(window.localStorage.getItem('gameswarm_best') || '0');
    if (score > prev) {
      window.localStorage.setItem('gameswarm_best', String(score));
    }
  } catch {
    // Ignore restricted storage environments
  }
}

// Mandatory CrazyGames / Poki auto-mute on background / blur
function syncAutoMute(): void {
  audio.setAutoMuted(document.hidden || !document.hasFocus());
}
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
        safeSaveBest(sim.getState().score);
      }
      break;
    }
  }
});

attachDebugBridge({
  version: '1.0',
  getState: () => sim.getState(),
  getInteractiveTargets: () => renderer.getInteractiveTargets(),
  loadLevel: (level: number) => sim.reset(level),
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
