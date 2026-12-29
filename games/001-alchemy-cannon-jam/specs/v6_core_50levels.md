# Worker v6-Core Engineering Spec — 50 Levels (5 Chapters) + Golden Sawtooth Flow Curve + High-Density Multi-Layer 3D Sculptures + Dual-Strategy Solver

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `3958795`)
> **Strict File Ownership (ONLY modify these files)**:
> - `src/core/types.ts`
> - `src/core/sculptures3d.ts`
> - `src/core/voxelGrid.ts`
> - `src/core/levels.ts`
> - `src/core/board.ts`
> - `src/core/rules.ts`
> - `src/core/simulation.ts`
> - `src/core/solver.ts`
> - `scripts/test_core.mjs`
> - `scripts/solve_levels.mjs`
>
> **DO NOT** touch `src/render/*`, `src/audio/*`, `src/main.ts`, `src/debug/*`, `qa_report/*`, or any file outside `games/001-alchemy-cannon-jam/`. Keep your code ultra-compact and procedural so all 50 levels stay well within the `< 900 KB` total bundle budget!

---

## 1. Core Architecture & New Types (`src/core/types.ts`)

1. **Add 6th Color `'cocoa'` (Dark Chocolate Outline & 6th Critter: Cocoa Bear)**:
   ```ts
   export type AlchemyColor = 'red' | 'green' | 'blue' | 'amber' | 'purple' | 'cocoa';
   ```
   - **Why 6th color `'cocoa'` is a double superpower**:
     1. Visually gives our high-density 3D sculptures **crisp dark-chocolate outlines, trim bands, wheels, ship hulls, castle roofs, and high-contrast pixel-art definition**!
     2. Strategically creates real **5-to-6 colors feeding into 4 cannon slots** starting right from **Lv 3** (5 colors at Lv 3–10; 6 colors at Lv 11–50!), enabling genuine **onion-peel hidden-color puzzles** where blindly clicking edge blocks jams the 4-slot tray while thinking 3–5 seconds wins cleanly!
2. **Chapter, Sawtooth Tag, & Contextual Failure Micro-Tip Metadata**:
   - Add to `LevelDef` and `CoreState`:
     - `chapter: 1 | 2 | 3 | 4 | 5;`
     - `chapterName: string;` (`'Sunny Bakery'`, `'Toy Harbor'`, `'Carnival Sky'`, `'Starlight Express'`, `'Wonder Kingdom'`)
     - `levelTag: 'normal' | 'hard' | 'relief' | 'boss';`
       - Exact Sawtooth Pattern across 50 levels (10 per chapter):
         - `Lv 1, 2`: `'normal'` (Warmup + Interactive Tutorial)
         - `Lv 4, 9, 14, 19, 24, 29, 34, 39, 44, 49`: **`'hard'`** (🔥 HARD brain-teaser peaks!)
         - `Lv 5, 15, 25, 35, 45`: **`'relief'`** (🎁 Juicy combo breather levels!)
         - `Lv 10, 20, 30, 40, 50`: **`'boss'`** (👑 Chapter Finale Grand Boss sculptures!)
         - All other levels (`3, 6, 7, 8, 11, 12, 13, ...`): `'normal'` (progressive challenge + mechanic coupling)
     - On `CoreState`: `failTip: string | null;`
       - Whenever `status === 'lost'`, compute a **1-line, concise, accurate English post-mortem micro-tip** (<= 58 chars) derived from the actual jammed board/sculpture state! Examples:
         - If occupied cannons have buried colors while an exposed color isn't loaded:
           `TIP: CLEAR ${EXPOSED_COLOR} FIRST — ${BURIED_COLOR} IS BURIED!`
         - If a locked gate blocked the needed exposed color:
           `TIP: SLIDE KEY BLOCK EARLY TO UNLOCK ${NEEDED_COLOR} GATE!`
         - If ice covered the needed exposed color:
           `TIP: THAW ICE BLOCKS TO REACH ${NEEDED_COLOR} SOONER!`
         - Fallback:
           `TIP: CHECK EXPOSED 3D COLORS BEFORE FILLING ALL 4 SLOTS!`
