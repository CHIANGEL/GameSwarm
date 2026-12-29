# Worker v7-FIX-R1 Spec: Desktop Lv 50 Performance & Wall-Clock Fire Rate (`P1-01`) + Lv 3 Mechanic Ring Contour (`P2-01`)

> Branch: `game/001-alchemy-cannon-jam`
> Working directory: `games/001-alchemy-cannon-jam/`
> Upstream audit: `games/001-alchemy-cannon-jam/qa_report/playtest_v7_round1_audit.md` (commit `9089362`)

---

## 1. Strict File & Process Boundaries

- **ONLY modify these 4 files** (do NOT touch `src/core/*`, `scripts/*`, `src/audio/*`, `src/debug/*`, `qa_report/*`, `cover.jpg`, `GAME_META.json`, or any file outside `games/001-alchemy-cannon-jam/`):
  1. `games/001-alchemy-cannon-jam/src/render/voxelStage3d.ts`
  2. `games/001-alchemy-cannon-jam/src/main.ts`
  3. `games/001-alchemy-cannon-jam/src/render/canvasRenderer.ts`
  4. `games/001-alchemy-cannon-jam/src/render/primitives.ts`
- **NEVER commit** `dist/`, `dist-crazygames/`, `test-results/`, or any `.png`/`.jpg` screenshot files. (You SHOULD rebuild `dist/` and `dist-crazygames/` for verification, leaving `dist/` gitignored and `dist-crazygames/` untracked.)
- **Environment**: Before running any Node/npm/Playwright command inside `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`. Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`.
- **Zero-Process-Leak Iron Rule**: Close EVERY Playwright browser/context AND local HTTP server in `try { ... } finally { ... }` blocks before exiting. Verify `0` leftover node/chromium processes from your run before committing and reporting.

---

## 2. Defect Fixes Required

### Fix 1 (`P1-01`, BLOCKING): Desktop Lv 50 Wall-Clock Fire Rate (`16–22` shots/sec) & SwiftShader Frame Budget

**Root Cause Confirmed in Round 1 Audit**:
1. On Desktop `1280×720` Lv 50 (`1,200` mini-voxels, `7 1 6 3 q1 q0 q6` with default auto-rotate ON), SwiftShader ran at `12.93 FPS` (`p50 = 83.2 ms`, `p95 = 100.0 ms`, max `266.7 ms`).
2. `src/main.ts` line 673 clamps `dt = Math.min(Math.max(raw / 1000, 0), 0.05)`, so every `83–100 ms` frame lost ~40% of real wall-clock time! Consequently, while in-game simulation ran at `21.645` shots/sim-sec, actual wall-clock firing fell to `11.53 / 13.26 / 15.00` shots/sec (and `13.96` on endpoint check) — below the required `16–22` shots/sec!
3. Meanwhile `src/render/voxelStage3d.ts` has four major unnecessary GPU/CPU bottlenecks on dense sculptures:
   - `this.blocks.count = voxels.length` (`1,200`) submits **all 432 buried + shattered zero-scale instances** to the GPU every frame instead of compacting only visible alive instances (`768` on Lv 50 frame 0, shrinking linearly as voxels shatter!).
   - On software WebGL (`SwiftShader` / `llvmpipe` / `Software`), `lowPower` only activates after `0.5s` of stutter, keeps 44-tri chamfered cubes at rest, AND `plainCube` (`BoxGeometry`) lacks an analytical bevel rim highlight in `candyMaterial`!
   - `updateModel(s)` loops all `1,200` voxels calling `isFrontFacing` and uploads the full `instanceColor` buffer on **every single frame** during rotation even when the turntable angle moved `< 0.5°`!
   - `platter()` uses `96`-segment cylinders and `64`-segment rings (`48` / `36` looks identically round at half the triangle count).

**Exact Implementation Required**:
1. **`src/render/voxelStage3d.ts`**:
   - **Compact Visible Instance Buffer**: Maintain a compact `visibleSlots` list (e.g., `visibleVoxelIdx: Uint16Array` + `voxelToSlot: Int16Array` + `visibleCount: number`) rebuilt whenever `changed` (`this.remaining !== s.remainingVoxels` or `reset()`). Only upload alive, non-buried voxels into `blocks[0..visibleCount)` and set `this.blocks.count = visibleCount`! On Lv 50 frame 0, `blocks.count` MUST be `<= 768` (all 432 buried interior voxels genuinely excluded from GPU submission, and shattered voxels drop out immediately!). Keep `flashUntil` indexed by original voxel index and mapped cleanly to `blocks.setColorAt(slot, ...)`.
   - **Analytical Rounded-Bevel Gloss in `candyMaterial`**: Enhance `candyMaterial`'s fragment shader so `plainCube` (`BoxGeometry(0.93, 0.93, 0.93)`, 12 tris vs 44 tris = **73% triangle reduction**) renders with the same glossy candy edge gleam as `candyCube`:
     - When `dot(n, n)` is near `1.0` (flat cube face), compute distance to the nearest cube edge from `abs(local)` (`m1 = max(a.x, max(a.y, a.z))`, `m2 = a.x + a.y + a.z - m1 - min(a.x, min(a.y, a.z))`, `bevel = smoothstep(0.35, 0.455, m2)`), and blend `edge = max(edge, bevel * 0.85)`. Verify visually in SwiftShader screenshots that Lv 1, Lv 18, Lv 30, and Lv 50 sculptures look just as glossy, juicy, and candy-crisp!
   - **Software-WebGL Fast Path & Smart Resolution**:
     - Detect software renderer once in constructor via `gl.getParameter(gl.RENDERER)` (and `WEBGL_debug_renderer_info` if available) matching `/swiftshader|llvmpipe|software|mesa offscreen/i` (store `private readonly softwareRenderer: boolean`).
     - When `this.softwareRenderer` is true (or `this.lowPower` triggers after `0.15s` of slow frames):
       - Use `this.plainCube` (12 tris) for `blocks` and `debris`, and `this.smallSphere` (`8×6`) for `caps` consistently (no jarring geometry pop when stopping/starting rotation!).
       - Keep a clean, crisp, non-popping software canvas cap (e.g. `dpr = Math.min(maxDpr, Math.max(0.60, 420 / Math.max(rect.w, rect.h)))`, or `antialias: false` only if `softwareRenderer` — test visually and benchmark FPS! Make sure edges stay clean and never blurry or jagged!).
     - On hardware GPU (`!softwareRenderer && !lowPower`), keep full `candyCube`, `sphere`, and `maxDpr`.
   - **Throttle Redundant `isFrontFacing` & `instanceColor` Uploads**:
     - Track `lastLitAngle` (reset to `NaN` on `reset()`).
     - Inside `updateModel(s)`: only recompute `isFrontFacing` lighting & upload `this.blocks.instanceColor!.needsUpdate = true` when `changed` (voxel count changed), `flashing` (active flash or restore frame), OR `Math.abs(s.turntableAngle - this.lastLitAngle) >= 0.035` (~`2°`, handling `2π` wraparound via angular difference). This preserves exact `55 ms` hit-flash white AND crisp front-face illumination while cutting per-frame CPU + buffer upload overhead!
   - **Trim `platter()` Geometry**: Use `48` radial segments for the disk/cylinders and `36` segments for the firing-arc rings.
   - **Sync `VoxelStage3D.update` `dt` Clamp**: Raise `dt = Math.min(dt, 0.05)` at line 754 to `dt = Math.min(dt, 0.15)` so debris physics, tremor, and hit-flash clock match real wall-clock time on any slow frame.
2. **`src/main.ts`**:
   - Raise line 673 `const dt = Math.min(Math.max(raw / 1000, 0), 0.05);` to **`0.15`** (`150 ms`):
     ```ts
     const dt = Math.min(Math.max(raw / 1000, 0), 0.15);
     ```
   - `Engine.advance(dt)` is already exact continuous-time event-driven, and `advanceTurntable(dt)` integrates exponential spin analytically! Verify that:
     - `visibilitychange` still sets `lastTime = undefined` (zero jump on tab resume).
     - Opening `?` rules modal still achieves strict **0-drift freeze** on `remainingVoxels`, `turntableAngle`, `pulsePhase`, `shakePx`, slides, and audio/haptics.
     - Tutorial pulse ring stays locked at `3.20 Hz` in BOTH game time AND wall-clock time on Desktop and Mobile!
     - Back-face firing protection (`180°` 0 shots) and `30/60/120 Hz` parity remain 100% intact.

---

### Fix 2 (`P2-01`): Lv 3 First-Seen Mechanic Flash Ring Overlapping Adjacent Green Block's `12` Pill

**Root Cause Confirmed in Round 1 Audit**:
- On Lv 3, the first-seen Cocoa block is an **L-shaped polyomino** in the bottom-left.
- `drawFocus()` (`focus.kind === 'mechanic'`) called `drawSpotlightPulseRing(ctx, rect.x, rect.y, rect.w, rect.h, radius, pulsePhase)` using the L-block's rectangular bounding box (`blockRect`), which cuts directly across the empty corner occupied by the adjacent Green block and its `12` ammo pill (plus `drawSpotlightPulseRing`'s outward cyan halo expands up to `19 px` further!).

**Exact Implementation Required (`src/render/primitives.ts` & `src/render/canvasRenderer.ts`)**:
- For `focus.kind === 'mechanic'` in `CanvasRenderer.drawFocus()`:
  - **DO NOT** draw a rectangular bounding-box `drawSpotlightPulseRing` around the polyomino block!
  - Instead, add a clean helper (e.g. `drawPolyominoPulseRing` in `primitives.ts` or `canvasRenderer.ts`) that traces ONLY the **exact perimeter edges of `focus.block.cells`** (just like `outline()` does, inset slightly inside/on the block's outer rim by `0–2.5 px` with `lineCap = 'round'`, `lineJoin = 'round'`), pulsing at `3.2 Hz` (`pulsePhase`) with the signature dual-layer **bright gold (`#FFD645` / `#FFFCE0`) + electric cyan (`#67E8F9`)** glow!
  - Keep `focus.secondary` (e.g., Lv 8's locked gate rect) using `drawSpotlightPulseRing` (gates are rectangular on the outer frame, clear of board pills).
  - Keep Lv 1 Steps 1–3 (`load` / `front_fire` / `rotate_3d`) using `drawSpotlightPulseRing` + dark spotlight mask unchanged (Lv 1 block 0 is a clean `1×3` horizontal bar with zero concave neighbor).
  - Keep `getTutorialVisuals()` (`mechanicFlashActive`, `pulsePhase`, `pulseAlpha`, `targetRect`) working identically for QA telemetry!
  - Visually inspect Lv 3, Lv 6, Lv 8, and Lv 11 on BOTH `390×844` and `1280×720` during the `0–2.0s` first-seen window to confirm:
    1. Every first-seen target block (and Lv 8 locked gate) has an unmistakable high-frequency `3.2 Hz` gold/cyan flashing ring.
    2. On Lv 3, the adjacent Green block's `12` pill is **100% unobstructed and crisp** on EVERY frame (0 px stroke overlap!).

---

## 3. Mandatory Self-Verification & Evidence

Run ALL of the following from `games/001-alchemy-cannon-jam/` after `source ../../scripts/env.sh`:
1. `npx tsc --noEmit` — 0 errors.
2. `node scripts/test_core.mjs` — all PASS (including 30/60/120 Hz parity).
3. `npm run build` AND `npm run build:crazygames` — both `< 900 KB` (`921,600 B`).
4. `python3 ../../qa/check_bundle.py .` AND `python3 ../../qa/check_bundle.py . --platform crazygames` — BOTH `0 errors / 0 warnings`.
5. `node ../../qa/test_persistence.mjs --dir dist` AND `node ../../qa/test_persistence.mjs --dir dist-crazygames` — BOTH `6/6 PASS`.
6. **Playwright Chromium SwiftShader `P1-01` Verification (save evidence in `test-results/v7-fix-r1/` — gitignored!)**:
   - **Desktop `1280×720` & Mobile `390×844` Lv 50 (`7 1 6 3 q1 q0 q6` with default auto-rotate ON)**:
     - Run **3 separate continuous wall-clock firing rate rounds** AND **3 separate endpoint-only check rounds** (no screenshots during timing!) on BOTH Desktop and Mobile.
     - **PASS Gate**: ALL 3/3 continuous rounds AND ALL 3/3 endpoint checks on BOTH Desktop and Mobile MUST sit solidly inside **`16.0–22.5` shots/sec** (targeting `~19–21.6` shots/sec!).
     - Measure Desktop `1280×720` & Mobile `390×844` Lv 50 rotation + firing FPS (`p50`, `p95`, `max`, `FPS`, GL errors = `0`, `blocks.count` on Lv 50 frame 0 `<= 768`).
   - **Visual Quality Check**: Capture and inspect SwiftShader screenshots of Lv 1, Lv 3 (during first-seen flash ring at `0.15s / 0.5s / 1.0s` on both `390×844` & `1280×720`!), Lv 6, Lv 8, Lv 11, Lv 18, Lv 30, and Lv 50 (front + side + mid-barrage) to verify glossy 3D candy look, zero blurry artifacts, and **100% unobstructed Green `12` pill on Lv 3**!
   - **Regression Spot-Checks**:
     - Lv 1 tutorial Step 1 wall-clock pulse frequency on Desktop (`~3.0–3.4 Hz`), `?` rules modal freeze (`0` drift on `remainingVoxels`, `turntableAngle`, `pulsePhase`, `shakePx`), `180°` back-face `0` shots, audio 2s burst peak `< 0.85` (zero clipping), `0` console/page/request errors.
7. Run official `node ../../qa/run_playtest.mjs` (or save into `test-results/v7-fix-r1/official_playtest/` so you do NOT modify `qa_report/`).
8. **Close all browsers and servers**, verify zero leftover node/chromium processes from your run.
9. Commit ONLY your modified source files (`src/render/voxelStage3d.ts`, `src/main.ts`, `src/render/canvasRenderer.ts`, `src/render/primitives.ts`) on branch `game/001-alchemy-cannon-jam` with prefix `[game/001-alchemy-cannon-jam]`.
10. Report back to Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 --type status --subject '[Worker v7-FIX-R1 Done] ...' --body '...' --json` with exact commit hash, Desktop & Mobile Lv 50 3×3 wall-clock fire rates, SwiftShader FPS/p50/p95, `blocks.count`, Lv 3 pill clearance, dual build sizes, and `check_bundle` / `test_persistence` results.
