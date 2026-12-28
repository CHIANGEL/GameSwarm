# Worker C Spec: Storybook Canvas Renderer, Zero-Friction Dual-Viewport Controls, Juice & Debug Bridge

## Scope & Strict Boundaries
- **ONLY modify files inside `games/006-pinwheel-harvest/`**.
- **Owned files** (DO NOT break `src/core/*`, `src/audio/*`, `src/render/sprites.ts` — consume their real exports!):
  - `games/006-pinwheel-harvest/index.html`
  - `games/006-pinwheel-harvest/src/render/canvasRenderer.ts`
  - `games/006-pinwheel-harvest/src/debug/debugBridge.ts`
  - `games/006-pinwheel-harvest/src/main.ts`
- **Visual North Stars**: Inspect `games/006-pinwheel-harvest/concept_art/key_art.jpg`, `mockup_gameplay.jpg`, and `asset_sheet.jpg`, plus inspect the actual exports in `src/core/types.ts`, `src/core/simulation.ts`, `src/render/sprites.ts`, `src/audio/synth.ts`, and `src/audio/haptics.ts` BEFORE coding!

## 1. Visual Craft & Layout (1280×720 Desktop Landscape & 390×844 Mobile Portrait)
Strictly honor `concept_art/mockup_gameplay.jpg` & `key_art.jpg`:
- **Background**: `drawWoodTableBackground(ctx, w, h, time)` — warm honey-cream wooden tabletop `#F4D7A8` with wood grain & diagonal sunlit rays from top-left (stands out sharply against Poki's `#83FFE7` mint background!).
- **Top HUD Bar** (clean, balanced, zero overlap, zero text clipping at both `1280×720` and `390×844`):
  - **Left**: Rope-bound wooden plaque (`LVL 1` or `DAILY` with tiny calendar/sun badge) — tapping opens the **Level Select & Daily Harvest Overlay**!
  - **Center**: Wooden Harvest Progress Bar with circular golden wheat medallion on left, animated smooth golden fill showing exact score e.g. `19 / 22` (current harvest vs 3★ goal), and **3 gleaming star medallions** positioned at their proportional `1★` (left edge/finish), `2★`, and `3★` milestones (lighting up with burst sparkles when crossed!). Also show a compact pig counter pill (`🐷 2/4`) cleanly tucked beside or under the bar so the player always knows how many pigs remain!
  - **Right**: Three circular wooden buttons (`Audio`, `Haptics`, `Restart`) with crisp icons & clear muted/off indicator.
- **Center Game Board**:
  - Carved wooden frame (`drawWoodenFrame`) centered cleanly with generous breathing room between top HUD and bottom controls.
  - Inside the frame: `N × N` rounded beveled farm tiles (`drawRegionTile`), with **3D cream-wood picket fences (`drawPicketFence`) drawn strictly along edges where `regions[r][c] !== regions[nr][nc]`** (and crisp frame border around the outer perimeter)!
  - **Tile Visual Hierarchy (zero visual clutter!)**:
    1. Farm region color + subtle motif + Golden Harvest (`+2`) sunlit wheat badge if golden.
    2. Subtle golden wheat highlight on `newlyExcluded` cells when hovering/holding a valid empty cell (live Harvest Preview!).
    3. Pinwheel `×2` (`drawPinwheel`) gently spinning on pinwheel tiles (accelerates to rapid golden spin + wind ring burst when triggered!).
    4. Auto-X marks (`drawExcludeMark(..., 'auto')`) vs Manual Draft X marks (`drawExcludeMark(..., 'manual')`) — unmistakably distinct!
    5. Placed Piglets (`drawPiglet`): `'placed'` (happy straw-hat pig), `'bonus'` (crowned jumping pig for ~1.1s after triggering a Pinwheel `×2` or on 3★ win!), `'conflict'` (dizzy shaking pig with soft coral wavy border highlight along the conflicting row/col/region/adjacent pair!).
  - **Live Hover / Press-Hold Harvest Preview (3s Zero-Text Clarity!)**:
    - On desktop hover (`pointermove`) or mobile press-hold (`>= 180ms` hold without dragging) over an empty non-pig cell:
      - If valid: highlight `newlyExcluded` tiles with soft pulsing warm gold overlay AND render a clean collision-free floating wooden/cream pill directly above (or below if row 0) the cell showing e.g. `+8 🌾` (normal) or `×2 → +11 🌾` (pinwheel, showing exact net delta or `8×2+3=19` compactly like `×2 +3 = 19`!).
      - If conflicting: show a subtle soft coral ring + tiny `!` indicator (never ugly harsh red blocks).
  - **Level 1 Zero-Text Instant Onboarding**:
    - Opens DIRECTLY into playable Level 1 (zero blocking title modal, zero paragraphs of text!).
    - Before move 1 on Level 1 (`state.tutorialFocus`), render a gentle pulsing golden ring & cute bouncing hand/sparkle pointer on `(0, 1)` (the single-cell Wheat tile A) with a floating `+8 🌾` preview badge! On move 2 (if A placed and B `(1,3)` not yet placed), softly pulse the golden Pinwheel at `(1,3)` showing `×2 → 19`! Disappears cleanly once the player acts!
- **Bottom Control Bar** (comfortable thumb reach on 390×844 mobile portrait, never overlaps board!):
  - **Undo** (`undo`, circular wooden button with subtle stack depth badge when `undoDepth > 0`, dimmed when `0`).
  - **Tool Mode Toggle** (`pig` / `mark` / `cycle` — clear tactile wooden button or clean segmented pill `[ 🐷 | × ]` so tapping switches directly between Pig-Place mode and Mark-X mode, plus a small compact `AUTO-X` circular button with bright green `ON` / warm gray `OFF` pill just like `mockup_gameplay.jpg`!).
  - **Hint** (`hint`, circular wooden lightbulb/scarecrow button; tap 1 highlights the deducible region/row/col with a concise floating visual badge like `1 LEFT` / `ROW LOCK` / `ADJ BLOCK`; tap 2 pulses the exact cell!).
  - Make sure ALL bottom buttons have hit radius `>= 26px` (diameter `>= 52px`, comfortable for thumbs on 390×844!) with zero overlap between buttons or with the board frame!

## 2. Juice, Particles & Animations (100% `deltaTime`-Clamped `dt <= 0.05`)
Every single animation MUST be `deltaTime`-driven:
- **Piglet Pop-In**: Elastic squash-and-stretch spring animation on placement.
- **Flying Golden Wheat Grains**: When a valid pig excludes cells, spawn glowing golden wheat ears (`drawWheatGrain`) from each `newlyExcluded` cell (up to 16 particles, golden `+2` cells emit extra sparkling double-grains!) arcing along smooth quadratic Bezier curves into the top Harvest Bar medallion, pulsing the bar on arrival!
- **Floating Score Popups**: Crisp outlined `+8`, `+1`, `+2`, and giant golden `×2!` floating numbers rising smoothly with ease-out fade (clamped inside canvas bounds so nothing ever clips off-screen!).
- **Pinwheel `×2` Windburst**: Triggering a pinwheel spins its blades rapidly (angular velocity spike decaying smoothly over `0.9s`), spawns 2 expanding golden wind rings, gives a crisp `2.5px` micro-shake (`0.18s`), and briefly crowns the piglet (`'bonus'` variant)!
- **Conflict Feedback**: Soft coral wavy glow around the conflicting row/col/region/8-neighbor pair + dizzy piglet horizontal shake (`0.35s`).
- **Victory Celebration Card**:
  - Smooth slide-in wooden storybook plaque (`~0.35s`) displaying:
    - `drawVictoryMedal` (1★ / 2★ / 3★ animated sequential star pop-ins!) & `drawHarvestBasket`
    - Score readout (`24 / 22` + `BEST: 24`)
    - If `< 3★`: compact purely visual order-tip pill (e.g. `🐷 → 🌀×2 = 24 🌾` showing optimal score without verbose prose!)
    - Big inviting **`NEXT`** button (advances to next level, or loops/opens levels after Lv 20) + **`REPLAY`** button (`< 0.1s` instant restart!).
- **Level Select & Daily Harvest Overlay**:
  - Accessible by clicking top-left `LVL N` plaque.
  - Clean wooden modal showing a featured **Daily Harvest (`YYYY-MM-DD`)** banner button (with daily streak flame/wheat count!) + a clean `5×4` (desktop) or `4×5` (mobile) grid of Levels 1–20 with earned star dots (`★★★`) and size badges (`4×4`..`9×9`), plus a crisp Close (`×`) button.

## 3. Zero-Misclick Dual-Platform Input Controller (`src/main.ts`)
- **Desktop**:
  - Left click on cell → `sim.tapCell(r, c)` (in default `'pig'` mode places/removes pig; in `'mark'` mode toggles X; in `'cycle'` mode cycles `empty → X → pig → empty`).
  - Right click (`contextmenu` prevented) on cell → `sim.toggleMark(r, c)` (instant draft X!).
  - Left-drag across **2+ cells** (in ANY mode!) → **ONLY marks/unmarks manual X (`beginDragStroke` + `applyDragCell`), NEVER accidentally places a pig!** Determine add vs erase from the first dragged cell (if empty → paint X; if already manual X → erase X).
  - Mouse move over board → live hover preview (`previewPlacement(r, c)`).
  - Keyboard shortcuts: `Z` / `Ctrl+Z` = Undo, `R` = Restart, `H` = Hint, `M` = Mute toggle, `X` / `Tab` = Toggle Pig/Mark mode, `Escape` = Close modal.
- **Mobile Touch (390×844 single-hand)**:
  - `touch-action: none; user-select: none;` on html/body/canvas.
  - Distinguish cleanly between:
    - **Single Tap** (pointer moves `< 12px` and stays on the same cell): executes `tapCell(r, c)`.
    - **Continuous Drag** (pointer enters a 2nd distinct cell or moves `>= 14px` across cells): switches seamlessly into **Drag-Mark mode** (`beginDragStroke` + `applyDragCell`), painting/erasing manual `×` across all touched cells and **NEVER** placing a pig on pointerup!
    - **Press-Hold** (`>= 200ms` stationary on same empty cell): displays live Harvest Preview pill shifted slightly ABOVE finger (`-cellSize * 0.95`) so the user's thumb NEVER covers the preview numbers! Releasing after short press still places normally unless moved to another cell or cancelled.
- **Strict Background Compliance**:
  - Listen to `visibilitychange`, `blur`, `focus`, `pagehide`:
    - When `document.hidden || blurred`: call `audio.setAutoMuted(true)` AND `haptics.setBackgrounded(true)`!
    - When focused & visible: call `audio.setAutoMuted(false)` AND `haptics.setBackgrounded(false)`.
- **Safe `localStorage`**:
  - Wrap EVERY `localStorage.getItem`/`setItem` in `try { ... } catch {}` with in-memory fallback! Save per-level best score & best stars (`pinwheel_harvest_progress_v1`) + daily streak (`pinwheel_harvest_daily_v1`) + autoX/haptics/mute prefs.

## 4. Telemetry & Full `window.__GAME_DEBUG__` Bridge (`src/debug/debugBridge.ts`)
Expose ALL required methods cleanly:
- `version: '1.0.0'`
- `getState()` -> full `CoreState` + `modal` (`'none' | 'levels' | 'win'`) + `dailyStreak` + `savedStars`
- `getInteractiveTargets()`:
  - When a modal is open (`win` or `levels`), return the modal button targets first (`next`, `replay`, `close`, level tiles, `daily`).
  - When playing, return playable cell targets ordered cleanly (optimal/deducible empty cells FIRST so generic playtest scripts like `qa/run_playtest.mjs` make meaningful progress!) followed by HUD control buttons (`undo`, `mode`, `autox`, `hint`, `restart`, `audio`, `haptics`, `levels`).
- `loadLevel(level: number)` (closes any modal, loads level 1..20)
- `loadDaily(dateStr?: string)` (closes any modal, loads daily puzzle)
- `resetLevel()`
- `placePig(r: number, c: number)` (executes full game action including audio, haptics, animations, telemetry!)
- `removePig(r: number, c: number)`
- `toggleMark(r: number, c: number, forceValue?: boolean)`
- `setInputMode(mode: InputMode)`
- `setAutoX(enabled: boolean)`
- `undo()`
- `hint()`
- `previewPlacement(r: number, c: number)`
- `getOptimalOrder()` -> `{ optimalOrder, worstOrder, maxScore, minScore, starThresholds }`
- `getCellCenter(r: number, c: number)` -> `{ x, y, size } | null`
- `getControlRects()` -> map of button/HUD rects `{ x, y, radius, w?, h? }`
- `getAudioLog()` -> `audio.getAudioLog()`
- `getHapticsLog()` -> `haptics.getLog()`
- `getTelemetry()` -> `{ frameCount, p50FrameMs, p95FrameMs, avgFrameMs, firstRewardSec, moves, undoCount, dragStrokes, dragMisclicks, conflictsTriggered, modal }`

## Acceptance Criteria & Reporting
1. Update `index.html` background color to `#EED1A2` (warm tabletop cream, NEVER dark `#0f172a` flash on load!).
2. Run inside `games/006-pinwheel-harvest`:
   - `source ../../scripts/env.sh && npm run build` (0 errors!)
   - `python3 ../../qa/check_bundle.py .` (PASSED, 0 errors, 0 warnings!)
   - `node ../../qa/run_playtest.mjs --dir dist --out qa_report --steps 8` (`allPassed: true`, 0 consoleErrors, 0 pageErrors, 0 failedRequests!)
3. Report back to Sub-Project Lead via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:c1b42f6e-26c2-4ef8-bb7a-2dff1ed3cf31 --type done --subject '[006-pinwheel-harvest] Worker C Renderer, UI & QA Baseline Complete' --body '<build size, check_bundle result, run_playtest summary>' --json`
