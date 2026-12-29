# Dead-Track Reload (`012-dead-track-reload`) — v3.1 Dual-Certified Delivery Report

- **Project**: `012-dead-track-reload` (**Dead-Track Reload** / 三道突围：卡通越野弹雨)
- **Edition**: **v3.1** — Dual-Certified Release (**`PLAYTEST_CERTIFIED` 8.79/10** + **`OPEN_BETA_CERTIFIED` 8.78/10**)
- **Branch**: `game/012-dead-track-reload`
- **Shipped Bundle (Identical Across Both Certifications)**: `assets/index-BAQlgAHp.js` (`SHA-256: 560df22a44306c4267ce8ea84df20d66da15e928a79fd2df23f3a70ba83a1f09`)

---

## 1. Dual-Certificate Release Summary (Global Iron Rule #12)

| Gate | Verdict | Score | Hard Thresholds | Report |
|---|---|---:|---|---|
| **Internal QA (`docs/INTERNAL_PLAYTEST_PROTOCOL.md`)** | **`PLAYTEST_CERTIFIED`** | **8.789 / 10** (`28/28 ≥ 8.5`, min `8.5`) | `P0 = 0`, `P1 = 0`, `0` browser/HTTP errors, `25,362` frames `0` stalls / `0` slow pairs, `12/12` spotlight `≤ 33.4 ms`, `Δlayout = 0` | [qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [cert_result.json](qa_report/cert_result.json) |
| **Simulated Open Beta & Viral Marketing (`docs/SIMULATED_OPEN_BETA_PROTOCOL.md`)** | **`OPEN_BETA_CERTIFIED`** | **8.783 / 10** (`6/6 ≥ 8.5`, min `8.5`) | `P0 = 0`, `P1 = 0`, Desktop/Mobile `TTI = 370 / 348 ms`, **`timeToFirstDopamineHitMs = 4,233 / 4,347 ms`** (`≤ 10,000 ms`), `timeToOverdriveMs = 7,916 / 7,932 ms` | [qa_report/OPEN_BETA_REPORT.md](qa_report/OPEN_BETA_REPORT.md) · [open_beta_audit.json](qa_report/open_beta_audit.json) |

---

## 2. First-10-Second Hook & Viral Marketing Upgrades Landed in v3.1

1. **Sub-400 ms Instant First 3D Scene + Async CrazyGames SDK (`OB1-01` CLOSED)**:
   - Decoupled live 3D title rendering (canyon, blue buggy, shootable gates, PLAY) from synchronous CrazyGames SDK download & cloud hydration via `<script async id="cg-sdk">` + pre-hydration preview render, while strictly gating `window.__GAME_DEBUG__` and gameplay start on SDK load + `await save.init()` (`test_persistence.mjs` 6/6 PASS on both targets!).
   - Real-world cold first paint dropped from `1,530 ms` (v3.0) / `819–981 ms` (live CrazyGames SDK) down to **`332.6–409.4 ms`** across BOTH offline and live-SDK CrazyGames (5+5 desktop & portrait), showing the complete 3D truck, gates & PLAY by **`t=01s`**!
   - Added **zero-friction title-road drag-to-start** (`>= 24 px` swipe immediately launches Lv 1 and steers into that lane!).
2. **4-Second Daylight Barrel Explosion + Sub-8s 3-Lane Prism Overdrive (`OB1-02` CLOSED)**:
   - Lifted the dark spotlight dimming veil (`blocking = false`, `slowMoFactor = 1.0`) the instant the player aligns into the highlighted lane, keeping pulsing rings & 3D runway glowing in bright desert sunlight.
   - Added an explosive left-lane barrel + squad on the very first swipe (`BOOM ×8` at **`4,233 ms` desktop / `4,347 ms` mobile** — **`2,692 ms`** on direct road drag!), bright Shotgun evolution (`PWR ×5` at `~6.25 s`), and **25-kill 3-lane golden Z-lightning + 2× Overdrive at `7,916 / 7,932 ms`**!
3. **Unbroken Pre-Boss Combo Continuity (`OB1-04` CLOSED)**:
   - Added vanguard zombie packs ahead of Lv 1 & Lv 2 Bosses so skilled routes carry unbroken streaks straight through Boss shatter (`×74` / `×77` on Lv 1, `×63` / `×71` on Lv 2).
4. **Branded Viral Flex Victory Card (`OB1-05` CLOSED)**:
   - Upgraded victory overlay into a screenshot-ready branded challenge card: **`DEAD-TRACK RELOAD · LV.N`**, giant **`MAX COMBO ×N`**, **`S+ PERFECT` / `ZERO HITS`**, dynamic **`CAN YOU BEAT ×N?`** challenge ribbon, and instant 1-tap **`NEXT`** (`11 ms` to Lv 2), with zero overflow on `390×844` and `1280×720`.
5. **High-CTR Faithful v3.1 16:9 Portal Cover (`OB1-03` CLOSED)**:
   - Replaced outdated v2.0 ammo cover with a live-engine staged 1280×720 JPEG ([cover.jpg](cover.jpg), `166.4 KB`, outside `dist/`) featuring the blue buggy spraying auto-fire tracers, `LV.2 SHOTGUN +4` Blue Gate, `-2` Red Flip Gate, explosive barrel, surging zombies, 3-lane Prism Z-lightning, and **`SLIDE TO STEER ★ AUTO-FIRE BULLET STORM!`**.
6. **Portrait Non-Boss Callout Clearance (`QA31-01` CLOSED)**:
   - Shifted portrait non-boss stacked callouts cleanly below the mobile progress strip (`22.23–25.24 px` clearance on Lv 1/2/34, `0` overlap) while preserving desktop & portrait Boss bar clearance (`37 / 33.4 px`).

---

## 3. Open Beta & Marketing Final Scorecard (`OPEN_BETA_CERTIFIED` · Mean `8.783 / 10`)

| Dimension | Score | Verified Real-Time Evidence (`index-BAQlgAHp.js`) |
|---|---:|---|
| `first_3s_hook` | **8.6** | `TTI = 370 / 348 ms`, truck + gates + PLAY visible at `t=01s`, driving by `t=02s` |
| `ten_second_dopamine` | **9.3** | Daylight `BOOM ×8` at `4,233 / 4,347 ms`, Shotgun at `~6.25 s`, 3-lane 2× Overdrive at `7,916 / 7,932 ms` |
| `zero_friction_flow` | **8.9** | 0 combat buttons, 1-finger continuous drag + lane taps + 24 px title road drag, 0 mis-taps |
| `one_more_try_pull` | **8.6** | Unbroken `×74` / `×63` combos through Boss shatter, `NEXT` in `11 ms`, Lv 2 Red→Blue flip escalation |
| `ctr_promise_delivery` | **8.5** | Live-engine `cover.jpg` matches steering, auto-fire, barrel blast, gates & lightning in Lv 1 |
| `viral_ua_clipability` | **8.8** | Branded `DEAD-TRACK RELOAD · LV.N` + `S+ PERFECT` + `CAN YOU BEAT ×74?` card & mute-readable 3-lane wipe clip |

---

## 4. Zero-Regression Technical & Formal Fleet Gates

- **Dual Builds (`index-BAQlgAHp.js`)**:
  - `dist/`: `765.1 KB` (`gzip 213.6 KB`) → `check_bundle.py .` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs --dir dist` **PASS 6/6**
  - `dist-crazygames/`: `765.2 KB` (`gzip 213.7 KB`) → `check_bundle.py . --platform crazygames` **PASSED (0 errors, 0 warnings)** · `test_persistence.mjs --dir dist-crazygames` **PASS 6/6**
- **40-Level Golden Flow Solver (`qa_report/solver_report.json` — byte-identical)**:
  - **40/40** steering-only zero-damage 3-star clears, **0** deadlocks/walls/errors, **280/280** replays across `20–165 Hz`, **84/84** Endless waves (12 waves × 7 Hz).
  - **20,000 seeded trials — 4/4 bands PASS**: `Lv 1–2` `91.60% / 100%`, `Lv 3–10` `43.55% / 99.95%`, `Lv 11–30` `21.26% / 89.72%`, `Lv 31–40` `16.08% / 75.76%`.
- **Audio, Haptics & Stability**:
  - **16-voice polyphonic Web Audio**, master peak **`0.57683`** (`0` clipping), **0** mute/background leaks.
  - **Native `navigator.vibrate`** 100% matched, min interval **`80 ms`**, `0` pairs `≤ 5 ms`, **`R1-01` 12/12** locked per config, **80/80** three-star sampled browser clears, Endless Wave 6, **`0` `#83FFE7`**, **`0`** console/page/request/HTTP errors.

---

## 5. Archived QA Evidence (`qa_report/` — Clean & Zero `.webm`/`.mp4`)

- Internal QA (`PLAYTEST_CERTIFIED` 8.789): [INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · [cert_result.json](qa_report/cert_result.json) · [solver_report.json](qa_report/solver_report.json)
- Open Beta & Viral Marketing (`OPEN_BETA_CERTIFIED` 8.783): [OPEN_BETA_REPORT.md](qa_report/OPEN_BETA_REPORT.md) · [open_beta_audit.json](qa_report/open_beta_audit.json) · [open_beta_10s_desktop.jpg](qa_report/open_beta_10s_desktop.jpg) (`381 KB`) · [open_beta_10s_mobile.jpg](qa_report/open_beta_10s_mobile.jpg) (`384 KB`)
- 6 Internal Representative PNGs: `v3_desktop_lv1_spotlight.png`, `v3_desktop_overdrive_flip.png`, `v3_desktop_ch4_boss.png`, `v3_mobile_lv1_spotlight.png`, `v3_mobile_gameplay_storm.png`, `v3_mobile_rules_modal.png`
