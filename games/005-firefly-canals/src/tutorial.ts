import type { CoreState } from './core/types';

const KEY = 'firefly-canals:tutorial:v1';
const steps = [
  'STEP 1/3 · DRAG OTTER LEFT (+3 → 5)!',
  'STEP 2/3 · KEEP DRAGGING TO CROSS ALL!',
  'STEP 3/3 · FINISH ON ×2 FOR 18/14!',
];
const debut: Record<number, string> = {
  2: 'FORK AHEAD: PUT BIG + BEFORE ×2!',
  3: 'NEW! FOG (-N) HURTS LESS EARLY · × BEFORE FOG!',
  6: 'NEW! WHIRLPOOL (÷2) HALVES SCORE · TAKE ÷2 EARLY!',
  9: 'NEW! ONE-WAY RAPIDS: FOLLOW THE ARROWS!',
};

// The preferences are separate from campaign checkpoints. Finishing Night 1
// leaves the new-mechanic tips enabled, while an explicit Skip opts out of both.
export class Tutorial {
  private completed = false;
  private skipped = false;

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      this.completed = saved?.tutorialCompleted === true;
      this.skipped = saved?.tutorialSkipped === true;
    } catch {
      // Storage is optional in third-party embeds.
    }
  }

  record(action: 'skip' | 'complete' | 'replay') {
    if (action === 'replay') this.completed = this.skipped = false;
    if (action === 'complete') this.completed = true;
    if (action === 'skip') this.skipped = true;
    try {
      localStorage.setItem(KEY, JSON.stringify({ tutorialCompleted: this.completed, tutorialSkipped: this.skipped }));
    } catch {
      // Keep the preference in memory.
    }
  }

  cue(s: Readonly<CoreState>) {
    if (this.skipped || s.status !== 'playing' || s.hintMode === 'rewind') return;
    if (s.level !== 1) {
      if (!s.moves && debut[s.level]) return { step: 0, text: debut[s.level] };
      return;
    }
    if (this.completed || s.startNodeId !== 'A') return;
    const step = Math.min(3, s.moves + 1);
    // The reverse circuit spends ×2 first and cannot make 14. Never point
    // to a spent bridge or promise an unreachable score.
    const back = s.visitedEdgeIds.includes('e4');
    return { step, text: back ? '×2 FIRST = LOW SCORE · DRAG BACK TO UNDO!' : steps[step - 1], back };
  }
}
