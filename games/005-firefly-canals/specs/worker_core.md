# Worker A Spec: Core Eulerian Graph Engine, 20 Verified Levels, Exact DFS Solver & Charm System

## Role & Ownership
You are Worker A (`codex`, `gpt-6.3-astra`, `ultra`) for GameSwarm game `005-firefly-canals` (**Firefly Canals · 萤河灯船**).
**Sub-Project Lead Session**: `orca_session_id:ee8338a3-6cfc-4c17-bff6-0e8688dfc3f7`

### File Boundary (STRICT)
ONLY create/edit files inside `games/005-firefly-canals/`:
- `games/005-firefly-canals/src/core/types.ts`
- `games/005-firefly-canals/src/core/charms.ts`
- `games/005-firefly-canals/src/core/solver.ts`
- `games/005-firefly-canals/src/core/levels.ts`
- `games/005-firefly-canals/src/core/simulation.ts`
- `games/005-firefly-canals/scripts/solve_levels.mjs`

DO NOT edit `src/audio/`, `src/render/`, `src/main.ts`, `src/debug/`, or anything outside `games/005-firefly-canals/`.
**ZERO DOM/Browser Globals**: Never reference `window`, `document`, `HTMLCanvasElement`, or `AudioContext` anywhere in `src/core/`.

---

## 1. Data Model (`src/core/types.ts`)
Export clean, well-typed interfaces:

```ts
export type GameStatus = 'playing' | 'won' | 'lost' | 'charm_select';
export type OtterMood = 'idle' | 'speeding' | 'dizzy' | 'win';
export type LossReason = 'none' | 'dead_end' | 'score_short';

export type BridgeKind =
  | 'add_coral'      // +2, +3, +4 (Coral Lantern Bridge)
  | 'add_honey'      // +5, +6, +7 (Honey Bakery Bridge)
  | 'mul_windmill'   // x2 (Berry-Violet Windmill Bridge)
  | 'mul_lighthouse' // x3 (Lighthouse Arch Bridge)
  | 'sub_fog';       // -2, -3 (Mist Stone Bridge)

export interface Point2D {
  x: number; // Normalized board space [0.08 .. 0.92]
  y: number; // Normalized board space [0.10 .. 0.90]
}

export interface BridgeDef {
  kind: BridgeKind;
  op: 'add' | 'mul' | 'sub';
  value: number; // Positive integer (e.g. 3 for +3, 2 for x2, 2 for -2)
  label: string; // e.g. '+3', '+5', '×2', '×3', '-2'
}

export interface CanalNode {
  id: string;
  x: number;
  y: number;
}

export interface CanalEdge {
  id: string;
  from: string;
  to: string;
  /** Quadratic Bezier control point in normalized board space for smooth curved canals */
  ctrl: Point2D;
  /** If true, boat can only travel from -> to (shown with animated current chevrons) */
  directed?: boolean;
  bridge: BridgeDef;
}

export interface CottageDef {
  id: string;
  x: number;
  y: number;
  /** Edge IDs whose traversal lights up this cottage (or lights up proportionally with score) */
  nearEdgeIds: string[];
  roofVariant: 'coral' | 'amber' | 'plum';
}

export interface TreeDef {
  x: number;
  y: number;
  scale: number;
}

export interface LevelDef {
  level: number;        // 1..20
  chapter: number;      // 1..7 (every 3 nights is a chapter milestone)
  title: string;        // Short playful title (not shown as long text, metadata/debug)
  baseScore: number;    // Starting bow-lantern brightness (e.g. 2 or 3)
  targetScore: number;  // Brightness needed to light up the village & win
  star2Score: number;   // 2-star threshold
  star3Score: number;   // 3-star threshold (near optimal)
  startNodeId: string;  // Default dock where Otter Captain begins
  nodes: CanalNode[];
  edges: CanalEdge[];
  cottages: CottageDef[];
  trees: TreeDef[];
}

export type CharmId =
  | 'golden_oar'
  | 'echo_bell'
  | 'firefly_jar'
  | 'rainbow_lantern'
  | 'twin_windmill'
  | 'clover_compass';

export interface CharmDef {
  id: CharmId;
  name: string;
  /** Ultra-short pure-symbol formula shown on the wooden plaque (no sentences!) */
  badge: string;
  /** Short tag for tooltip/debug */
  shortEffect: string;
  accentColor: string;
}

export interface StepRecord {
  edgeId: string;
  fromNodeId: string;
  toNodeId: string;
  scoreBefore: number;
  scoreAfter: number;
  deltaLabel: string;   // e.g. '+3', '×2!', '×2⚡'
  triggeredCharms: CharmId[];
}

export interface JunctionPreview {
  edgeId: string;
  toNodeId: string;
  bridge: BridgeDef;
  scoreBefore: number;
  scoreAfter: number;
  deltaText: string; // e.g. '+3 → 8' or '×2 → 16!'
  willExceedTarget: boolean;
}

export interface InteractiveTarget {
  id: string;
  kind?: 'node' | 'edge' | 'ui_undo' | 'ui_reset' | 'ui_hint' | 'ui_mute' | 'ui_next' | 'charm_option';
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface CoreState {
  level: number;
  maxLevels: number;
  status: GameStatus;
  lossReason: LossReason;
  otterMood: OtterMood;
  score: number;
  baseScore: number;
  targetScore: number;
  star2Score: number;
  star3Score: number;
  starsEarned: number;
  moves: number;
  combo: number;
  elapsedSec: number;
  currentNodeId: string;
  startNodeId: string;
  visitedEdgeIds: string[];
  totalEdges: number;
  steps: StepRecord[];
  equippedCharms: CharmId[];
  charmChoices: CharmId[]; // Non-empty when status === 'charm_select'
  hintEdgeIds: string[];   // Optimal remaining edge IDs (first 3 shown when hint active)
  hintVisible: boolean;
  lastEvent: {
    seq: number;
    type: 'none' | 'move' | 'undo' | 'win' | 'lose' | 'charm' | 'reset' | 'start_change' | 'hint';
    edgeId?: string;
    bridgeOp?: 'add' | 'mul' | 'sub';
    deltaLabel?: string;
    scoreAfter?: number;
    combo?: number;
  };
}

export interface CoreActionResult {
  accepted: boolean;
  clearedCount: number;
  combo: number;
  status: GameStatus;
  score: number;
  deltaLabel?: string;
  bridgeOp?: 'add' | 'mul' | 'sub';
}
```

