# Delivery Report (v2.0): `012-dead-track-reload` — Dead-Track Reload (三道突围：卡通越野弹雨)

- **Project Slug**: `012-dead-track-reload`
- **Branch**: `game/012-dead-track-reload`
- **Edition**: `v2-40levels-flow-savesdk` (40 Levels · 4 Chapters · Golden Sawtooth Flow · Shared Cross-Platform Save SDK · High-CTR 16:9 Portal Cover)
- **Certification Status**: **`PLAYTEST_CERTIFIED`** (v2.0 Round 4 Independent Blind 4-Persona Playtest `eac6de1`: **28/28 cells ≥ 8.5/10**, Min `8.5`, Avg `8.68`, `P0 = 0`, `P1 = 0`, `P2 = 1` non-blocking, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`, `HTTP errors = 0`)
- **Dual Production Builds** (`index-ChDqNPnA.js`, SHA-256 verified):
  - Offline (`dist/`): **`737.4 KB`** (`gzip 204.7 KB`) — `qa/check_bundle.py .` **`PASSED (0 errors, 0 warnings)`**
  - CrazyGames (`dist-crazygames/`): **`737.5 KB`** (`gzip 204.8 KB`) — `qa/check_bundle.py . --platform crazygames` **`PASSED (0 errors, 0 warnings)`**
- **Portal Cover Art**: [`cover.jpg`](cover.jpg) (`1280×720`, `122.5 KB`, high-CTR live 3D climax showcase with western `DEAD-TRACK RELOAD` emblem, kept outside `dist/`).

---

## 1. Studio-Wide Upgrade Highlights (40 Levels · 4 Chapters · Golden Sawtooth Flow)

- **40 Deterministic Levels across 4 Themed Desert Chapters + Endless Reload**:
  - **Ch 1 · Redrock Highway (`Lv 1–10`)**: Sunlit terracotta canyon; Lv 1–2 interactive onboarding & warmup → **Lv 3 immediate tight-ammo brain hook (`3` start ammo)** → Lv 4 `HARD` → Lv 5 `BONUS` Combo Surge → Lv 9 `HARD` → **Lv 10 2-Phase Chapter Boss**.
  - **Ch 2 · Copper Mesa (`Lv 11–20`)**: Golden-ochre mesa; introduces **Lane-Shifting Stalker Raiders (`shifter`)** with vivid crimson-bandana/amber-goggles silhouette & directional yellow hop-arrow telegraph → Lv 14/19 `HARD`, Lv 15 `BONUS`, **Lv 20 2-Phase Chapter Boss**.
  - **Ch 3 · Sunset Badlands (`Lv 21–30`)**: Warm sunset crimson sky; introduces **3-HP Gold-Crowned Heavy Brutes** with 3-segment screen-space-cleared mini HP bar + synced Stalker/Barricade traps + T4 Orbital Laser mastery → Lv 24/29 `HARD`, Lv 25 `BONUS`, **Lv 30 3-Phase Chapter Boss**.
  - **Ch 4 · Obsidian Gorge (`Lv 31–40`)**: Sunlit amber-rimmed dark basalt cliffs; full mastery gauntlet → Lv 34/39 `HARD`, Lv 35 `BONUS`, **Lv 40 3-Phase Final Mega-Boss**.
- **Multi-Phase Chapter Bosses (`Lv 10, 20, 30, 40`)**: Exposed glowing **Weak-Lane Beacon** (`+1` crit damage) shifting across phases (`Center → Left → Right`), chest core color escalation (`Gold → Orange → Crimson`), radial shockwave ring, phase brass chord & `[24, 22, 34]` haptic pulse, and a single uncluttered HUD Boss bar.
- **Precise `< 300ms` Retry & Context-Aware Failure Coaching**: Exact root-cause `failReason` & `failTip` tailored to barricades, Stalkers, Brutes, barrels, single-phase Boss ammo/evo state, and multi-phase Boss weak lanes; isolated Retry measured at **`2.9–4.6 ms`** (`pointerdown → playing`).
- **Iron Rule #9 (Onboarding & Visual Rules Gate)**:
  - Lv 1 3-step interactive onboarding (`1/3` Dodge Barricade → `2/3` `LINE UP RIGHT & FIRE` Crystal `+2 AMMO` → `3/3` Blue Evo Gate T2 Shotgun) with instant `SKIP` and `REPLAY TUTORIAL`.
  - Top-right `?` 4-card pure-SVG Visual Rules Modal updated for Stalkers, 4 Chapters (40 Levels), and Multi-Phase Boss weak lanes (`0.0` freeze drift on both desktop & mobile), plus 4-Chapter tabbed Level Select (`10` levels/page, chapter star totals, `HARD` / `BONUS` / `BOSS` badges).

---

## 2. Exact 40-Level + 20,000-Trial Dual-Policy Solver Verification

Verified via `node scripts/solve_levels.mjs` (full machine-readable report in [`qa_report/solver_report.json`](qa_report/solver_report.json), byte-identical on independent certifier recomputation):
- **Exact Solvability**: **40/40** Conservative Zero-Collision Clear (matching 40/40 independent ammo lower bounds) + **40/40** Zero-Hit 3-Star Evolution Clear.
- **Multi-Hz Replay Consistency**: **120/120** clears across `30 / 60 / 120 Hz` (**560/560** across `20 / 30 / 60 / 90 / 120 / 144 / 165 Hz`), Boss lock-on `2,422/2,422` (`0` bounces), **Endless 5/5** (`+40` consecutive zero-collision waves), `0` deadlocks, `0` 3-barricade walls, `0` errors.
- **Dual-Policy Separation (`weakBot` Naive/Trigger-Happy vs `smartBot` Tactical Planner, 250 trials/policy/level = 20,000 trials)**:

| Level Band | Trials | Weak Bot Win Rate | Smart Bot Win Rate | Separation | HQ Target | Status |
| :--- | :---: | :---: | :---: | :---: | :--- | :---: |
| **Lv 1–2** (`intro`) | 1,000 | **98.80%** | **100.00%** | +1.20% | Weak ≥70% · Smart 100% | **PASS** |
| **Lv 3–10** (`early_hook`) | 4,000 | **32.95%** | **97.75%** | **+64.80%** | Weak 25–55% · Smart 85–100% | **PASS** |
| **Lv 11–30** (`mid_progression`) | 10,000 | **20.54%** | **93.38%** | **+72.84%** | Weak 10–35% · Smart 75–95% | **PASS** |
| **Lv 31–40** (`late_mastery`) | 5,000 | **13.40%** | **82.08%** | **+68.68%** | Weak <20% · Smart 65–90% | **PASS** |

- All 8 `HARD` + 4 `BOSS` stages pass with minimum separation **`59.60 percentage points`**; Lv 3 alone separates **`39.20%` vs `100.00%`**.

---

## 3. Shared Cross-Platform Save SDK (`shared/save-sdk`) Verification

- Integrated `SaveManager` with `gameId: '012-dead-track-reload'`, flat schema (`currentLevel`, `highestUnlockedLevel`, `bestScore`, `endlessBestScore`, `soundEnabled`, `hapticsEnabled`, `tutorialCompleted`, `crateHintSeen`, 40-char `levelStars`), strict `await save.init()` pre-boot hydration gate, `legacyMigrate` for `dead-track.*` keys (ignoring shared `gameswarm_best`), zero per-frame disk writes, and full `window.__GAME_DEBUG__.save` bridge.
- `vite.config.ts` wired with `savePlatformPlugin` (`offline` → `dist/`, `crazygames` → `dist-crazygames/`) + `stripThreeXhtmlNamespace` for clean offline URL audit.
- **Persistence Test Results**:
  - `node ../../qa/test_persistence.mjs --dir dist`: **`PASS 6/6`**
  - `node ../../qa/test_persistence.mjs --dir dist-crazygames`: **`PASS 6/6`**
  - Additionally verified by Round 4 independent certifier: legacy `dead-track.*` migration, Endless score isolation, `SecurityError` memory fallback, 4-context simulated CrazyGames cross-device cloud sync, and `save.reset()` non-resurrection.

---

## 4. Four-Round v2.0 Independent Blind Certification Closure

Full evidence archived in [`qa_report/INTERNAL_PLAYTEST_REPORT.md`](qa_report/INTERNAL_PLAYTEST_REPORT.md) and [`qa_report/cert_result.json`](qa_report/cert_result.json):

| Round | Bundle | Cells ≥ 8.5 | Min | Avg | Open P0 / P1 / P2 | Verdict |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| v2 R1 (`fe9932c`) | `index-Dx7mPIR3.js` | 17 / 28 | 6.1 | 8.28 | 0 / 2 / 2 | `REJECTED_FOR_FIXES` |
| v2 R2 (`53ffcdb`) | `index-8wnW8oYu.js` | 27 / 28 | 8.3 | 8.68 | 0 / 0 / 1 | `REJECTED_FOR_FIXES` |
| v2 R3 (`2de1fc0`) | `index-CmPY9GkP.js` | 27 / 28 | 8.4 | 8.68 | 0 / 0 / 1 | `REJECTED_FOR_FIXES` |
| **v2 R4 (`eac6de1`)** | **`index-ChDqNPnA.js`** | **28 / 28** | **8.5** | **8.68** | **0 / 0 / 1** | **`PLAYTEST_CERTIFIED`** |

- **All 4 v2 Defects Closed (`V2-01`..`V2-04`)**:
  - `V2-01 (P1)`: Touch `pointerdown`/`pointerup` direct trigger with click-dedupe — **`324/324`** rapid-swipe → `FIRE` single shots (`0` drops, `0` doubles, `0` mis-taps across both builds).
  - `V2-02 (P1)`: Context-aware Boss fail coaching — **`32/32`** exact matches across single-phase & multi-phase Bosses + Lv 1 Step 2 `"LINE UP RIGHT & FIRE"` direction clarity.
  - `V2-03 (P2)`: Screen-space Brute 3-segment HP bar clearance — **`0/50`** overlaps on Lv 21 (`1280×720` & `390×844`).
  - `V2-04 (P2)`: Static entity batching + zero-reflow HUD + WebGL-native pre-warmed sky callouts + GPU-transform weapon evolve — **52 isolated windows across BOTH builds (`27,130` frames), peak single frame `33.4 ms` (`0` frames `> 50.5 ms`)**, `0` mid-run DOM canvas insertions, `0` consecutive long frames across all 72 windows!
- **Known Non-Blocking Follow-Up**: `V2-05 (P2)` — under artificial 8-CPU container throttling, isolated single frames up to `183.4 ms` can appear on first fire in Lv 34/40 (`0` consecutive bursts); hardware-accelerated GPU & physical device validation recommended before portal launch.

### Certified Representative Screenshots (6 Retained in `qa_report/`)
1. [`qa_report/cert_desktop_title.png`](qa_report/cert_desktop_title.png) — 1280×720 Title Showcase.
2. [`qa_report/cert_desktop_chapters_menu.png`](qa_report/cert_desktop_chapters_menu.png) — 1280×720 4-Chapter 40-Level Select (`CH 1–4` tabs, star counts, `HARD` / `BONUS` / `BOSS` badges).
3. [`qa_report/cert_desktop_ch2_stalker.png`](qa_report/cert_desktop_ch2_stalker.png) — 1280×720 Ch 2 Copper Mesa Stalker lateral hop telegraph arrow.
4. [`qa_report/cert_desktop_ch4_boss.png`](qa_report/cert_desktop_ch4_boss.png) — 1280×720 Ch 4 Obsidian Gorge Lv 40 3-Phase Boss + Weak-Lane Beacon + Single HUD Boss Bar.
5. [`qa_report/cert_mobile_gameplay.png`](qa_report/cert_mobile_gameplay.png) — 390×844 Ch 3 Sunset Badlands Lv 24 `HARD` Mobile Portrait Combat.
6. [`qa_report/cert_mobile_rules_modal.png`](qa_report/cert_mobile_rules_modal.png) — 390×844 Mobile Portrait `?` 4-Card Visual Rules Modal.
