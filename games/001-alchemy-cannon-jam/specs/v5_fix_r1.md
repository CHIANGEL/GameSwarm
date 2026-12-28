# Worker v5-FIX-R1 Engineering Spec — Fix Round 1 P1-01 + All 4 P2 Polish Items

> **Trigger**: Independent v5 Round 1 Playtest Audit (`games/001-alchemy-cannon-jam/qa_report/playtest_v5_round1_audit.md`, commit `fbf107c`) returned `REJECTED_NEEDS_FIX` (`P0 = 0`, `P1 = 1`, `P2 = 4`, avg `8.53/10`).
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `fbf107c`).
> **Allowed Files (ONLY modify these as needed)**:
> - `src/render/canvasRenderer.ts`
> - `src/main.ts`
> - `src/debug/debugBridge.ts`
> - `src/audio/haptics.ts`
> - `src/render/particles.ts`
> - `src/render/voxelStage3d.ts`
>
> **DO NOT** touch `src/core/*` (all 20 levels & 10,000-game solver are already verified 100% PASS!), `scripts/*`, `qa_report/*`, or any file outside `games/001-alchemy-cannon-jam/`. Store any temporary verification screenshots/JSONs ONLY in gitignored `test-results/v5-fix-r1/`.

---

## 1. Exact Fixes Required (1 P1 + 4 P2)

### Fix 1 · `P1-01` (BLOCKING): Prevent Invisible Waiting Spawn Blocks from Being Hit-Tested or Drained
- **Root Cause**: When block A slides out and `spawnQueue` immediately places block B into a freshly vacated cell, the renderer holds block B in a delayed handoff (`waiting = true`, `progress = 0`) so it is NOT drawn yet. However, pointer hit-testing (`blockAt`) and `debugBridge.targets()` still hit block B! A rapid double-tap on the same cell (e.g., Lv 6 Blue `2` at `140–180ms` or `72ms` interval, Lv 4, Lv 11) hits the invisible `waiting` block B and drains it unseen, consuming a move and cannon slot before the player ever saw its color!
- **Required Fix**:
  1. Add `isBlockInteractable(blockId: string): boolean` on `CanvasRenderer` (returning `false` whenever an active spawn animation for `blockId` has `waiting === true` OR `progress <= 0`, i.e., before its first visible rendered frame!).
  2. In `CanvasRenderer.blockAt(...)` (and any cell/block picker used on `pointerdown` / hover): skip blocks where `!this.isBlockInteractable(b.id)`.
  3. In `src/main.ts`:
     - On `pointerdown`: if no interactable visible block is under the pointer, do NOT attach a drag/tap target (`drag = null`, `pressedBlockId = null`).
     - On `pointerup`: if `pointerdown` had no interactable block (even if a waiting block became visible between down and up!), NEVER re-pick a newly appeared block on `pointerup`!
     - Keep rapid consecutive taps on **other visible blocks** (`isBlockInteractable(b.id) === true`) 100% immediate and non-blocking!
  4. In `src/debug/debugBridge.ts` (`targets()`): filter out `!renderer.isBlockInteractable(b.id)` so interactive targets strictly match visible interactable blocks.
  5. Also ensure that when a waiting block later starts visibly popping in, its spawn audio/haptics are cleanly intact (no lost spawn feedback!).

### Fix 2 · `P2-01`: Fix High-Combo Haptics Double-Pulse Ratio (`60.34%` → `~25%`)
- **Root Cause**: In `src/audio/haptics.ts`, `else if (!reason && (terminal || event === 'charge' || event === 'unlock')) this.comboAccentTick = 0;` resets `comboAccentTick` on EVERY small 1:1 block load (`charge`) during a continuous high-combo volley! Because v5 loads small 2–4 cell blocks frequently, `comboAccentTick` kept resetting to `0`, causing `143 / 237` (`60.34%`) of high-combo impacts to fire heavy double-pulses instead of 1-heavy-3-light (`~25%`).
- **Required Fix**:
  - Track `lastComboImpactMs` in `HapticsEngine`.
  - Keep `this.comboAccentTick` incrementing across `'charge'`, `'merge'`, `'spawn'`, `'unlock'`, `'slide'`, `'tap'` while a high-combo volley is active!
  - Reset `this.comboAccentTick = 0` ONLY when:
    - `terminal` (`event === 'win' || event === 'fail'`), OR
    - an actual low-combo impact occurs (`rawEvent === 'hit'` with `combo < 4`), OR
    - there has been a genuine quiet gap since the last combo impact (`timeMs - this.lastComboImpactMs > 1200`), OR
    - `setAutoSuspended(true)` / level reset.
  - Result: Across continuous Lv 1–6 play with frequent block loads/merges, high-combo double-pulse ratio drops cleanly back to **`~25%` (`1 heavy : 3 light`)**, preserving zero non-zero calls when suspended/disabled!

### Fix 3 · `P2-02`: Eliminate Overlapping `+2/+4` Merge Popups on Same Cannon Slot
- **Root Cause**: Rapidly merging 2+ same-color blocks into the same cannon slot (e.g., Lv 1 Blue `1 → 2 → 6` within `90–190 ms`) spawns `+2` and `+4` at identical `(x, y)` coordinates, overlapping unreadably.
- **Required Fix**:
  - In `VfxPool.emitCannonMerge(x, y, color, addedAmmo)` (in `src/render/particles.ts`): detect any active merge popup near `(x, y)` (within `~30 px` and matching color / same slot) and **coalesce/accumulate** its displayed total (e.g. `+2` + `+4` → **`+6`**) while refreshing its upward pop bounce & timer so rapid same-slot merges display ONE crisp, juicy escalating `+6` popup instead of overlapping text! (Keep particle burst & zero allocation intact.)

