# Dead-Track Reload (`012-dead-track-reload`) — v3.0 Delivery Report

- **Project**: `012-dead-track-reload` (**Dead-Track Reload** / 三道突围：卡通越野弹雨)
- **Edition**: **v3.0** — Ultra-Simple 1-Finger Controls + Continuous Auto-Fire Bullet-Storm + Dark Spotlight Flashing Onboarding + 16-Voice Layered Impact Audio + 40-Level Golden Sawtooth Flow + Shared Cross-Platform Save SDK + High-CTR 16:9 Portal Cover
- **Branch**: `game/012-dead-track-reload`
- **Build Artifact**: `assets/index-BiNFTQyk.js` (`SHA-256: 4670b376439c035ab50b0332006da0b54d106c3d533cea9c3a5db200f1a93bd9`)
- **Certification Verdict**: **`PLAYTEST_CERTIFIED`** (Independent Blind Round 3 — **28/28 cells ≥ 8.5**, min **8.5**, mean **8.736**, **P0 = 0**, **P1 = 0**, **P2 = 1** non-blocking cosmetic `R3-01`)

---

## 1. Global Iron Rule #11 Overhaul Summary (Addressing Direct Owner Playtest Critique)

1. **Ultra-Simple 1-Finger Control Path (Zero Combat Action Buttons)**
   - Completely removed `#btn-fire`, `#btn-left`, `#btn-right`, and the bottom multi-button combat deck (`0` combat buttons in DOM).
   - **One action only = steer lanes**: continuous single-finger drag (`30 px` threshold, fluid cross-two-lane sweep without lifting), direct lane-third taps, and optional desktop mouse drag + `A/D`/`←→` keyboard steering.
   - Clean non-blocking bottom slide-rail indicator (`SLIDE TO STEER · AUTO-FIRE ON`) that gently fades once steering is learned; **0 mis-taps** verified across desktop & mobile.

2. **Continuous High-RPM Auto-Fire Bullet-Storm + Shootable Flip/Evo Gates + Overdrive**
   - Roof turret **auto-fires continuously** from `z = 0` to finish (**never stalls or runs dry**): base `8.5` rounds/sec (`LV.1 TWIN SMG`) escalating across `LV.2 TRIPLE SHOTGUN`, `LV.3 HYPER MINIGUN`, `LV.4 PLASMA GATLING` + `PWR ×1..×10` + **2× Golden Overdrive Fever (`3.5s`, up to `36` rounds/sec)**!
   - Added **Shootable Blue Evo Gates** (`+1 → +4` + weapon tier evolution) and **Shootable Red→Blue Flip Gates** (`-2 → -1 → +1 BLUE!`), staggered zombie horde squads, explosive barrels, Prism Crystals (3-lane Z-lightning + instant 2× Overdrive), Armored Brutes, lane-hopping Stalkers, and 2/3-phase Chapter Bosses (`2.0–2.6s` continuous Boss bullet hail).
   - Exact steering-only routes average **689.65 rounds/level** (Lv 1: **315–333 continuous rounds**, max simulation fire gap `0.1333 s`).

3. **Dark Spotlight Cutout + High-Frequency Flashing Onboarding & Updated `?` Rules Modal**
   - Lv 1 features 4 guided beats (`dodge`, `shoot_gate`, `overdrive`, `boss_melt`) with a **zero-seam dark spotlight veil + live projected circular cutout** (`< 0.001 px` camera error, `≥ 4.01 px` portrait left-edge clearance), **dual gold/cyan high-frequency pulsing rings**, **animated sliding hand + flowing dashed trail**, **3D pulsing neon-gold runway chevrons & bouncing beacon**, plus 1-tap `SKIP`.
   - Non-blocking flashing cues on Lv 2 (`flip_gate`, `barrel_chain`) and first-encounter stages (Lv 10 Boss Weak Lane, Lv 11 Stalker, Lv 21 Heavy Brute).
   - Top-bar `?` opens the updated **4-card vector illustrated Rules Modal** (`0.0` z/time freeze drift, ESC/focus intact, `REPLAY TUTORIAL` cleanly restarts Lv 1 spotlight onboarding).

4. **16-Voice Anti-Clipping Layered Web Audio & Continuous Rhythmic Haptics**
   - Upgraded `src/audio/synth.ts` to **16 reusable concurrent voice paths across 4 compressed submix buses** (`DynamicsCompressorNode` `-14 dB`, `6:1`, soft-limiter): rapid micro-varied gunfire + rising pentatonic `gate_charge` chimes + `gate_flip` fanfare + 24-step climbing `kill_zombie` combo cascade + staggered multi-stage explosions + Overdrive shimmer.
   - Live AudioWorklet sampling verified **61–83 layered events per 2-second burst window**, sampled master peak **`0.577`** (`< 0.92`, **0 clipped samples**), and **0 mute/background leaks**.
   - Upgraded `src/audio/haptics.ts`: **13,380/13,380** native `navigator.vibrate` calls matched telemetry, continuous rhythmic `[6]` fire micro-pulses + distinct event waveforms (`gate_flip`, `overdrive_start`, `weapon_evolve`, `boss_phase_shift`, `kill_boss`), minimum gap **`80 ms`**, **0 pairs ≤ 5 ms**, **0 background leaks**.

---

## 2. 40-Level Golden Sawtooth Flow & Dual-Policy Solver Verification

Command: `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` → **exit 0 (byte-identical)** (`SHA-256: 4901886c0dd2e2ca54f490f22756bfff8b4cc5b1ab27f36901296271e980e2d6`).

