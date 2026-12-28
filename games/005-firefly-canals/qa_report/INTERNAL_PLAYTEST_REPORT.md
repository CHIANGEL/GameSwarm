# Internal 4-Persona Playtest Certification Report (v2): `005-firefly-canals` — Firefly Canals（萤河灯船 · v2 四则丝滑拖动版）

- **Certification Verdict**: **`PLAYTEST_CERTIFIED` (v2)**
- **Certified Source Commits**: `d709022` (Worker V2-A Core 4-Op Engine & 20-Night DFS Calibration) + `8731f05` (Worker V2-B 1:1 Silky Drag, Whirlpool `÷` Art/Audio, Score Lock & Rule #9 v2)
- **Independent v2 Audit Commit**: `1526c2b9ab297f8eaba67669cf76bdf5968a374f` ([v2_round1_audit.md](v2_round1_audit.md) · [v2_round1_summary.json](v2_round1_summary.json))
- **Exact DFS Solver Proof**: [solver_report.json](solver_report.json) (20/20 PASS, 0 truncations, 370 default-dock & 1,720 all-dock complete Eulerian trails)
- **Production Bundle (`dist/`)**: **143,731 bytes (2 files, 0 external CDN)** — `dist/index.html` (`1,485 B`) + `dist/assets/index-Cu...js` (`142,246 B`, SHA-256 `347b0189bb69...`)
- **Final v2 Certified Score**: **28 / 28 cells >= 8.5 / 10** · **Overall Mean `8.754 / 10`** · **Minimum Cell `8.5`** · **`P0 = 0, P1 = 0, P2 = 3`**
- **v2 Overhaul Modules A–E**: **ALL 5 / 5 PASS** (1:1 Silky Drag, Free Eulerian Paths & Unlocked Docks, Strict Score-Threshold Gate, 4 Arithmetic Ops `+ - × ÷`, Global Rule #9 & Regressions)

---

## 1. v2 Independent 4-Persona × 7-Dimension Scorecard

| Persona | Visual Fit | 3s Clarity | Controls | Juice | Audio | Haptics | Fun / Replay | Mean | Pass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **P1 · Overseas Impatient Newcomer** (`1280×720`) | 9.0 | 8.9 | 9.1 | 8.8 | 8.7 | 8.6 | 8.8 | **8.84** | **7/7** |
| **P2 · Mobile One-Hand Commuter** (`390×844`) | 8.6 | 8.5 | 9.0 | 8.7 | 8.7 | 8.9 | 8.7 | **8.73** | **7/7** |
| **P3 · Audiovisual & Juice Enthusiast** (Both) | 8.9 | 8.7 | 9.1 | 8.9 | 8.8 | 8.7 | 8.6 | **8.81** | **7/7** |
| **P4 · Adversarial QA Breaker** (Both) | 8.6 | 8.5 | 9.0 | 8.6 | 8.6 | 8.6 | 8.5 | **8.63** | **7/7** |
| **Overall Mean** | **8.78** | **8.65** | **9.05** | **8.75** | **8.70** | **8.70** | **8.65** | **8.754** | **28/28** |

---

## 2. v2 Four Core Overhaul Modules + Rule #9 Verification Summary

| Module | Verdict | Quantitative Evidence (`v2_round1_summary.json`) |
| --- | :---: | --- |
| **A. Strict 1:1 Linear Canal-Following Drag** | **PASS** | 6 uniform 10-step drags across Desktop/Mobile N1/N2/N6 `e1` (56 samples, min 9/group): **`maxLagT = 0.000`** (`<= 0.08`), **`maxJumpDeltaT = 0.1009`** (`<= 0.22`), **`commitProgressT >= 0.8999`** (`>= 0.85`). Plus **40 / 40 single-stroke 1-touch full clears** across all 20 Nights (356 bridges, 3,169 samples, `maxLagT = 0`, `maxJumpDeltaT = 0.1028`, `minCommitProgressT = 0.8998`). 4/4 smooth 1:1 drag-back undos at `0.8999–0.9002`, mid-bridge release settle `134.7 / 121.5 ms` with `0 px` held drift, `42` `water_glide` drag synth cues (`maxGain = 0.08`, 0 in background). |
| **B. Free Eulerian Paths & All Start Docks** | **PASS** | **123 / 123** valid Eulerian start docks selectable per viewport (including all **26** below-threshold docks such as Night 9 `F`). Nights 1–8 have **0** one-way locks (all 108 directions of 54 canals traversed). Night 1 reverse `×2` first (`e4 → 11/14`) 100% allowed. **28,226** browser edge replays across all 123 docks with **0** mismatches! |
| **C. Strict Score-Threshold Unlock Gate** | **PASS** | **1,432** low-score complete trails & **1,496** dead ends strictly lock `NEXT` (`ui_next` returns `accepted: false`, `advanceLevel() === false`), displaying clear shortfall (`11 / 14 · NEED +3 TO UNLOCK!`) + contextual tip + `< 97 ms` `RETRY`/`UNDO`/`REWIND`. 20/20 exact DFS pass-rate bands PASS (Lv1–4 `50–37.5%`, Lv5–12 `25–16.67%`, Lv13–20 `25–8.33%`, `minScore < targetScore <= maxScore`, 0 truncations). 24/24 guided recoveries won. |
| **D. Full 4 Arithmetic Ops (`+ - × ÷`) & Campaigns** | **PASS** | Cyan animated Whirlpool Waterwheel **`÷2` (N6+)** & **`÷3` (N12+)** bridges with exact `Math.floor` live previews, distinct `whirlpool_div` (`620 Hz`, `gain 0.116`) audio & `[14, 18, 12]` haptic. 28 single-charm/control isolation runs (238 bridges, Echo `15→7→3` & `18→6→2`) 0 NaN/negative. 4 full 20-Night campaigns (`1,204` crossings: `668 +`, `148 -`, `284 ×`, `104 ÷`; `1,936` arithmetic terms, 0 mismatches), Replay + reload retaining **60 stars & 14 crowns**! |
| **E. Global Rule #9 & Full Regressions** | **PASS** | **9A**: Frame-0/1 non-blocking direct play, animated hand gesture, `18/14` copy, `SKIP` persistence, N2/N3/N6/N9 debut ribbons (0 drag overlap), 48px mobile thumb `0 / 370` covered formula samples. **9B**: Top-bar `?` 4-card pure-vector v2 `HOW TO PLAY` modal (`SILKY 1:1 DRAG`, `SCORE TO UNLOCK`, `4 MATH BRIDGES` showing `+ - × ÷`, `DOCKS, CHARMS & CROWNS`), 20/20 opens froze `elapsedSec` (`Δ=0`), 6 close modes, cancels active drag/auto-sail, `REPLAY TUTORIAL` preserves stars & crowns, 20 storage-denial checks PASS. **Regressions**: 0 HTTP/console/page errors; `4,562` audio cues (`peakGain = 0.184`, AudioWorklet `842,752` PCM samples `0` clipping); `2,827` native `navigator.vibrate` calls (`minGap = 55.3 ms`, `0` `< 50 ms` on both clocks); win-card Otter clearance `>= 66 / 54 px`; isolated SwiftShader N15–20 (`1,499` intervals) **`0` frames > `50.0 ms`** (`p50 = 16.7 ms`, `p95 = 33.4 / 16.8 ms`)! |

---

## 3. Historical Evolution (v1 Rounds 1–15 → v2 Round 1)
- **v1 Rounds 1–15** (`ROUND1_PLAYTEST_AUDIT.md` → `ROUND15_PLAYTEST_AUDIT.md`): Remediated all 5 v1 P1s, added haptics/telemetry, Balatro charm procs, Mastery Crowns, Global Rule #9 onboarding & `?` visual rules book, reaching v1 `PLAYTEST_CERTIFIED` (`28/28`, `8.81/10`).
- **v2 Overhaul (`d709022` + `8731f05` → `1526c2b`)**: Rebuilt core drag physics to true 1:1 linear canal tracking (`maxLagT = 0`), unlocked all 123 Eulerian start docks & Nights 1–8 bidirectional freedom, tightened all 20 Nights into strict DFS-calibrated score-threshold unlock gates, introduced Cyan Whirlpool `÷2`/`÷3` division bridges for full `+ - × ÷` arithmetic, and achieved first-pass v2 **`PLAYTEST_CERTIFIED` (`28/28 >= 8.5`, `8.754/10`, `0 P0 / 0 P1`)**.

---

## 4. Representative Archived Visual Evidence (Strictly 6 PNGs)
- [v2_drag_1to1.png](v2_drag_1to1.png) — 1:1 canal-following drag mid-bridge with live wake & top formula
- [v2_threshold_lock.png](v2_threshold_lock.png) — Night 1 `11 / 14 · NEED +3 TO UNLOCK!` score-threshold lock banner
- [v2_whirlpool_n6.png](v2_whirlpool_n6.png) — Night 6 Cyan Whirlpool `÷2` bridge, `÷2 → 1` preview & debut ribbon
- [v2_rules_desktop.png](v2_rules_desktop.png) — Desktop `?` 4-card pure-vector v2 Visual Rules Modal
- [v2_rules_mobile.png](v2_rules_mobile.png) — Mobile portrait `?` 4-card pure-vector v2 Visual Rules Modal
- [v2_mobile_finale.png](v2_mobile_finale.png) — Mobile Night 20 finale & persistent Crown/Star records
