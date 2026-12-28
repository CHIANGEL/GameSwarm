# Internal 4-Persona Playtest Certification Report: `005-firefly-canals` — Firefly Canals（萤河灯船 · 欧美卡通版）

- **Certification Verdict**: **`PLAYTEST_CERTIFIED`**
- **Certified Source Commit**: `3643bc1ef7ca94dc9e1cb669f2dec98e672ec43f` (branch `game/005-firefly-canals`)
- **Final Independent Audit Commit**: `d56749332b469f1c1de7f7998581ed5b37076916` ([ROUND15_PLAYTEST_AUDIT.md](ROUND15_PLAYTEST_AUDIT.md))
- **Production Bundle (`dist/`)**: **134,468 bytes (2 files, 0 CDN)** — `dist/index.html` (`1,485 B`, SHA-256 `1071d906ca73...`) + `dist/assets/index-CuTaSaCc.js` (`132,983 B`, SHA-256 `0fb66654ddfc...`)
- **Final Certified Score**: **28 / 28 cells >= 8.5 / 10** · **Overall Mean `8.81 / 10`** · **Minimum Cell `8.5`** · **`P0 = 0, P1 = 0, P2 = 3`**
- **Global Rule #9 Compliance (`Onboarding & Visual Rules Gate`)**: **100% PASS** (`9A` First-Level Step-by-Step Interactive Onboarding + Mechanic Debut Micro-Tips + `SKIP`, `9B` Persistent Top-Bar `?` 4-Card Pure-Vector Visual How-to-Play Modal + Pause/Resume + `REPLAY TUTORIAL`)

---

## 1. Final Certified 4-Persona × 7-Dimension Scorecard (Round 15)

| Persona | Visual Fit | 3s Clarity | Controls | Juice | Audio | Haptics | Fun / Replay | Mean | Pass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **P1 · Overseas Impatient Newcomer** (`1280×720`) | 8.9 | 9.2 | 9.1 | 8.9 | 8.8 | 8.6 | 8.7 | **8.89** | **7/7** |
| **P2 · Mobile One-Hand Commuter** (`390×844`) | 8.6 | 8.8 | 8.9 | 8.8 | 8.7 | 8.9 | 8.6 | **8.76** | **7/7** |
| **P3 · Audiovisual & Juice Enthusiast** (Both) | 8.9 | 8.8 | 9.0 | 9.0 | 9.1 | 8.8 | 8.7 | **8.90** | **7/7** |
| **P4 · Adversarial QA Breaker** (Both) | 8.6 | 8.7 | 8.9 | 8.5 | 8.8 | 8.9 | 8.6 | **8.71** | **7/7** |
| **Overall Mean** | **8.75** | **8.88** | **8.98** | **8.80** | **8.85** | **8.80** | **8.65** | **8.81** | **28/28** |

---

## 2. Full Round 1 → Round 15 Remediation & Progression Ledger

Every audit round was executed by an independent non-terminal Chat Mode (`--surface chat`) Codex (`gpt-6.3-astra`, `ultra`) auditor directly operating the compiled `dist/` H5 webpage in headless Chromium Playwright across `1280×720` desktop and `390×844` mobile viewports.

