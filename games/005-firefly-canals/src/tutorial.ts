import type { CoreState } from './core/types';
import type { Progress } from './progress';
import type { SaveManager } from '../../../shared/save-sdk';

const steps = [
  'STEP 1/3 · DRAG OTTER LEFT (+3 → 5)!',
  'STEP 2/3 · KEEP DRAGGING TO CROSS ALL!',
  'STEP 3/3 · FINISH ON ×2 FOR 18/14!',
];
const debut: Record<number, string> = {
  2: 'FORK AHEAD: PUT BIG + BEFORE ×2!',
  3: 'NEW! FOG (-N) · SAVE IT FOR AFTER ×2!',
  6: 'NEW! ÷2 HALVES SCORE · TAKE EARLY!',
  9: 'NEW! RAPIDS: FOLLOW THE ARROWS!',
  11: 'NEW! ×3 LIGHTHOUSE · SAVE FOR BIG SCORE!',
  12: 'NEW! ÷3 WHIRLPOOL · TAKE EARLY!',
};

// The preferences are separate from campaign checkpoints. Finishing Night 1
// leaves the new-mechanic tips enabled, while an explicit Skip opts out of both.
export class Tutorial {
  constructor(private readonly save: SaveManager<Progress>) {}

  record(action: 'skip' | 'complete' | 'replay') {
    this.save.patch(action === 'replay' ? { tutorialCompleted: false, tutorialSkipped: false }
      : action === 'complete' ? { tutorialCompleted: true } : { tutorialSkipped: true });
  }

  cue(s: Readonly<CoreState>) {
    const { tutorialCompleted, tutorialSkipped } = this.save.get();
    if (tutorialSkipped || s.status !== 'playing' || s.hintMode === 'rewind') return;
    if (s.level !== 1) {
      if (!s.moves && debut[s.level]) return { step: 0, text: debut[s.level] };
      return;
    }
    if (tutorialCompleted || s.startNodeId !== 'A') return;
    const step = Math.min(3, s.moves + 1);
    // The reverse circuit spends ×2 first and cannot make 14. Never point
    // to a spent bridge or promise an unreachable score.
    const back = s.visitedEdgeIds.includes('e4');
    return { step, text: back ? '×2 FIRST = LOW SCORE · DRAG BACK TO UNDO!' : steps[step - 1], back };
  }
}
