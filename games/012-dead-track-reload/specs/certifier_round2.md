# Independent Playtest Certifier Spec (Round 2 Re-Certification) — `012-dead-track-reload`

- **Role**: Independent Non-Developer Playtest Certification Officer (Round 2)
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **STRICT INDEPENDENCE & BOUNDARY**:
  - You MUST NOT edit any game source files (`src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`).
  - You may ONLY update QA reports & representative screenshots inside `games/012-dead-track-reload/qa_report/` (use `/tmp/dtr_cert_r2/` for temporary diagnostic screenshots and clean it up or keep `qa_report/` limited to 6 representative PNGs!).
  - Test the **newly rebuilt production bundle** `games/012-dead-track-reload/dist/` (`index.html` + `assets/index-B1j2WObE.js`) via local HTTP in Playwright Chromium (SwiftShader WebGL 2). Load `source scripts/env.sh` and import Playwright from `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules/playwright/index.mjs`.
  - **NO INFLATED SCORES!** Certify `PLAYTEST_CERTIFIED` ONLY if ALL 28/28 cells genuinely score `>= 8.5/10`, `P0 = 0`, `P1 = 0`, `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0`!

---

## 1. Mandatory Round 1 Defect Verification Checklist (Verify EVERY R1-01..R1-07!)

Read existing `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` (Round 1) first, then independently verify all 7 fixes on the new `dist/`:

1. **`R1-01` (P1 — Background System-Pause Lockout)**:
   - Lv 3 center lane `z ≈ 24`: test `blur` + 1s wait + `Space` + held `Space` + touch tap on `RESUME` & canvas; test `document.hidden=true` (`visibilitychange`) + `Space` + `focus` arriving BEFORE `visibilitychange` + `debugBridge.setPaused(false)` while backgrounded.
   - Verify: `z`, `elapsedTime`, `hp` delta === **0**, `0` unmuted audio events, `0` haptics!
   - Then return to foreground (`!hidden && focus`): verify game stays safely paused until explicit player `Space`/`Esc`/`RESUME` click, after which gameplay, audio & haptics resume cleanly!