---

## 2. Charm System (`src/core/charms.ts`)
Define all 6 wooden-plaque charms matching the approved concept art:
1. `golden_oar` (`badge: '1st +2'`): The 1st bridge crossed on a Night gives `+2` extra brightness immediately after its effect (or `+2` before if `mul`? Better: `+2` added right after the 1st bridge resolves — wait: if the 1st bridge is `+3`, `2+3+2=7`; if `×2`, `2*2+2=6`, always crisp and easy to calculate!).
2. `echo_bell` (`badge: '4th 2×'`): Every 4th bridge crossed (step index 4, 8, 12...) triggers its bridge operation a second time!
3. `firefly_jar` (`badge: '+N → +1'`): Every additive (`add`) bridge gives `+1` extra brightness.
4. `rainbow_lantern` (`badge: '★ +2/+3'`): Start each Night with `+2` bonus base brightness, AND the final bridge of the Night grants `+3` extra brightness.
5. `twin_windmill` (`badge: '1st ×+1'`): The first multiplicative (`mul`) bridge crossed each Night has its multiplier increased by `+1` (e.g. `×2` becomes `×3`, `×3` becomes `×4`)!
6. `clover_compass` (`badge: '++ → +3'`): Whenever you cross 2 additive (`add`) bridges in a row (every streak step >= 2 of consecutive `add` bridges), gain `+3` bonus brightness!

Implement a pure deterministic step evaluator `evaluateBridgeStep(params)` used identically by BOTH `GameSimulation` AND `solver.ts` AND `getJunctionPreviews()`!
Also implement `rollCharmChoices(equipped: CharmId[], seed: number): CharmId[]` returning 3 distinct unequipped charms (or fewer if nearly all equipped; after Night 3, 6, 9, 12, 15, 18 -> cap max equipped charms at 4 so the bottom-left plaque rack stays super clean!).

---

## 3. Exact DFS Eulerian Path Enumerator (`src/core/solver.ts`)
Write an exact DFS Eulerian trail solver:
- `solveLevelExact(level: LevelDef, charms?: CharmId[], options?: { fromStartOnly?: boolean; maxPaths?: number })`:
  - Enumerates all exact Eulerian trails (visiting EVERY edge in `level.edges` exactly once, respecting `edge.directed`).
  - Evaluates the exact brightness score along each trail using `evaluateBridgeStep` (starting with `baseScore` + charm base bonus).
  - Returns:
    - `totalValidPaths: number` (complete Eulerian trails covering all edges)
    - `passingPaths: number` (trails with `finalScore >= targetScore`)
    - `failingPaths: number` (trails with `finalScore < targetScore`)
    - `minScore: number`
    - `maxScore: number`
    - `bestPath: { startNodeId: string; edgeIds: string[]; score: number } | null`
    - `worstPath: { startNodeId: string; edgeIds: string[]; score: number } | null`
    - `truncated: boolean` (true only if `maxPaths` cap hit; keep graphs clean so ALL 20 levels enumerate **completely** without truncation in < 50ms total!)
