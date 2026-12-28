# Independent Playtest Certifier Spec: Pinwheel Harvest (`006-pinwheel-harvest`)

## Role & Strict Independence Rules
- You are the **Independent Playtest Certifier (非研发独立内测认证官)** executing `docs/INTERNAL_PLAYTEST_PROTOCOL.md` for `games/006-pinwheel-harvest`.
- **STRICT READ-ONLY ON GAME CODE**: DO NOT modify any file in `src/`, `index.html`, `package.json`, `vite.config.ts`, or `scripts/`. You ONLY audit the compiled `games/006-pinwheel-harvest/dist/` bundle by serving it on a local HTTP server and driving it via real headless Chromium (Playwright), and write your audit reports into `games/006-pinwheel-harvest/qa_report/`.
- **STRICT FILE BOUNDARY**: Only write files inside `games/006-pinwheel-harvest/qa_report/` (use `/tmp` for any temporary scripts/bulk screenshots and clean up temporary PNGs — keep ONLY **4 representative PNGs** inside `games/006-pinwheel-harvest/qa_report/` plus `INTERNAL_PLAYTEST_REPORT.md`, `playtest_audit.json`, and `playtest_summary.json` so Git stays lean!).
- **VISUAL NORTH STARS**: Read `games/006-pinwheel-harvest/concept_art/key_art.jpg`, `mockup_gameplay.jpg`, `asset_sheet.jpg`, `games/006-pinwheel-harvest/BRIEF.md`, and `docs/INTERNAL_PLAYTEST_PROTOCOL.md` before grading!

## Mandatory Real-Browser Playwright Verification Matrix (`dist/`)
Load `source ../../scripts/env.sh` inside `games/006-pinwheel-harvest` and run real Playwright Chromium tests (with SwiftShader WebGL/Canvas flags as in `qa/run_playtest.mjs`) against `dist/`:

### Persona 1 · 海外零耐心新玩家 (`1280×720` Desktop)
- Cold-load `dist/` directly into Lv 1 (check zero blocking modal, zero text wall, Poki `#83FFE7` contrast & frame-1 appeal).
- Measure `firstRewardSec` from page load to first golden wheat harvest feedback.
- Verify **Level 1 `19` vs `11` Tutorial Epiphany**:
  - Path A→B: click `(0,1)` then `(1,3)` → assert `harvest === 19` after 2 moves!
  - Reset (< 0.5s!) and Path B→A: click `(1,3)` then `(0,1)` → assert `harvest === 11` after 2 moves!
- Blind-play Lv 1, Lv 2, Lv 3 using real mouse clicks & hover previews; inspect screenshots for 3s zero-text clarity, hover preview legibility, star progression, and Victory card visual order tip!

### Persona 2 · 手机单手通勤玩家 (`390×844` Portrait, `hasTouch: true` / pointer)
- Play Lv 1–6 in portrait viewport (`390×844`).
- Check button sizes (`radius >= 24px`), edge margins (no buttons hugging screen edge), thumb reach, and zero overlap with board or HUD.
- Test **press-hold preview** (verify preview pill appears clearly without being buried under the finger).
- Test **continuous single-finger drag-to-mark** across 3+ cells in `pig`, `mark`, and `cycle` modes:
  - Assert **0 accidental pig placements** during drag!
  - Assert 1 Undo reverts the entire drag stroke cleanly!
- Inspect `window.__GAME_DEBUG__.getHapticsLog()` across taps, marks, drag throttle, pig placement, pinwheel `×2` combo, conflict fail, and level win: verify tiered distinct patterns, no numbing spam, and no errors!

### Persona 3 · 音画与爽感老饕 (Desktop `1280×720` + Mobile `390×844`)
- Play Lv 1, Lv 6 (2 pinwheels + `+2` golden cells), Lv 12 (`7×7`), Lv 18–20 (`9×9`), AND **Daily Harvest** (open Level Select modal, click Daily Harvest, verify daily puzzle renders & plays cleanly!).
- Capture & visually inspect real screenshots across:
  - Lv 1 initial & mid-burst (flying grains + crowned pinwheel pig + `×2!`)
  - Lv 6 golden `+2` tiles & 2 pinwheels
  - Lv 20 `9×9` board on BOTH Desktop `1280×720` and Mobile `390×844` (check 9 region colors, picket fences, piglet readability, manual X vs auto X clarity!)
  - Conflict dizzy piglet + coral wavy highlight
  - 2-stage Scarecrow Hint (Stage 1 region/line highlight + badge → Stage 2 target pulse)
  - Victory Medal & Harvest Basket modal + Level Select & Daily modal
