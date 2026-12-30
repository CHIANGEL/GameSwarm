import type { CoreActionResult, CoreState } from './types';

/**
 * Pure headless game logic container.
 * IRON RULE: Never import DOM, Canvas, Audio, or browser globals in `src/core/`.
 * This guarantees 500x Monte Carlo solvability verification can run in pure Node.js.
 */
export class GameSimulation {
  private state: CoreState;

  constructor(level = 1, maxLevels = 15) {
    this.state = {
      level,
      maxLevels,
      status: 'playing',
      score: 0,
      moves: 0,
      combo: 0,
      elapsedSec: 0,
    };
  }

  getState(): Readonly<CoreState> {
    return { ...this.state };
  }

  reset(level = this.state.level): void {
    this.state = {
      level: Math.max(1, Math.min(level, this.state.maxLevels)),
      maxLevels: this.state.maxLevels,
      status: 'playing',
      score: 0,
      moves: 0,
      combo: 0,
      elapsedSec: 0,
    };
  }

  tick(dt: number): void {
    if (this.state.status !== 'playing') return;
    this.state.elapsedSec += dt;
  }

  /** Replace with game-specific discrete action handler */
  applyAction(_actionId: string): CoreActionResult {
    if (this.state.status !== 'playing') {
      return { accepted: false, clearedCount: 0, combo: this.state.combo, status: this.state.status };
    }
    this.state.moves += 1;
    this.state.combo += 1;
    this.state.score += 10 * this.state.combo;
    return {
      accepted: true,
      clearedCount: 1,
      combo: this.state.combo,
      status: this.state.status,
    };
  }
}
