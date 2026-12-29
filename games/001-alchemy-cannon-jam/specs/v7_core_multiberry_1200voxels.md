# Worker v7-Core Engineering Spec — 1 Cell = 4 Mini-Berry Shots (12/16/24/32+) + High-Density 200→1,200 Mini-Voxel 3D Sculptures + 16–22 Shots/Sec Barrages

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_v3_juice_controls_onboarding.md` (Global Iron Rule #11 — 001 Priority #2 Overhaul)
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `c538bc0`)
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
> **DO NOT** touch `src/render/*`, `src/audio/*`, `src/main.ts`, `src/debug/*`, `qa_report/*`, `cover.jpg`, `GAME_META.json`, or ANY file outside `games/001-alchemy-cannon-jam/`. Keep procedural code compact so total offline & CrazyGames bundles remain well under `< 900 KB`!

---

## 1. Core Design: `1 Cell = 4 Mini-Berry Shots = 4 Mini 3D Voxels` (Zero Ambiguity, Maximum Barrage Satisfaction!)

### 1.1 Constant `SHOTS_PER_CELL = 4` Across ALL 50 Levels
- Export `export const SHOTS_PER_CELL = 4;` from `src/core/types.ts` (also expose `shotsPerCell: number` on `LevelDef` and `CoreState`).
- **Absolute Conservation Invariant on ALL 50 Levels**:
  - Every block `b` (both in `level.blocks` AND `level.spawnQueue`) strictly satisfies:
    ```ts
    b.ammo === b.cells.length * SHOTS_PER_CELL
    ```
    - `2`-cell block = **`8` shots**
    - `3`-cell block = **`12` shots**
    - `4`-cell block = **`16` shots**
    - `5`-cell block = **`20` shots**
    - `6`-cell block = **`24` shots**
    - Same-color merging (`2–3` blocks stacked into 1 critter cannon) = **`32 – 72+` rapid-fire shots!!**
  - **Exact Per-Color Conservation** for EVERY level `1..50` and EVERY color `c ∈ AlchemyColor`:
    ```ts
    (sum(b.cells.length for b in initialBlocks where b.color === c)
     + sum(b.cells.length for b in spawnQueue where b.color === c)) * SHOTS_PER_CELL
    === count(v in golemVoxels where v.color === c)
    ```
  - Update `WaveQueueState.exact1to1Verified` (keep exact field name for backwards compatibility, plus optionally add `shotsPerCell: number`) to verify live on every frame:
    - Every board + queued block has `b.ammo === b.cells.length * SHOTS_PER_CELL`, AND
    - Per-color `boardCells * SHOTS_PER_CELL + queueCells * SHOTS_PER_CELL + cannonAmmo === aliveVoxels`!

### 1.2 High-Density Subdivided 3D Mini-Voxel Sculptures (`200 → 1,200` Mini-Voxels Across 50 Themes!)
- **Owner Target Density Gradient**:
  - **Ch 1 Early (Lv 1–5)**: **`200 – 340` mini-voxels** (`50 – 85` coarse cells × 4! Specifically Lv 1 ≈ `200–224` mini-voxels right in the `180–280` early sweet spot, Lv 2 ≈ `240–256`, Lv 3 ≈ `264–280`!)
  - **Ch 1–2 Early-Mid (Lv 6–20)**: **`340 – 660` mini-voxels** (`85 – 165` coarse cells × 4; Lv 10 Boss Castle Cake ≈ `460–480`, Lv 20 Boss Pirate Ship ≈ `640–680`!)
  - **Ch 3–4 Mid-Late (Lv 21–40)**: **`660 – 1,020` mini-voxels** (`165 – 255` coarse cells × 4; Lv 30 Boss Ferris Wheel ≈ `840–880`, Lv 40 Boss Star Station ≈ `1,000–1,040`!)
  - **Ch 5 Grand Finale (Lv 41–50)**: **`1,000 – 1,200+` mini-voxels** (`250 – 300+` coarse cells × 4; Lv 49 HARD Crown ≈ `1,120–1,160`, **Lv 50 BOSS Mecha Dragon = `1,160 – 1,220` mini-voxels!!**)
- **Sculptural Fidelity & Performance**:
  - Build crisp, chunky, multi-layer 360°-distinct 3D sculptures using our 50 beloved themes (`cupcake`, `corgi`, `sundae`, `castlecake`, `pirateship`, `ferriswheel`, `candyhouse`, `train`, `rocket`, `starstation`, `mechadragon`, etc.) with **dark-cocoa outline/trim bands + onion-peel buried inner color layers**!
  - Because `totalMiniVoxels` is capped cleanly at **`<= 1,220`** (NOT 2,400!), `InstancedMesh` draws the entire Lv 50 Mecha Dragon in **1 single draw call** and `VoxelGrid` exposure/targeting stays lightning-fast (`< 1 ms`) on SwiftShader!
  - Keep `bounds3d` well-proportioned and ensure `accents` (`eye`, `nose`, `cheek`, `cherry`, `flame`, `sprinkle`, `bill`) remain sharp & properly scaled on the subdivided mini-voxel lattice!
  - Make sure `VoxelGrid` exposure & front-face targeting (`±52°` cone + oblique sight-line occlusion, zero back-face penetration) works smoothly & fast at `1,200` mini-voxels!

### 1.3 Continuous Rapid-Fire Barrage Pacing (`16–22` Shots/Sec Per Cannon + Staggered Multi-Cannon Chorus!)
- Tune `fireInterval` on every level to **`0.046s – 0.062s`** (**`16.1 – 21.7` shots/sec per cannon**!):
  - Early (Lv 1–10): `0.056s – 0.060s` (~`17–18` shots/sec per cannon → a 12-shot 3-cell cannon fires a lush `~0.68s` stream, a 16-shot 4-cell cannon fires `~0.92s`, and a merged 36-shot cannon roars for `~2.1s`!)
  - Mid (Lv 11–30): `0.050s – 0.055s` (~`18–20` shots/sec per cannon)
  - Late / Boss (Lv 31–50): `0.045s – 0.050s` (~`20–22` shots/sec per cannon → 2–4 simultaneous cannons unleash **40–85 shots/sec combined**, shredding 1,200-voxel Mecha Dragon in a glorious waterfall of flying candy cubes!)
- **Staggered Multi-Cannon Phase Offset**:
  - When a new cannon transitions from `'charging'` to `'firing'` alongside already-firing cannons, give it a tiny deterministic phase stagger (`(slotIndex * fireInterval * 0.25)`) so 2–4 simultaneous cannons interleave their shots cleanly in a rich rhythmic chorus instead of firing on the exact same millisecond! (Must remain 100% deterministic across `30/60/120 Hz`!)

### 1.4 Preserve ALL v6 Gold Standards (Zero Regression!)
- **50 Levels · 5 Chapters · Exact Sawtooth Tags**: `normal` / `hard` (`x4, x9`) / `relief` (`x5`) / `boss` (`x10`), `6×6` (Lv 1–4) → `7×7` (Lv 5–50), `68%–82%` initial occupancy, 5 colors (incl. `cocoa`) starting Lv 3, 6 colors starting Lv 11!
- **All v6-FIX-R1 Fixes 100% Preserved**:
  - Bounded 1–3 step BFS `computeHintMove` (zero ping-pong oscillation, `< 10 ms`!),
  - `status === 'lost'` single-click `Undo` rewinds cleanly to the most recent recoverable `playing` state (costing 1 undo, preserving `autoRotate`, `turntableAngle`, `autoRotateResumeIn`),
  - Concise 1-line `failTip` (`<= 38 chars`),
  - Same-color cannon merging (`sand_drain.merged`), continuous `spawnQueue` anti-deadlock placement, exact `Undo` queue rollback, BFS shortest orthogonal `path` (`150–290 ms` + `85 ms` suction).
- **Dual-Strategy Solver (`scripts/solve_levels.mjs`) MUST PASS 100%**:
  - **50 / 50 deterministic solvability + `650 / 650` instant & 4-heading × `30/60/120 Hz` replays PASS!**
  - **Dual-strategy 20,000 games (`50 × 200 × 2`, `seed = 42`, `stuck = 0`)** passing ALL 4 mandatory Naive vs. Smart bands:
    - **Lv 1–2**: Naive `≥ 70%` | Smart `100%`
    - **Lv 3–10**: Naive **`25% – 55%`** | Smart **`85% – 100%`**
    - **Lv 11–30**: Naive **`10% – 35%`** | Smart **`75% – 95%`**
    - **Lv 31–50**: Naive **`< 20%`** | Smart **`65% – 90%`**
  - Per-level quality gate: non-warmup/non-relief Naive `<= 75%`, every level Smart `>= 55%`, and all 5 Relief peaks clearly higher than preceding HARD peaks!

---

## 2. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Update `scripts/test_core.mjs` to assert ALL v7 core invariants:
   - `SHOTS_PER_CELL === 4`, every initial & queued block across all 50 levels has `b.ammo === b.cells.length * 4`,
   - Per-color `(initialCells + queueCells) * 4 === sculptureVoxels` across all 50 levels × 6 colors,
   - Voxel density gradient (`Lv 1` in `180–280`, `Lv 50` in `900–1,250`), `fireInterval` in `[0.045, 0.062]` (`16–22` shots/sec),
   - Multi-cannon staggered firing determinism across `30/60/120 Hz`,
   - Zero back-face penetration at `180°`, non-oscillating BFS `computeHintMove` (incl. Lv 2 check), lost-state single-click `Undo` recovery, `exact1to1Verified === true`, `failTip <= 38 chars`.
3. Run:
   - `npx tsc --noEmit` (or core strict check)
   - `node scripts/test_core.mjs` → ALL PASS
   - `SOLVER_REPORT_DIR=scripts/.tmp_v7_report node scripts/solve_levels.mjs` → verify **50/50 PASS, 650/650 replays, 20,000 games `stuck = 0`, 4/4 Naive/Smart tiers PASS**, then delete `scripts/.tmp_v7_report` (do NOT modify `qa_report/`!).
   - `python3 ../../qa/check_bundle.py . --source-only` → 0 errors, 0 warnings.
4. Commit ONLY your modified files in `src/core/` and `scripts/` with `[game/001-alchemy-cannon-jam] v7 core: 1-cell-4-shots rapid barrage, 200-1200 subdivided 3D sculptures & 50-level dual-strategy solver`.
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v7-Core Done] ...'`.
