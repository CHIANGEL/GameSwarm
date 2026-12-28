# Delivery Report: `005-firefly-canals` — Firefly Canals（萤河灯船 · 欧美卡通版）

- **Branch**: `game/005-firefly-canals`
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **Codex Execution Team** (all `--surface chat`, `gpt-6.3-astra`):
  - **Worker A** (`ultra`): Pure TS Eulerian Graph Engine, 6 Wooden Charms, Exact DFS Solver & 20 Verified Nights (`1701bf4`)
  - **Worker B** (`max`): Western Cartoon Vector Sprite Library (`#141B38` thick ink outlines, 4 Otter expressions, 5 bridge types, lit/unlit cottages, 6 charm plaques) & Web Audio Marimba/Wind-Chime Synth (`7b6007d`)
  - **Worker C** (`max`): Pure-Vector Cartoon Alphabet (`vectorText.ts`), 2.5D Canal Renderer, Seamless Drag/Backtrack Undo, Junction Score Previews, Responsive Dual-Viewport HUD & Debug Bridge (`dafbbbc`)

---

## 1. Core Gameplay & Combinatorial Innovation Summary
- **Formula**: **M011 (One-Stroke Eulerian Canal Path)** + **M010 (Balatro-Style Order-of-Operations Brightness Multiplier & Every-3-Nights Charm Deckbuilding)** + **S010 Western Cartoon Canal Village & Otter Captain**.
- **Delivered Features**:
  - **20 Handcrafted Planar Canal Nights** scaling from a 4-edge onboarding diamond (Night 1) to 12-edge grand double-loop lantern towns (Night 20), introducing **Coral Lantern (`+2..+4`)**, **Honey Bakery (`+5..+7`)**, **Berry-Violet Windmill (`×2`)**, **Lighthouse Arch (`×3`)**, **Mist Fog (`-2/-3`)**, and **One-Way Rapid Current** canals (`directed: true`).
  - **Zero-Friction Drag & Seamless Backtrack Undo**: Drag continuously across curved Bezier canals with magnetic node snap; drag backward along the last traversed canal to smoothly retract one segment without lifting a finger; also supports single-tap stepping, start-dock switching before move 1, and keyboard shortcuts (`Z`/`R`/`H`/`M`).
  - **Live Junction Score Previews**: Real-time collision-free floating speech bubbles (`+3 → 5`, `×2 → 4`, etc.) at every fork, computing exact charm-aware next brightness before you commit.
  - **Every-3-Nights Wooden Plaque Charm Picker**: After Nights 3, 6, 9, 12 (up to 4 equipped hanging wooden tags), pick 1 of 3 pure-icon carved wooden medallions (**Golden Oar `1st +2`**, **Echo Bell `4th 2×`**, **Firefly Jar `+N → +1`**, **Rainbow Lantern `★ +2/+3`**, **Twin Windmill `1st ×+1`**, **Clover Compass `++ → +3`**) with zero English reading barrier.
  - **Western Poki/CrazyGames Cartoon Craft**: Thick `#141B38` ink outlines, Twilight Royal Blue canals (`#1D317A` / `#2846A8`), Storybook Meadow 2.5D island with stone quay rim, progressive cottage window lighting & fireworks on win, 4 Otter Captain comedic expressions (`idle`, `speeding`, `dizzy`, `win`), and pure-vector cartoon typography so zero labels ever break on headless/fontless systems.
  - **Web Audio Marimba & Wind-Chime Synth**: Pentatonic ascending marimba on `+N`, crystalline wind-chime chords on `×2`/`×3`, hollow wood thud + mist swoosh on `-N`, downward undo blip, comedic dizzy slide-boing, celebratory win fanfare + firework crackles, and full `visibilitychange`/`blur`/`pagehide` auto-mute compliance.

---

## 2. 20-Night Exact DFS Eulerian Solver & 500x Monte Carlo Report
Verified via `source ../../scripts/env.sh && node scripts/solve_levels.mjs` (zero charms, exact full DFS from both default dock and all docks, **0 truncations**, total runtime **8.57 ms**, slowest night **1.22 ms**):

- **20 / 20 PASS** — Every single Night satisfies:
  1. `Valid Eulerian Paths >= 2`
  2. `Best Score (0 charms) >= Target × 1.15` (minimum margin `1.16×` on Night 9)
  3. `Min Complete Eulerian Score < Target` (wrong order fails on every single Night)
  4. Zero visual canal crossings & verified cottage/tree/badge clearance
  5. 1,450 complete routes across all docks + all 81 charm-selection sequences verified 100% consistent with `GameSimulation`.

