# Worker v5-UI-Integration Engineering Spec — NEXT Queue + 1:1 WYSIWYG Blocks + Spawn/Merge Anim + Full-Width Mobile + v5 Onboarding & Rules

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_v5_1to1_waves_challenge.md`
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `7f9ec3d` with v5-Core + v5-Visuals-Audio already landed)
> **Strict File Ownership (ONLY modify these 3 files)**:
> - `src/render/canvasRenderer.ts`
> - `src/main.ts`
> - `src/debug/debugBridge.ts`
>
> **DO NOT** touch `src/core/*`, `src/render/theme.ts`, `src/render/primitives.ts`, `src/render/particles.ts`, `src/render/voxelStage3d.ts`, `src/audio/*`, `scripts/*`, `qa_report/*`, or any file outside `games/001-alchemy-cannon-jam/`. (Store any temporary verification screenshots/JSONs ONLY in gitignored `test-results/v5-ui/`.)

---

## 1. Exact Requirements by Subsystem

### 1.1 Five Colors & Multi-Gate Sides
- Update `colors: ThemeColorKey[]` in `canvasRenderer.ts` to `['red', 'green', 'blue', 'amber', 'purple']`.
- Ensure exposed color chips, progress bar segments, gate indicators, and cannon-to-gate pipes handle all **5 colors** cleanly, including **two gates on the right side** (used on 5-color levels Lv 11–20) with zero pipe overlap or badge collision!

### 1.2 1:1 WYSIWYG Fruit Blocks (ZERO Misleading Big Numbers!)
- **Remove the old abstract big number badge** from board blocks!
- Every cell of a polyomino block draws its plump, juicy fruit icon (`red` strawberry, `green` kiwi, `blue` blueberry, `amber` mango, `purple` grape), making `block.ammo === block.cells.length` 100% visually self-evident!
- Optionally draw a subtle, clean miniature count badge (`×k` or `k`) ONLY matching `block.cells.length` (e.g., unobtrusive small pill on a corner/anchor cell that never obscures fruit icons or key/ice/rail icons), OR keep fruit cells ultra-clean with a crisp tiny `k` pip — strictly equal to `block.cells.length`!

### 1.3 Same-Color Cannon Merge Wiring (`sand_drain.merged`, `railTemporarilyFull`, `slotForColor`)
- In `src/main.ts` and `src/debug/debugBridge.ts`:
  - Import and use `railTemporarilyFull(state, block.color)` and `slotForColor(state, block.color)` (from `src/core/simulation.ts` / `src/core/rules.ts` — verify exact exports in `simulation.ts`!).
  - Tapping or dragging a block of color `c` MUST succeed whenever EITHER `state.cannons.includes(null)` OR a cannon of color `c` already occupies a slot!
  - Only show `WAIT SLOT!` when `railTemporarilyFull(state, block.color)` is true (all 4 slots occupied by OTHER colors).
- When `sand_drain` has `ev.merged === true`:
  - Trigger cannon `mergePulse[ev.slotIndex] = 1` (smoothly decaying `1 → 0` over `~0.35s` via `dt`, passed to `drawAlchemyCannon(..., { mergePulse })`),
  - Trigger `vfx.emitCannonMerge(cx, cy, ev.color, ev.ammo)`,
  - Play `audio.playCannonMerge(ev.ammo)` and haptic `'merge'`!

### 1.4 Continuous Wave Spawning (`block_spawned` Animation + `NEXT` Supply Queue Strip)
- **Elastic Pop-In Animation (`block_spawned`)**:
  - Track newly spawned blocks with a crisp **`220 ms` (`0.22s`) `easeOutBack` elastic pop-in** + soft warm golden landing outline glow!
  - Because `v5-Core` can place a spawned block into a cell just vacated by an exiting block, add a smart visual handoff (e.g., delay the pop-in start by `~90–120ms` if its cells overlap an active slide-out animation, OR draw active slide-outs cleanly above spawning blocks) so newly spawned blocks NEVER awkwardly clip through a departing block!
  - On `block_spawned`: emit `vfx.emitBlockSpawn(cx, cy, ev.color)`, call `audio.playBlockSpawn(ev.ammo)` and haptic `'spawn'`.
  - On `Undo` or level reset/load: immediately purge any active spawn animations and slide animations cleanly (zero ghosts!).
  - When the `?` Rules Modal is open: **freeze** active spawn animations AND active slide animations alongside turntable rotation, cannon volleys, and timers!
- **`NEXT` Supply Wave Preview Strip**:
  - Render a compact, ultra-crisp **`NEXT`** strip showing up to the next `3` pieces from `state.spawnQueue` using `drawPolyominoPreview(ctx, x, y, w, h, b.color, b.cells, { hasKey: b.hasKey, iceCount: b.iceCount, axisLock: b.axisLock, showCount: true })` plus a crisp `+N` remaining badge when `state.spawnQueue.length > 3` (or total remaining count `N` / subtle `ALL ON BOARD` when `spawnQueue.length === 0`).
  - **Layout Placement & Hard Mobile Budget**:
    - On **Mobile Portrait (`390×844`, `375×667`, `412×915`)**: Place the compact `NEXT` strip (`height <= 26–30 px`) cleanly tucked into the band between the 3D turntable and cannon dock (or flush right/top of the dock) WITHOUT shrinking the 3D stage or Klotski board!
    - **HARD QUANTITATIVE ASSERTIONS on `390×844`**:
      - `boardWidthRatio >= 0.85` (aim `86%–92%`, e.g. `336–358 px` wide!)
      - `stageHeightRatio >= 0.37` (aim `37.5%–40%`, e.g. `316–338 px` tall!)
      - `boardHeightRatio >= 0.37` (or square board matching `>= 85%` width → `~336–354 px` tall ≈ `40%`!)
      - **`overlapCount === 0`** across **`390×844`, `375×667`, `412×915`, `1280×720`** (include the `nextRect` in `getLayoutMetrics()` AND in the `overlapCount` pair checks!).
    - On **Desktop (`1280×720`)**: Place the `NEXT` strip neatly above/below the Klotski board or beside the vertical cannon dock with zero overlap.
    - Ensure `6×6` (Lv 1–8) AND `7×7` (Lv 9–20) boards look spacious, crisp, and legible on all 4 viewports (clear fruit icons, ice countdown, key badge, rail arrows).

### 1.5 v4 BFS Path Slide Preservation
- Keep v4 BFS path slide animation (`150–290 ms` + `85 ms` suction + glowing dashed path trail + squash/stretch + rapid-tap concurrency + clean mid-slide Undo + `getSlideAnimTelemetry()`) working flawlessly for ALL `6×6` & `7×7` polyomino shapes (`L4/J4/T4/S4/Z4/P5/U5/2×3`).

### 1.6 Updated Lv 1 3-Step Interactive Onboarding + First-Seen Mechanic Toasts (Fixing v4 P2-05, P2-06, P2-07)
- Update tutorial storage key to `'juicy-critter-jam:tutorial_v5_done'` and toast seen keys to `v5_seen_*`.
- **Step 1 (`load`)**: Highlight `level.tutorialHint` block (or first drainable red/matching block on Lv 1) + matching gate + tap ripple & dashed path arrow + `Skip` button:
  - Copy: `1/3 · 1 CELL = 1 SHOT! TAP OR DRAG TO MATCHING GATE`
- **Step 2 (`front_fire`)**: Highlight active critter cannon + `±52°` golden front arc (do NOT rely on `blocks.length` decreasing, since new wave blocks spawn in — trigger via `sand_drain`!):
  - Copy: `2/3 · NEW BLOCKS FLOW IN! BLAST FRONT CUBES (±52°)`
- **Step 3 (`rotate_3d`)**: Curved 2-way drag hand over 3D turntable:
  - Copy: `3/3 · DRAG 3D TOY TO BRING HIDDEN COLORS FORWARD!`
- **First-Seen Mechanic Toasts** (fixing v4 P2-05, P2-06, P2-07):
  - Auto-dismiss strictly at **`3.0 s`** (`tutorial.age >= 3.0 || state.moves || state.meltsUsed`)!
  - Lv 5 (Ice): `'CLEAR BLOCKS TO THAW ICE COUNTDOWN!'` (accurate — any cleared block melts ice!).
  - Lv 8 (Key + Locked Gate — real key on Lv 8 in v5!): `'SLIDE KEY BLOCK OUT TO UNLOCK GATE!'`.
  - Lv 11 (Rail + 5th Color Grape Fox!): `'SLIDE ALONG ARROWS! 5TH COLOR: GRAPE FOX!'` (accurate bidirectional single-axis rail!).

### 1.7 Updated HUD `?` 4-Card Illustrated Rules Modal
- Import `drawRulesCardIllustration` from `./primitives` and use `drawRulesCardIllustration(ctx, i)` for cards `0..3` (removing the old private `ruleArt` helper in `canvasRenderer.ts`!).
- Update card titles & short readable copy:
  - Card 0: `1. 1 CELL = 1 SHOT` — `EACH FRUIT CELL = 1 AMMO` / `TAP TO SLIDE OR DRAG OUT` / `SAME COLOR MERGES AMMO!`
  - Card 1: `2. FRONT BLAST` — `HITS FRONT CUBES ONLY (±52°)` / `MATCH EXPOSED 3D COLORS` / `TRAY JAMMED? UNDO OR RETRY`
  - Card 2: `3. CONTINUOUS WAVES` — `NEW BLOCKS DROP IN AS YOU CLEAR` / `WATCH NEXT BAR FOR UPCOMING` / `MAKE ROOM FOR BIG BLOCKS`
  - Card 3: `4. SPIN 360° & SPECIALS` — `DRAG 3D TOY TO AIM BACK` / `CLEAR TO THAW · KEY UNLOCKS` / `RAIL BLOCKS FOLLOW ARROWS`
- Preserve strict pause/freeze while open (zero voxel/angle/timer/slide/spawn drift), `Got It!` / backdrop / `Escape` resume, and `REPLAY TUTORIAL` jump to Lv 1 Step 1!

### 1.8 Debug Bridge (`src/debug/debugBridge.ts`)
- Add `getWaveQueueState: () => sim.getWaveQueueState()` to `GameDebugBridge` and `window.__GAME_DEBUG__`!
- Update `targets()` to allow draining color `c` when `state.cannons.includes(null) || state.cannons.some(slot => slot && slot.color === c)`.
- Keep all v3/v4 methods intact (`getLayoutMetrics`, `getSlideAnimTelemetry`, `getTutorialState`, `openRulesModal`, `closeRulesModal`, `isRulesOpen`, `get3DVoxelStats`, `getStageRect`, `getAudioLog`, `getHapticsLog`, `getTelemetry`, `getControls`, `getInteractiveTargets`).

---

## 2. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Run:
   - `npx tsc --noEmit` → 0 errors
   - `npm run build` → verify clean build & `dist/` size `< 800 KB`
   - `python3 ../../qa/check_bundle.py .` → `PASSED` (0 errors, 0 warnings)
   - `node scripts/test_core.mjs` → PASS
   - `SOLVER_REPORT_DIR=test-results/v5-ui node scripts/solve_levels.mjs` → 20/20 PASS, `stuck = 0`
   - `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out test-results/v5-ui/official_playtest --steps 8` → `allPassed: true`, 0 console/page/request errors!
3. Run a targeted Playwright Chromium SwiftShader verification (saving PNGs/JSONs ONLY in gitignored `test-results/v5-ui/`) and **visually inspect** screenshots of:
   - `390×844` Lv 1 (Step 1 onboarding + 3-color cupcake + 6×6 board + `NEXT` strip + `boardWidthRatio >= 0.85` & `stageHeightRatio >= 0.37` & `overlapCount === 0`)
   - `390×844` Lv 11 or Lv 18 (7×7 board + 5th color Grape Fox cannon + right-side dual gates + `NEXT` strip)
   - `375×667`, `412×915`, `1280×720` layouts (`overlapCount === 0`)
   - `390×844` & `1280×720` `?` Rules Modal (4 updated v5 cards, zero clipping)
   - Mid-slide BFS cornering + block spawn pop-in + same-color cannon merge (`getWaveQueueState()` & `getSlideAnimTelemetry()`).
4. Commit ONLY `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/debugBridge.ts` with `[game/001-alchemy-cannon-jam] v5 UI: NEXT wave strip, 1:1 WYSIWYG blocks, spawn/merge animations, onboarding & rules`. (DO NOT commit PNGs or `qa_report/`.)
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v5-UI-Integration Done] ...'`.