- Also export `solveFromCurrentState(level: LevelDef, currentNodeId: string, visitedEdgeIds: string[], currentScore: number, stepIndex: number, ...): { edgeIds: string[]; finalScore: number } | null` so the **Hint** button (`💡`) ALWAYS computes the exact optimal remaining route from the player's current position (or if already in an unwinnable partial state, returns the best path from the level start so the player knows to undo/retry)!
- Also export `runMonteCarloWalks(level: LevelDef, runs?: number, seed?: number)` (500 deterministic seeded random valid-edge walks from `startNodeId`) to report random-walk win rate & dead-end rate alongside the exact DFS metrics.

---

## 4. 20 Handcrafted / Mathematically Verified Levels (`src/core/levels.ts`)
Design 20 progressively rich, visually legible, **non-overlapping planar canal village maps** (`Night 1` through `Night 20`):

### Strict Mathematical Acceptance Criteria (for ALL 20/20 levels with ZERO charms!):
1. From the default `level.startNodeId`:
   - `fromStart.totalValidPaths >= 2`
   - `fromStart.maxScore >= Math.ceil(level.targetScore * 1.15)` (at least 15% safety margin for the optimal route!)
   - `fromStart.minScore < level.targetScore` (at least one complete Eulerian route fails due to suboptimal bridge order — creating the signature "AHA! Add before multiply!" insight on EVERY SINGLE Night!)
   - `fromStart.truncated === false` (exact full enumeration!)
2. Globally across all valid starting docks:
   - `global.maxScore >= Math.ceil(level.targetScore * 1.15)`
   - `global.minScore < level.targetScore`
3. Visual Geometry Sanity:
   - Nodes well-spaced inside `x ∈ [0.12, 0.88]`, `y ∈ [0.14, 0.84]`, minimum node-to-node distance `>= 0.16` so badges & bridges never crowd each other!
   - Every edge has a gentle curved quadratic Bezier `ctrl` point offset from the midpoint so adjacent canals curve smoothly around lush green islands (and parallel multi-edges between two nodes bow gracefully on opposite sides so they never overlap!).
   - Each level has 4–8 decorative `cottages` and 4–8 `trees` placed in open meadow areas (at least `>= 0.08` away from bridge midpoints & nodes so nothing overlaps bridge badges!).

### Pacing Curve (matching `pitch.html` Table 5.1):
- **Night 1 – 3 (Onboarding & First Aha!)**:
  - Night 1: 4 edges (simple sparkling loop/diamond from bottom dock: e.g. `+3`, `+2`, `×2`, `+1` or similar where clockwise gives `((2+3+2)×2)+1 = 15` or `(2+3)×2+2 = 12` vs counter-clockwise `(2×2)+3+2 = 9`, target `11` → 15/11 = 1.36x, 9 < 11!). Super clean 4-edge village!
  - Night 2: 5 edges, 1 `×2` windmill bridge + coral/honey `+` bridges; clear fork choice where early `×2` falls short by 2–3 points.
  - Night 3: 6 edges, 2 `×2` windmill bridges, first big multi-jump (`+` then `×2` then `+` then `×2`). Completing Night 3 triggers the **first 3-choice Wooden Charm picker**!
- **Night 4 – 10 (Multi-Path Tactics & Rapid Currents)**:
  - 7–9 edges, twin `×2` bridges, **one-way rapid current canals** (`directed: true`, introduced cleanly on Night 5!), honey `+5/+6` bridges, rich branching loops where ~25–55% of Eulerian paths pass!
  - Completing Night 6 and Night 9 triggers Charm pickers #2 and #3!
- **Night 11 – 16 (Lighthouse `×3` & Mist `-2/-3` Strategy)**:
  - 9–11 edges, introduce **Lighthouse Arch Bridge (`×3`)** on Night 11 and **Mist Fog Bridge (`-2`/`-3`)** on Night 12!
  - Strategic depth: hit `-2` early (before `×2`/`×3` or when score is small) and save `×3` for the climax!
  - Completing Night 12 and Night 15 triggers Charm pickers #4 (if <4 charms) or optional charm swap/bonus!
- **Night 17 – 20 (Grand Canal Lantern Festival Finale)**:
  - 10–12 edges, grand symmetrical double-loop canal towns with `×2` + `×3` + `-2/-3` + directed rapids, culminating in **100+ brightness** explosions!
  - Keep edge count `<= 12` and max node degree `<= 4` so exact DFS enumeration stays instantaneous (< 20ms per level) and the board stays crystal clear on both `1280x720` and `390x844` mobile screens!

---

