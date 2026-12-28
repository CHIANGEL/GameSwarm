# Delivery Report: `006-pinwheel-harvest` — Pinwheel Harvest (风车麦收队)

- **Branch**: `game/006-pinwheel-harvest`
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **Certification Verdict**: **`PLAYTEST_CERTIFIED`** (Round 3 Independent 4-Persona Real-Browser Audit · **28/28 ≥ 8.5/10**, Min `8.5`, Mean `8.69`, `P0 = 0`, `P1 = 0`, `P2 = 1`)
- **Codex Execution Team** (100% non-terminal `--surface chat`, `gpt-6.3-astra`, normal tier):
  - **Worker A (`ultra`)**: Pure TS decoupled `src/core/` (M012 + M010 engine, 20 verified levels, 9-base / 72-transform Daily Harvest, exact Bitmask DP + human zero-guess solver & `scripts/solve_levels.mjs`) (`6cd52c8`)
  - **Worker B (`max`)**: Concept-art-faithful pure-vector Storybook Canvas Sprite Library (`sprites.ts` with pure-vector fontless typography, 9 farm palettes, 4 piglet states, picket fences, pinwheels, baskets & medals), cozy Web Audio Marimba/Wind-Chime Synth (`synth.ts`), and tiered Haptics Controller (`haptics.ts`) (`8c118ae`)
  - **Worker C (`max`)**: Responsive 1280×720 / 390×844 Canvas Renderer, zero-misclick tap/drag/right-click/keyboard input, offscreen static caching, Juice particle/grain arcs & `window.__GAME_DEBUG__` Bridge (`2cac9f9`)
  - **Round 2 & Rule #9 & Round 3 Dev Workers (`max`)**: Resolved Round 1 `PH-01`..`PH-05` (`a678fb5`), implemented Global Rule #9 Interactive Lv 1 Onboarding + Permanent `?` 3-Card Illustrated Rules Modal (`cd0c5c5`), and resolved Round 2 `PH-01`/`PH-02`/`PH-06`/`PH-07` (`0789c29`)
  - **Independent Non-Developer Playtest Certifiers (`ultra`, read-only on code)**: Round 1 (`89e333f`, `NEEDS_FIX`) → Round 2 (`dd46e20`, `NEEDS_FIX`) → Round 3 (`f103f6f`, **`PLAYTEST_CERTIFIED`**)

---

## 1. Core Gameplay & Combinatorial Innovation Summary
- **Formula**: **`M012` (Find-the-Pig / Queens / Star Battle region quota & 8-neighbor exclusion)** + **`M010` (Balatro-style Order-of-Operations Harvest & Pinwheel `×2` doubling)** + **`S012` (Western Sunlit Storybook Wheatfield & Sleepy Piglets)**
- **Differentiation vs Clones**:
  - **Poki White-Space First**: Warm honey-cream wooden tabletop (`#F4D7A8`) + warm cocoa `#4A2C1D` outlines + vibrant 9-plot farm tiles pop cleanly against Poki's `#83FFE7` mint backdrop.
  - **Order-of-Operations Harvest Bonus**: Placing a valid pig excludes its row, column, color field, and 8-neighbors (`newlyExcluded`); normal cells yield `+1` grain, Golden Harvest tiles (from Lv 6) yield `+2`. Pinwheel (`×2`) tiles **double the barn first, then add newly excluded grain** (`harvest = harvest * 2 + gain`). Manual draft `×` marks NEVER enter `ruledOut` and NEVER score; Undo & Redo snapshot exact state with zero point-farming exploits.
  - **Global Rule #9 Compliance (Onboarding & Visual Rules)**:
    - **Lv 1 Interactive 4-Step Onboarding**: Non-blocking coach banner, spotlight ring, animated pointer/drag cues, and a `72×50` one-tap `SKIP` button guide zero-prior-knowledge players through `1 per field/row/col`, `no 8-way touching`, `drag to mark ×`, and `A→D→B→C = 24/22 ★★★` (while preserving exact `A→B = 19` vs `B→A = 11` comparison); Lv 6 adds a dismissible `GOLD +2 TILES + 2 PINWHEELS!` intro pill.
    - **Permanent Top-HUD `?` Illustrated Rules Modal**: Always accessible (`r >= 24px` on mobile & desktop), pauses `elapsedSec` while open, renders 3 crisp pure-vector storybook cards (`1 PIG RULES`, `×2 ORDER`, `CONTROLS`), supports `TUTORIAL` replay and seamless `PLAY` / `×` / `Esc` resume.
  - **Zero-Friction Dual-Platform Controls**: Default Pig mode + Mark mode + Classic Cycle (`empty → × → pig → empty`), continuous drag-to-mark with **0 accidental pig placements**, optional Auto-X (default ON, visually distinct wooden stake+daisy vs bold carved cocoa manual `×`), live hover/press-hold harvest preview (`×2 → 24`), 2-stage coherent Scarecrow Hint with board-external badge (`0 / 29,952` cell intersections), and full Undo/Redo (`Ctrl/Meta+Z`, `Ctrl/Meta+Shift+Z`, `Ctrl+Y`).

