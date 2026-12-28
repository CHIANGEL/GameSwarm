# Round 3 Surgical Fix Spec 1: Boss Range Alignment & Sub-2s Wall-Clock Victory Sprint (`R1-07`)

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/core/levels.ts`
    2. `games/012-dead-track-reload/src/core/simulation.ts`
    3. `games/012-dead-track-reload/scripts/solve_levels.mjs`
    4. `games/012-dead-track-reload/src/ui/hud.ts`
  - DO NOT touch `src/render/threeRenderer.ts`, `src/audio/`, `src/main.ts`, `qa_report/INTERNAL_PLAYTEST_REPORT.md`, or `qa_report/cert_result.json`.

---

## Exact Round 2 Finding to Eliminate (`R1-07` → P1 Clarity `8.4 → 9.0+`)

**Round 2 Certifier Finding**:
> "Lv1 对齐末晶并开火后，按提示（HUD 固定条已显示 `SHOOT THE BOSS!`）在 z≈202、212、223 各射一次。前两次退弹（14 单位外护甲弹回），第三次才伤害 Boss。建议在可直击前提示接近或破甲，进入有效射程后提示开火。另桌面首关三次独立复测从击杀到 won 的实际墙钟耗时为 2.425–2.640 秒（> 2 秒）。"

### Required Surgical Fixes (Clean, Natural, 100% Honest!)
1. **Remove Confusing Armor-Deflect Bounce & Align Boss Hit Range with HUD Prompt (`src/core/simulation.ts`, `src/core/levels.ts`, `src/ui/hud.ts`)**:
   - **REMOVE** the confusing `14`-unit intro Boss armor-deflect/refund mechanic completely! Players should NEVER see `"SHOOT THE BOSS!"` and get deflected!
   - Instead:
     - Place Lv 1–3 Stage Bosses cleanly close to the Finish Arch (`boss.z = length - 12`, keeping Finish Arch at `length`!).
     - Place Lv 1–3 final Showdown Crystals around `length - 36` to `length - 34` (outside direct-shot confusion, while still cleanly hitting Boss for `3` dmg + `+2 AMMO`, leaving `2 / 3 / 4` HP on Boss!).
     - Set a clean, honest Boss direct-shot lock-on range: `BOSS_DIRECT_HIT_RANGE = 32` (for Lv 1–3, or `38` for Lv 4–20 — and when a projectile hits Boss inside its travel range, it ALWAYS deals full damage with ZERO bounce/refund!).
     - In `src/ui/hud.ts`:
       - When a living Boss is approaching (`boss.z - z <= 48` and `boss.z - z > effectiveDirectRange`): display a clear amber tactical banner **`"BOSS AHEAD — HOLD FIRE"`** (or **`"BOSS AHEAD!"`**) with the Boss HP bar!
       - The exact instant `boss.z - z <= effectiveDirectRange` (where EVERY bullet fired is 100% guaranteed to reach & damage the Boss!): switch the banner to bright crimson-gold **`"SHOOT THE BOSS!"`**!
       - Result: **100% of shots fired while `"SHOOT THE BOSS!"` is shown directly hit and damage the Boss — ZERO deflected/bounced bullets!**
2. **Guarantee Sub-2.0s Wall-Clock AND Game-Clock Victory Sprint After Boss Shatter (`src/core/simulation.ts`)**:
   - Once `bossDefeated === true` and no living hostile obstacles remain ahead of `z`:
     - Boost Victory Sprint speed to **`2.15 * baseSpeed`** (smooth, triumphant turbo dash straight through the checkered Finish Arch!).
     - Since `boss.z = length - 12` and player finishes Boss around `z ≈ length - 26 .. length - 14`, remaining distance is `~14–26` units; at `2.15 * 11.2 = 24.1 u/s`, game-time sprint is **`~0.6–1.1s`**, so even under SwiftShader software rendering, **wall-clock time from Boss kill to `won` is cleanly `< 1.5s` (well under 2.0s!!)**!
3. **Re-Verify Exact 20/20 Solver + 10,000-Run Monte Carlo (`scripts/solve_levels.mjs`)**:
   - Run `source ../../scripts/env.sh && npx tsc --noEmit && node scripts/solve_levels.mjs` (saving fresh `qa_report/solver_report.json`):
     - Confirm **20/20 Conservative Zero-Collision + 20/20 3-Star Evolution across 20–165 Hz (280/280 replays)**!
     - Confirm Lv 1–3 Boss post-crystal HP `> 0` requiring `1/2/2` direct finishing shots, 0 bounced bullets, and post-Boss-kill sprint `<= 1.2s` game-clock!
     - Confirm 10,000-run Monte Carlo 4-tier curve (`intro 88–100%`, `standard 68–88%`, `tactical 48–72%`, `master 32–58%`), Endless 5/5, 0 errors!
4. Report completion via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Fix R3-1] Boss Prompt Alignment & Sub-2s Sprint Complete (R1-07)" \
  --body "<summary of Boss range/prompt sync, sprint speed, and 20/20 + 10,000-run solver table>" \
  --json
```
