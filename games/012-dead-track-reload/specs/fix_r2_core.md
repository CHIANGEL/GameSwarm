# Round 2 Fix Spec A: Early-Level Boss Endgame Pacing (`R1-07`)

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/core/levels.ts`
    2. `games/012-dead-track-reload/src/core/simulation.ts`
    3. `games/012-dead-track-reload/scripts/solve_levels.mjs`
  - DO NOT touch `types.ts`, `render/`, `audio/`, `ui/`, `main.ts`, `debug/`, or `qa_report/INTERNAL_PLAYTEST_REPORT.md`.

---

## Defect to Fix: `R1-07` (Early Levels Lv 1–3 Endgame Pacing & Empty Runway After Boss Kill)

**Round 1 Certifier Finding**:
> "对齐最后一根晶柱开火，Lv1–3 的 Boss 均在接近前被连锁清掉。三次都满弹通关，击杀后仍有约四分之一赛道（Lv1 z≈185/250, Lv2 z≈206/264, Lv3 z≈216/280）。"

### Required Fixes
1. **Tighten Boss Showdown Positioning & HP in Lv 1–3 (`src/core/levels.ts`)**:
   - Place the Stage Boss closer to the Finish Arch (`boss.z = length - 14`, instead of far back) and keep the final Showdown Crystal close enough to create drama (`length - 40` to `length - 34`).
   - Tune Lv 1–3 Boss HP so the Showdown Crystal (`3` dmg + `+2 AMMO`) **cracks & weakens** the Boss dramatically WITHOUT insta-killing it from 60+ units away — leaving a thrilling **1–2 shot Boss finishing burst** right in front of the Finish Arch!
     - **Lv 1 ("Canyon Warmup")**: `bossHp: 5` (Showdown Crystal deals 3 dmg + refunds `+2 AMMO` → leaves Boss at 2 HP so 1 T2 Shotgun blast right in front of the Finish Arch shatters the Boss!). Keep Lv 1 onboarding landmarks (`z=42` barricade, `z=98` crystal, `z=158` blue evo gate) intact!
     - **Lv 2 ("Powder Keg")**: `bossHp: 6`, add a clean readable late-track tactical choice before the Boss (e.g., dodge barricade vs side-lane fuel barrel/crystal combo, leaving 1–2 finishing shots on Boss!).
     - **Lv 3 ("Split Decision")**: `bossHp: 7`, clean late-track risk-reward split so players actually use their saved ammo to burst down the Boss right at the Finish Arch!
2. **Victory Sprint After Boss Kill (`src/core/simulation.ts`)**:
   - In Campaign mode, once `bossDefeated === true` AND no living hostile obstacles (`zombie`, `brute`, `barrel`, `barricade`) remain ahead of `z`, smoothly accelerate speed to `1.45 * baseSpeed` ("Victory Sprint!") so the buggy roars triumphantly across the checkered Finish Arch in ~1.0–1.5s instead of slowly coasting over empty road!
   - Ensure `bossDefeated` victory sprint also feels crisp on Lv 4–20 (zero wasted empty coasting!).
3. **Full Exact Solver + 10,000-Run Monte Carlo Re-Verification (`scripts/solve_levels.mjs`)**:
   - Re-verify ALL 20 levels:
     - **20/20 Exact Conservative Zero-Collision Clear** (and independent lower-bound check)
     - **20/20 Exact 3-Star Zero-Hit Evolution Clear**
     - Replay across `20, 30, 60, 90, 120, 144, 165 Hz` — 100% pass!
     - Verify Lv 1–3 post-boss-kill coasting distance is dramatically shortened (boss killed much closer to finish, `< 15%` remaining track & `< 2.0s` victory sprint!) and Lv 1–3 players actually fire finishing shot(s) at the Boss.
     - Re-run 10,000-run Monte Carlo (500x × 20 levels) — confirm smooth 4-tier curve (`intro 88–100%`, `standard 68–88%`, `tactical 48–72%`, `master 32–58%`), 0 unsolved, 0 barricade walls, 0 errors, Endless 5/5 waves!
   - Run `source ../../scripts/env.sh && npx tsc --noEmit && node scripts/solve_levels.mjs` (saving fresh `qa_report/solver_report.json`) and report to Sub-Project Lead (`orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`).
