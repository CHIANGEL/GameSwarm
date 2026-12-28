# Rule #9 Feature Spec: Interactive Lv1 Onboarding + Permanent `?` Illustrated How-to-Play Modal

## Context (Mandatory HQ Global Rule #9)
Before `006-pinwheel-harvest` can enter Round 2 Independent Playtest Certification (`PLAYTEST_CERTIFIED`), it MUST include BOTH mandatory modules (missing either = automatic `P1` rejection):
1. **Step-by-Step Interactive First-Time Onboarding on Lv 1** (plus a brief non-blocking Lv 6 golden-tile intro banner), teaching zero-prior-knowledge players the entire loop (**1 pig per Row/Col/Field + No 8-neighbor touching**, **Tap Pig / Drag to Mark ×**, and **Normal fields FIRST → Pinwheel ×2 LAST for 24 ★★★ vs early 11/19**), with a one-click **`SKIP`** button and zero blocking lock-ins.
2. **Permanent `?` Button in Top HUD → Illustrated How-to-Play Rules Modal**, pausing the level timer when open, showing **3 crisp pure-vector illustrated cards** (Placement & No-Touching Rule, Pinwheel ×2 Order Bonus `24 vs 11`, Controls Legend), a **`TUTORIAL`** replay button (restarts Lv 1 interactive onboarding), and a **`PLAY`** / **`×`** close button that seamlessly resumes the exact paused game!

## Strict Boundaries & Constraints
- ONLY edit files inside `games/006-pinwheel-harvest/` (`src/render/sprites.ts`, `src/render/canvasRenderer.ts`, `src/main.ts`, `src/debug/debugBridge.ts`, `src/core/types.ts`, `src/core/simulation.ts` if needed for pause/onboarding state).
- **ALL rendered text MUST use `drawOutlinedText` pure-vector glyphs** (remember headless Linux Chromium has zero-width fallback system fonts!). Verify that EVERY character used (`?`, `×`, `→`, `·`, `/`, `+`, `-`, `!`, etc.) renders crisply in `drawOutlinedText` (add `?` or any missing glyph to `sprites.ts` vector font map if not already present!).
- **Zero regressions** on `PH-01`..`PH-05`, `solve_levels.mjs`, `check_bundle.py`, and `run_playtest.mjs`!
- Keep `dist/` lean (`< 120 KB`) and SwiftShader frame times smooth (`p50 <= 16.7ms`).

---

## Detailed Requirements

### 1. Vector Glyph & `?` Icon (`src/render/sprites.ts`)
- Verify `drawOutlinedText` supports `'?'`, `'·'`, `'/'`, `'→'` (or `'->'`), `'+'`, `'-'`, `'!'`, `'×'`, `'='`, `'('`, `')'`, `','`, `'.'`, `':'`, `0-9`, `A-Z`. Add crisp pure-vector strokes for `'?'` (and any other needed symbol) in `sprites.ts` so zero glyphs ever appear blank!
- Add `'help'` to `ButtonIconKind` in `drawWoodCircleButton`, drawing a bold, warm `#4A2C1D` storybook `?` icon centered inside the circular wooden button.

### 2. Step-by-Step Interactive Lv 1 Onboarding (`src/render/canvasRenderer.ts` + `src/main.ts`)
- **State**:
  - Track `onboardingActive: boolean` (starts `true` on initial cold load of Level 1 unless `pinwheel_harvest_onboarded_v1 === '1'` in safe `localStorage`), `onboardingSkipped: boolean`, and `lv6TipDismissed: boolean`.
  - Provide `skipOnboarding()` (sets `onboardingActive = false`, `onboardingSkipped = true`, saves `'1'` safely to `localStorage`) and `replayTutorial()` (loads Lv 1 fresh, sets `onboardingActive = true`, `onboardingSkipped = false`, closes any modal!).
  - When Lv 1 is won while `onboardingActive`, mark onboarding complete (`onboardingActive = false`, save `'1'` safely to `localStorage`).
