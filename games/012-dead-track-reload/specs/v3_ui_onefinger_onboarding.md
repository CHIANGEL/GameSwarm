# Worker V3-C Spec: Ultra-Simple 1-Finger Controls + Animated Flashing Onboarding HUD + Rules Modal + Save SDK

## Mission (Owner Direct Critique Overhaul)
The owner explicitly criticized v2.0 for:
1. **Cumbersome controls**: having to tap multiple separate buttons (`LEFT`, `RIGHT`, `FIRE`) and tap once per bullet. Hyper-casual runners MUST have an **ultra-simple 1-finger / 1-action control path**!
2. **Sparse onboarding**: lacking flashing highlights, glowing spotlights, and animated hand/arrow guidance actively walking the player through levels!

Refactor `src/main.ts`, `src/ui/hud.ts`, `src/debug/debugBridge.ts`, and `index.html` into an **effortless 1-finger drag/tap-to-steer arcade experience** with an **impossible-to-miss animated flashing onboarding coach**, while preserving **100% of `shared/save-sdk`, dual builds (`dist/` & `dist-crazygames/`), system-pause lockout, `?` Rules Modal, and 60fps zero-reflow HUD**!

## Strict File Ownership
You may ONLY modify these 4 files inside `games/012-dead-track-reload/`:
- `src/main.ts`
- `src/ui/hud.ts`
- `src/debug/debugBridge.ts`
- `index.html`

Read `src/core/types.ts` (already updated and locked by Lead) before coding. DO NOT touch `src/core/*`, `src/render/*`, `src/audio/*`, `vite.config.ts`, `package.json`, or anything outside `games/012-dead-track-reload/`.

## 1. Ultra-Simple 1-Finger / 1-Hand Control Scheme (`src/main.ts` + `src/ui/hud.ts`)
- **COMPLETELY REMOVE the `FIRE` button AND the bottom multi-button `LEFT / RIGHT / FIRE` bar!**
- **ONE ACTION ONLY = STEER LEFT / RIGHT** (auto-fire runs 100% automatically!):
  1. **Direct 1-Finger / Mouse Drag Steering (Primary — Feels Like Last War!)**:
     - Pressing down anywhere on the playfield canvas and dragging horizontally smoothly maps finger/pointer delta (or direct lane zones) to `setLane(0 | 1 | 2)` with ultra-responsive threshold (`~28–34px` drag per lane shift, continuous multi-lane drag in one fluid slide without lifting your finger!).
  2. **Instant Tap-Lane Steering (Zero-Friction Fallback!)**:
     - Tapping the left third (`x < 0.34 * width`), center third (`0.34..0.66`), or right third (`> 0.66`) of the playfield canvas cleanly steers straight to Lane `0`, `1`, or `2`!
     - Never steals taps on HUD top-bar buttons (`?`, Pause, Audio, Skip Tutorial, Modals).
  3. **Keyboard Convenience (Desktop)**:
     - `A / ArrowLeft` steers left, `D / ArrowRight` steers right, `1 / 2 / 3` jumps directly to lane `0 / 1 / 2`.
     - `Escape` / `P` pauses/resumes; `R` retries on fail; `Space` / `Enter` advances title/win/fail overlays or resumes manual pause (NEVER unpauses during system/background pause — preserve R1-01 lockout 100%!).
- **Clean Bottom Drag-Rail Cue (Not Buttons!)**:
  - At the bottom center during early levels / tutorial, show a sleek translucent non-blocking **slide-track indicator (`◀  SLIDE TO STEER · AUTO-FIRE ON  ▶`)** with a glowing thumb puck that tracks `state.lane` (fades gently to subtle opacity after 3 lane changes so it never clutters the view!).

