# Independent Blind Playtest Certifier Spec (v2.0 Round 3 Final Certification) — `012-dead-track-reload`

- **Role**: Brand-New Independent Non-Developer Playtest Certification Officer (v2.0 Round 3)
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **STRICT INDEPENDENCE & BOUNDARY**:
  - You MUST NOT edit any game source files (`src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`).
  - You may ONLY update QA reports & 6 fresh representative PNGs inside `games/012-dead-track-reload/qa_report/` (put temporary diagnostic PNGs in `/tmp/dtr_v2_r3/` and delete `/tmp/dtr_v2_r3/` when done!).
  - Test the **newly rebuilt production bundles** `games/012-dead-track-reload/dist/` & `dist-crazygames/` via local HTTP in Playwright Chromium (SwiftShader WebGL 2). Load `source scripts/env.sh` and import Playwright from `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules/playwright/index.mjs`.
  - **STRICT OBJECTIVE GATE**: Certify **`PLAYTEST_CERTIFIED`** ONLY if ALL **28/28** cells genuinely score `>= 8.5/10`, `P0 = 0`, `P1 = 0`, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`!

---

## 1. Mandatory Round 2 → Round 3 Verification (`V2-04` Closure + Full 28-Cell Regression)

Read existing `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` (v2.0 Round 2: `27/28`, `min 8.3 [P4 动效]`, `avg 8.68`, `P0=0, P1=0, P2=1` with `V2-01/02/03` CLOSED), then verify:

1. **`V2-04` (ONLY Remaining Finding — Desktop Lv 34 & Lv 40 Consecutive Long Frames & Frame Pacing)**:
   - Run clean isolated single-page native rAF sampling (2.4s warmup, 7.5s per level skipping first 0.8s, zero screenshot/audio/haptics proxy overhead during perf capture) across BOTH `1280×720` AND `390×844` on **Lv 30, Lv 34, Lv 39, Lv 40** + 14s inverse (`40 → 39 → 34 → 30`), AND run BOTH alternating controls on `1280×720`:
     - Sequence A: `1 → 34 → 1 → 40 → 1`
     - Sequence B: `1 → 40 → 1 → 34 → 1`
   - Measure `p50 / p95 / avgFps / max consecutive >50.5ms frames` AND record system load + raw intervals, confirming that Lv 34 & Lv 40 no longer suffer multi-frame stutter bursts (`6–7` consecutive long frames in Round 2!) and run smoothly alongside Lv 1!
2. **Full Regression of Closed Defects (`V2-01`, `V2-02`, `V2-03`) + 4-Persona Matrix**:
   - **`V2-01` (P1)**: Mobile `390×844` Lv 3 single-move 76px swipe → `FIRE` tap & 65ms hold + drag-out/cancel/background checks → confirm 100% single-shot reliability, 0 dropped shots, 0 double-fires, 0 mis-taps!
   - **`V2-02` (P1)**: Single-phase Boss (`Lv 1`, `Lv 3`) vs Multi-phase Chapter Boss (`Lv 10`, `Lv 40`) fail coaching + Lv 1 Step 2 `"LINE UP RIGHT & FIRE"` → confirm 100% accurate guidance!
   - **`V2-03` (P2)**: Lv 21 `z = 14..26` desktop & mobile → confirm 0 overlap between Heavy Brute 3-segment HP bar & `T2 SHOTGUN` Evo Gate plaque!
   - **P1–P4 Core Coverage**:
     - Lv 1–2 onboarding + `SKIP` + `REPLAY TUTORIAL` + `?` 4-card rules modal (`0.0` freeze drift)
     - Lv 3–5 brain hook (`Lv 3`, `Lv 4 HARD`, `Lv 5 BONUS`), 4-Chapter 40-Level Select tabs (`CH 1..CH 4`, chapter stars, `HARD`/`BONUS`/`BOSS` badges)
     - 4 Chapter canyon visuals (0 `#83FFE7` pixels), Ch 2 Stalker arrows, Ch 3 3-HP Brutes, Ch 1–4 Multi-Phase Bosses (`Lv 10/20/30/40` weak-lane beacon + core color + shockwave + single HUD bar), Endless W1→W2
     - Audio telemetry (`1–16` combo escalation, `max(gain) <= 0.85`, 0 muted leaks), Haptics telemetry (`0` pairs `<= 5ms`, Boss Phase Shift `[24, 22, 34]`)
     - Background `blur`/`hidden`/`focus-before-hidden` lockout (`0` drift, `0` leaks), `< 300ms` Retry, dual-bundle `check_bundle.py` & `test_persistence.mjs` (`dist` & `dist-crazygames` 6/6 PASS), legacy `dead-track.*` migration, Endless isolation, `save.reset()`, and `solver_report.json` verification (40/40 + 4/4 dual-policy bands)!

---

## 2. Deliverables & Hygiene

1. Keep ONLY **6 fresh v2.0 Round 3 representative PNGs** in `games/012-dead-track-reload/qa_report/` (replacing Round 2 PNGs cleanly, deleting `/tmp/dtr_v2_r3/` afterward!):
   - `cert_desktop_title.png`
   - `cert_desktop_chapters_menu.png`
   - `cert_desktop_ch2_stalker.png`
   - `cert_desktop_ch4_boss.png`
   - `cert_mobile_gameplay.png`
   - `cert_mobile_rules_modal.png`
2. Write updated `games/012-dead-track-reload/qa_report/cert_result.json` (`edition: "v2-40levels"`, `round: 3`, Round 1 → Round 2 → Round 3 progression, 28-cell matrix, telemetry, verdict).
3. Update `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` documenting the full **v2.0 Round 1 → Round 2 → Round 3 Closed Loop**, 28-cell score table, perf/touch/boss/persistence evidence, 6 embedded screenshots, and clear verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_FOR_FIXES`).
4. Report final verdict via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2 Certifier Round 3] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>" \
  --body "<include min/avg score across 28 cells, P0/P1/P2 counts, V2-01..V2-04 closure status, and key perf/persistence highlights>" \
  --json
```