- **Non-Blocking Coach Banner + Spotlight + Hand Animation**:
  - While `onboardingActive && !state.isDaily && state.level === 1 && state.status === 'playing' && modal === 'none'`:
    - Determine current interactive step (`1..4`) cleanly from `state.placementOrder`:
      - **Step 1** (`pigs === 0`, spotlight `(0,1)`):
        - Banner text (`<= 8 words`): **`1/4  1 PER FIELD, ROW, COL - TAP +8`**
      - **Step 2** (`1` pig at `(0,1)`, spotlight `(3,2)`):
        - Banner text: **`2/4  NO TOUCHING! BUILD +4 BEFORE ×2`**
        - Also subtly pulse the auto-X cells or `(1,3)` pinwheel rim so the player notices why we build harvest before spinning!
      - **Step 3** (`2` pigs at `(0,1)` & `(3,2)`, spotlight `(1,3)` Pinwheel):
        - Banner text: **`3/4  NOW SPIN ×2 TO DOUBLE TO 24!`**
      - **Step 4** (`3` pigs at `(0,1)`, `(3,2)`, `(1,3)`, spotlight `(2,0)`):
        - Banner text: **`4/4  DRAG TO MARK × - TAP LAST PIG!`**
      - **Off-script gentle fallback** (if player manually deviates, e.g. puts `B` early `A→B = 19`):
        - Banner text: **`TIP: SAVE ×2 FOR LATER TO HIT 24!`** (and automatically closes once Lv 1 finishes or player clicks `SKIP`!).
    - **Layout (ZERO overlap with board, HUD, or bottom buttons!)**:
      - On **Desktop `1280×720`**: place the sleek wooden Coach Banner cleanly tucked between the top Harvest Bar and the board (or neatly anchored on the left/bottom margin — verify board shrinks by ~18px if needed so banner NEVER covers row 0 or the Harvest Bar!) with a clear **`SKIP`** pill button (`hit height >= 34px`, generous tap target) on the right side of the banner!
      - On **Mobile `390×844`**: place the sleek wooden Coach Banner cleanly in the generous space between the `0/4` piglet pill and the board top (or shrink board slightly so there is >= 10px margin above & below the banner!) with a crisp **`SKIP`** pill button on the right!
    - **Non-blocking**: Clicking ANY board cell or control button works normally at all times (never traps the player!). Clicking **`SKIP`** dismisses the banner immediately (and plays soft `playTap()` + `haptics.trigger('tap')`).
- **Lv 6 New Mechanic Intro Callout**:
  - When entering Level 6 (`!isDaily && level === 6 && moves === 0 && !lv6TipDismissed`), show a compact non-blocking wooden pill **`GOLD +2 TILES + 2 PINWHEELS!`** with a tiny dismiss tap (auto-hides on move 1!).

### 3. Permanent `?` Button on Top HUD + Illustrated Rules Modal (`modal === 'rules'`)
- **Top HUD Layout (`1280×720` AND `390×844`)**:
  - Add the circular wooden **`?` (`help`)** button permanently to the Top HUD right button cluster: `[ ? ] [ Audio ] [ Haptics ] [ Restart ]`.
  - **CRITICAL HITBOX CHECK**:
    - On `390×844`: `levels` plaque MUST STILL have `height >= 48px` (`halfH >= 24px`, preserving `PH-03`!), and ALL 4 circular buttons (`help`, `audio`, `haptics`, `restart`) MUST have `radius >= 24px` (`diameter >= 48px`) with clean gaps and `>= 8px` right margin!
    - Exact math check for `390px` width:
      - `levels` plaque: `x = 10`, `w = 104`, `h = 50` (ends at `x = 114`).
      - 4 buttons of `r = 24` (`d = 48`), gap `8px`: total width = `4*48 + 3*8 = 216px` (`x = 164..380`, right margin `10px`, gap from `levels` plaque = `50px`!! Zero crowding, every single button >= `48px`!).
- **Pause Behavior**:
  - While `modal === 'rules'` (or `modal === 'levels'`), **PAUSE `sim.tick(dt)`** so `state.elapsedSec` stays frozen until the player closes the modal!