## 2. Impossible-to-Miss Dark Spotlight Cutout + Flashing Animated Onboarding Coach (`src/ui/hud.ts` + `index.html`)
Directly solve Global Iron Rule #11 ("暗幕聚光灯 + 高频呼吸闪烁双发光环 + 动态指引手势与虚线轨迹"):
- When `state.tutorial.active` is true:
  1. **Dark Spotlight Dim Mask with Live Cutout (`.tutorial-spotlight`)**:
     - During Lv 1 guided slow-mo beats (`state.tutorial.blocking`), render a **semi-transparent dark spotlight veil** (`rgba(8, 12, 22, 0.56)`) with a **bright circular cutout** centered at the live projected 2D screen coords from `renderer.getTutorialSpotlightScreen(state)` (fallback to lane third × 55% height if null)!
     - Around the cutout rim, display **dual high-frequency flashing neon-gold & electric-cyan pulse rings** (`transform: scale(...)` + `opacity` pulsing at ~2.8–3.5 Hz, GPU-composited ONLY!).
     - Non-blocking Lv 2+ first-encounter cues (`blocking === false`) show the pulsing dual ring + glowing banner WITHOUT darkening the full screen so gameplay stays silky and unobstructed.
  2. **Giant Animated Sliding Hand / Finger Coach + Flowing Dashed Trail (`.coach-hand`)**:
     - Positioned clearly in the lower-middle playfield (above the subtle slide rail, never blocking the buggy or target ahead).
     - Renders a crisp cartoon SVG pointing hand/finger gliding smoothly along a **flowing animated dashed trail** in `tutorial.dragDirection` (`'left'` glides right→left with flashing `◀◀`, `'right'` glides left→right with flashing `▶▶`, `'hold'` pulses steadily in place with glowing target rings + `HOLD!`).
  3. **Flashing Screen-Edge Lane Indicators**:
     - Left or Right screen-side glowing arrow chevrons (`◀` / `▶`) pulse brightly whenever `tutorial.dragDirection` is `'left'` or `'right'`!
  4. **High-Contrast Pulsing Banner (`tutorial.prompt` + `tutorial.subHint`)**:
     - Glowing gold-rimmed cartoon comic banner with pulsing border + crisp 1-tap `SKIP` button (always clickable for veteran players!).
     - Zero text wall: every prompt is `<= 8` punchy words (`DRAG LEFT — DODGE BARRICADE!`, `HOLD LANE — PUMP BLUE GATE!`, `DRAG RIGHT — SHATTER PRISM!`, `SHOOT RED GATE TO FLIP IT BLUE!`).
  5. **Tutorial Spotlight Telemetry**:
     - Include `tutorialSpotlight: { active: boolean; blocking: boolean; stepId: string | null; highlightLane: number | null; dragDirection: string | null; x: number; y: number; radius: number }` inside `window.__GAME_DEBUG__.getTelemetry()` so automated QA can inspect multi-frame spotlight & animation presence cleanly!
  6. **Zero-Reflow Animations**:
     - All spotlight ring pulses, hand gliding, dashed trail flow, and banner glow animations MUST use GPU-composited `transform` and `opacity` ONLY (NO `filter` keyframes, NO `width/height/top/left` layout-triggering animations!) to preserve **0 mid-run LayoutCount** and **60 FPS SwiftShader**!

## 3. Bullet-Storm HUD & Updated `?` Visual Rules Modal (`src/ui/hud.ts` + `index.html`)
- **Top HUD (Clean, Zero-Reflow, High Contrast)**:
  - Compact Level & Chapter pill (`CH 1 · LV 1` + `HARD`/`BONUS`/`BOSS` badge) + thin progress bar (`transform: scaleX`).
  - **Weapon & Firepower Badge**: Shows current weapon icon + name (`LV.1 TWIN SMG` → `LV.4 GATLING`) + live **`PWR ×N`** firepower pill + **`AUTO` / `OVERDRIVE 2×!`** glowing gauge bar (replaces old stingy bullet-slot rack!).
  - **Overdrive Fever Banner / Edge Glow**: When `state.overdriveActive`, a golden pulsing `2× OVERDRIVE!` badge + lightweight CSS opacity border glow ignites!
  - **Single Boss HP Bar**: Shown ONLY when Boss is ahead (`bossTarget(state)`), displaying Boss HP (`transform: scaleX`), Phase pips (`P1/P2/P3`), and glowing weak-lane indicator (`WEAK LANE: LEFT / CENTER / RIGHT · 2× DPS!`) on multi-phase Bosses!
  - **Top-Right Quick Actions**: Always-visible **`?` Rules Button**, Mute toggle, Pause button (preserving exact R1-01 system-pause & background lockout!).
  - **4-Chapter 40-Level Select & Endless Modal**: Keep the clean 4-tab (`CH 1–4`, 10 levels/page) Level Select with star totals, `HARD`/`BONUS`/`BOSS` tags, and Endless mode!