- **Exact Solvability**: **40/40** steering-only zero-damage 3-star clears, **0** deadlocks, **0** barricade walls, **0** runtime errors.
- **Frame-Rate Independence**: **120/120** clears at `30/60/120 Hz` and **280/280** full state + event-identical replays across `20/30/60/90/120/144/165 Hz`; Endless verified **12 consecutive waves** across all 7 rates.
- **Dual-Policy Separation (20,000 seeded trials, 250/policy/level — 4/4 bands PASS)**:

| Level Band | Trials | `weakBot` Win Rate | `smartBot` Win Rate | Separation | Gate |
|---|---:|---:|---:|---:|:---:|
| `Lv 1–2` (`intro`) | 1,000 | `90.60%` | `100.00%` | `+9.40%` | PASS |
| `Lv 3–10` (`Ch 1`) | 4,000 | `43.55%` | `99.95%` | `+56.40%` | PASS |
| `Lv 11–30` (`Ch 2–3`) | 10,000 | `21.26%` | `89.72%` | `+68.46%` | PASS |
| `Lv 31–40` (`Ch 4`) | 5,000 | `16.08%` | `75.76%` | `+59.68%` | PASS |

---

## 3. Dual Builds, Shared Save SDK & Portal Cover Art

| Check | Offline (`dist/`) | CrazyGames (`dist-crazygames/`) |
|---|---:|---:|
| Total Bundle Size (`index.html` + `index-BiNFTQyk.js`) | `758,047 B` (`758.0 KB`, gzip `211.5 KB`) | `758,122 B` (`758.1 KB`, gzip `211.5 KB`) |
| `qa/check_bundle.py` | **PASSED (0 errors, 0 warnings)** | **PASSED (0 errors, 0 warnings)** |
| `qa/test_persistence.mjs` (`shared/save-sdk`) | **PASS 6/6** | **PASS 6/6** |
| Portal Cover Art (`cover.jpg`, outside `dist/`) | `1280×720` JPEG, `122.5 KB`, registered in `GAME_META.json` | — |

---

## 4. Independent Blind 4-Persona Certification (`PLAYTEST_CERTIFIED`)

Three independent blind Codex (`gpt-6.3-astra`, `--surface chat`) rounds audited both `dist/` and `dist-crazygames/` on Desktop `1280×720` and Mobile `390×844` (`hasTouch + isMobile`):

- **Round 1** (`index-CJTSU9Hu.js`): `15/28`, min `7.6`, avg `8.43`, `P0=0, P1=1, P2=2` → `REJECTED_FOR_FIXES` (`V3-01` SwiftShader transition stalls, `V3-02` portrait left-edge ring clip, `V3-03` Lv 10 Boss bar covering `RICOCHET!`).
- **Round 2** (`index-cEHQCMv4.js`): `25/28`, min `7.9`, avg `8.66`, `P0=0, P1=1, P2=1` → `REJECTED_FOR_FIXES` (`V3-02` & `V3-03` CLOSED; `z=15..75` spotlight `<= 33.4 ms`; `V3-01` narrowed to `z < 1` cold/replay entry; new `R2-04` Lv 21 boss coaching tip).
- **Round 3** (`index-BiNFTQyk.js`): **`28/28 ≥ 8.5`**, **min `8.5`**, **mean `8.736`**, **`P0 = 0`, `P1 = 0`, `P2 = 1`** (cosmetic `R3-01`) → **`PLAYTEST_CERTIFIED`**.
  - **Isolated SwiftShader Frame Pacing (`V3-01` CLOSED)**: 20 isolated runs (**25,291 rAF intervals**), **0 stalls ≥ 550 ms**, **0 consecutive slow chains > 50.5 ms** (including `z = 0–1` cold PLAY and `Rules → Replay Tutorial`), spotlight `z = 15–75` **≤ 33.4 ms**, **`Δ layout = 0`**.
  - **All Previous Defects Closed**: `V3-01`, `V3-02` (`≥ 4.01 px` clearance, 0 seams), `V3-03` (`37 px` desktop / `28.73 px` mobile clearance), `R2-04` (4/4 Lv 21 tailored `HYPER MINIGUN (PWR ×6)` + LV.4 gate + Prism coaching), `R1-01` (12/12 background lockout, 0 leaks).
  - **Zero Errors & Palette Hygiene**: `0` console errors, `0` page errors, `0` failed requests, `0` HTTP errors, `0` `#83FFE7` pixels across all 128 scanned PNGs.

### Round 3 Final Scorecard (28/28 ≥ 8.5 · Mean 8.736)

| Persona | Visual Fit | 3s Clarity | Controls | Animation / Juice | Audio | Haptics | Replay |
|---|---:|---:|---:|---:|---:|---:|---:|
| New player | 8.8 | 8.9 | 9.1 | 8.9 | 8.7 | 8.6 | 8.7 |
| Mobile commuter | 8.6 | 8.6 | 9.0 | 8.8 | 8.7 | 8.6 | 8.6 |
| Audiovisual veteran | 8.5 | 8.6 | 8.9 | 9.1 | 8.8 | 8.7 | 8.6 |
| Adversarial QA | 8.6 | 8.6 | 8.9 | 8.7 | 8.7 | 8.7 | 8.6 |

---

## 5. Retained QA Artifacts (`qa_report/` — 6 Representative PNGs Only)

- [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md)
- [qa_report/cert_result.json](qa_report/cert_result.json)
- [qa_report/solver_report.json](qa_report/solver_report.json)
- 6 retained representative screenshots:
  - `qa_report/v3_desktop_lv1_spotlight.png`
  - `qa_report/v3_desktop_overdrive_flip.png`
  - `qa_report/v3_desktop_ch4_boss.png`
  - `qa_report/v3_mobile_lv1_spotlight.png`
  - `qa_report/v3_mobile_gameplay_storm.png`
  - `qa_report/v3_mobile_rules_modal.png`