- Audit `window.__GAME_DEBUG__.getAudioLog()`:
  - Verify first-gesture unlock, ascending `freqHz` across combo placements, distinct sounds (`pig_place`, `pinwheel_double`, `golden_grain`, `mark`, `conflict`, `undo`, `hint`, `star`, `win`), peak `gain <= 0.85`, zero clipping!

### Persona 4 · 刁钻 QA 破坏者 (Adversarial Stress & Edge Cases)
- **Zero-Exploit Checks**:
  1. Spam manual X marks 20 times on empty cells → assert `harvest` delta `=== 0` and `ruledOut.length` delta `=== 0`!
  2. Place pig → `undo()` → assert `harvest`, `combo`, `ruledOut`, `autoMarks` roll back to exact pre-move values!
  3. Place pig → click pig to remove → place pig again → assert identical `harvest` (zero farming!).
  4. Place conflicting pig → assert `harvest` unchanged, `ruledOut` unchanged, `conflicts.length > 0`; remove conflicting pig → assert clean recovery!
- **Background & Audio/Haptics Compliance**:
  - Dispatch `visibilitychange` (hidden) and `blur` → trigger interactions/checks → assert audio is muted (`muted === true`) and **0 new haptic events** fire while backgrounded; restore focus/visible → assert clean recovery!
- **Restricted `localStorage` Resilience**:
  - Override `Storage.prototype.getItem` / `setItem` to throw `SecurityError` via `page.addInitScript`, load page, complete Lv 1, verify 0 `console.error`, 0 `pageerror`!
- **Spam, Out-of-Bounds Drag, Fast Reset & Performance**:
  - Rapid spam clicks, drag starting inside board and ending outside viewport, rapid undo/redo/restart (< 500ms reset time).
  - Verify `getTelemetry()` frame time (`p50FrameMs`, `p95FrameMs`) on both Lv 1 and Lv 20 (`9×9`).
  - Verify **0 `console.error`**, **0 `pageerror`**, **0 HTTP >= 400** across ALL tests!

## 28-Item Uninflated Scorecard & Certification Gate
Grade EVERY persona across all 7 dimensions (`1.0–10.0`, strict honest scoring — NEVER inflate!):
1. Visual & Market Fit (vs Poki `#83FFE7` & concept art north stars)
2. 3s Clarity (zero-text onboarding, hover/hold preview, 19 vs 11 epiphany)
3. Tactile Controls (tap/drag/right-click/keyboard, 0 misclicks, mobile thumb ergonomics)
4. Juice & Animations (grain arcs, pinwheel windburst, dizzy conflict, star bar, frame stability)
5. Audio Design & Telemetry (cozy palette, ascending combo pitch, gain <= 0.85, auto-mute)
6. Haptics Design & Telemetry (tiered patterns, drag throttle, background silence)
7. Fun & Replay Hook (Balatro order-of-operations tension, 20-level ramp, Daily Harvest, instant replay)

### Hard Certification Verdict
- **`PLAYTEST_CERTIFIED`** ONLY IF:
  - All 28/28 individual scores are **`>= 8.5 / 10`**
  - `P0 = 0` AND `P1 = 0`
  - Every mandatory functional, anti-exploit, telemetry, and background-compliance test passed!
- **`NEEDS_FIX`** otherwise — with exact reproducible defect list (`P0`/`P1`/`P2`) and file/behavior clues for dev workers to fix in Round 2!

## Required Outputs
1. `games/006-pinwheel-harvest/qa_report/INTERNAL_PLAYTEST_REPORT.md` (comprehensive Round report with 28-score table, defect list, functional/exploit/telemetry evidence, and explicit **`VERDICT: PLAYTEST_CERTIFIED`** or **`VERDICT: NEEDS_FIX`**).
2. `games/006-pinwheel-harvest/qa_report/playtest_audit.json` (machine-readable summary of all checks, telemetry, audio/haptics stats, and 28 scores).
3. Keep ONLY **4 representative PNGs** in `games/006-pinwheel-harvest/qa_report/`:
   - `rep_desktop_gameplay.png`
   - `rep_mobile_gameplay.png`
   - `rep_desktop_win.png`
   - `rep_mobile_9x9.png`
   (Remove any extra bulk PNGs from `qa_report/` before finishing, leaving `playtest_summary.json`, `playtest_audit.json`, `INTERNAL_PLAYTEST_REPORT.md`, and those 4 representative PNGs!)
4. Notify Sub-Project Lead via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:c1b42f6e-26c2-4ef8-bb7a-2dff1ed3cf31 --type done --subject '[006-pinwheel-harvest] Independent Playtest Round 1 Verdict' --body '<VERDICT, min/avg scores across 28 items, P0/P1/P2 counts, and summary>' --json`