3. **Preserve ALL v5 Core Invariants**:
   - **Strict 1:1 Cell-to-Ammo Conservation** on ALL 50 levels:
     - Every initial block AND every queued block MUST strictly satisfy `block.ammo === block.cells.length`!
     - Per-color conservation: `sum(initialBlocks cells) + sum(spawnQueue cells) === count(golemVoxels of color c)` for ALL 50 levels × ALL 6 colors!
   - **Same-color cannon merging**, continuous `spawnQueue` replenishment + anti-deadlock placement, exact `Undo` rollback (returning spawned blocks to `spawnQueue` and preserving `autoRotate`, `turntableAngle`, `autoRotateResumeIn`), BFS shortest orthogonal `path` + `slideSec` (`150–290 ms`) + `suctionSec = 0.085`, `getWaveQueueState()`, `get3DVoxelStats()`, `getTargetableVoxels()`, `railTemporarilyFull(s, color)`, `slotForColor(s, color)`.
   - **Important for 600+ Voxel Boss Pacing**:
     - Scale `fireInterval` crisply by total voxels (`0.044s` early → `0.030s` mid → `0.022–0.026s` late/Boss) so high-density 380–620+ voxel sculptures shatter in an ultra-juicy rapid-fire waterfall!
     - Use chunky, satisfying multi-cell polyominoes (`3–6` cells, including `2×2`, `2×3`, `3×2`, `L4`, `J4`, `T4`, `S4`, `Z4`, `P5`, `U5`, `T5`, `L5`) on mid/late `7×7` boards so even a 400–600 voxel Boss plays in ~75–110 crisp, meaningful moves instead of tedious 1-cell clicks!

---

## 2. 50 Levels × High-Density Multi-Layer 3D Sculptures (`src/core/sculptures3d.ts` & `src/core/levels.ts`)

### 2.1 High-Density Outlined & Multi-Layer 3D Sculptures (`25+` Distinct Iconic Themes)
- Upgrade `LevelDef['sculptureTheme']` to support **25+ rich, diverse, high-density multi-layer themes** (compact procedural parametric builders in `sculptures3d.ts`, keeping bundle code lean!):
  - **Ch 1 · Sunny Bakery (Lv 1–10)**: `cupcake`, `corgi`, `sundae` (dark-chocolate outlined sundae!), `waffle`, `icecream`, `donut`, `macaron`, `bento`, `teapot`, **`castlecake`** (Lv 10 Boss: multi-tier outlined castle cake!)
  - **Ch 2 · Toy Harbor (Lv 11–20)**: `penguin`, `duck`, `sailboat`, `lighthouse`, `whale`, `crab`, `submarine`, `anchor`, `octopus`, **`pirateship`** (Lv 20 Boss: multi-deck outlined pirate galleon with masts, sails & dark hull!)
  - **Ch 3 · Carnival Sky (Lv 21–30)**: `owl`, `boba`, `fox`, `balloon`, `tent`, `clowncar`, `carousel`, `popcorn`, `rollercoaster`, **`ferriswheel`** (Lv 30 Boss: grand outlined Ferris wheel with colorful cabins & frame!)
  - **Ch 4 · Starlight Express (Lv 31–40)**: `mushroom`, `cactus`, `pineapple`, `candyhouse` (outlined gingerbread candy house!), `ufo`, `robot`, `satellite`, `train` (detailed steam locomotive!), `rocket` (high-density pixel rocket!), **`starstation`** (Lv 40 Boss: multi-ring orbital star station!)
  - **Ch 5 · Wonder Kingdom (Lv 41–50)**: `pagoda`, `knight`, `airship`, `unicorn`, `phoenix`, `castle`, `dino`, `luckycat`, `crown`, **`mechadragon`** (Lv 50 Grand Final Boss: 580–620+ voxel armored Mecha Dragon with wings, horns, glowing core & dark-cocoa outline trim!)