## 5. Simulation Engine (`src/core/simulation.ts`)
Implement `GameSimulation`:
- Constructor: `new GameSimulation(initialLevel = 1, _maxLevels = 20)` (accept optional 2nd arg for starter `main.ts` type-compatibility so `tsc --noEmit` stays green!)
- Methods:
  - `getState(): Readonly<CoreState>`
  - `getCurrentLevel(): Readonly<LevelDef>`
  - `getAllLevels(): readonly LevelDef[]`
  - `getEquippedCharmDefs(): CharmDef[]`
  - `getCharmChoiceDefs(): CharmDef[]`
  - `getJunctionPreviews(): JunctionPreview[]` (for every unvisited outgoing edge from `currentNodeId`, compute exact next score & label!)
  - `getAvailableOutgoingEdges(): CanalEdge[]`
  - `canTraverseEdge(edgeId: string): boolean`
  - `tryMoveToNode(targetNodeId: string): CoreActionResult`
    - If `visitedEdgeIds.length === 0` and `targetNodeId !== currentNodeId` and there is NO direct edge OR if `selectStartNode` is called: wait — if there IS an unvisited edge connecting `currentNodeId -> targetNodeId`, traverse it! (If multiple parallel edges connect the same two nodes, prefer the one chosen by `tryTraverseEdge(edgeId)` or pick the highest-scoring / first unvisited one).
    - If `targetNodeId` is the **immediately previous node** (`steps[steps.length - 1].fromNodeId`), **automatically perform seamless Undo (`undoLastStep()`)**!
  - `tryTraverseEdge(edgeId: string): CoreActionResult` (preferred for pointer drag/tap on curved parallel edges so parallel edges are unambiguous!)
  - `selectStartNode(nodeId: string): boolean` (allowed ONLY when `status === 'playing' && visitedEdgeIds.length === 0`, moves Otter to that dock if it's a valid node)
  - `undoLastStep(): boolean` (pops last step, restores score, resets `'lost'` back to `'playing'` so players can seamlessly backtrack even from a dead-end or short-score dizzy state!)
  - `requestHint(): string[]` (runs `solveFromCurrentState`, populates `hintEdgeIds` with up to 3 next optimal edges, sets `hintVisible = true`)
  - `pickCharm(charmId: CharmId): boolean` (when `status === 'charm_select'`, equips charm up to 4 and advances to next Night!)
  - `advanceLevel(): void` (when `status === 'won'`: if `level % 3 === 0 && level < maxLevels && equippedCharms.length < 4`, transitions to `'charm_select'` with 3 rolled choices; otherwise loads `level + 1` or wraps/stays at celebration on Night 20!)
  - `reset(level?: number): void` (resets current Night or jumps to specified level 1..20; preserves `equippedCharms` unless `clearCharms = true` is passed!)
  - `applyAction(actionId: string): CoreActionResult` (compatibility dispatcher for `debugBridge` & automated tests: supports `edge:<id>`, `node:<id>`, `ui_undo`, `ui_reset`, `ui_hint`, `ui_next`, `charm:<id>`)
  - `tick(dt: number): void` (updates `elapsedSec` when `playing`)

---

## 6. Verification Script (`scripts/solve_levels.mjs`)
Write a Node.js ESM verification script (`scripts/solve_levels.mjs`) that imports `levels.ts` + `solver.ts` (use Vite/esbuild or Node's built-in TS strip/compile, or run `npx tsx`? Note: `package.json` only has `typescript` and `vite` installed, and Node is `v22.24.0` which supports `--experimental-strip-types` or compiling via `tsc` to a temp dir or `esbuild` bundled inside `vite/node_modules/esbuild`!).
Verify `node scripts/solve_levels.mjs` runs cleanly with `source ../../scripts/env.sh`!
The script MUST print a full formatted Markdown/ASCII table for all 20 Nights showing:
- Night #, Edges, Directed?, Special Bridges, Base, Target, Optimal (From Start), Min (From Start), Valid Paths, Pass Paths, Pass%, Margin (`max/target`), 500x Random Walk Win%, Status (`PASS` / `FAIL`)
AND exit with code `0` ONLY if **20/20** levels pass ALL acceptance criteria (and exit `1` if any level fails!).

## Completion & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit && node scripts/solve_levels.mjs` inside `games/005-firefly-canals/`.
2. Confirm `python3 ../../qa/check_bundle.py . --source-only` has 0 errors in `src/core/`.
3. Report completion with the full 20-level solver table to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:ee8338a3-6cfc-4c17-bff6-0e8688dfc3f7 \
  --type status \
  --subject '[Worker A] Core + 20-Level Exact DFS Solver Ready' \
  --body '<summary + key numbers>' \
  --json
```
