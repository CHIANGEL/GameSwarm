# Delivery Report — `013-voxel-gate-blitz` v3.0 ("Voxel Gate Blitz / 汽水突击：体素翻门")

- **Branch**: `game/013-voxel-gate-blitz`
- **Version**: **v3.0** (Studio-Wide 1-Finger Controls + Rich Flashing Spotlight Onboarding + 16-Voice Layered Impact Juice)
- **Verdict**: **`PLAYTEST_CERTIFIED`** (**28/28 cells >= 8.5**, min **8.5**, mean **8.7571**, **P0 = 0, P1 = 0, P2 = 3**)
- **Certified Bundle**: `assets/index-BMKWvQWf.js` (`SHA-256: 5895a842be4191992621ec19e8925f7351cca711b85865b480cc76d9d5a81601`)
- **Date**: 2026-12-29
- **Detailed Independent Audit**: [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/internal_playtest_v3.json](qa_report/internal_playtest_v3.json)

---

## 1. v3.0 Studio-Wide Overhaul Highlights (Global Iron Rule #11)

### Pillar 1 — Ultra-Simple 1-Finger Core Controls
- **0 extra combat action buttons** (`combatActionButtons: 0`, `autoFireEnabled: true`): full-screen single-finger relative dragging works across any non-button play area (canvas, rail, HUD backdrop, guide area) with continuous automatic bullet stream; optional mouse click-aim and `Arrow/A/D` keys preserved on desktop.
- **32/32 gesture checkpoints** (`dragStarts/Moves/Cancels/edgeClamps/directionReversals` + resets), **12/12** ready-event desktop first-steering traces (`Display::FrameDisplayed <= 54.294 ms`, `< 100 ms`), **6/6** fresh L3/L4 retries `<= 95.4 ms` (`< 300 ms`), **25/25** rapid phone Pause → Levels taps at steady `43 px` height, and **6/6** qualifying phone quick Help closes resuming in `18.1–56.3 ms` (`0` accidental Skips).

### Pillar 2 — Rich Flashing Spotlight & Animated Hand Onboarding
- **Darkened Spotlight Cutout (`--dim: 0.38` Lv 1 / `0.22` intro tips)** isolating the live target across Lv 1 (`1/3` red gate flip → `2/3` gold barrel evolve → `3/3` Boss arm sweep) AND 8 new-mechanic intro levels (`Lv 2, 3, 4 HARD, 5 BLITZ, 10 BOSS, 11 ×2/÷2, 12 moving split, 21 Laser`).
- **High-Frequency Breathing Dual Pulse Rings** (`0.50–1.0` opacity & `0.96–1.08×` scale, color-coded red/gold/blue) paired with an **animated glowing hand + flowing dashed directional trail** verified across **1,299/1,299 active frames** (`1,034/1,034` opaque Lv 1 Boss `3/3` frames).
- **Iron Rule #9 Preserved**: Rescue gate (`z=35`) & rescue barrel (`z=56`), one-tap `SKIP`, and top-bar `?` 4-card SVG visual rules modal (exact freeze, seamless resume, `REPLAY TUTORIAL`, zero ghost-clicks).

### Pillar 3 — Continuous Layered Impact Juice & 16-Voice Audio Pool
- **16-Voice Polyphonic Anti-Clipping Web Audio Pool**: `DynamicsCompressor` + `WaveShaper` soft limiter with graceful priority voice-stealing and 400-entry telemetry log. Verified **76/66 cues & 8/16 concurrent voices** in live L40 2 s bursts, **0.3839 peak** at 44.1 kHz (**0 clipping**, **0 adjacent gate-tick or voxel-break pitch repeats**), and **54/54 mute/microtask/background suppression windows PASS**.
- **High-Density 3D Impact Juice**: Expanded preallocated single-batch pools (`520`-slot `VoxelDebrisPool`, `240`-slot tracer `shots`, `40` impact flashes, `280` glows, `72` starbursts — **0** `readPixels` & **0** post-Play GL creations/compiles). Verified **426/520 peak live 3D debris cubes**, **120/240 active shots**, **0.38 screen-shake**, bright white hit-flash & elastic squash-stretch on barrels/gates/weapons, and SwiftShader worst mid-run gap **`133.4 ms`**.
- **Layered Haptics**: 7 distinct vibration patterns with **2,798/2,798** quiet gaps `>= 40 ms`, debounced UI taps, and `0` background vibrations.

