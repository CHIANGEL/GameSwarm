# Worker v6-UI-SaveSDK Engineering Spec — 6-Color UI + 5-Chapter 50-Level Selector + HARD/BOSS/failTip + Shared Save SDK (`dist/` & `dist-crazygames/`)

> **Target Specs**:
> 1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`
> 2. `docs/SAVE_SYSTEM_GUIDE.md` (already synced into this workspace!)
> **Workspace**: `/home/chiangel/orca/workspaces/GameSwarm/001-alchemy-cannon-jam/games/001-alchemy-cannon-jam` (branch `game/001-alchemy-cannon-jam`, HEAD `293e62f` with v6-Core + v6-Visuals-Audio landed)
> **Strict File Ownership (ONLY modify these 6 files inside `games/001-alchemy-cannon-jam/`)**:
> - `src/render/canvasRenderer.ts`
> - `src/main.ts`
> - `src/debug/debugBridge.ts`
> - `vite.config.ts`
> - `package.json`
> - `tsconfig.json`
>
> **DO NOT** touch `src/core/*`, `src/render/theme.ts`, `src/render/primitives.ts`, `src/render/particles.ts`, `src/render/voxelStage3d.ts`, `src/audio/*`, `scripts/*`, `qa_report/*`, or ANY file outside `games/001-alchemy-cannon-jam/`! (Store temporary verification artifacts ONLY in gitignored `test-results/v6-ui/`.)

---

## 1. Gameplay & UI Upgrades (`canvasRenderer.ts`, `main.ts`, `debugBridge.ts`)

### 1.1 Six Colors (`THEME_COLORS`) & Multi-Gate Edges
- Import `THEME_COLORS` from `./theme` (all 6 colors: `'red' | 'green' | 'blue' | 'amber' | 'purple' | 'cocoa'`) and use it everywhere in `canvasRenderer.ts` (progress bar color segments, exposed color chips, gate rendering, cannon pipes).
- **6 Exposed Color Chips Layout**:
  - On **Mobile Portrait (`390×844`, `375×667`, `412×915`)**: When up to 6 colors are exposed simultaneously, stack neatly up to 3 chips on the bottom-left corner and up to 3 chips on the bottom-right corner of the 3D stage (compact vertical spacing so they stay clear of the turntable center, HUD top bar, and `NEXT` bar with ZERO overlap!).
  - On **Desktop (`1280×720`)**: Compact horizontal row of up to 6 chips below the 3D turntable, cleanly fitted inside `stageRect` width with zero clipping.
- **Multi-Gate Sides**: Levels 11–50 may have **two gates on the left side AND two gates on the right side** (or split top/bottom). Ensure gate bars, fruit gate badges, lock padlocks, and glass pipes connect cleanly with zero visual overlap!

### 1.2 5-Chapter Paginated 50-Level Selector + `HARD` / `BOSS` / `BONUS` Badges
- **In-Game HUD Badge**:
  - Import `drawLevelTagBadge` from `./primitives` (signature: `drawLevelTagBadge(ctx, x, y, h, tag, compact)` — top-left anchor; width is `h` when `compact=true`, `3*h` for `hard`/`boss`, `3.375*h` for `relief`).
  - Whenever `state.levelTag !== 'normal'`, render `drawLevelTagBadge(...)` crisply next to the level pill in the HUD (`HARD` / `BOSS` / `BONUS`), keeping `overlapCount === 0` across ALL 4 viewports (`390×844`, `375×667`, `412×915`, `1280×720`)!
- **5-Chapter Paginated 50-Level Selector**:
  - Upgrade the level select overlay from 20 fixed tiles to **5 Chapter Tabs × 10 Levels/Chapter = 50 Levels**:
    - Header: Title `SELECT LEVEL` + Total Stars **`X/150 ★`** + Close `×` button.
    - **5 Chapter Tabs** (`CH1`..`CH5` with concise chapter names: `BAKERY`, `HARBOR`, `CARNIVAL`, `EXPRESS`, `KINGDOM`, showing active chapter highlight & per-chapter star count `Y/30 ★`, touch-friendly hit targets `>= 40–44 px`!).
    - Defaults to the current level's chapter (`Math.ceil(state.level / 10)`) when opened!
    - **10 Level Tiles** (`(ch-1)*10 + 1 .. ch*10` in a clean 2×5 desktop / 2×5 or 5×2 mobile grid):
      - Shows level number, 3-star display (`★★★`), AND a crisp compact `drawLevelTagBadge(..., true)` badge on `hard` (`x4/x9`), `boss` (`x10`), and `relief` (`x5`) tiles!
    - Expose controls in `getControls()`: `chapter:1`..`chapter:5` and `level:<n>` for the 10 visible tiles of the active chapter, plus `ui:close-levels` (or existing close id).
- **Grand Finale Celebration**:
  - Update full completion threshold to `state.maxLevels` (`50`), showing `ALL 50 CLEAR! · 50/50 LEVELS · X/150 ★` when all 50 levels are cleared, and `LEVEL 50 CLEAR! · N/50 LEVELS` if cleared out of order!

### 1.3 Failure `< 300ms` Instant Retry + 1-Line Contextual `failTip` + Boss Win Fanfare
- On the **`status === 'lost'` (`TRAY FULL`)** overlay:
  - Display `state.failTip` prominently in a clean, readable warm-cream pill banner directly below the `TRAY / NEED` fruit visual (auto-wrapped to 1–2 crisp lines if needed on narrow `375×667` / `390×844` screens, ZERO clipping/overflow!).
  - Keep `UNDO` and `RETRY` crisp, bold, and instantaneous (`< 300ms` restart latency!).
- On `level_won` in `src/main.ts`:
  - Call `audio.playWin(state.levelTag === 'boss')`!

### 1.4 Updated v6 Onboarding, Dynamic First-Seen Mechanic Toasts & `?` Rules Modal
- Keep Lv 1 3-step interactive spotlight onboarding (`1 CELL = 1 SHOT · SAME COLOR STACKS!`, continuous waves & front-face `±52°`, 360° spin) — zero blocking for veterans, `Skip` works, `Replay Tutorial` works!
- **Dynamic First-Seen Mechanic Toasts** (strictly `3.0s` auto-dismiss OR immediate on first move/melt; **CRITICAL**: NEVER fire on Lv 1 so fresh `defaults` save state is never mutated on initial load!):
  - Detect mechanics dynamically from current level state (not hardcoded old v5 level numbers!):
    - First time seeing `'cocoa'` (Lv 3 — 5 colors into 4 slots + onion-peel buried inner colors!): `'COCOA BEAR! CHECK EXPOSED 3D COLORS FIRST!'`
    - First time seeing `iceCount > 0` (Lv 6): `'CLEAR BLOCKS TO THAW ICE COUNTDOWN!'`
    - First time seeing `hasKey` / `gate.locked` (Lv 8): `'SLIDE KEY BLOCK OUT TO UNLOCK GATE!'`
    - First time seeing `'purple'` or `axisLock !== null` (Lv 11): `'SLIDE ALONG ARROWS! 6TH COLOR: GRAPE FOX!'` (or split cleanly if seen separately).
- **Updated `?` 4-Card Illustrated Rules Modal**:
  - Uses Stage 2's updated `drawRulesCardIllustration(ctx, i)` (showing Cocoa Bear + onion-peel inner cube!).
  - Update Card 1 copy briefly to highlight peeling outer colors first (`HITS FRONT CUBES ONLY (±52°)` / `CLEAR OUTER SHELL TO REVEAL INNER` / `TRAY JAMMED? UNDO OR RETRY`), keeping all 4 cards crisp with ZERO clipping across `375×667`, `390×844`, `412×915`, `1280×720` and strict `0`-drift pause/resume!

### 1.5 Mobile Full-Width Symmetrical Layout Zero-Regression
- Maintain ALL v4/v5 hard quantitative layout gates on `390×844` (even on 6-color `7×7` Lv 50 `BOSS` with 6 exposed chips + `BOSS` badge + `NEXT` bar!):
  - `boardWidthRatio >= 0.85`
  - `stageHeightRatio >= 0.37`
  - `boardHeightRatio >= 0.37`
  - `overlapCount === 0` across **`390×844`, `375×667`, `412×915`, `1280×720`** (including `nextRect` and HUD tag badge!).
- Preserve v5-FIX-R1 `P1-01` hidden-waiting-spawn hit-test exclusion (`isBlockInteractable`) 100%!

---

## 2. Shared Cross-Platform Save SDK Integration (`shared/save-sdk`)

Read `docs/SAVE_SYSTEM_GUIDE.md` and `qa/test_persistence.mjs` carefully and wire cleanly:

1. **`tsconfig.json`**: Add `"allowImportingTsExtensions": true` (keep `"strict": true`, `"noEmit": true`).
2. **`vite.config.ts`**:
   ```ts
   import { defineConfig } from 'vite';
   import { savePlatformPlugin } from '../../shared/save-sdk/vitePlugin';

   export default defineConfig(({ mode }) => ({
     base: './',
     plugins: [savePlatformPlugin(mode === 'crazygames' ? 'crazygames' : 'offline')],
     server: { fs: { allow: ['.', '../../shared/save-sdk'] } },
     build: {
       assetsDir: 'assets',
       sourcemap: false,
       target: 'es2020',
     },
   }));
   ```
3. **`package.json`**: Add `"build:crazygames": "tsc --noEmit && vite build --mode crazygames"` to `scripts`.
4. **`src/main.ts`**:
   - Import `{ SaveManager }` from `'../../../shared/save-sdk'`.
   - Export `Progress` interface with strictly flat `SaveValue` fields (`number | boolean | string`):
     ```ts
     export interface Progress {
       currentLevel: number;
       highestUnlockedLevel: number;
       bestScore: number;
       totalStars: number;
       soundEnabled: boolean;
       hapticsEnabled: boolean;
       tutorialCompleted: boolean;
       seenFlags: string;
       levelRecordsJson: string;
     }
     ```
   - `defaults`: `{ currentLevel: 1, highestUnlockedLevel: 1, bestScore: 0, totalStars: 0, soundEnabled: true, hapticsEnabled: true, tutorialCompleted: false, seenFlags: '', levelRecordsJson: '{}' }`.
   - `SaveManager<Progress>` options:
     - `gameId: '001-alchemy-cannon-jam'`
     - `schemaVersion: 1`
     - `defaults`
     - `normalize(d)`: clamp `currentLevel` to `1..50`, `highestUnlockedLevel` to `Math.max(d.currentLevel, 1)..50`, `bestScore >= 0`, `totalStars` to `0..150`, validate `levelRecordsJson` is valid JSON object string (else `'{}'`).
     - `legacyMigrate(readLocal)`: read legacy keys `'juicy-critter-jam:completed'`, `'juicy-critter-jam:tutorial_v5_done'`, `'juicy-critter-jam:tutorial_v4_done'`; if any valid legacy data exists, convert into `Partial<Progress>` (`levelRecordsJson`, `totalStars`, `bestScore`, `highestUnlockedLevel`, `currentLevel`, `tutorialCompleted`); otherwise return `null`!
   - **STRICT Startup Order (CRITICAL for `qa/test_persistence.mjs` Scenario 5 Delayed SDK!)**:
     - Do **NOT** read `save.get()`, do **NOT** create `GameSimulation` / `CanvasRenderer`, do **NOT** attach `window.__GAME_DEBUG__`, and do **NOT** touch `localStorage` until **`await save.init()`** has resolved inside `async function start()`!
     - Once `await save.init()` resolves:
       1. Read `const p = save.get();`
       2. Hydrate `renderer.records` from `p.levelRecordsJson`, `completed = p.tutorialCompleted`, `seen` from `p.seenFlags`, `audio.setUserMuted(!p.soundEnabled)`, `haptics.setEnabled(p.hapticsEnabled)`, and `sim = new GameSimulation(p.currentLevel, 50)`.
       3. Attach `window.__GAME_DEBUG__` (including `save: SaveDebug<Progress>`!) and start `requestAnimationFrame`.
     - **CRITICAL for `test_persistence.mjs` `assert.deepEqual(result.data, progress)`**:
       - Hydrating an existing save at Lv `k` MUST NOT call `save.patch()` as an unintended side effect on load!
       - Specifically: when `save.jumpToLevel(level)` is called, update `currentLevel` & `highestUnlockedLevel` (and if any first-seen toast fires, either mark `seenFlags` in-memory OR patch synchronously BEFORE `save.flush()`, AND do NOT call `save.patch` again on reload!). In fact, keeping first-seen mechanic toasts tracked cleanly so `loadLevel` during `start()` hydration NEVER mutates `save` guarantees `read(page, adapter, progress)` ALWAYS matches byte-for-byte!
       - NEVER call `save.patch()` or `save.flush()` inside `requestAnimationFrame`!
5. **`src/debug/debugBridge.ts`**:
   - Import `type { SaveDebug } from '../../../shared/save-sdk'` and `type { Progress } from '../main'`.
   - Expose `save: SaveDebug<Progress>` on `window.__GAME_DEBUG__` with:
     - `get()`, `meta()`, `flush()`,
     - `jumpToLevel(level)`: clamps `1..50`, calls `loadLevel(clamped)`, patches `{ currentLevel: clamped, highestUnlockedLevel: Math.max(save.get().highestUnlockedLevel, clamped) }`,
     - `patch(changes)`: calls `save.patch(changes)` and immediately applies `soundEnabled` (`audio.setUserMuted(!next.soundEnabled)`), `hapticsEnabled` (`haptics.setEnabled(next.hapticsEnabled)`), `tutorialCompleted`, and `currentLevel` (if changed) to the live game!
     - `reset()`: calls `save.reset()`, clears `renderer.records`, resets `completed = false`, `seen.clear()`, restores `audio.setUserMuted(false)` & `haptics.setEnabled(true)`, and calls `loadLevel(1)`!
   - Keep **ALL** existing debug bridge APIs 100% intact!

---

## 3. Verification & Commit Checklist

1. From `games/001-alchemy-cannon-jam/`, load `source ../../scripts/env.sh`.
2. Run ALL checks:
   - `npx tsc --noEmit` → 0 errors
   - `npm run build` → verify `dist/` total size **`< 900 KB`**!
   - `npm run build:crazygames` → verify `dist-crazygames/` builds cleanly (`< 900 KB`) and `dist-crazygames/index.html` injects CrazyGames SDK v3!
   - `node ../../qa/test_persistence.mjs --dir dist` → **PASS 6/6!**
   - `node ../../qa/test_persistence.mjs --dir dist-crazygames` → **PASS 6/6!**
   - `python3 ../../qa/check_bundle.py . --source-only` → **PASSED (0 errors, 0 warnings)** (Note: full `check_bundle.py .` currently has a known HQ-reported false positive on Three.js's `http://www.w3.org/1999/xhtml` `createElementNS` string; verify that is the ONLY item reported and 0 actual external URLs/requests exist!).
   - `node scripts/test_core.mjs` → PASS
   - `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out test-results/v6-ui/official_playtest --steps 8` → `allPassed: true`, 0 console/page/request errors!
3. Run targeted Playwright Chromium SwiftShader verification (saving PNGs/JSONs ONLY in gitignored `test-results/v6-ui/`, and **CLEANLY CLOSING all browsers & HTTP servers before exiting!**) and visually inspect screenshots of:
   - `390×844` Lv 1, Lv 4 (`HARD` badge + 5 colors incl. Cocoa), Lv 10 (`BOSS` Castle Cake), Lv 20 (`BOSS` Pirate Ship + 6 colors), Lv 50 (`BOSS` 606-voxel Mecha Dragon + 6 exposed chips + `NEXT` bar), verifying `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, `overlapCount === 0`!
   - `375×667`, `412×915`, `1280×720` layouts (`overlapCount === 0`)
   - 5-Chapter 50-Level Selector (switching chapters `CH1 → CH5`, stars `X/150 ★`, `HARD`/`BOSS`/`BONUS` badges)
   - Real `TRAY FULL` defeat overlay with `failTip` + `< 300ms` instant `RETRY`
   - Updated `?` Rules Modal (zero clipping, freeze/resume intact).
4. Commit ONLY your 6 modified files (`src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/debugBridge.ts`, `vite.config.ts`, `package.json`, `tsconfig.json`) with `[game/001-alchemy-cannon-jam] v6 UI & Save SDK: 6-color layout, 5-chapter 50-level selector, HARD/BOSS/failTip & shared save-sdk`. (DO NOT commit `dist/`, `dist-crazygames/`, PNGs, or `qa_report/`.)
5. Report back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `orca orchestration send --type status --subject '[Worker v6-UI-SaveSDK Done] ...'`.