- **Voxel Density Progression (Monotonic within chapters, `84 → 600+` voxels)**:
  - **Lv 1–2 (Warmup)**: `84 – 104` voxels (3–4 colors)
  - **Lv 3–10 (Ch 1)**: `116 – 196` voxels (5 colors starting Lv 3! Boss Lv 10 ≈ `190–210` voxels)
  - **Lv 11–20 (Ch 2)**: `200 – 290` voxels (6 colors starting Lv 11! Boss Lv 20 Pirate Ship ≈ `280–310` voxels)
  - **Lv 21–30 (Ch 3)**: `270 – 390` voxels (6 colors, Boss Lv 30 Ferris Wheel ≈ `380–410` voxels)
  - **Lv 31–40 (Ch 4)**: `360 – 490` voxels (6 colors, Boss Lv 40 Star Station / Rocket ≈ `480–520` voxels)
  - **Lv 41–50 (Ch 5)**: `440 – 620+` voxels (6 colors, Lv 49 HARD ≈ `540+`, Boss Lv 50 Mecha Dragon **`580–630` voxels**!)
- **Visual Craftsmanship Requirements (Onion-Peel + Dark Outline Layer)**:
  - Build **solid, rich, 360°-distinct silhouettes** (never hollow stick figures!).
  - Use `'cocoa'` (dark chocolate) strategically for **outline bands, trim edges, hulls, wheels, roofs, beaks/eyes/details** so sculptures look like crisp dark-outlined voxel pop-art!
  - **CRITICAL FOR REAL GAMEPLAY DIFFICULTY (Onion-Peel Color Stratification)**:
    - Assign colors by **3D shell depth (`depthFromSurface`)** and **angular zone** so that:
      - The **outer shell** (`depthFromSurface === 0`) exposes primarily **2–3 active colors** at the start of the level (e.g., Red + Amber + Cocoa), while **2–3 inner colors** (e.g., Blue, Green, Purple) are **truly buried inside the inner core (`depthFromSurface >= 1`)** or hidden on the far side (`180°`)!
      - This guarantees that **reading the 3D sculpture & rotating it matters deeply**: if a player blindly dumps buried colors into the 4 cannon slots before peeling off the outer shell, they genuinely jam the 4 slots (`TRAY FULL`)!

### 2.2 Harder Interlocking Klotski Boards + Multi-Gate Layouts
- **Board sizes**:
  - Lv 1–4: `6×6` (36 cells)
  - Lv 5–50: `7×7` (49 cells)
- **Initial occupancy**: `68% – 82%` tightly interlocked polyominoes on every single level!
- **Multi-Gate Board Edges for 5–6 Colors**:
  - On `6×6` (5 colors, Lv 3–4): 3 single-gate sides + 1 split side (2 gates, e.g., right side top `0..2` + bottom `3..5`).
  - On `7×7` (5–6 colors, Lv 5–50): 2 sides with 1 gate + 2 sides split into 2 gates (e.g., right side `0..2` + `4..6`, left side `0..2` + `4..6`, or top/bottom split) so ALL 5–6 colors have clean, distinct, non-overlapping gates!
- **Mechanic Progression & Sawtooth Pacing**:
  - Lv 1–2: 3–4 colors, friendly outer shell, Lv 1 keeps crisp `tutorialHint`.
  - Lv 3–4: **5 colors into 4 slots** + onion-peel buried core! Outer board blocks include tempting buried-color blocks near gates — naive clicking jams the 4 slots, while routing around to clear the exposed outer-shell colors first wins cleanly! (Lv 4 = first 🔥 HARD!)
  - Lv 5: 🎁 Relief level (more exposed colors simultaneously → juicy combos, higher win rate!).
  - Lv 6–10: Add Ice (`iceCount: 1..3`) + Key/Locked Gates (`hasKey`, `gate.locked`) + Lv 9 🔥 HARD + Lv 10 👑 Boss!
  - Lv 11–50: Add **6th color `'cocoa'`** + Bidirectional Axis-Locked Rails (`horizontal`/`vertical`) + multi-lock / deep onion-peel / tightly coupled wave queues + Sawtooth HARD (`x4/x9`), Relief (`x5`), and Boss (`x10`) peaks!

---

## 3. Dual-Strategy Solver & Quantitative Differentiation (`src/core/solver.ts` & `scripts/solve_levels.mjs`)

Upgrade `solver.ts` and `scripts/solve_levels.mjs` so running `node scripts/solve_levels.mjs` outputs ALL of the following into `qa_report/solver_report.json` (and prints a crystal-clear summary table):

