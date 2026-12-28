# Delivery Report: `012-dead-track-reload` — Dead-Track Reload

- **Project Slug**: `012-dead-track-reload`
- **Branch**: `game/012-dead-track-reload`
- **Certification Status**: **`PLAYTEST_CERTIFIED`** (Round 3 Independent 4-Persona Playtest: **28/28 cells ≥ 8.5/10**, Min `8.5`, Avg `8.69`, `P0 = 0`, `P1 = 0`, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`)
- **Production Bundle**: `680 KB` (`0.66 MiB`, gzip `190 KB`) — `dist/index.html` (`25.97 kB`) + `dist/assets/index-DjLw050p.js` (`666.62 kB`), 100% offline procedural Three.js + Web Audio, `base: './'`, zero external CDN.

---

## 1. Combinatorial Innovation & Implemented Mechanics

- **Combinatorial Formula**: **`M021`** (3-Lane Forced Forward Runner × Finite WYSIWYG Ammo Dodging × Side-Lane Supply) × **`M020`** (4-Tier Real-Time 3D Weapon Evolution) × **`M015`** (Golden Crystal Pillar 3-Lane Z-Lightning Ricochet + `+2 AMMO` Refund) + **Sunny Terracotta Cartoon Desert Canyon Aesthetic** (zero Poki mint `#83FFE7` pixels scanned across 110 frames).
- **100% WYSIWYG Rear Ammo Rack**: Physical upright golden bullet shells mounted on the cobalt-blue hero buggy's rear rack (`8` or `10` slots), synced 1:1 with the bottom-center golden ammo tray.
- **4-Tier Morphing Roof Turret (`M020`)**:
  - **T1 Pistol**: Single precise bolt.
  - **T2 Twin Shotgun**: Heavy twin blast + adjacent-lane splash.
  - **T3 Ricochet Saw**: Spinning metallic sawblade that bounces to adjacent lanes on hit.
  - **T4 Orbital Laser**: Full-lane piercing cyan-gold energy beam that also shatters striped barricades.
- **Signature Highlight (`M015`)**: Sniping a **Golden Crystal Pillar** triggers an amber-rimmed golden Z-lightning sweep across all 3 lanes, clears zombies/barrels, damages the Stage Boss, and refunds **`+2 AMMO`** (net `+1` ammo profit).
- **Iron Rule #9 — Interactive Onboarding & Visual Rules Gate**:
  - **Lv 1 Interactive 3-Step Onboarding**: Guided slow-mo & spotlight coaching (`1/3` Dodge Barricade & Save Ammo → `2/3` Shoot Crystal for `+2 AMMO` → `3/3` Grab Blue Evo Gate for T2 Shotgun), non-blocking with instant `SKIP`.
  - **Top-Right `?` Visual Rules Modal**: Pure-SVG 4-card illustrated manual (Dodge, Crystal Ricochet, Blue Gate / Gold Weapon Chest & 4-Tier Evolution, Barrels / Green `+4 AMMO` Crate / Boss) with strict simulation & timer freeze (`Δz = 0.0`, `Δt = 0.0`), `REPLAY TUTORIAL`, and seamless `RESUME`.
  - **First-Sight Gold Crate Callout**: Automatic 2.2s non-overlapping micro-hint when approaching the first Golden Weapon Chest.
- **Full Dual-Viewport & Accessibility Compliance**:
  - Desktop `1280×720` (`A/D`, `←/→`, `Space`/`Enter`/Click, `P`/`Esc`, `R`, `H`/`?`) + Mobile Portrait `390×844` (zero-misfire horizontal swipe lane switch + ergonomic thumb `FIRE` & flanking lane chevrons).
  - Strict separated `systemPaused` vs `manualPaused` background lockout on `blur`/`visibilitychange`/`pagehide` with 100% audio auto-mute & haptic suppression.
  - `try/catch` `localStorage` fallback tested under thrown `SecurityError`.

---

## 2. Exact Headless Solver & 10,000-Run Monte Carlo Validation

Verified via `node scripts/solve_levels.mjs` (full machine-readable evidence in [`qa_report/solver_report.json`](qa_report/solver_report.json)):
- **Exact Dual-Path Solvability**: **20/20** Conservative Zero-Collision Clear (matching independent ammo lower bounds) + **20/20** Zero-Hit 3-Star Crystal+Evolution Clear.
- **Frame-Rate Independence**: **280/280** full route replays passed across `20, 30, 60, 90, 120, 144, 165 Hz` (`490/490` locked Boss shots hit with `0` deflections).
- **Endless Mode**: **5/5** consecutive deterministic waves cleared with `0` impossible barricade walls, `0` unsolved states, `0` runtime errors.
- **10,000-Run Monte Carlo Difficulty Curve (500 seeded trials × 20 levels)**:

| Difficulty Tier | Levels | Wins / Runs | Clear Rate |
| :--- | :---: | :---: | :---: |
| `intro` | Lv 1–3 | 1,458 / 1,500 | **97.20%** |
| `standard` | Lv 4–10 | 2,710 / 3,500 | **77.43%** |
| `tactical` | Lv 11–15 | 1,462 / 2,500 | **58.48%** |
| `master` | Lv 16–20 | 1,044 / 2,500 | **41.76%** |

---

## 3. Preflight & Bundle Verification

- `npm run build` (`tsc --noEmit && vite build`): **PASSED** (`0` TypeScript errors, `dist/` = **`680 KB`**, gzip **`190 KB`**).
- `python3 ../../qa/check_bundle.py .`: **`RESULT: PASSED (0 errors, 0 warning(s))`** (verified `base: './'`, zero external CDN, decoupled DOM-free `src/core/`, `deltaTime` clamping, `visibilitychange` auto-mute, and `window.__GAME_DEBUG__` v2.0).

---

## 4. Three-Round Independent Playtest Certification Loop

Strict independent non-developer Codex (`gpt-6.3-astra`, `--surface chat`) playtesting in real Chromium 131 Playwright (ANGLE Vulkan SwiftShader WebGL 2) across `1280×720` and `390×844` (full audit in [`qa_report/INTERNAL_PLAYTEST_REPORT.md`](qa_report/INTERNAL_PLAYTEST_REPORT.md) and [`qa_report/cert_result.json`](qa_report/cert_result.json)):

| Round | Bundle | Cells ≥ 8.5 | Min | Avg | Open P0 / P1 / P2 | Verdict |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| Round 1 | `index-wsBrO08e.js` | 8 / 28 | 7.1 | 8.19 | 0 / 1 / 6 | `REJECTED_FOR_FIXES` (`c2b11d3`) |
| Round 2 | `index-B1j2WObE.js` | 24 / 28 | 8.2 | 8.63 | 0 / 0 / 3 | `REJECTED_FOR_FIXES` (`b409dc9`) |
| **Round 3** | **`index-DjLw050p.js`** | **28 / 28** | **8.5** | **8.69** | **0 / 0 / 1** | **`PLAYTEST_CERTIFIED`** (`fea0094`) |

### Key Verified Highlights (Round 3)
- **All 7 Round 1 Defects Closed (`R1-01` P1 through `R1-07` P2)**:
  - `R1-01 (P1)`: Separated system-pause & manual-pause; 10/10 background lockout tests (`blur`, `hidden`, held `Space`, focus-before-hidden, touch/canvas, debugBridge) proved `0` drift and `0` audio/haptic leaks.
  - `R1-02`: Rules Modal Card 3 cleanly differentiates Blue Evo Gate + Gold Weapon Chest from Card 4's Green `+4 AMMO` Crate; `?` modal freezes `z` and `elapsedTime` with `0.0` drift.
  - `R1-03`: Single clean Boss HP bar on desktop & mobile (Brute mini HP bar preserved), fog-free high-contrast far `T2 SHOTGUN` gate sign readable at 48u, and non-overlapping multi-tier sky callouts.
  - `R1-04`: Per-frame haptic event aggregation & native `navigator.vibrate` guard: `208` native mobile calls across campaign, min spacing `81.2 ms`, **`0` pairs `<= 5 ms`**.
  - `R1-05`: High-frequency lane-switch audio dedupe (`22` rapid switches → `1` sound), full `1–16` pentatonic combo pitch escalation (`196–1568 Hz`), peak gain `0.58 <= 0.85`.
  - `R1-06`: Software-GL `MeshLambertMaterial` + static canyon batching (`5` drawArrays) lifted Lv 15 / Lv 18 / Lv 20 SwiftShader performance from `~9.5 fps` (`p50 100 ms`) to **`37.2–38.7 fps` (`p50 16.7 ms, p95 50.0 ms`)**!
  - `R1-07`: Honest `BOSS AHEAD!` → `SHOOT THE BOSS!` range lock (`32u` Lv 1–3, `38u` Lv 4–20) with `24/24` locked shots hitting cleanly (`0` deflections) and `2.15×` victory sprint delivering **`0.883–0.965 s`** real wall-clock kill-to-win times.
- **Zero Runtime Errors**: 40 browser contexts, 80 local HTTP 200 responses, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`, instant Retry `11.68 ms` (desktop) / `36.84 ms` (mobile), mobile Lv 1–6 `40` swipes / `26` shots / **`0` mis-taps**.

### Representative Certified Screenshots (6 Retained in `qa_report/`)
1. [`qa_report/cert_desktop_title.png`](qa_report/cert_desktop_title.png) — 1280×720 Title Showcase (sunny canyon, cobalt buggy with physical golden rear shells, 3-lane preview).
2. [`qa_report/cert_desktop_action.png`](qa_report/cert_desktop_action.png) — 1280×720 Lv 1 Crystal Ricochet Z-Lightning, Fuel Barrel Chain & Crisp Far `T2 SHOTGUN` Gate.
3. [`qa_report/cert_desktop_rules_modal.png`](qa_report/cert_desktop_rules_modal.png) — 1280×720 `?` 4-Card Pure-SVG Visual Rules Modal.
4. [`qa_report/cert_mobile_gameplay.png`](qa_report/cert_mobile_gameplay.png) — 390×844 Lv 18 Mobile Portrait Combat (separated sky callouts, 10/10 WYSIWYG ammo tray, ergonomic thumb `FIRE`).
5. [`qa_report/cert_mobile_rules_or_onboarding.png`](qa_report/cert_mobile_rules_or_onboarding.png) — 390×844 Mobile Portrait 4-Card Rules Modal & Replay Tutorial.
6. [`qa_report/cert_boss_victory.png`](qa_report/cert_boss_victory.png) — 1280×720 Lv 12 T4 Orbital Laser vs Stage Boss (clean single HUD Boss HP bar).

---

## 5. Known Minor Follow-Ups (Non-Blocking)

- **`R3-01` (P2, non-blocking)**: On a brand-new cold browser tab, the first frame after clicking `PLAY` (`z < 1`, prior to first obstacle) exhibits a one-time ~620–756 ms shader/material warmup pause under SwiftShader software WebGL (zero gameplay collision or tutorial impact; subsequent frames run at 37–43 fps). Pre-compiling shaders (`renderer.compile(scene, camera)`) during title idle is a straightforward v1.1 micro-optimization.
- **Physical Device Verification**: Audio loudness and mobile actuator feel were verified via Web Audio & native `navigator.vibrate` telemetry in headless Chromium; final physical-device smoke test is recommended before portal submission.
