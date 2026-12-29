# Delivery Report — `013-voxel-gate-blitz` v3.1 Dual-Certified ("Voxel Gate Blitz / 汽水突击：体素翻门")

- **Branch**: `game/013-voxel-gate-blitz`
- **Version**: **v3.1** (Dual-Certified: Studio-Wide v3.0 Overhaul + Simulated Open Beta & Viral Marketing Polish)
- **Passport #1 — Simulated Open Beta**: **`OPEN_BETA_CERTIFIED`** (**6/6 >= 8.5**, min **8.6**, mean **8.85 / 10**, **P0 = 0, P1 = 0, P2 = 2**, `timeToFirstDopamineHitMs`: **2,204 ms desktop / 2,262 ms mobile**)
- **Passport #2 — Internal Playtest**: **`PLAYTEST_CERTIFIED`** (**28/28 >= 8.5**, min **8.5**, mean **8.7679 / 10**, **P0 = 0, P1 = 0, P2 = 5**)
- **Pinned Certified Bundle**: `assets/index-BLGXBpmY.js` (`SHA-256: 86739e88c22e913ff4935373402e4e4461f5751a6224d1ddde50509996c1a5df`)
- **Date**: 2026-12-29
- **Certification Evidence**:
  - [qa_report/OPEN_BETA_REPORT.md](qa_report/OPEN_BETA_REPORT.md) · [qa_report/open_beta_audit.json](qa_report/open_beta_audit.json) · [open_beta_10s_desktop.jpg](qa_report/open_beta_10s_desktop.jpg) · [open_beta_10s_mobile.jpg](qa_report/open_beta_10s_mobile.jpg)
  - [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [qa_report/internal_playtest_v3_1.json](qa_report/internal_playtest_v3_1.json) · [qa_report/solver_report.json](qa_report/solver_report.json)

---

## 1. Open Beta & Viral Marketing Iteration Highlights (`OB1 + OB2 + OB3`, Global Iron Rule #12)

Driven by brutal Round 1–4 independent real-time video reviews (4 roles: TikTok 10-Second Scroller, 1-Thumb Mobile Commuter, Core Retention Player, and Viral UA & Growth Marketing Director):

1. **`OB1` Closed (P1 — Hold & Collect Before Aiming Right)**:
   - Added `collect_flipped_gate` onboarding phase so Level 1 holds left through the flipped **`+10` BLUE** gate (`power 10 → 20`, escort drones **`2 → 4`**) BEFORE cueing the rightward gold barrel swipe. Strictly following the visible arrows now achieves **3★ (`4,110 pts`, `231` combo)** with zero rescues on both desktop and mobile.
2. **`OB2` Closed (P1 — Instant Pre-JS Startup Key Art + First-5s Cover Promise + Auto-Lifting Dim Veil)**:
   - Added crisp zero-dependency inline SVG key art (`VOXEL GATE BLITZ` wordmark + horned Soda-Bot + `+14 / -2` split gates + Captain & 4 drones) directly in `index.html`, eliminating blank/empty startup holds (**first page paint in `56–98 ms`**).
   - Upgraded Level 1 opening to match `cover.jpg` within the first 5 playable seconds: side-by-side **`-3 / +2` split gate**, 2→4 flanking escort drones, towering visible Boss from `t=02s` (extended Boss draw distance to `dz = -115`), **Triple Spread upgrade & shattering 3D voxel wall within 3.2–3.4 s of PLAY**, and trimmed redundant software warmup `rAF` hops.
   - Auto-lifting spotlight dim veil (`0.28 → 0`) restores full sunlit saturation the moment the player engages each step while keeping high-frequency dual flashing pulse rings and animated hand/trail crystal clear.
3. **`OB3` Closed (P2 — 0.42 s Unobscured Shatter Finale + Viral Flex Card + Precision Loss Tips)**:
   - Victory lets the **371-cube rainbow Boss shatter** erupt unobscured for `440–480 ms` before presenting a compact, screenshot-worthy Viral Flex card featuring real **`MAX COMBO`** (`231` / `255` / `758`), **`NEW BEST! +Δ`**, Rank badge (`S+ BLITZ`), **`BEAT MY X COMBO!`** + offline-safe **`COPY CHALLENGE`** button, actionable 2-star tip, and single-tap primary **`NEXT LEVEL`**.
   - Precision defeat hints track missed barrel HP & side (e.g., Level 3: **`"Gold barrel was only 1 hit short — aim right sooner!"`**) and exact zero-power loss source (red gate vs armored wall).

### Passport #1 — Independent Simulated Open Beta Scorecard (`f822f87`)

| Dimension | Round 1 | Final Certified | Target |
|---|---:|---:|:---:|
| 1. `first_3s_hook` (0–3s 停滑吸睛度) | 7.4 | **8.6** | ≥ 8.5 |
| 2. `ten_second_dopamine_hit` (10 秒首次爽感兑现) | 8.6 | **9.2** | ≥ 8.5 |
| 3. `zero_friction_flow` (单手直觉与零摩擦上手) | 7.2 | **8.9** | ≥ 8.5 |
| 4. `one_more_try_pull` (15–60 秒上头续玩力) | 8.2 | **8.9** | ≥ 8.5 |
| 5. `ctr_promise_delivery` (封面与前 5 秒兑现一致度) | 6.5 | **8.7** | ≥ 8.5 |
| 6. `viral_ua_clipability` (短视频买量与病毒传播潜力) | 6.8 | **8.8** | ≥ 8.5 |

- **Real-Time Cold-Start Rhythm** (from browser navigation):
  - **Desktop (1280×720)**: FCP `97.6 ms` → Interactive `1,111 ms` → First Input `1,423 ms` → **First Dopamine Hit `2,204 ms`** (`<= 10,000 ms`)
  - **Mobile (390×844)**: FCP `56.1 ms` → Interactive `1,165.6 ms` → First Input `1,477 ms` → **First Dopamine Hit `2,262 ms`** (`<= 10,000 ms`)

---

## 2. Passport #2 — Zero-Regression Internal Playtest Scorecard (`f1acca2`)

Re-certified independently on the exact same pinned build (`9c792c4`, `assets/index-BLGXBpmY.js`) across **1280×720 desktop** and **390×844 portrait mobile**:

| Persona | Visual Fit | 3s Clarity | Controls | Juice | Audio | Haptics | Replay | Mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 · Impatient Newcomer | 8.9 | 9.0 | 8.7 | 9.0 | 8.8 | 8.6 | 8.6 | 8.80 |
| P2 · One-Thumb Commuter | 8.6 | 8.9 | 8.8 | 9.0 | 8.8 | 8.9 | 8.8 | 8.83 |
| P3 · A/V Veteran | 8.8 | 8.7 | 8.5 | 9.3 | 9.0 | 8.8 | 8.7 | 8.83 |
| P4 · Adversarial QA | 8.5 | 8.5 | 8.5 | 8.8 | 8.7 | 8.8 | 8.5 | 8.61 |

- **28/28 cells >= 8.5 · min 8.5 · mean 8.7679 · P0 = 0 / P1 = 0 / P2 = 5**.
- **v3.0 Pillars & Controls Zero Regression**:
  - 0 combat buttons, continuous auto-fire, full-screen 1-finger drag, **32/32** gesture checkpoints, `R1-06` **6/6 immediate (`25.5–56.6 ms`) + 4/4 held (`19.1–59.7 ms`)**, `R5-04` Retry **4/4 `<= 97.6 ms`**, `V2-01` Levels **45/45 steady `43 px`**, `R7-01` quick Help **6/6 `<= 85.8 ms` (0 accidental Skips)**.
  - **16-voice anti-clipping Web Audio pool**: `8–9/16` live concurrent voices on L40, signal peak **`0.37667`** (0 clipping, 0 adjacent pitch repeats), **54/54** mute/microtask/background suppression windows PASS.
  - **Layered Haptics & Pacing**: all 7 patterns matched, **1,690/1,690** mobile quiet gaps `>= 40 ms` (min `40.4 ms`), 0 background pulses; worst SwiftShader mid-run gaps `100.0–133.4 ms`, 0 post-Play GL allocations/compiles/readbacks, 0 console/page/HTTP errors.

---

## 3. Campaign, Dual-Strategy Solver, Save SDK & Portal Packaging
- **40 Levels / 4 Chapters + Endless Blitz**: `80/80` selector launches PASS, 3★ L40 360-voxel Solar Sovereign clears on both viewports, Endless Wave 2 persisted.
- **Dual-Strategy Headless Solver** ([qa_report/solver_report.json](qa_report/solver_report.json)): independently reproduced byte-for-byte — **40/40 deterministic 3★ wins** @ **30 / 60 / 120 Hz**, 40/40 AFK & bad-path losses, both L3 single-investment losses, **20,000 Monte Carlo runs** (**0 errors, 0 softlocks**), **4/4 HQ Weak-vs-Smart bands PASS**:

| Band | Runs / Strategy | Weak Actual (Target) | Smart Actual (Target) | Status |
|---|---:|---|---|---|
| Lv 1–2 | 500 | 98.40% (≥70%) | 100.00% (100%) | PASS |
| Lv 3–10 | 2,000 | 33.85% (25–55%) | 98.40% (85–100%) | PASS |
| Lv 11–30 | 5,000 | 13.68% (10–35%) | 93.26% (75–95%) | PASS |
| Lv 31–40 | 2,500 | 6.84% (<20%) | 84.92% (65–90%) | PASS |

- **Dual Builds & Save SDK (`shared/save-sdk`)**:
  - `dist/` (offline): **`747.5 KB`** (3 files), `check_bundle.py`: **PASSED (0 errors, 0 warnings)**, `qa/test_persistence.mjs`: **6/6 PASS**.
  - `dist-crazygames/` (CrazyGames v3): **`747.6 KB`** (3 files), `check_bundle.py --platform crazygames`: **PASSED (0 errors, 0 warnings)**, `qa/test_persistence.mjs`: **6/6 PASS**.
  - Live L1 3★ → reload → L2 resume passed **4/4** across local and mocked CrazyGames adapters.
- **Portal Cover & Archive Hygiene**: 16:9 [cover.jpg](cover.jpg) (`128 KB`, outside `dist/`), strictly **6 curated `v3_*.png` + 2 `open_beta_10s_*.jpg`** in `qa_report/`, and `/tmp/open_beta_013-voxel-gate-blitz/` cleaned.