---

## 2. 20-Level Campaign, Daily Harvest & Exact Solver Report
Verified via `source ../../scripts/env.sh && node scripts/solve_levels.mjs` (pure decoupled `src/core/`, 0 DOM globals):
- **20 / 20 Campaign Levels**: 100% 4-connected regions, 100% unique solution (`solutionCount === 1`), 100% deterministic human zero-guess deducible, exact Bitmask DP (`2^N`) cross-checked against **1,317,888** full order permutations, **10,000** Monte Carlo trials (500/level) with **0% dead ends**.
- **Lv 1 BRIEF Regression**: `A(0,1) → B(1,3)` = **`19`**, `B(1,3) → A(0,1)` = **`11`**, `A→D→B→C` = **`24 / 22 ★★★`**, `min = 12`, `max = 24`, `starThresholds = [0, 18, 22]`.
- **Daily Harvest**: 9 curated daily base boards × 8 dihedral transforms = **72 verified unique zero-guess daily boards** (checked across 7 consecutive dates `2026-12-25`..`2026-12-31`, safe `localStorage` streak persistence).

| Lv | Grid | Rule Tier | Steps | Min | Max | 2★ / 3★ Goals | MC Mean | 2★ % | 3★ % | Dead Ends |
|---:|:----:|----------:|------:|----:|----:|--------------:|--------:|-----:|-----:|----------:|
| 1 | 4×4 | 1 | 4 | 12 | 24 | 18 / 22 | 19.89 | 26.0% | 48.2% | 0% |
| 2 | 4×4 | 1 | 4 | 12 | 24 | 18 / 22 | 19.82 | 21.8% | 51.4% | 0% |
| 3 | 5×5 | 1 | 5 | 20 | 40 | 30 / 36 | 33.24 | 20.0% | 55.6% | 0% |
| 4 | 5×5 | 2 | 6 | 20 | 40 | 30 / 36 | 33.60 | 25.2% | 55.6% | 0% |
| 5 | 6×6 | 1 | 6 | 30 | 60 | 45 / 54 | 49.45 | 15.0% | 50.2% | 0% |
| 6 | 6×6 | 2 | 8 | 45 | 126 | 86 / 114 | 90.36 | 37.2% | 25.0% | 0% |
| 7 | 6×6 | 3 | 9 | 46 | 130 | 88 / 117 | 90.54 | 33.8% | 24.0% | 0% |
| 8 | 7×7 | 2 | 9 | 59 | 180 | 120 / 162 | 130.37 | 40.8% | 25.8% | 0% |
| 9 | 7×7 | 3 | 10 | 60 | 184 | 122 / 166 | 134.54 | 33.2% | 31.0% | 0% |
| 10 | 7×7 | 2 | 9 | 60 | 182 | 121 / 164 | 132.58 | 34.0% | 28.0% | 0% |
| 11 | 7×7 | 3 | 12 | 59 | 184 | 122 / 166 | 132.90 | 40.8% | 25.2% | 0% |
| 12 | 7×7 | 4 | 12 | 61 | 186 | 124 / 168 | 136.11 | 39.0% | 27.0% | 0% |
| 13 | 8×8 | 2 | 11 | 81 | 242 | 162 / 218 | 175.97 | 30.8% | 28.2% | 0% |
| 14 | 8×8 | 3 | 13 | 79 | 246 | 163 / 222 | 178.15 | 33.2% | 28.0% | 0% |
| 15 | 8×8 | 3 | 14 | 79 | 246 | 163 / 222 | 177.20 | 37.0% | 23.2% | 0% |
| 16 | 8×8 | 4 | 16 | 82 | 246 | 164 / 222 | 175.58 | 34.6% | 21.6% | 0% |
| 17 | 8×8 | 4 | 22 | 132 | 482 | 307 / 434 | 305.89 | 39.4% | 11.8% | 0% |
| 18 | 9×9 | 3 | 15 | 98 | 316 | 207 / 285 | 228.46 | 36.4% | 24.8% | 0% |
| 19 | 9×9 | 4 | 19 | 150 | 636 | 393 / 573 | 399.66 | 39.2% | 11.8% | 0% |
| 20 | 9×9 | 4 | 23 | 154 | 640 | 397 / 576 | 408.06 | 37.8% | 14.2% | 0% |

---

## 3. Build, Preflight & Official Playwright QA Summary
- **Production Build (`npm run build`)**: Clean (`tsc --noEmit` + Vite 6), zero warnings.
- **Bundle Footprint (`dist/`)**: **92,473 bytes (~90.3 KB)** across **2 files** (`dist/index.html` + `dist/assets/index-sB0NjtGI.js`) — far below the 350 KB target and 1 MB/5 MB budget, 100% offline, zero external CDNs, `base: './'`.
- **Static & Bundle Preflight (`python3 ../../qa/check_bundle.py .`)**: **`PASSED (0 errors, 0 warnings)`**.
- **Official Smoke Runner (`qa/run_playtest.mjs --dir dist --out qa_report --steps 8`)**: **`allPassed: true`** on both `1280×720` Desktop and `390×844` Mobile Portrait (`consoleErrors: []`, `pageErrors: []`, `failedRequests: []`).