1. **100% Deterministic Solvability & Zero Deadlocks**:
   - Prove **50 / 50 levels PASS** with a deterministic winning action sequence verified by BOTH instant replay AND 4-heading (`0°/90°/180°/270°`) real-time replay (`remainingVoxels === 0`, `blocks.length === 0`, `spawnQueue.length === 0`, `totalSpawnedCount === level.spawnQueue.length`, `exact1to1Verified === true`).
   - Verify **30/60/120 Hz** replay consistency across all 50 levels.
2. **Dual-Strategy Monte Carlo Verification (`200+` trials per level per strategy → `≥ 10,000` games per bot, `seed = 42`, `stuck = 0`)**:
   - **NO artificial time limits needed for fail separation** — let BOTH bots play to true `won` or `lost` (4-slot tray jam) terminal states! (If a bot genuinely loops without progress beyond a generous move cap, treat that as stuck — and verify `stuck === 0`!)
   - **Bot 1 · Weak / Naive Bot (`naive` — 瞎点/贪心玩家)**:
     - Picks among legal drainable blocks greedily (prefers closest-to-gate / largest / arbitrary edge blocks WITHOUT prioritizing exposed outer-shell colors or avoiding buried core colors, and rarely does strategic setup slides).
   - **Bot 2 · Smart / Thinking Bot (`smart` — 动脑玩家)**:
     - Reads exposed 3D shell colors, prioritizes draining colors that are currently exposed (or already in a cannon slot for merging!), prefers freeing keys/ice/blockers when exposed colors are trapped behind obstacles, and rotates the 3D toy toward loaded cannon colors — with slight realistic human imperfection so high-tier levels sit naturally in `65%–90%` rather than robotic perfection, while our exact deterministic proof guarantees `100%` theoretical solvability!
   - **MANDATORY TIER TARGET BANDS** (MUST ALL PASS!):
     - **Lv 1–2 (Warmup)**: Naive **`≥ 70%`** | Smart **`100%`**
     - **Lv 3–10 (Early Hook)**: Naive **`25% – 55%`** | Smart **`85% – 100%`**
     - **Lv 11–30 (Mid Progression)**: Naive **`10% – 35%`** | Smart **`75% – 95%`**
     - **Lv 31–50 (Late + HARD / BOSS)**: Naive **`< 20%`** | Smart **`65% – 90%`**
   - **Per-Level Quality Gate**:
     - No non-warmup, non-relief level (`level >= 3 && levelTag !== 'relief'`) may have Naive win rate `> 75%` (proving zero filler levels!).
     - No level may have Smart win rate `< 55%` (proving zero unfair/frustrating levels!).
     - Relief levels (`5, 15, 25, 35, 45`) should feel noticeably breezier than their preceding HARD peaks (`4, 14, 24, 34, 44`)!
   - Keep `solve_levels.mjs` fast (target `< 25–35 seconds` total for 50 proofs + 20,000+ dual-bot simulations) and `computeHintMove(state)` ultra-fast (`< 15 ms` even on Lv 50!).

---

## 4. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Update `scripts/test_core.mjs` to test ALL 50 levels:
   - 50/50 strict 1:1 (`block.ammo === block.cells.length`), per-color conservation across 6 colors, `68%–82%` initial occupancy, chapter/tag metadata, voxel counts (`84 → 600+`), `failTip` accuracy on jammed loss, Undo rollback, same-color merging, BFS shortest paths, 0°/180° front-face firing, 30/60/120 Hz consistency.
3. Run:
   - `node scripts/test_core.mjs` → ALL PASS
   - `SOLVER_REPORT_DIR=scripts/.tmp_v6_report node scripts/solve_levels.mjs` → verify **50/50 PASS**, `stuck = 0`, ALL 4 dual-strategy tiers PASS, per-level sanity checks PASS, then remove `scripts/.tmp_v6_report` (do not touch `qa_report/`).
   - `python3 ../../qa/check_bundle.py . --source-only` → 0 errors, 0 warnings.
4. Commit ONLY your modified files in `src/core/` and `scripts/` with `[game/001-alchemy-cannon-jam] v6 core: 50 levels across 5 chapters, 6-color high-density 3D sculptures, sawtooth difficulty & dual-strategy solver`.
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v6-Core Done] ...'`.
