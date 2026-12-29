# Delivery Report — `013-voxel-gate-blitz` ("Voxel Gate Blitz / 汽水突击：体素翻门")

- **Branch**: `game/013-voxel-gate-blitz`
- **Verdict**: **`PLAYTEST_CERTIFIED`** (**28/28 cells >= 8.5**, min **8.5**, mean **8.7143**, **P0 = 0, P1 = 0, P2 = 0**)
- **Certified Bundle**: `assets/index-BN215Vrm.js` (`SHA-256: 8da910057c9315ef26952587d81b2cdefa7e00a31fb76468407ee6e5ae029734`)
- **Date**: 2026-12-29
- **Detailed Independent Audit**: [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/internal_playtest_v2_r2.json](qa_report/internal_playtest_v2_r2.json)

---

## 1. Combinatorial Innovation & Original Theme
- **Core Loop**: `Shoot-to-Flip Dynamic Split Gates` (Atomic Mechanic A) + `Gold Weapon-Barrel Evolution & 3D Voxel Armor/Boss Shattering` (Atomic Mechanic B) wrapped in a vibrant sunlit **3D Soda-Toy Sky Factory** theme (`Citrus Skyway`, `Sunset Foundry`, `Tangerine Reactor`, `Berry Overdrive`) built procedurally with Three.js `InstancedMesh` (zero external CDN assets, zero Poki mint palette).
- **4 Evolving 3D Weapons + Hovering Guard Drones**: Tier 1 Soda Blaster → Tier 2 Triple Spread → Tier 3 Rotary Minigun → Tier 4 Piercing Laser Cannon, backed by up to 8 hovering companion drones.
- **Iron Rule #9 (Onboarding & Visual Rules)**:
  - **Level 1 Interactive 3-Step Onboarding**: Highlight brackets, sliding hand gesture, rescue red gate (`z=35`) & rescue gold barrel (`z=56`) on miss, strict steering-verified `bossSwept`, and 100% opaque `3/3` sweep indicator through boss defeat or deliberate `SKIP`.
  - **Persistent `?` Visual Rules Modal**: 4-card SVG illustrated rulebook covering red-gate flip & zero-power defeat, dynamic split & `×2` vs `÷2`, gold barrel weapon evolution, and boss arrival deadline, with exact simulation freeze, seamless resume, `REPLAY TUTORIAL`, and ghost-click protection.

---

## 2. V2 Studio-Wide 40-Level Campaign & Golden Flow Curve
- **40 Hand-Calibrated Levels across 4 Chapters** + **Endless Blitz** chapter cycling:
  - **Ch 1 — Citrus Skyway** (`Lv 1–10`, blue sky, Boss `L10 Citrus Crusher` · 190 voxels)
  - **Ch 2 — Sunset Foundry** (`Lv 11–20`, cream horizon, Boss `L20 Foundry Enforcer` · 250 voxels)
  - **Ch 3 — Tangerine Reactor** (`Lv 21–30`, orange sky, Boss `L30 Reactor Goliath` · 320 voxels)
  - **Ch 4 — Berry Overdrive** (`Lv 31–40`, violet sky, Boss `L40 Solar Sovereign` · 360 voxels)
- **Sawtooth Flow Curve**:
  - `Lv 1–2` instant 3-second onboarding & confidence builder; `Lv 3+` enforces genuine barrel-vs-gate-vs-armor investment decisions (stationary play & single-focus routes lose at all tick rates).
  - **8 `HARD` peaks** (`Lv 4, 9, 14, 19, 24, 29, 34, 39`), **4 `BLITZ` relief levels** (`Lv 5, 15, 25, 35`), and **4 Chapter `BOSS` showdowns** (`Lv 10, 20, 30, 40`) with asymmetric mirrored armor (`1.0x / 1.9x / 1.6x`).
  - **Instant Retry**: `< 65 ms` fresh L3/L4 Retry readiness (well under `< 300 ms` target) with state-specific tactical defeat hints.
- **Dual-Strategy Headless Solver Verification** ([qa_report/solver_report.json](qa_report/solver_report.json)):
  - Independently reproduced byte-for-byte (`SHA-256: 4f966063...`): **40/40 deterministic 3★ wins** at each of **30 / 60 / 120 Hz** (min replay margin `14.75%`), **40/40 AFK losses**, **40/40 bad-path losses**, **L3 barrel-only & gate-only both lose**.
  - **20,000 Monte Carlo runs** (`250` per strategy per level, **0 errors, 0 softlocks**), passing **4/4 HQ Weak-vs-Smart bands**:

| Band | Runs / Strategy | Weak Actual (Target) | Smart Actual (Target) | Status |
|---|---:|---|---|---|
| Lv 1–2 | 500 | 98.20% (≥70%) | 100.00% (100%) | PASS |
| Lv 3–10 | 2,000 | 33.85% (25–55%) | 98.40% (85–100%) | PASS |
| Lv 11–30 | 5,000 | 13.68% (10–35%) | 93.26% (75–95%) | PASS |
| Lv 31–40 | 2,500 | 6.84% (<20%) | 84.92% (65–90%) | PASS |