---

## 4. Independent 4-Persona Playtest Certification & VLM Review
Full 3-round audit trail archived in `qa_report/INTERNAL_PLAYTEST_REPORT.md` & `qa_report/playtest_audit.json`:

| Round | Commit | Items ≥ 8.5 | Min | Mean | P0 / P1 / P2 | Verdict |
|---|---|---:|---:|---:|---:|---|
| Round 1 | `89e333f` | 20/28 | 8.0 | 8.54 | 0 / 1 / 4 | `NEEDS_FIX` |
| Round 2 | `dd46e20` | 24/28 | 8.3 | 8.65 | 0 / 0 / 4 | `NEEDS_FIX` |
| **Round 3** | **`f103f6f`** | **28/28** | **8.5** | **8.69** | **0 / 0 / 1** | **`PLAYTEST_CERTIFIED`** |

### Round 3 Certified 4-Persona × 7-Dimension Scorecard
| Persona | Visual | 3s Clarity | Controls | Juice | Audio | Haptics | Replay | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 · Zero-Patience Newcomer | 9.0 | 8.6 | 8.9 | 8.9 | 8.6 | 8.6 | 8.7 | 8.76 |
| P2 · One-Hand Mobile Commuter | 8.7 | 8.6 | 8.7 | 8.8 | 8.7 | 8.7 | 8.7 | 8.70 |
| P3 · Juice & Audio Connoisseur | 8.8 | 8.6 | 8.8 | 8.9 | 8.6 | 8.5 | 8.5 | 8.67 |
| P4 · Adversarial QA Breaker | 8.6 | 8.5 | 8.8 | 8.6 | 8.7 | 8.7 | 8.5 | 8.63 |

- **Key Certified Telemetry**:
  - **Frame Rate (SwiftShader)**: Desktop & Mobile `p50 = 16.7 ms` (60 FPS); `firstRewardSec = 0.84–0.95 s`; reset `< 51 ms`.
  - **Web Audio**: 9-step ascending C-major pentatonic combo (`523.25 Hz → 1567.98 Hz`), max logged gain `0.30 <= 0.85`, AudioWorklet sample probe across `2,537,216` samples peaked at `0.496008` with **0 clipped samples**.
  - **Haptics**: All 7 tiered waveforms verified (`tap`, `mark`, `charge`, `hit`, `combo`, `fail`, `win`), low-priority spam coalesced (`>= 65.4 ms`), high-priority `fail`/`combo`/`win` never dropped.
  - **Background Compliance**: 8 visibility/focus scenarios + real browser tab-switch & 600ms page freeze verified **0 background audio leaks** and **0 background haptic triggers**.
  - **Visual & VLM Representative Evidence** (kept lean at 4 PNGs in `qa_report/`):
    - `qa_report/rep_desktop_onboarding.png` — 1280×720 Lv 1 interactive onboarding (`1/4` banner + `SKIP` + permanent `?` button + sleepy corner piglet)
    - `qa_report/rep_desktop_rules.png` — 1280×720 `?` 3-card pure-vector `HOW TO PLAY` modal (`1 PIG RULES`, `×2 ORDER`, `CONTROLS`)
    - `qa_report/rep_mobile_gameplay.png` — 390×844 Lv 5 midgame 2-stage hint with board-external `1 IN FIELD` badge (zero pig/tile occlusion)
    - `qa_report/rep_mobile_9x9.png` — 390×844 Lv 20 full 9×9 board showing 9 distinct farm palettes, picket fences, 3 pinwheels, golden `+2` tiles, and clear manual vs auto `×` marks

---

## 5. Known Limitations & Next-Iteration Polish Ideas
1. **`PH-08` (Non-Blocking P2 Wording Suggestion)**: In `HOW TO PLAY` Card 2 (`EACH NEW × = +1`), adding a visual callout distinguishing auto-excluded scoring daisy pegs from manual dark-wood draft `×` notes would make scoring vs drafting even clearer before move 1.
2. **Circular `?` Button Edge Precision on Mobile**: At exact horizontal tangent `(±24.00, 0)` on `390×844`, Chromium touch coordinate rounding (`51.599998` vs `51.6`) sits right on the `r = 24` circle perimeter; bumping hit padding by `+2px` (`r_hit = 26`) eliminates the sub-pixel boundary.
3. **Late-Game Pinwheel Strategy Depth (Lv 17–20)**: Adding an optional "early-only" or "decaying golden harvest" tile variant in a future v2 pack could create even richer ordering puzzles where players weigh spinning a pinwheel mid-sequence vs last.
4. **Physical Device Audit**: Audio playback, speaker balance, and physical vibration motor comfort were verified via Chromium Web Audio / AudioWorklet / `navigator.vibrate` telemetry; real iOS/Android hardware testing is recommended prior to Poki/CrazyGames portal submission.