| Round | Audited Build | P1 Mean | P2 Mean | P3 Mean | P4 Mean | Passing / 28 | Overall Mean | P0 / P1 / P2 | Key Outcome |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | :---: | --- |
| **R1** | `d585a2d` | 7.69 | 7.11 | 7.44 | 7.07 | 0 / 28 | 7.33 | 0 / 5 / 11 | Baseline audit after haptics/telemetry; exposed 5 P1s + 11 P2s ([ROUND1_PLAYTEST_AUDIT.md](ROUND1_PLAYTEST_AUDIT.md)) |
| **R2** | `d0037c3` | 8.54 | 8.43 | 8.41 | 8.27 | 15 / 28 | 8.41 | 0 / 1 / 5 | Fixed all 16 R1 issues; surfaced 1 new P1 (`R2-01` early win-card tap) ([ROUND2_PLAYTEST_AUDIT.md](ROUND2_PLAYTEST_AUDIT.md)) |
| **R3** | `2a38544` | 8.43 | 8.74 | 8.66 | 8.81 | 24 / 28 | 8.66 | 0 / 0 / 3 | Closed `R2-01` & `R2-02` (`P0=0, P1=0` achieved from R3 onward) ([ROUND3_PLAYTEST_AUDIT.md](ROUND3_PLAYTEST_AUDIT.md)) |
| **R4** | `ccbb27f` | 8.63 | 8.84 | 8.84 | 8.87 | 26 / 28 | 8.80 | 0 / 0 / 3 | Inline offline favicon, zero covered `+5` pixels, Night 3 fork, key rotation ([ROUND4_PLAYTEST_AUDIT.md](ROUND4_PLAYTEST_AUDIT.md)) |
| **R5–R8** | `0015692` → `6049839` | 8.29–8.51 | 8.87–8.94 | 8.89–8.94 | 8.83–8.90 | 23–25 / 28 | 8.74–8.83 | 0 / 0 / 4–5 | Added `OTHER DOCK` mastery challenge, `1 LEFT` beacon, `win_crown` 42-osc bells, 1/2/3-beat haptic signatures, fixed `NEXT` + Otter clearance, zero N20 popup overlap |
| **R9** | `9e7e634` | 8.71 | 8.93 | 8.93 | 8.83 | 27 / 28 | 8.85 | 0 / 0 / 2 | Added Balatro `charm_proc` chimes/pulses, mastery chip, 0.55s ribbon handoff, inspectable charm tooltips ([ROUND9_PLAYTEST_AUDIT.md](ROUND9_PLAYTEST_AUDIT.md)) |
| **R10** | `5c5d578` | 8.73 | 8.93 | 8.91 | 8.84 | 27 / 28 | 8.85 | 0 / 0 / 3 | Restricted anchor relocation to non-adjacent starts (`72/72` adjacent dock sails) ([ROUND10_PLAYTEST_AUDIT.md](ROUND10_PLAYTEST_AUDIT.md)) |
| **R11** | `eedc18e` | 8.41 | 8.86 | 8.90 | 8.80 | 27 / 28 | 8.74 | 0 / 0 / 3 | Upgraded Night 2 (`Honeycomb Quay`) to horizontal diamond + center fork (`33/30/29/20`, `36` crown), Night 3 `START` ghost reveal, 10px post-modal hover guard ([ROUND11_PLAYTEST_AUDIT.md](ROUND11_PLAYTEST_AUDIT.md)) |
| **R12** | `2488b32` | 8.67 | 8.86 | 8.90 | 8.71 | 26 / 28 | 8.79 | 0 / 0 / 3 | Added forced-chain click-ahead auto-sail (`32/32`), `NIGHT X/20`, persistent Crown counter, live `score/36★` crown HUD, armed `Twin Windmill` gold `×3` badges, HUD tooltips ([ROUND12_PLAYTEST_AUDIT.md](ROUND12_PLAYTEST_AUDIT.md)) |
| **R13** | `d0e8fa3` | 8.43 | 8.80 | 8.90 | 8.70 | 26 / 28 | 8.71 | 0 / 0 / 3 | Added Chapter 2 Night 4 early-multiplier Fog (`-3/-2`) + Rapid (`A>B`) twist, universal `1st +2` Golden Oar & zero-floor fog, pre-warmed sprite atlas ([ROUND13_PLAYTEST_AUDIT.md](ROUND13_PLAYTEST_AUDIT.md)) |
| **R14** | `f696e97` | 8.80 | 8.77 | 8.90 | 8.77 | **28 / 28** | **8.81** | **0 / 0 / 2** | Added `👑` crown icon on `OTHER DOCK` button, purple `#E9D5FF` undo chevron, non-shrinking high-water scenery atlas → **First 28/28 `PLAYTEST_CERTIFIED`** ([ROUND14_PLAYTEST_AUDIT.md](ROUND14_PLAYTEST_AUDIT.md)) |
| **R15** | `3643bc1` | **8.89** | **8.76** | **8.90** | **8.71** | **28 / 28** | **8.81** | **0 / 0 / 3** | Added **Global Rule #9** (Night 1 3-step interactive onboarding + animated hand + `SKIP` + N2–N4 debut ribbons + top-bar `?` 4-card pure-vector visual Rules Modal with Pause/Resume & `REPLAY TUTORIAL`) → **Final Rule #9 `PLAYTEST_CERTIFIED`** ([ROUND15_PLAYTEST_AUDIT.md](ROUND15_PLAYTEST_AUDIT.md)) |