| Night | Edges | Directed | Special Bridges | Base | Target | Best (start) | Min (start) | Valid | Pass | Pass % | Margin | Win (500) | Dead End (500) | Status |
| ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| 1 | 4 | 0 | `×2` | 2 | 13 | 18 | 11 | 2 | 1 | 50.0% | 1.38× | 49.4% | 0.0% | PASS |
| 2 | 5 | 0 | `+5 ×2` | 2 | 19 | 28 | 16 | 2 | 1 | 50.0% | 1.47× | 50.6% | 0.0% | PASS |
| 3 | 6 | 0 | `×2 ×2` | 2 | 29 | 44 | 26 | 2 | 1 | 50.0% | 1.52× | 47.8% | 0.0% | PASS |
| 4 | 7 | 0 | `+5 ×2 ×2` | 2 | 40 | 58 | 34 | 8 | 4 | 50.0% | 1.45× | 51.2% | 0.0% | PASS |
| 5 | 7 | 1 | `+5 ×2 +6 ×2` | 2 | 57 | 70 | 48 | 4 | 2 | 50.0% | 1.23× | 49.6% | 0.0% | PASS |
| 6 | 8 | 1 | `+6 ×2 +5 ×2` | 2 | 69 | 94 | 34 | 12 | 6 | 50.0% | 1.36× | 27.6% | 36.6% | PASS |
| 7 | 8 | 1 | `+7 ×2 +6 ×2` | 3 | 73 | 90 | 62 | 4 | 2 | 50.0% | 1.23× | 55.0% | 0.0% | PASS |
| 8 | 9 | 1 | `+6 ×2 +5 ×2` | 3 | 79 | 102 | 48 | 32 | 15 | 46.9% | 1.29× | 22.8% | 45.8% | PASS |
| 9 | 9 | 1 | `+5 ×2 +6 ×2 +5` | 3 | 83 | 96 | 75 | 8 | 4 | 50.0% | 1.16× | 40.8% | 36.0% | PASS |
| 10 | 9 | 2 | `+5 ×2 +6 +5 ×2 +6` | 3 | 87 | 112 | 70 | 8 | 3 | 37.5% | 1.29× | 43.0% | 16.8% | PASS |
| 11 | 9 | 1 | `×2 +6 +5 ×3` | 3 | 94 | 130 | 83 | 4 | 2 | 50.0% | 1.38× | 71.0% | 0.0% | PASS |
| 12 | 9 | 1 | `+6 -2 +5 ×2 +7 ×3` | 3 | 104 | 153 | 43 | 32 | 11 | 34.4% | 1.47× | 21.0% | 42.0% | PASS |
| 13 | 10 | 1 | `+6 ×2 +5 ×3 +7 -3` | 3 | 113 | 166 | 66 | 8 | 3 | 37.5% | 1.47× | 20.0% | 33.4% | PASS |
| 14 | 10 | 2 | `+7 ×2 +6 -2 +5 ×3` | 3 | 117 | 174 | 67 | 8 | 4 | 50.0% | 1.49× | 40.4% | 17.8% | PASS |
| 15 | 11 | 1 | `-3 +7 ×2 +6 ×3 +5 -2 +6` | 3 | 127 | 171 | 90 | 24 | 12 | 50.0% | 1.35× | 33.0% | 38.4% | PASS |
| 16 | 11 | 1 | `×3 -3 +6 ×2 +5 -2 +7 +6` | 3 | 133 | 168 | 56 | 8 | 2 | 25.0% | 1.26× | 15.6% | 45.2% | PASS |
| 17 | 10 | 1 | `+6 ×2 -2 ×2 +5 -3 +7 ×3` | 3 | 150 | 194 | 93 | 4 | 2 | 50.0% | 1.29× | 32.4% | 0.0% | PASS |
| 18 | 11 | 2 | `+5 ×2 -2 ×2 +7 +6 -3 ×3` | 3 | 165 | 258 | 60 | 32 | 13 | 40.6% | 1.56× | 34.4% | 11.0% | PASS |
| 19 | 12 | 2 | `×2 -3 +6 +7 -2 ×3 ×2 +5` | 3 | 204 | 254 | 93 | 48 | 14 | 29.2% | 1.25× | 21.4% | 45.8% | PASS |
| 20 | 12 | 2 | `+7 ×2 -3 ×2 +5 +6 -2 ×3 +5` | 3 | 235 | 291 | 131 | 48 | 19 | 39.6% | 1.24× | 28.0% | 42.4% | PASS |

