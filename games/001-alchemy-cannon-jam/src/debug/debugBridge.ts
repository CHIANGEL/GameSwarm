import type { GameSimulation } from '../core/simulation';
import type { CoreState, InteractiveTarget } from '../core/types';
import type { CanvasRenderer } from '../render/canvasRenderer';

export interface GameDebugBridge {
  version: '1.0';
  getState: () => Readonly<CoreState>;
  getInteractiveTargets: () => InteractiveTarget[];
  loadLevel: (level: number) => void;
  resetLevel: () => void;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge;
  }
}

function targets(sim: GameSimulation, renderer: CanvasRenderer) {
  const state = sim.getState();
  const controls = renderer.getControls();
  if (renderer.selecting) return controls.filter(b => b.id.startsWith('level:'));
  if (state.status !== 'playing') {
    return controls.filter(b => b.id === (state.status === 'won' ? 'ui:next' : 'ui:retry'));
  }

  const ready: InteractiveTarget[] = [], drains: InteractiveTarget[] = [], slides: InteractiveTarget[] = [];
  for (const b of state.blocks) {
    if (b.iceCount || b.draining) continue;
    if (state.cannons.includes(null) && sim.findDrainPath(b.id)) {
      const group = state.exposedColorCounts[b.color] ? ready : drains;
      group.push(renderer.blockTarget(b));
    } else if (sim.getReachablePositions(b.id).length > 1) {
      slides.push(renderer.blockTarget(b));
    }
  }
  const moves = [...ready, ...drains, ...slides];
  if (moves.length) return moves;
  if (!state.blocks.length) return controls.filter(b => b.id === 'ui:fast');
  return controls.filter(b => (b.id === 'tool:undo' && state.canUndo)
    || (b.id === 'tool:melt' && state.tools.melt > 0 && (state.gates.some(g => g.locked) || state.blocks.some(p => p.iceCount))));
}

export function attachDebugBridge(sim: GameSimulation, renderer: CanvasRenderer,
                                  canvas: HTMLCanvasElement, loadLevel: (level: number) => void) {
  window.__GAME_DEBUG__ = {
    version: '1.0',
    getState: () => sim.getState(),
    getInteractiveTargets: () => {
      const { left, top } = canvas.getBoundingClientRect();
      return targets(sim, renderer).map(t => ({ ...t, x: t.x + left, y: t.y + top }));
    },
    loadLevel,
    resetLevel: () => loadLevel(sim.getState().level),
  };
}