- **Updated `?` Visual Rules Modal (4 Vector Illustrated Cards — Rule #9)**:
  - **Card 1 — 1-FINGER STEER + AUTO-FIRE**: Cartoon finger sliding left/right + buggy spraying continuous bullets (`DRAG OR TAP LANES — GUN FIRES NON-STOP!`).
  - **Card 2 — SHOOT GATES TO UPGRADE**: Blue Gate (`+1 → +3` & `T2/T3/T4` gun) + Red Gate flipping to Blue (`-2 → +1 BLUE!`).
  - **Card 3 — PRISM OVERDRIVE & BARRELS**: Shatter Prism Crystal for 3-lane Z-Lightning + **2× GOLDEN OVERDRIVE**; blast Red Barrels to wipe hordes!
  - **Card 4 — DODGE BARRICADES & MELT BOSS**: Steer around striped barricades, watch Stalker arrows, and aim for glowing **2× Weak Lane** on Chapter Bosses!
  - Includes **`REPLAY TUTORIAL`** button (restarts Lv 1 with full flashing onboarding!) and **`RESUME`** button; opening `?` strictly freezes simulation (`0.0` drift).

## 4. Shared Save SDK & Debug Bridge Preservation (`src/main.ts`, `src/debug/debugBridge.ts`)
- **MUST preserve 100% of `shared/save-sdk` integration**:
  - `gameId: '012-dead-track-reload'`, `await save.init()` completes BEFORE attaching `window.__GAME_DEBUG__` and rendering first screen, `legacyMigrate` preserved, zero per-frame disk writes, `window.__GAME_DEBUG__.save` exposed cleanly.
- **Update `window.__GAME_DEBUG__`**:
  - Keep `version: '2.0'` (or `'3.0'`), `save`, `getState()`, `getInteractiveTargets()`, `loadLevel(n)`, `loadEndless()`, `resetLevel()`, `setLane(lane)`, `fire()`, `setPaused(p)`, `skipTutorial()`, `openRulesModal()`, `closeRulesModal()`, `getAudioLog()`, `getHapticsLog()`, `getTelemetry()` (include `dragSteerCount` / `swipeCount`, `tapLaneCount`, `autoFireShots`, `misTapCount`, `rulesModalOpen`, `systemPaused`, `manualPaused`, `backgrounded`, `autoMuted`, `userMuted`, `hapticsEnabled`, `storageAvailable`, `p50FrameMs`, `p95FrameMs`, `avgFps`).
  - Ensure `getInteractiveTargets()` returns clickable targets on title (`PLAY`), playing (Left/Center/Right lane steering zones + `?` button), win (`NEXT`), fail (`RETRY`) so `qa/run_playtest.mjs` and `qa/test_persistence.mjs` work seamlessly!

## Verification Before Reporting
Once V3-A and V3-B finish (or check `tsc` on your files first, then wait/verify full build once all 3 land):
1. `source ../../scripts/env.sh && npx tsc --noEmit` (zero errors).
2. `npm run build && npm run build:crazygames`
3. `python3 ../../qa/check_bundle.py . && python3 ../../qa/check_bundle.py . --platform crazygames` (both 0 errors, 0 warnings).
4. `node ../../qa/test_persistence.mjs --dir dist && node ../../qa/test_persistence.mjs --dir dist-crazygames` (both 6/6 PASS).
5. Report results cleanly via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3-C] 1-Finger Controls + Animated Onboarding HUD + Save SDK Complete' --body '<summary>' --json`