---

## 3. Resolution Summary of All P1 Defects & Global Rule #9 Gates

| ID | Category / Severity | Original Issue | Verified Fix & Commit | Round 15 Status |
| --- | --- | --- | --- | :---: |
| `R1-01` | P1 Persistence | Reloading Night 4 reset to Night 1 without charms | Versioned `CampaignCheckpoint` with completed-win, pending charm deal, career stars, career crowns & legacy N2–N4 replay compatibility (`d0037c3`, `2a38544`, `2488b32`, `90973ed`) | **FIXED** |
| `R1-02` | P1 Guided Recovery | Undo → Hint repeated losing edge or suggested illegal edges | Legal continuation check + exact longest winnable prefix `REWIND -N` / `RESTART` button (`d0037c3`) — **10/10 guided recoveries PASS** | **FIXED** |
| `R1-03` | P1 Mobile Drag Back | 180ms lock dropped rapid single/double reverse drags | Spatial midpoint-deadband reversal (`d0037c3`) — **5/5 one-span (120–147 ms), 5/5 two-span (220–244 ms), 24/24 slow returns PASS** | **FIXED** |
| `R1-04` | P1 Thumb Occlusion | 48px mobile thumb covered 53–90% of active preview bounds | Top thumb-safe live formula pill + neighbor displaced tags (`d0037c3`, `0015692`) — **0 / 6,577,774 active formula pixels covered** | **FIXED** |
| `R1-05` | P1 Charm Math Clarity | Stacked charm payouts (Jar/Clover/Echo/Windmill) were opaque | Worked equations on every charm card, 140–220ms sequential arithmetic beats, Balatro `charm_proc` chime/pulse, armed gold `×3` bridge signs, inspectable plaques (`d0037c3`, `2a38544`, `9e7e634`, `2488b32`) | **FIXED** |
| `R2-01` | P1 Win-Card Guard | Early tap during 260ms win-card reveal triggered hidden Replay | Full pointer, keyboard, and debug-target gating on `isWinCardInteractive()` (`2a38544`) — **30/30 hidden taps blocked, 4/4 visible taps advanced once** | **FIXED** |
| `Rule #9A` | Global Gate (P1) | First-level interactive onboarding required for zero-prior-knowledge newcomers | Non-blocking Night 1 3-step spotlight + animated gliding hand gesture + `STEP 1–3` banner + `SKIP` + Night 2–4 debut micro-tips (`3643bc1`) — **4/4 frame-1 direct play, 0 drag overlap, SKIP persists** | **PASS** |
| `Rule #9B` | Global Gate (P1) | Persistent top-bar `?` button & illustrated Rules Modal with pause/resume & tutorial replay | Persistent top-bar `?` button (132 HUD states, **0 clipped pixels**) opening 4-card pure-vector `HOW TO PLAY` modal (`SAIL & SWEEP`, `CROSS ALL & ORDER`, `RAPIDS, FOG & DOCKS`, `CHARMS & CROWNS`), pausing `elapsedSec` (`0` drift across 613–784 ms), cancelling drag/auto-sail, 12/12 close/resume modes, `REPLAY TUTORIAL` preserving 20 stars & crowns, storage-denial safe (`3643bc1`) | **PASS** |

---

## 4. Certified Telemetry & Quality Evidence (Round 15)

