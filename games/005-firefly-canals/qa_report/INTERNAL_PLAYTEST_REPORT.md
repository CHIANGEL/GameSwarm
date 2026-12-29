# Internal 4-Persona Playtest Certification Report (v3.0 · Global Iron Rule #11): `005-firefly-canals` — Firefly Canals（萤河灯市：四则一笔画）

- **Certification Verdict**: **`PLAYTEST_CERTIFIED` (v3.0 Rule #11 Round 2)**
- **Certified Source Commits**: `231e083` (Worker V3-D Rule #11 Core) + **`01f465c50578e5cfbbb6b59f00b437763a57c1dc`** (Worker V3-E Direct Radial Spotlight SwiftShader Fix, Intact Glove, Dead-End Title & Fresh Workspace Dual Builds)
- **Independent Rule #11 Audit Commits**: `8505aca` (Rule #11 R1 `NEEDS_REWORK`: 26/28, `8.65/10`, 2 P1 + 2 P2) → **`61cab16088434552b657aef992ebe4b24bfc3f90`** (Rule #11 R2 **`PLAYTEST_CERTIFIED`**: [v3_rule11_r2_audit.md](v3_rule11_r2_audit.md) · [v3_rule11_r2_summary.json](v3_rule11_r2_summary.json))
- **Dual-Platform Workspace Bundles**:
  - `dist/` (offline): **186,768 bytes** (`index-Dx-BVhCX.js`, `check_bundle.py .` **0 errors, 0 warnings** · `test_persistence.mjs` **6/6 PASS**)
  - `dist-crazygames/` (CrazyGames): **186,845 bytes** (`index-Dx-BVhCX.js`, `check_bundle.py . --platform crazygames` **0 errors, 0 warnings** · `test_persistence.mjs` **6/6 PASS**)
- **Final Certified Score**: **28 / 28 cells >= 8.5 / 10** · **Overall Mean `8.82 / 10`** · **Minimum Cell `8.5`** · **`P0 = 0, P1 = 0, P2 = 0`**

---

## 1. Rule #11 Round 2 Independent 4-Persona × 7-Dimension Scorecard

| Persona | Visual Fit | 3s Clarity | Controls | Juice & Perf | Audio | Haptics | Flow & Replay | Mean | Pass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **P1 · Dual-Viewport Newcomer** | 9.0 | 8.9 | 8.9 | 8.8 | 8.8 | 8.6 | 8.6 | **8.80** | **7/7** |
| **P2 · Mobile One-Hand Commuter** (`390×844`) | 8.8 | 8.8 | 9.1 | 8.9 | 8.6 | 8.8 | 8.7 | **8.81** | **7/7** |
| **P3 · Puzzle & Audiovisual Connoisseur** | 9.1 | 8.7 | 9.0 | 9.1 | 9.2 | 8.8 | 9.0 | **8.99** | **7/7** |
| **P4 · Adversarial QA Breaker** | 8.7 | 8.5 | 8.8 | 8.5 | 8.9 | 8.8 | 8.6 | **8.69** | **7/7** |
| **Overall Mean** | **8.90** | **8.73** | **8.95** | **8.83** | **8.88** | **8.75** | **8.73** | **8.82** | **28/28** |

---

## 2. Rule #11 Round 1 → Round 2 Defect Closure Matrix (4 / 4 CLOSED · 0 Open)

| ID | Orig. Sev. | Issue Caught in Rule #11 R1 (`8505aca`) | Rule #11 R2 Verification Result (`61cab16`) |
| --- | :---: | --- | --- |
| **FC11-01** | P1 | Workspace `dist/` & `dist-crazygames/` stale at old `175,201 / 175,278 B` | **CLOSED (PASS)**: Workspace bundles freshly built from `01f465c5` (`186,768 / 186,845 B`, `index-Dx-BVhCX.js`), SHA-256 verified before & after testing, all 4 Rule #11 telemetry groups present. |
| **FC11-02** | P1 | HQ 5-flag SwiftShader dropped to `200–500 ms` (`0/24`) after spotlight + `SKIP` without reload; live replay `0.78–0.95 Hz` | **CLOSED (PASS)**: Removed offscreen `destination-out` mask & `evenodd` clip; HQ 5-flag SwiftShader N1→SKIP→N35–40 **`24 / 24` PASS (`p95 <= 33.4 ms`)**, same-page 3-segment replay **`12 / 12` PASS (`p95 <= 33.4 ms`)**, live pulse **`3.34997–3.35004 Hz`**, follow-up stability **`32 / 32` PASS (`max 50.1 ms`)**. |
| **FC11-03** | P2 | Portrait N1 glove cuff showed brief gap passing `+3` sign due to `evenodd` clip | **CLOSED (PASS)**: `112` scene frames + `192` close-ups confirmed 100% continuous glove & cuff with 0 bridge-sign/formula occlusion. |
| **FC11-04** | P2 | Dead-end banner title `STUCK! NO BRIDGES LEFT` was ambiguous when bridges remained | **CLOSED (PASS)**: Updated to `STUCK! NO WAY OUT HERE` + 2-line fork-undo tip; zero text clipping on desktop & `390×844` mobile. |

---

## 3. Rule #11 & Zero-Regression Quantitative Certification Summary

| Dimension | Verdict | Verified Evidence (`v3_rule11_r2_summary.json`) |
| --- | :---: | --- |
| **1-Finger Ultra-Simple Controls** | **PASS** | `coreActionButtons === 0`, `oneFingerCompleteLoop === true`; `160 / 160` single-stroke clears (`1,604` bridges, `480` stars, `14,650` samples): `maxLagT = 0`, `maxJumpDeltaT = 0.1548`, `minCommitT = 0.8608`. |
| **Flashing Spotlight Onboarding & Rule #9** | **PASS** | Lv 1 Steps 1–3 (`dimAlpha = 0.56`) & debuts N2/3/6/9/11/12 (`dimAlpha = 0.50`), live HQ SwiftShader **`3.350 Hz`** dual gold/cyan pulse rings, intact glove, `SKIP` persistent, `?` 4-card modal pauses clock (`Δ=0`) & `REPLAY TUTORIAL` retains stars/crowns. |
| **16-Voice Polyphonic Audio & Impact Juice** | **PASS** | `8 / 8` N6/N40 2-second bursts strictly ascending `freqHz`, `DynamicsCompressorNode` active, **16 concurrent voices**, AudioWorklet PCM peak **`0.711502` / `0.779005 < 0.92`** (`0` clipping/non-finite). Hit-flash `1.0`, jelly bounce `0.88–1.379×`, particles `<= 240`, shockwaves `7–9`, HUD pop `1.167×`, drag-safe shake (`252` simultaneous frames `maxLagT = 0`). |
| **Haptics & Cold-Start Audio Hygiene** | **PASS** | **`2,285 / 2,285` (100%)** native `navigator.vibrate` match (min gap `55.1 ms`, `0` `< 50 ms`, `140` threshold unlocks); V3-02 mobile cold-start first-touch unlocks on release (`PCM = 0.4419`, `0` N2 leakage); `8 / 8` blur/hidden auto-mute zero sound/vibrate. |
| **40-Night Flow, Dual-Strategy Solver & Save SDK** | **PASS** | 40/40 Exact DFS, 0 truncations, 30/60/120 Hz identical, 0 unrecoverable dead ends, 0-charm 4-tier PASS + 80,000 charmed trials (`0/34 > 75%`); both `check_bundle.py` **0/0** & `test_persistence.mjs` **6/6**; empty-cloud `12/12` `0` idle writes; 9-method `save` bridge `8/8`; **0** HTTP 404 / console / page errors across 230 responses. |

---

## 4. Representative Archived v3.0 Visual Evidence (Strictly 6 PNGs)
- [v3_rule11_spotlight_lv1.png](v3_rule11_spotlight_lv1.png) — Mobile Lv 1 dark spotlight, `3.35 Hz` gold/cyan flashing rings, firefly dashed trail & intact gloved hand
- [v3_rule11_spotlight_lv6.png](v3_rule11_spotlight_lv6.png) — Desktop Lv 6 `÷2` Cyan Whirlpool debut dark spotlight & flashing pulse rings
- [v3_rule11_impact_burst.png](v3_rule11_impact_burst.png) — Desktop Night 40 climax shockwave rings, dense firefly/water particles, lighthouse hit-flash & HUD pop
- [v3_desktop_select.png](v3_desktop_select.png) — Desktop 4-Chapter 40-Night Level Select Modal
- [v3_desktop_finale_lv40.png](v3_desktop_finale_lv40.png) — Desktop `ALL 40 NIGHTS!` victory finale & `OTHER DOCK` mastery
- [v3_mobile_rules.png](v3_mobile_rules.png) — Mobile `?` 4-card Visual Rules Modal
