# Independent Playtest Certifier Spec (Round 3 Final Certification) — `012-dead-track-reload`

- **Role**: Independent Non-Developer Playtest Certification Officer (Round 3)
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **STRICT INDEPENDENCE & BOUNDARY**:
  - You MUST NOT edit any game source files (`src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`).
  - You may ONLY update QA reports & the 6 representative screenshots inside `games/012-dead-track-reload/qa_report/` (use `/tmp/dtr_cert_r3/` for temporary diagnostic screenshots and clean it up after inspection!).
  - Test the **newly rebuilt production bundle** `games/012-dead-track-reload/dist/` via local HTTP in Playwright Chromium (SwiftShader WebGL 2). Load `source scripts/env.sh` and import Playwright from `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules/playwright/index.mjs`.
  - **STRICT OBJECTIVE GATE**: Certify **`PLAYTEST_CERTIFIED`** ONLY if ALL **28/28** cells genuinely score `>= 8.5/10`, `P0 = 0`, `P1 = 0`, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`!

---

## 1. Mandatory Round 2 → Round 3 Residual Verification (Verify EVERY Remaining Item!)

Read `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` (Round 2: 24/28 passed, P0=0, P1=0, P2=3 partial: `R1-03`, `R1-06`, `R1-07`) first, then verify all 3 remaining closures PLUS full regression of `R1-01/02/04/05`:

1. **`R1-03` (Desktop Single Boss HP Bar + Crisp Far Evo Gate + Non-Overlapping Sky Callouts)**:
   - Desktop `1280×720` Lv 12 left lane `z ≈ 331` crystal shot → hold 1 HP through `z ≈ 355–359`: visually inspect screenshot to confirm ONLY ONE clean Boss HP bar (NO duplicate 3D floating bar behind the HUD banner!), while Brute mini HP bar still renders cleanly when damaged!
   - Desktop & Mobile Lv 1 `z ≈ 110` (~48u from Blue Evo Gate): capture & visually inspect screenshot to confirm the enlarged, fog-free high-contrast `"T2 SHOTGUN"` plaque is crisp and legible from 48u away!
   - Mobile `390×844` Lv 18 right-lane ammo crate + crystal chain: confirm floating callouts stay cleanly separated with zero Boss face/barricade overlap!
2. **`R1-06` (SwiftShader High-Difficulty Combat Smoothness on Lv 15, Lv 18, Lv 20)**:
   - Re-measure Lv 15, Lv 18, Lv 20 in clean isolated `1280×720` SwiftShader contexts (zero screenshot/proxy overhead during perf capture) and compare `p50FrameMs`, `p95FrameMs`, `avgFps`, AND wall-clock vs game-clock elapsed time against Round 1 (`100ms / 166.7ms / ~9.5fps`) & Round 2 (`66.7–83.3ms / 116.7ms / ~12.7fps`, `+9s` stretch)!
   - Visually inspect combat screenshots to confirm visual charm, outlines, and concept-art alignment remain high!
3. **`R1-07` (Lv 1–3 Honest Boss Prompt Sync + Sub-2s Wall-Clock Victory Sprint)**:
   - Play Lv 1, Lv 2, Lv 3 on BOTH desktop `1280×720` and mobile `390×844`:
     - Verify HUD displays amber `BOSS AHEAD!` before lock-on range and switches to crimson-gold `SHOOT THE BOSS!` at exact lock-on range (`<= 32u` for Lv 1–3, `<= 38u` for Lv 4–20).
     - Test firing right when `SHOOT THE BOSS!` lights up (e.g. Lv 1 `z ≈ 212`, `z ≈ 223`) — verify **0 deflected/bounced bullets**, 100% direct Boss hits, and `FINAL SHOT!` sprint!
     - Measure BOTH game-clock AND real wall-clock time from Boss `hp === 0` (`bossDefeated`) to `phase === 'won'` across Lv 1–3 — confirm **< 2.0s real wall-clock**!
4. **Full Regression Check (`R1-01`, `R1-02`, `R1-04`, `R1-05` + P1–P4 Core Flows)**:
   - Re-verify `R1-01` (blur + hidden + Space + focus-before-hidden lockout: 0 drift, 0 audio/haptics leaks).
   - Re-verify `R1-02` (`?` 4-card SVG modal freeze 0 drift, Gold Weapon Chest in Card 3 vs Green `+4 AMMO` in Card 4, Replay Tutorial & Skip, Gold Crate first-sight hint).
   - Re-verify `R1-04` (mobile native `navigator.vibrate` audit: 0 pairs `<= 5ms`, distinct waveforms, 0 when off/backgrounded).
   - Re-verify `R1-05` (22× rapid lane switches -> 1 sound, combo 1→16 escalation, `max(gain) <= 0.85`).
   - Re-verify P2 mobile one-hand swipes (`misTapCount === 0`), P3 Lv 1/6/12/18 + Endless Wave 1→2, P4 blocked `localStorage`, spam, crash → `< 500ms` retry, 0 console/page/HTTP errors!

---

## 2. Deliverables & Hygiene

1. Keep ONLY **6 fresh representative PNGs** in `games/012-dead-track-reload/qa_report/` (replacing old Round 2 PNGs cleanly):
   - `cert_desktop_title.png`
   - `cert_desktop_action.png`
   - `cert_desktop_rules_modal.png`
   - `cert_mobile_gameplay.png`
   - `cert_mobile_rules_or_onboarding.png`
   - `cert_boss_victory.png` (showing the clean SINGLE Boss HP bar on desktop Lv 12 or Boss showdown!)
2. Write updated `games/012-dead-track-reload/qa_report/cert_result.json` (`round: 3`, full Round 1 → Round 2 → Round 3 progression, 28-cell matrix, defect closure ledger, telemetry, verdict).
3. Update `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` clearly documenting:
   - Verdict Banner (**`PLAYTEST_CERTIFIED`** if all 28/28 `>= 8.5` & `P0=0, P1=0, errors=0`, else `REJECTED_FOR_FIXES`)
   - Complete **Round 1 → Round 2 → Round 3 Closed-Loop Remediation Ledger** (`R1-01`..`R1-07`)
   - Round 3 Full 4×7 (28-cell) Score Matrix & Persona Justifications
   - Round 3 Verified Telemetry Tables (Onboarding/`?` Modal, Audio, Haptics, SwiftShader Perf Before→After, Background Lockout, Storage/Retry, Playthroughs)
   - Visual Concept Alignment & 6 Fresh Representative Screenshots
4. Report final Round 3 verdict to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Certifier Round 3] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>" \
  --body "<include min/avg score across 28 cells, P0/P1/P2 counts, R1-01..R1-07 closure status, and SwiftShader/Lv1-3 telemetry highlights>" \
  --json
```
