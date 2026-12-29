import type { CanalEdge, CoreState, LevelDef, Point2D } from './core/types';
import type { Progress } from './progress';
import type { SaveManager } from '../../../shared/save-sdk';

export const OPENING_CHOICE = {
  seconds: 0.85, text: '×2 FIRST OR LAST?', edgeIds: ['e1', 'e4'],
};

const steps = [
  'STEP 1/3 · DRAG OTTER LEFT (+3 → 5)!',
  'STEP 2/3 · KEEP DRAGGING TO CROSS ALL!',
  'STEP 3/3 · FINISH ON ×2 FOR 18/14!',
];
const debut: Record<number, { text: string; focus?: (e: CanalEdge) => boolean }> = {
  2: { text: 'FORK AHEAD: PUT BIG + BEFORE ×2!' },
  3: { text: 'NEW! FOG (-N) · SAVE IT FOR AFTER ×2!', focus: e => e.bridge.op === 'sub' },
  6: { text: 'NEW! ÷2 HALVES SCORE · TAKE EARLY!', focus: e => e.bridge.op === 'div' && e.bridge.value === 2 },
  9: { text: 'NEW! RAPIDS: FOLLOW THE ARROWS!', focus: e => !!e.directed },
  11: { text: 'NEW! ×3 LIGHTHOUSE · SAVE FOR BIG SCORE!', focus: e => e.bridge.kind === 'mul_lighthouse' },
  12: { text: 'NEW! ÷3 WHIRLPOOL · TAKE EARLY!', focus: e => e.bridge.op === 'div' && e.bridge.value === 3 },
};

export interface OnboardingSpotlight {
  active: boolean;
  level: number;
  step: number;
  mode: 'none' | 'lv1_step' | 'mechanic_debut';
  focusEdgeIds: string[];
  pulsePhase: number;
  pulseScale: number;
  dimAlpha: number;
  handPos: Point2D | null;
}

// A spotlight can explain a future hazard. The swipe must always begin
// at the boat, even when that hazard is unsafe until later in the route.
export function tutorialPath(s: Readonly<CoreState>, level: LevelDef, route: string[]) {
  const back = s.level === 1 && s.visitedEdgeIds.includes('e4');
  const focus = debut[s.level]?.focus;
  const ids = back ? [s.steps.at(-1)!.edgeId] : route;
  let dock = s.currentNodeId;
  const path = [];
  for (const id of ids) {
    const edge = level.edges.find(e => e.id === id)!;
    const reverse = edge.to === dock;
    dock = reverse ? edge.from : edge.to;
    path.push({ id, reverse });
    if (s.level === 1 ? !s.moves : !focus || focus(edge)) break;
  }
  const target = path.at(-1);
  // Accessible debuts show the approach. For the fog and lighthouse, show
  // the safe opening and keep the double pulse on the later mechanic.
  const stroke = s.level !== 1 && path.length > 3 ? path.slice(0, s.level === 3 ? 2 : 1) : path;
  return { stroke, focusIds: s.level === 1 ? path.map(p => p.id) : target ? [target.id] : [] };
}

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
      if (!s.moves && debut[s.level]) return { step: 0, text: debut[s.level].text };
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
