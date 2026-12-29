# Internal 4-Persona Playtest Certification Report (v3.1 · Rule #12 Dual-Certified): `005-firefly-canals` — Firefly Canals（萤河灯市：四则一笔画）

- **Internal Certification Verdict**: **`PLAYTEST_CERTIFIED`** — **28 / 28 cells >= 8.5 / 10**, Mean **`8.83 / 10`**, Min `8.5`, **`P0 = 0, P1 = 0, P2 = 1`**
- **Companion Open Beta Verdict**: **`OPEN_BETA_CERTIFIED`** — **6 / 6 dims >= 8.5 / 10**, Mean **`8.78 / 10`**, **`P0 = 0, P1 = 0, P2 = 0`**, `timeToFirstDopamineHitMs` Desktop `4,271 ms` / Mobile `4,380 ms` ([OPEN_BETA_REPORT.md](OPEN_BETA_REPORT.md))
- **Certified Source Commit**: `4eedd9692cffedc8f6f703ff9005678344d7d7cb`
- **Certified QA Commits**: Open Beta R2 `3ca4beadd532fe9e89cc9e97f61465ab73bce795` · Internal Regression `fa5b22b761b65f9a9fb194bc6a6f4f4ca990d873` ([v3_rule12_playtest_audit.md](v3_rule12_playtest_audit.md) · [v3_rule12_playtest_summary.json](v3_rule12_playtest_summary.json))
- **Dual-Platform Workspace Bundles**:
  - `dist/` (offline): **192,084 bytes** (`index-CT1n9Thp.js`, `check_bundle.py .` **0 errors, 0 warnings** · `test_persistence.mjs` **6/6 PASS**)
  - `dist-crazygames/` (CrazyGames): **192,161 bytes** (`index-CT1n9Thp.js`, `check_bundle.py . --platform crazygames` **0 errors, 0 warnings** · `test_persistence.mjs` **6/6 PASS**)

---

## 1. Rule #12 Zero-Regression 4-Persona × 7-Dimension Scorecard (`fa5b22b7`)

| Persona | Visual Fit | 3s Clarity | Controls | Juice & Perf | Audio | Haptics | Flow & Replay | Mean | Pass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **P1 · Overseas Impatient Newcomer** | 9.1 | 8.9 | 9.1 | 9.0 | 8.8 | 8.6 | 8.8 | **8.90** | **7/7** |
| **P2 · Mobile One-Hand Commuter** (`390×844`) | 8.8 | 8.7 | 9.2 | 8.9 | 8.7 | 8.9 | 8.8 | **8.86** | **7/7** |
| **P3 · Audiovisual & Juice Connoisseur** | 9.0 | 8.7 | 9.0 | 9.2 | 8.9 | 8.7 | 8.8 | **8.90** | **7/7** |
| **P4 · Adversarial QA Breaker** | 8.6 | 8.6 | 8.5 | 8.7 | 8.7 | 8.6 | 8.9 | **8.66** | **7/7** |
| **Overall Mean** | **8.88** | **8.73** | **8.95** | **8.95** | **8.78** | **8.70** | **8.83** | **8.83** | **28/28** |

---

## 2. Companion Open Beta & Viral Marketing Scorecard (`3ca4bead` · `OPEN_BETA_CERTIFIED`)

| Dimension | Round 1 (`6806e9f`) | Round 2 (`3ca4bea`) | Status |
| --- | ---: | ---: | :---: |
| **1. First-3s Hook (`first3sHook`)** | 7.4 | **8.6** | **PASS (+1.2)** |
| **2. 10-Second Dopamine Hit (`tenSecondDopamineHit`)** | 8.6 | **9.1** | **PASS (+0.5)** |
| **3. Zero-Friction Flow (`zeroFrictionFlow`)** | 8.7 | **8.7** | **PASS** |
| **4. One-More-Try Pull (`oneMoreTryPull`)** | 8.8 | **9.0** | **PASS (+0.2)** |
| **5. CTR Promise Delivery (`ctrPromiseDelivery`)** | 7.6 | **8.6** | **PASS (+1.0)** |
| **6. Viral & UA Clipability (`viralUaClipability`)** | 7.1 | **8.7** | **PASS (+1.6)** |
| **Overall Open Beta Mean** | 7.87 | **8.78** | **6/6 PASS (0/0/0)** |

---

## 3. Full Zero-Regression Technical Proof Summary (`4eedd969`)
- **40-Night Dual-Strategy & Charmed Solver**: 40/40 Exact DFS, `0` truncations, `0` unrecoverable dead ends, 30/60/120 Hz identical, 0-charm 4-tier PASS + 80,000 charmed trials (`0/34 > 75%`, `N38 → N39 HARD`), byte-identical to `qa_report/solver_report.json`.
- **HQ 5-Flag SwiftShader Performance**: Serial N35–40 **`24/24` PASS**, same-page 3-segment replay **`12/12` PASS (`p95 <= 33.4 ms`)**, live pulse **`3.3448–3.3496 Hz`**.
- **1-Finger Controls & OB-01..03 Visual Safety**: `160/160` single-stroke wins, `56` drag-back undos (`maxLagT = 0`, `maxJumpDeltaT = 0.124677`, `minCommitT = 0.860539`); `2,501,520/2,501,520` frame-0 `#141B38` pixels; `1,532` glove frames `0 px` sign/bubble overlap; `991` boat-side multiplication pop frames `0` face/sign/HUD/thumb overlap; N12 `+5` `0` covered pixels; N20 `675` concurrent popup pairs `0` overlaps; min Otter win-card clearance `72.83 px`; `260 ms` win-card guard `32/32` blocked early taps.
- **16-Voice Audio, Haptics & Save SDK**: 16 concurrent voices with `DynamicsCompressorNode`, `5,041,920` AudioWorklet PCM samples peak **`0.701699`** (`0` clipping/non-finite), cold-start N2 `0` leak, native `navigator.vibrate` **`2,362/2,362` (100%)** (`0` `< 50 ms`), `8/8` blur/hidden auto-mute; both `check_bundle.py` **0/0** & `test_persistence.mjs` **6/6**, empty-cloud `12/12` `0` idle writes, 9-method `save` bridge PASS, retry `<= 139.7 ms`, **0** runtime errors.
- **Tracked Visual Evidence**: `6` `v3*.png` representative internal screenshots + `2` `open_beta_10s_*.jpg` real-time contact sheets (zero `.webm`/`.mp4` in repo).