---

## 2. Zero-Regression Campaign, Solver, Save SDK & Portal Assets
- **40 Levels / 4 Chapters + Endless Blitz**: `Citrus Skyway` (`L10` 190-voxel), `Sunset Foundry` (`L20` 250-voxel), `Tangerine Reactor` (`L30` 320-voxel), `Berry Overdrive` (`L40` 360-voxel Solar Sovereign), 8 `HARD` peaks, 4 `BLITZ` relief levels, 4 Chapter `BOSS` showdowns (`80/80` selector launches PASS).
- **Dual-Strategy Headless Solver** ([qa_report/solver_report.json](qa_report/solver_report.json)): **40/40 deterministic 3★ wins** @ **30/60/120 Hz** (min replay margin `14.75%`), **40/40 AFK & bad-path losses**, **20,000 Monte Carlo runs** (**0 errors, 0 softlocks**), **4/4 HQ Weak-vs-Smart bands PASS**:

| Band | Runs / Strategy | Weak Actual (Target) | Smart Actual (Target) | Status |
|---|---:|---|---|---|
| Lv 1–2 | 500 | 98.20% (≥70%) | 100.00% (100%) | PASS |
| Lv 3–10 | 2,000 | 33.85% (25–55%) | 98.40% (85–100%) | PASS |
| Lv 11–30 | 5,000 | 13.68% (10–35%) | 93.26% (75–95%) | PASS |
| Lv 31–40 | 2,500 | 6.84% (<20%) | 84.92% (65–90%) | PASS |

- **Shared Cross-Platform Save SDK & Dual Bundles**:
  - `dist/` (offline): **`724,944 B`** (3 files), `check_bundle.py`: **PASSED (0 errors, 0 warnings)**, `qa/test_persistence.mjs`: **6/6 PASS**.
  - `dist-crazygames/` (CrazyGames v3): **`725,021 B`** (3 files), `check_bundle.py --platform crazygames`: **PASSED (0 errors, 0 warnings)**, `qa/test_persistence.mjs`: **6/6 PASS**.
- **Portal Cover & Metadata**: High-CTR 1280×720 JPEG [cover.jpg](cover.jpg) (`128 KB`, outside `dist/`) and updated [GAME_META.json](GAME_META.json) (`version: "v3.0"`, `playtest_score: 8.76`, `levels: 40`, `verdict: "PLAYTEST_CERTIFIED"`).

---

## 3. Independent Playtest Certification Scorecard (v3.0)
Certified by an independent non-developer Codex certifier (`QA commit 1d8d941`) on the pinned compiled bundles across **1280×720 desktop** and **390×844 portrait mobile**:

| Persona | Visual Fit | 3s Clarity | Controls | Juice | Audio | Haptics | Replay | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 · Impatient Newcomer | 8.9 | 9.1 | 8.8 | 8.9 | 8.7 | 8.6 | 8.6 | 8.80 |
| P2 · One-Thumb Commuter | 8.6 | 8.8 | 8.7 | 9.0 | 8.8 | 9.0 | 8.7 | 8.80 |
| P3 · A/V Veteran | 8.7 | 8.7 | 8.8 | 9.2 | 8.9 | 8.8 | 8.6 | 8.81 |
| P4 · Adversarial QA | 8.6 | 8.5 | 8.5 | 8.7 | 8.7 | 8.9 | 8.5 | 8.63 |

- **28/28 cells >= 8.5 · min 8.5 · mean 8.7571 · P0 = 0 / P1 = 0 / P2 = 3**.
- **6 Curated Representative Captures** (`qa_report/v3_*.png`): Lv 1 spotlight onboarding (desktop & mobile), dynamic crossing / HARD investment, Lv 40 360-voxel Boss laser & debris explosion, 4-chapter 40-level selector, and portrait 4-card SVG rules modal.
