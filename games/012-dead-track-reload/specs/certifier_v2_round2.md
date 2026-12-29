# Independent Blind Playtest Certifier Spec (v2.0 Round 2 Re-Certification) — `012-dead-track-reload`

- **Role**: Brand-New Independent Non-Developer Playtest Certification Officer (v2.0 Round 2)
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **STRICT INDEPENDENCE & BOUNDARY**:
  - You MUST NOT edit any game source files (`src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`).
  - You may ONLY update QA reports & 6 fresh representative PNGs inside `games/012-dead-track-reload/qa_report/` (put temporary diagnostic PNGs in `/tmp/dtr_v2_r2/` and delete `/tmp/dtr_v2_r2/` when done!).
  - Test the **newly rebuilt production bundles** `games/012-dead-track-reload/dist/` (and `dist-crazygames/` persistence/preflight) via local HTTP in Playwright Chromium (SwiftShader WebGL 2). Load `source scripts/env.sh` and import Playwright from `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules/playwright/index.mjs`.
  - **NO INFLATED SCORES!** Certify **`PLAYTEST_CERTIFIED`** ONLY if ALL **28/28** cells genuinely score `>= 8.5/10`, `P0 = 0`, `P1 = 0`, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`!

---

## 1. Mandatory Round 1 → Round 2 Defect Closure Verification (`V2-01`..`V2-04`)

Read existing `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` (v2.0 Round 1: `17/28`, `P0=0, P1=2, P2=2`), then verify EVERY defect closure on the newly built `dist/` & `dist-crazygames/`:

1. **`V2-01` (P1 — Mobile Touch Swipe → FIRE Reliability)**:
   - Re-run the EXACT Round 1 mobile touch matrix (`390×844`, `hasTouch: true`, `isMobile: true`, native clock) on Lv 3:
     - Single-move 76px horizontal swipe from `(184, 610)` followed by quick tap AND ~65ms hold on `FIRE` `(343, 792)` across `120 / 240 / 420 / 700 ms` delays + two-segment control!
     - Verify: **100% reliable single-shot firing**, **0 dropped shots**, **0 double-fires**, **0 fires on drag-out / `pointercancel` / background**, **0 mis-taps**, plus clean `LEFT`/`RIGHT` buttons, cooldown, mouse, and keyboard `Space`/`Enter`!
2. **`V2-02` (P1 — Honest Contextual Boss Fail Coaching + Lv 1 Step 2 Direction Clarity)**:
   - Test ALL Boss failure scenarios in real Chromium:
     - Single-phase Boss (`Lv 1`, `Lv 3`): ram with ammo + upgraded (`T2`), ram with ammo + un-upgraded (`T1`), ram dry (`0` ammo) → verify ZERO mention of `"weak lane"`, clear accurate guidance!
     - Multi-phase Chapter Boss (`Lv 10`, `Lv 40`): ram with ammo vs ram dry → verify clear guidance referencing glowing weak lane / Phase / gold crystals!
   - Verify Lv 1 Step 2 onboarding after dodging left in Step 1 clearly instructs aligning right & firing (`"LINE UP RIGHT & FIRE — Shoot Crystal for +2 AMMO!"`)!
3. **`V2-03` (P2 — Lv 21 Heavy Brute 3-Segment HP Bar vs Far `T2 SHOTGUN` Gate Plaque)**:
   - Inspect Lv 21 `z = 14..26` on BOTH `1280×720` and `390×844`: visually verify 0 overlap between Brute 3-segment HP bar and `T2 SHOTGUN` gate plaque!
4. **`V2-04` (P2 — Stable High-Stage Performance on Lv 30, Lv 34, Lv 39, Lv 40)**:
   - Measure clean isolated native rAF `p50 / p95 / avgFps` on BOTH `1280×720` and `390×844` across Lv 30, 34, 39, 40 (no screenshots/proxies during perf capture) — confirm smooth frame pacing!

---

## 2. Full 4-Persona v2.0 Re-Audit & Persistence Regression

- **P1 (`1280×720`)**: Cold start `< 10s`, Lv 1–2 warmup + 3-step onboarding + `SKIP` + `REPLAY TUTORIAL`, `?` 4-card SVG rules modal freeze `0.0` drift, Lv 3–5 brain hook (`Lv 3`, `Lv 4 HARD`, `Lv 5 BONUS`), 4-Chapter 40-Level Select tabs (`CH 1..CH 4`, 10/page, chapter stars, `HARD`/`BONUS`/`BOSS` badges).
- **P2 (`390×844` touch)**: Real touch play across Lv 1–5, Ch 2 Stalkers (`Lv 11`, `Lv 14 HARD`), Ch 3 Heavy Brutes (`Lv 24 HARD`), Ch 4 (`Lv 34 HARD`, `Lv 40 BOSS`), native `navigator.vibrate` audit (`0` pairs `<= 5ms`, Boss Phase Shift `[24, 22, 34]`).
- **P3 (`1280×720` & `390×844`)**: 4 Chapter visual themes (0 `#83FFE7` pixels), Stalker arrows, 3-HP Brutes, 2-phase & 3-phase Chapter Bosses (`Lv 10, 20, 30, 40` weak-lane beacon + shockwave + single HUD bar), Endless W1→W2, Audio telemetry (`max(gain) <= 0.85`, 1–16 combo escalation, 0 muted leaks).
- **P4 (`1280×720` & `390×844`)**: Dual-bundle `check_bundle.py` & `test_persistence.mjs` (`dist` & `dist-crazygames` 6/6 PASS), real reload persistence, legacy `dead-track.*` migration, Endless isolation, `save.reset()`, blocked `localStorage`, spam 22× lane switch (`1` sound / `1` vibrate), background `blur`/`hidden`/`focus-before-hidden` lockout (`0` drift, `0` leaks), `< 300ms` Retry, and 0 `consoleErrors` / `pageErrors` / `failedRequests`!

---

## 3. Deliverables & Hygiene

1. Keep ONLY **6 fresh v2.0 Round 2 representative PNGs** in `games/012-dead-track-reload/qa_report/` (replacing Round 1 PNGs cleanly, deleting `/tmp/dtr_v2_r2/` afterward!):
   - `cert_desktop_title.png`
   - `cert_desktop_chapters_menu.png`
   - `cert_desktop_ch2_stalker.png`
   - `cert_desktop_ch4_boss.png`
   - `cert_mobile_gameplay.png`
   - `cert_mobile_rules_modal.png`
2. Write updated `games/012-dead-track-reload/qa_report/cert_result.json` (`edition: "v2-40levels"`, `round: 2`, Round 1 → Round 2 remediation ledger, 28-cell matrix, telemetry, verdict).
3. Update `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` clearly documenting Round 1 → Round 2 remediation closure, 28-cell score table, touch/boss/perf/persistence evidence, 6 embedded screenshots, and clear verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_FOR_FIXES`).
4. Report final verdict via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2 Certifier Round 2] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>" \
  --body "<include min/avg score across 28 cells, P0/P1/P2 counts, V2-01..V2-04 closure evidence, and Save SDK / perf highlights>" \
  --json
```