2. **`R1-02` (P2 — Rules Modal Card 3 Gold Weapon Crate + Portrait Labels + First Gold Chest Hint)**:
   - Capture & visually inspect `?` Rules Modal on BOTH `1280×720` and `390×844`!
   - Verify Card 3 shows Blue Gate + **Golden-Trimmed Timber Weapon Crate** (distinct from Card 4's bright Green `+4 AMMO` Crate), verify mobile weapon labels are crisp & readable, and verify approaching the first `weapon_crate` (Lv 4/6) triggers the short non-overlapping Gold Crate hint!
   - Also re-verify `?` modal strictly freezes `z` and `elapsedTime` (`0` drift over 650ms), `REPLAY TUTORIAL` & `RESUME` work seamlessly.
3. **`R1-03` (P2 — Callout Separation, Boss Face Protection & Z-Lightning Contrast)**:
   - Play Lv 1, Lv 12, Lv 18 on BOTH `1280×720` and `390×844` — capture screenshots during supply + crystal ricochet chains (Lv 18 right-lane ammo crate + crystal) AND during Boss showdown (Lv 12 Boss + last crystal).
   - Visually inspect screenshots: confirm ZERO overlapping reward callouts, ZERO callout covering Boss face or HP bar, crisp amber-rimmed golden Z-lightning, and readable far Evo Gates!
4. **`R1-04` (P2 — Haptics Per-Frame Aggregation & Native `navigator.vibrate` Spacing)**:
   - Instrument `navigator.vibrate` on mobile `390×844` across Lv 1, Lv 6, Lv 12, Lv 18 crystal+barrel chain reactions.
   - Verify: `0` pairs of consecutive `navigator.vibrate` calls within `<= 5ms` (check minimum inter-vibrate ms across entire run!), single composite chain waveform on crystal+barrel chains, and `0` calls when haptics toggle is OFF or backgrounded!
5. **`R1-05` (P2 — High-Frequency Lane Switch Audio Dedupe & Combo Escalation)**:
   - Rapidly alternate Left/Right 22 times within ~30–50ms in Lv 1 → verify lane sound is cleanly throttled (e.g. `1` sound instead of 22 stacked!), while normal combo kills still escalate smoothly (1→16) and `max(gain) <= 0.85`!
6. **`R1-06` (P2 — SwiftShader Software Rendering Performance Improvement)**:
   - Re-measure Lv 15, Lv 18, Lv 20 on `1280×720` SwiftShader (same clean isolated sampling) and compare p50 / p95 / avgFps against Round 1 (`100ms / 166.7ms / ~9.5fps`), while visually verifying zero loss of cartoon visual charm!
7. **`R1-07` (P2 — Lv 1–3 Boss Endgame Pacing & Victory Sprint)**:
   - Play Lv 1, Lv 2, Lv 3 through to Victory: verify shooting the final showdown crystal weakens the Boss without insta-killing it from far away, requiring exhilarating finishing shot(s) right before the Finish Arch, followed by snappy `< 2s` Victory Sprint across the checkered line!

---

## 2. Full 4-Persona Re-Audit (P1, P2, P3, P4 × 7 Dimensions = 28 Cells)

Re-verify core flows across all 4 personas:
- **P1 (1280×720)**: Cold start `< 10s`, Lv 1 3-step onboarding + `SKIP`, `?` modal freeze/replay/resume, Lv 1–3 clears.
- **P2 (390×844 touch/mobile)**: Real touch swipes & thumb `FIRE` across Lv 1–6 (`misTapCount === 0`), haptics log & native vibrate check.
- **P3 (1280×720 & 390×844)**: Lv 1, Lv 6, Lv 12, Lv 18 + Endless Wave 1→2, T1→T4 weapons, crystal Z-lightning, audio telemetry & visual aesthetics vs `concept_art/`.
- **P4 (1280×720 & 390×844)**: Blocked `localStorage` (`SecurityError`), spam fire/lane/out-of-bounds/empty-ammo dry fire, intentional crash → `< 500ms` retry, full `R1-01` background lockout tests, Lv 15–20 telemetry.

---

## 3. Deliverables & Hygiene

1. Keep ONLY **6 fresh representative PNGs** in `games/012-dead-track-reload/qa_report/` (replacing old Round 1 PNGs cleanly, deleting `/tmp/dtr_cert_r2/` or keeping temp outside repo):
   - `cert_desktop_title.png`
   - `cert_desktop_action.png`
   - `cert_desktop_rules_modal.png`
   - `cert_mobile_gameplay.png`
   - `cert_mobile_rules_or_onboarding.png`
   - `cert_boss_victory.png`
2. Write updated `games/012-dead-track-reload/qa_report/cert_result.json` (with `round: 2`, `round1Summary`, `round2ScoreMatrix`, `defectResolution`, `verdict`).
3. Update `games/012-dead-track-reload/qa_report/INTERNAL_PLAYTEST_REPORT.md` so it clearly documents the full closed loop required by `docs/INTERNAL_PLAYTEST_PROTOCOL.md`:
   - Executive Verdict Banner (`PLAYTEST_CERTIFIED` or `REJECTED_FOR_FIXES`)
   - Round 1 → Round 2 Remediation Ledger (`R1-01`..`R1-07` before/after evidence)
   - Round 2 Full 4×7 (28-cell) Score Matrix & Persona Justifications
   - Round 2 Audio, Haptics, Performance, Onboarding/Rules, and Adversarial QA Telemetry Tables
   - Visual Concept Alignment & 6 Embedded Representative Screenshots
4. Report final Round 2 verdict to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Certifier Round 2] <PLAYTEST_CERTIFIED or REJECTED_FOR_FIXES>" \
  --body "<include min/avg score across 28 cells, P0/P1/P2 counts, R1-01..R1-07 closure status, and key telemetry highlights>" \
  --json
```