---

## 3. Shared Cross-Platform Save SDK, Bundles & Portal Cover
- **Save SDK (`shared/save-sdk`)**: Integrated `SaveManager` (`gameId: '013-voxel-gate-blitz'`), `starsCompact` 40-char encoding, `legacyMigrate`, `await save.init()` before mounting UI/`__GAME_DEBUG__`, `window.__GAME_DEBUG__.save`, and `vitePlugin`.
- **Dual Build & Persistence Verification**:
  - `dist/` (offline): **`716,190` raw bytes** (3 files, `base: './'`), `check_bundle.py`: **PASSED (0 errors, 0 warnings)**, `qa/test_persistence.mjs`: **6/6 PASS**.
  - `dist-crazygames/` (CrazyGames v3): **`716,267` raw bytes** (3 files), `check_bundle.py --platform crazygames`: **PASSED (0 errors, 0 warnings)**, `qa/test_persistence.mjs`: **6/6 PASS**.
  - Live L1 3★ win → reload → `PLAY` resumes L2 with `Ch 1: 3/30`, `Campaign: 3/120`, and Endless best persistence verified on both local and mocked CrazyGames adapters.
- **Portal Cover & Metadata**:
  - High-CTR 1280×720 JPEG [cover.jpg](cover.jpg) (`128,329` bytes, outside `dist/` and `dist-crazygames/`).
  - [GAME_META.json](GAME_META.json) updated (`cn_title: "汽水突击：体素翻门"`, `genre: "3D 翻门射击"`, `levels: 40`, `cover: "cover.jpg"`, `status: "certified"`, `verdict: "PLAYTEST_CERTIFIED"`).

---

## 4. Independent Playtest Certification Summary (V2 Round 2)
Conducted by an independent non-developer Codex certifier (`QA commit a7daef0`) on the pinned compiled builds across **1280×720 desktop** and **390×844 portrait mobile**:

| Persona | Visual Fit | 3s Clarity | Controls | Juice | Audio | Haptics | Replay | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 · Impatient Newcomer | 8.8 | 9.0 | 8.9 | 8.8 | 8.6 | 8.5 | 8.7 | 8.76 |
| P2 · One-Thumb Commuter | 8.6 | 8.6 | 8.8 | 8.8 | 8.7 | 9.0 | 8.6 | 8.73 |
| P3 · A/V Veteran | 8.7 | 8.5 | 8.7 | 9.1 | 8.9 | 8.7 | 8.6 | 8.74 |
| P4 · Adversarial QA | 8.5 | 8.6 | 8.7 | 8.6 | 8.7 | 8.8 | 8.5 | 8.63 |

- **28/28 cells >= 8.5 · min 8.5 · mean 8.7143 · Open P0 = 0 / P1 = 0 / P2 = 0**.
- **All 14 Historical Findings Closed**:
  - `R1-06` (Desktop first steering): **12/12** ready-event CDP `Display::FrameDisplayed` traces (`6` immediate + `6` held) presented in **17.6–33.7 ms** (`< 100 ms`).
  - `R7-01` (Phone quick Help open→close): **6/6** isolated 30–50 ms closes resumed in **17.7–69.2 ms** (`< 150 ms`), **0** unintended Skips.
  - `V2-01` (Rapid phone Pause → Levels): **25/25** rapid taps + **5/5** settled opened selector, steady `43 px` hitbox.
  - `R5-04` (First-loss L3/L4 Retry): **6/6** fresh desktop & phone retries hit 2nd callback in **23.6–61.8 ms** (`< 300 ms`).
  - **40/40 three-star live browser wins on EACH viewport** (desktop & mobile), **54/54** audio suppression windows silent (output peak `0.3803`, 0 clipping, 0 adjacent pitch repeats), **432/432** mobile haptic pairs ≥40 ms quiet gap, worst isolated mid-run frame gap **`116.7 ms`**, **0** `readPixels` / post-Play GL allocations, **0** console/page/HTTP errors.

### Curated Representative Captures (`qa_report/`, 6 PNGs)
1. [v2_desktop_title.png](qa_report/v2_desktop_title.png) — Desktop title & live 3D gate choice
2. [v2_desktop_levels_40.png](qa_report/v2_desktop_levels_40.png) — 4-chapter 40-level selector (Berry Overdrive, badges & star counters)
3. [v2_desktop_hard_lv4.png](qa_report/v2_desktop_hard_lv4.png) — Lv 4 HARD investment decision
4. [v2_desktop_boss_lv40.png](qa_report/v2_desktop_boss_lv40.png) — Lv 40 Solar Sovereign (360-voxel Boss + Laser Cannon)
5. [v2_mobile_rules.png](qa_report/v2_mobile_rules.png) — Portrait 4-card SVG visual rules modal
6. [v2_mobile_crossing.png](qa_report/v2_mobile_crossing.png) — Portrait dynamic split gate crossing