- **Browser & Network Hygiene**: **415** archived Chromium documents, **830 / 830 HTTP 200**, **0** HTTP/404 errors, **0** failed requests, **0** console errors, **0** uncaught page exceptions.
- **Exact DFS Solver & Campaign Coverage**:
  - `node scripts/solve_levels.mjs`: **20 / 20 PASS** (0 charms, 0 truncations, `10.86 ms` total, 10,000 Monte Carlo walks).
  - Full 20-Night Mobile Touch Campaigns: **2/2 PASS** — Standard (`6,093 / 235`, 201 touches) and Master Crown (`9,760 / 235`, 214 touches), both with 20/20 three-star wins, 0 undos, 0 misclicks, and verified Replay + reload retaining all 20 star records & crowns.
  - Night 4 Early-Multiplier Fog + Rapid Twist: **48 / 48** routes verified across 0-charm, Twin Windmill (`68 vs 48`), Clover (`58 vs 48`), and universal Golden Oar (`54 vs 44`).
  - Adjacent-dock sailing: **90 / 90**; Click-ahead auto-sail: **32 / 32** chains & **16 / 16** interruptions; Blocked one-way currents: **12 / 12**; Legacy Night 2/3/4 checkpoint restores: **14 / 14**.
- **Web Audio Telemetry**: **7,930** logged audio cues across 11 cue types (`marimba_add` 3,385, `wind_chime_mul` 1,257, `charm_proc` 876, `click` 600, `fog_sub` 555, `win` 504, `water_splash` 267, `undo` 258, `charm_pick` 91, `dizzy` 81, `win_crown` 56). Peak logged gain **`0.184 <= 0.85`**; Web Audio analyser peak **`0.341486`** across **1,543** windows (**0** clipping); **12 / 12** blur/hidden transitions dropped master gain to `0` and resumed cleanly at `0.8`.
- **Haptics Telemetry (`navigator.vibrate`)**: **6,151 / 6,151** native spy matches across 10 rhythmic waveforms (tap `[10]`, hit/undo `[16]`, charge `[12,24,14]`, plain `×2` `[14,14,18,14,24]`, strong `×3` `[20,16,26,16,36]`, charm pick `[18,28,36]`, charm proc `[12,20,14,18,22]`, win `[25,45,55]`, crown `[25,40,55,40,75]`, fail/blocked `[40,30,40]`). **0 / 5,822** intervals `< 50 ms` on BOTH game log clock (`min 55 ms`) and native API clock (`min 55.3 ms`).
- **Frame Stability & Visual Clearance**:
  - Isolated SwiftShader N15–20 (**47 runs, 520 / 520 bridges, 15,773 rAF intervals**): pooled **p50 = `16.7 ms`**, **p95 = `33.3 ms`** desktop / **`16.8 ms`** mobile, high-water scenery atlas reused cleanly with zero shrinking/reallocation, **0** missed inputs.
  - Win-Card Otter Clearance: **>= 65 px** desktop / **>= 56 px** mobile across **1,507** victory frames (floor `24 px`).
  - Pixel-Mask Zero-Overlap Audits: **0 / 48,227** covered `+5` pixels on Night 12; **0 / 14,374** popup pairs overlapping on Night 20; **0 / 709,661** clipped HUD pixels across 132 states; **0 / 103,119** clipped Rules Modal text pixels across desktop & mobile.

---

## 5. Key Archived Visual Evidence (`games/005-firefly-canals/qa_report/`)
- **Rule #9A Interactive Onboarding**: `r15_blind_open.png`, `r15_motion_phone_hand9.png`, `r15_motion_phone_n1after.png`, `r15_motion_phone_step3.png`, `r15_motion_phone_n4.png`
- **Rule #9B `?` Visual Rules Modal**: `r15_rules_ink_desktop_vectors.png`, `r15_rules_ink_phone_vectors.png`, `r15_blind_book.png`
- **Gameplay, Charms, Crowns & Finale**: `r15_blind_crown.png`, `r15_blind_n3win.png`, `r15_blind_n4win.png`, `r15_hud_double_phone_master9760.png`, `r15_campaign_crown_final_master.png`, `r15_p3_win_fireworks.png`
- **Detailed Independent Audit Reports**: `ROUND1_PLAYTEST_AUDIT.md` through `ROUND15_PLAYTEST_AUDIT.md` + `r15_summary.json`