- **Illustrated How-to-Play Modal (`modal === 'rules'`)**:
  - Warm storybook wooden plaque overlay with dimmed backdrop (`rgba(44, 24, 12, 0.56)`), title **`HOW TO PLAY`**, and top-right circular **`×` Close** button (`r >= 24px`).
  - Contains **3 crisp pure-vector illustrated cards** (3-column row on Desktop `1280×720`; clean 3-row vertical stack on Mobile `390×844`, all fitted comfortably inside viewport with generous padding and zero overflow!):
    1. **Card 1: `1 PIG RULES`**
       - Mini hand-drawn `3×3` colorful farm board with 1 straw-hat piglet, auto-X pegs across its row/col/region, and a crisp coral `×` border highlighting the 8-neighbor ring.
       - Caption: `1 PER ROW, COL, FIELD` / `NO TOUCHING (8-WAY)`
    2. **Card 2: `×2 ORDER`**
       - Mini visual harvest comparison:
         - Top row (gold highlight pill): `[mini pig] + [mini pig] → [mini pinwheel ×2] = 24 ★★★`
         - Bottom row (muted pill): `[mini pinwheel ×2] → [mini pig] = 11 ★`
       - Caption: `FILL WHEAT FIRST, DOUBLE LAST`
    3. **Card 3: `CONTROLS`**
       - Crisp icon legend rows using mini sprites:
         - `[pig icon]` `TAP CELL = PLACE PIG`
         - `[X icon]` `DRAG / RIGHT-CLICK = MARK ×`
         - `[undo/hint icons]` `UNDO, REDO & 2-STEP HINT`
  - **Bottom Modal Buttons** (both `height >= 48px`, `halfH >= 24px`, zero overlap):
    - **`TUTORIAL`** (warm cream wooden button): closes modal, runs `replayTutorial()` (resets to Lv 1 with Interactive Onboarding active at Step 1!).
    - **`PLAY`** (bright meadow-green wooden button): closes modal and resumes the exact paused game seamlessly!
  - Keyboard: pressing `?` (or `Shift+/`) opens/toggles `rules` modal; `Escape` closes it.

### 4. Debug Bridge & Targets (`src/debug/debugBridge.ts` & `src/main.ts`)
- Include `onboarding: { active: boolean; step: number; totalSteps: number; skipped: boolean; text: string }` in `getState()`.
- Expose on `window.__GAME_DEBUG__`:
  - `openRules(): void`
  - `closeRules(): void`
  - `skipOnboarding(): void`
  - `replayTutorial(): void`
- Expose exact hit rects in `getControlRects()` for `help` (permanent `?`), `skip_onboarding` (when banner visible), `rules_close`, `rules_tutorial`, `rules_play` (when `modal === 'rules'`).
- When `modal === 'rules'`, `getInteractiveTargets()` returns `rules_play`, `rules_tutorial`, `rules_close`.

## Verification & Reporting
1. Run inside `games/006-pinwheel-harvest`:
   - `source ../../scripts/env.sh && npm run typecheck && node scripts/solve_levels.mjs && npm run build && python3 ../../qa/check_bundle.py .`
   - `node ../../qa/run_playtest.mjs --dir dist --out /tmp/ph_rule9_smoke --steps 8` (verify `allPassed: true`, 0 errors!)
2. Visually inspect Playwright screenshots of:
   - Lv 1 Interactive Onboarding Steps 1–4 on BOTH `1280×720` and `390×844` (zero overlap, crisp `?` button, crisp `SKIP` button!)
   - `?` How-to-Play Illustrated Rules Modal on BOTH `1280×720` and `390×844` (verify pause freezes `elapsedSec`, `PLAY` resumes seamlessly, `TUTORIAL` replays Lv 1 onboarding from Step 1, zero text overlap or clipping!)
   - Clean up `/tmp/ph_rule9_smoke` and any temp screenshots; do NOT pollute `qa_report/`.
3. Commit cleanly on the current branch (`[game/006-pinwheel-harvest] add Rule #9 interactive Lv1 onboarding and permanent ? illustrated rules modal`) and report back to Sub-Project Lead (`orca_session_id:c1b42f6e-26c2-4ef8-bb7a-2dff1ed3cf31`).