### Fix 4 · `P2-03`: Eliminate Auto-Rotate Pause Button Silhouette Overlap on Wide 3D Models (Lv 9 Teapot / Lv 17 Dino)
- **Root Cause**: On `390×844` and `412×915`, the circular auto-rotate pause button (`ui:autorotate`) at upper-right of `stageRect` slightly overlaps the spout of Lv 9 (`teapot` at `180°–210°`) and snout of Lv 17 (`dino` at `90°–120°`).
- **Required Fix**:
  - In `src/render/canvasRenderer.ts`: tuck `ui:autorotate` slightly closer to the top-right corner of `stageRect` (still keeping `>= 44 px` hit target, zero HUD/stage overlap, and `overlapCount === 0` across all 4 viewports!).
  - In `src/render/voxelStage3d.ts`: give wide-silhouette 3D models (`teapot`, `dino`, `train`, `rocket`, etc., or general horizontal bounding radius `max(|x|, |z|)`) ~8–10% extra camera margin / slight framing adjustment on portrait so across ALL 20 themes × 360° (especially Lv 9 `180°–210°` and Lv 17 `90°–120°` on `390×844` and `412×915`), the 3D sculpture stays big and crisp with clean visual clearance from the pause button!

### Fix 5 · `P2-04`: Teach Same-Color Stacking in Lv 1 Onboarding
- **Root Cause**: Lv 1 Step 1–3 onboarding taught `1 CELL = 1 SHOT`, waves, front-face `±52°`, and 360° spin, but didn't mention that same-color blocks stack/merge ammo into an existing cannon (only shown inside `?` Card 1).
- **Required Fix**:
  - Update Step 1 onboarding caption in `src/render/canvasRenderer.ts` so both 1:1 AND same-color stacking are immediately visible on screen (e.g. Line 1: `1 CELL = 1 SHOT · SAME COLOR STACKS!`, Line 2: `TAP OR DRAG TO MATCHING GATE`, cleanly fitted on both `1280×720` and `390×844` with zero overflow/clipping!).

---

## 2. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Run full build & standard gates:
   - `npx tsc --noEmit` → 0 errors
   - `npm run build` → verify clean build & `dist/` size `< 800 KB`
   - `python3 ../../qa/check_bundle.py .` → `PASSED` (0 errors, 0 warnings)
   - `node scripts/test_core.mjs` → PASS
   - `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out test-results/v5-fix-r1/official_playtest --steps 8` → `allPassed: true`, 0 errors
3. Run targeted Playwright Chromium SwiftShader verification (saving PNGs/JSONs ONLY in gitignored `test-results/v5-fix-r1/`) proving ALL 5 fixes:
   - **P1-01 Repro Proof (Desktop `1280×720` + Mobile `390×844`)**:
     - Lv 6 double-tap on Blue `2` at `72ms`, `140ms`, `180ms` while Red `q2` is `waiting=true / progress=0`: **0 accidental drains** (`moves === 1`, `remainingVoxels === 116/120`, Red `q2` stays on board and visibly pops in with spawn audio/haptic!);
     - Pointerdown while waiting → pointerup after first visible frame: **0 accidental drains**;
     - Tapping Red `q2` AFTER it is visible: drains cleanly (`moves === 2`, `112/120`);
     - Rapid consecutive taps on TWO DIFFERENT visible blocks (`< 80ms` apart): still **100% immediate & non-blocking**;
     - Lv 4 & Lv 11 same-spot rapid double-taps: **0 hidden-block drains**;
     - Undo & full-slot interactions remain clean.
   - **P2-01 Haptics Cadence Proof**: Continuous Lv 1–6 mobile play with frequent block loads/merges → high-combo double-pulse ratio drops from `60.34%` down to **`~25%–30%`** (1 heavy per 4 impacts), 0 non-zero calls when blurred/hidden.
   - **P2-02 Merge Popup Proof**: Lv 1 Blue `1 → 2 → 6` at `90ms / 145ms / 190ms` → visually inspect screenshot showing clean coalesced **`+6`** popup with ZERO overlapping text!
   - **P2-03 Pause Button Clearance Proof**: Capture & visually inspect `390×844` & `412×915` screenshots of Lv 9 (`180°`, `195°`, `210°`) and Lv 17 (`90°`, `105°`, `120°`) confirming clean clearance from `ui:autorotate` AND `getLayoutMetrics()` on `390×844` still passes `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, and `overlapCount === 0` across all 4 viewports!
   - **P2-04 Onboarding Step 1 Proof**: Capture & visually inspect `1280×720` & `390×844` Lv 1 Step 1 screenshot confirming `SAME COLOR STACKS!` is crisp and unclipped.
4. Commit ONLY your modified source files with `[game/001-alchemy-cannon-jam] v5 FIX-R1: block hidden-spawn mis-tap (P1-01) and polish haptics, merge popup, pause clearance & onboarding`. (DO NOT commit PNGs or `qa_report/`.)
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v5-FIX-R1 Done] ...'`.
