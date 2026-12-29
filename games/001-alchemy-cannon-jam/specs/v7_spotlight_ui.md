# Worker v7-Spotlight-UI Engineering Spec — Dark Spotlight Flashing Onboarding + 4-Berry Blocks & Ammo Pill + Micro Screen-Shake + Dual Builds & 6/6 Persistence

> **Target Spec**: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_v3_juice_controls_onboarding.md` (Global Iron Rule #11 — 001 Priority #2 Overhaul)
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `b37dbc3` with v7-Core + v7-Juice-3D-Audio landed)
> **Strict File Ownership (ONLY modify these 3 source files + `GAME_META.json`)**:
> - `src/render/canvasRenderer.ts`
> - `src/main.ts`
> - `src/debug/debugBridge.ts`
> - `GAME_META.json` (ONLY update `"tagline"` from `"1格1弹"` → `"360°转雕剥层，1格4弹狂轰解压"`!)
>
> **DO NOT** touch `src/core/*`, `src/render/theme.ts`, `src/render/primitives.ts`, `src/render/particles.ts`, `src/render/voxelStage3d.ts`, `src/audio/*`, `scripts/*`, `qa_report/*`, `cover.jpg`, or ANY file outside `games/001-alchemy-cannon-jam/`! Close ALL browsers & HTTP servers cleanly before exiting!

---

## 1. Exact Requirements

### 1.1 Wire v7 Multi-Berry Blocks, Total Ammo Pill & Layered Impact Juice (`canvasRenderer.ts`, `main.ts`)
1. **4-Berry Cells + Clean Total Ammo Pill**:
   - Import `drawBlockAmmoPill` and `drawSpotlightPulseRing` from `./primitives`.
   - Inside `piece(...)` in `canvasRenderer.ts`:
     - Remove the old single-fruit redraw on key/rail anchor cells so every cell cleanly shows Stage 2's plump **`2×2` quad of 4 mini-berries**!
     - Render `drawBlockAmmoPill(ctx, cx, cy, cell, block.ammo)` cleanly on each board block (`8 / 12 / 16 / 20 / 24`, strictly `block.cells.length * 4`) at an anchor position that NEVER obscures key, ice countdown, or rail arrows!
2. **Micro Screen-Shake & Layered Haptics**:
   - Add a crisp, subtle damped **micro screen-shake** (`<= 3.5 px` max offset, decaying swiftly via `dt`, strictly disabled/frozen while `?` Rules Modal is open!) triggered on multi-cannon rapid barrages, super-merges (`>= 32` ammo), and Boss voxel shatters!
   - Do **NOT** double-call `vfx.emitImpactFlash(...)` — Stage 2 already invokes it inside `vfx.emitBeam(...)`!
   - In `src/main.ts`:
     - On `sand_drain` with `ev.merged === true`: check the merged cannon's resulting `ammo`; dispatch haptic **`'super_merge'`** when `ammo >= 32`, else **`'merge'`**!
     - On `level_won`: dispatch haptic **`'boss_win'`** when `state.levelTag === 'boss'`, else **`'win'`**!
   - Keep ALL v5/v6 fixes 100% intact: hidden-waiting-spawn hit-test exclusion (`isBlockInteractable`), desktop vertical merge popup right-of-dock clearance (`+6` clear of adjacent slot), single-line `failTip`, lost-state single-click `Undo`, and `390×844` layout metrics (`boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, `overlapCount === 0` across all 4 viewports!).

### 1.2 Rich Dark Spotlight + High-Frequency Flashing Pulse Ring Onboarding (Global Iron Rule #11!)
Upgrade Lv 1's 3-step onboarding AND first-seen mechanic cues so they are **unmistakable, energetic, breathing, and impossible to miss**:
1. **Dark Spotlight Dim Mask (With Bright Rounded Cutout)**:
   - When `tutorial.step > 0` (Lv 1 Steps 1, 2, 3), draw a warm-dark translucent spotlight mask (`rgba(26, 13, 8, 0.56)`) using `evenodd` path cutout around the current focus target (`targetRect` — padded cleanly around the Step 1 target block + matching gate, Step 2 active firing cannon + front `±52°` golden arc, or Step 3 3D wooden turntable!), while keeping the prominent glowing **`SKIP`** button and HUD `?` button fully lit above the dim mask!
2. **High-Frequency Breathing Flashing Double Pulse Ring (`~3.2 Hz`)**:
   - Advance a smooth `dt`-driven `pulsePhase` (`pulsePhase += dt * Math.PI * 2 * 3.2`) and draw `drawSpotlightPulseRing(ctx, rx, ry, rw, rh, rad, pulsePhase)` around the focus target!
   - Add a lively subtle **breathing scale (`1.0 + 0.045 * Math.sin(pulsePhase)`)** on the Step 1 highlighted block (and pulsing golden glow on its matching gate) so multi-frame Playwright captures show unmistakable visual phase/alpha/scale modulation!
3. **Exaggerated Animated Hand + Flowing Glowing Dashed Trajectory**:
   - **Step 1 (`load`)**: Spotlight locks on Lv 1 first 3-cell red block (`12` shots!) + top red gate; exaggerated animated hand smoothly demonstrates tap-ripple + flowing dashed golden trail sliding into the red gate!
     - Copy: Line 1: **`1 CELL = 4 SHOTS · SAME COLOR STACKS!`** / Line 2: **`TAP OR DRAG TO BLAST 12+ RAPID SHOTS!`** (cleanly auto-fitted, zero overlap with `SKIP`!)
   - **Step 2 (`front_fire`)**: Spotlight highlights the firing Strawberry Cat cannon + glowing `±52°` golden front arc as 12+ rapid-fire berries shred the 3D Cupcake!
     - Copy: Line 1: **`RAPID BARRAGE! NEW BLOCKS FLOW IN!`** / Line 2: **`SAME COLOR MERGES 32-60+ SUPER CANNON!`**
   - **Step 3 (`rotate_3d`)**: Spotlight dims the board & illuminates the 3D turntable with flashing double pulse ring + exaggerated animated two-way curved drag hand & left/right glowing arrows!
     - Copy: Line 1: **`DRAG 3D TOY TO AIM HIDDEN COLORS!`** / Line 2: **`SPIN 360° TO CLEAR EVERY SIDE!`**
4. **First-Seen Mechanic Flashing Highlight Rings (Lv 3 Cocoa / Lv 6 Ice / Lv 8 Key+Lock / Lv 11 Rail+6 Colors)**:
   - On top of the concise `3.0 s` auto-dismiss micro-toast (and immediate clear on first move!), draw a **non-blocking high-frequency flashing `drawSpotlightPulseRing` for `2.0 s`** right around the newly introduced mechanic block/gate (first Cocoa block on Lv 3, first Ice block on Lv 6, first Key block + Locked gate on Lv 8, first Rail block on Lv 11) so players' eyes snap directly to the new mechanic!
5. **Onboarding Telemetry Exposure (`getTutorialState()` in `debugBridge.ts`)**:
   - Enrich `getTutorialState()` to return:
     ```ts
     {
       active: boolean,
       step: 0 | 1 | 2 | 3,
       stepId: 'done' | 'load' | 'front_fire' | 'rotate_3d',
       completed: boolean,
       skipped: boolean,
       mechanicToast: string | null,
       spotlightActive: boolean,
       mechanicFlashActive: boolean,
       pulsePhase: number,
       pulseAlpha: number,
       handX: number | null,
       handY: number | null,
       targetRect: { x: number; y: number; w: number; h: number } | null,
     }
     ```
   - Also keep `getTelemetry()` including current `shakePx` (or `impactJuice` metrics if helpful) while keeping all existing fields 100% backwards-compatible!

### 1.3 Updated HUD `?` 4-Card Illustrated Rules Modal
- Update Card 0 copy to match v7 (`1. 1 CELL = 4 SHOTS`: `EACH CELL LOADS 4 RAPID SHOTS!` / `TAP TO SLIDE OR DRAG TO GATE` / `SAME COLOR MERGES 32-60+ AMMO!`).
- Keep Cards 1–3 crisp (`2. FRONT BLAST`, `3. CONTINUOUS WAVES`, `4. SPIN 360° & SPECIALS`), strict 0-drift pause/resume (freezing `pulsePhase`, `shake`, slides, spawns, turntable, firing, timers!), `Got It!` / backdrop / `Escape` / `REPLAY TUTORIAL`!

### 1.4 Update `GAME_META.json`
- Update `"tagline"` to `"360°转雕剥层，1格4弹狂轰解压"` (keeping all other fields intact!).

---

## 2. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Run ALL build, preflight, solver, and persistence gates:
   - `npx tsc --noEmit` → 0 errors
   - `npm run build` → verify `dist/` `< 900 KB`
   - `npm run build:crazygames` → verify `dist-crazygames/` `< 900 KB`
   - `python3 ../../qa/check_bundle.py .` → **PASSED (0 errors, 0 warnings)**
   - `python3 ../../qa/check_bundle.py . --platform crazygames` → **PASSED (0 errors, 0 warnings)**
   - `node ../../qa/test_persistence.mjs --dir dist` → **PASS 6/6**
   - `node ../../qa/test_persistence.mjs --dir dist-crazygames` → **PASS 6/6**
   - `node scripts/test_core.mjs` → PASS
   - `SOLVER_REPORT_DIR=test-results/v7-ui node scripts/solve_levels.mjs` → **50/50 PASS, 650/650 replays, 20,000 games `stuck = 0`, 4/4 Naive/Smart PASS**
   - `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out test-results/v7-ui/official_playtest --steps 8` → `allPassed: true`, 0 errors!
3. Run targeted Playwright Chromium SwiftShader verification (saving PNGs/JSONs ONLY in gitignored `test-results/v7-ui/`, and **CLEANLY CLOSING ALL BROWSERS & HTTP SERVERS BEFORE EXIT!**) and visually inspect screenshots of:
   - Lv 1 Step 1/2/3 dark spotlight + flashing pulse ring across multiple frames (`~120 ms` apart proving visible phase/alpha/scale modulation!) on BOTH `1280×720` and `390×844` + `SKIP` + `Replay Tutorial`!
   - Lv 3/6/8/11 first-seen mechanic flashing highlight rings + `3.0s` auto-dismiss!
   - Multi-cannon rapid barrage on Lv 1 & Lv 50 (1,200 mini-voxels, `12/16/24` ammo pills + `2×2` 4-berry tiles, merged `32–60+` super-cannon, 2-second burst audio log confirming high-frequency polyphonic pitch climb & `peak < 0.85`, micro screen-shake & flying 3D shards!).
   - 4-viewport layout check (`390×844` `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, `overlapCount === 0` across `390×844`, `375×667`, `412×915`, `1280×720`) + updated `?` Rules Modal!
4. Commit ONLY your 4 modified files (`src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/debugBridge.ts`, `GAME_META.json`) with `[game/001-alchemy-cannon-jam] v7 UI: flashing spotlight onboarding, 4-berry ammo pills, micro screen-shake & v3.0 rules`. (DO NOT commit PNGs, `dist/`, `dist-crazygames/`, or `qa_report/`.)
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v7-Spotlight-UI Done] ...'`.