---

## 3. Build, Bundle Preflight & Playwright QA Results
- **Production Build (`npm run build`)**: Clean (`tsc --noEmit` + Vite 6.4.6 in `462 ms`).
- **Bundle Footprint (`dist/`)**: **83,077 bytes (88 KB on disk)** across **2 files** (`dist/index.html` 0.86 KB + `dist/assets/index-Dl7UPfmN.js` 82.15 KB / gzip 33.68 KB) — **< 0.09 MB** (far below the 1.2 MB target and 5 MB HQ budget!).
- **Static & Bundle Preflight (`python3 ../../qa/check_bundle.py .`)**: **PASSED (0 errors, 0 warnings)** — `base: './'`, zero external CDNs, zero DOM/browser globals in `src/core/`, `deltaTime` clamped (`<= 0.05s`), `visibilitychange`/`blur` auto-mute, `window.__GAME_DEBUG__` exposed.
- **Official Headless Playwright Playtest (`qa/run_playtest.mjs --steps 8`)**:
  - `allPassed: true`
  - **Desktop (`1280×720`)**: `hasDebugBridge: true`, `consoleErrors: []`, `pageErrors: []`, `failedRequests: []`, 8 real clicks executed (`lastEvent.seq: 0 → 6`).
  - **Mobile (`390×844`)**: `hasDebugBridge: true`, `consoleErrors: []`, `pageErrors: []`, `failedRequests: []`, 8 real clicks executed (`lastEvent.seq: 0 → 6`).
- **Extended Campaign & Interaction Verification (Chromium)**:
  - Continuous pointer-drag cleared all 20/20 Nights on both Desktop and Mobile.
  - Full 20-Night click campaign (177 crossings + 4 charm picks + Night 20 Replay reset) passed on both viewports.
  - Multi-segment drag-back undo, touch cancellation, both loss states (`score_short` & `dead_end`), blocked `localStorage` resilience, and auto-mute focus/visibility events all passed.
  - Zero overlap across 534 junction preview bubble placements per viewport; SwiftShader Night 20 frame times optimized to `17–33 ms`.

---

## 4. Tier 3 VLM Visual Inspection Verdict
Reviewed 14 high-resolution Desktop (`1280×720`) and Mobile (`390×844`) screenshots directly (`games/005-firefly-canals/qa_report/`):
- **Key Screenshots**:
  - Initial & Onboarding: `qa_report/desktop_00_initial.png`, `qa_report/mobile_00_initial.png`
  - Active Speeding Drag + Highlighted Junction Preview: `qa_report/desktop_dragging.png`
  - Win Celebration + Lit Village + Fireworks: `qa_report/desktop_win.png`, `qa_report/mobile_win.png`
  - Dizzy Fail State (`11 / 13` + Undo/Retry): `qa_report/desktop_lose.png`, `qa_report/mobile_lose.png`
  - Every-3-Nights Wooden Charm Medallion Picker: `qa_report/desktop_charm.png`, `qa_report/mobile_charm.png`
  - Mid/Late Complexity & 4 Equipped Wooden Hang Tags (`4060 / 204` + All 5 Bridge Types + One-Way Rapids): `qa_report/desktop_night6.png`, `qa_report/mobile_night6.png`, `qa_report/desktop_other18.png`, `qa_report/desktop_campaign19.png`, `qa_report/mobile_campaign19.png`, `qa_report/desktop_final.png`, `qa_report/mobile_final.png`
- **Verdict**: **PASS (10/10)** — Crisp `#141B38` Western cartoon outlines, exact concept-art palette fidelity, clear 4-pose Otter expressions, clean responsive HUD & charm rack with zero clipping or text overlap on both 16:9 desktop and 9:16 mobile.

---

## 5. Known Limitations & Next-Round Ideas
- Sound effects require first pointer/key gesture to unlock Web Audio (standard browser autoplay compliance).
- Future v2 ideas: Endless Daily Lantern Festival mode after Night 20, level-select river map for chasing 3-star replays on earlier Nights, and CrazyGames/Poki rewarded-ad hook for charm rerolls.
