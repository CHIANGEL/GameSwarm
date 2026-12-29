# Worker OB-Fix-A Spec: First-5s Explosive Chain + Sub-10s Prism Overdrive + Pre-Boss Combo Continuity (OB1-02, OB1-04)

## Mission
Address Open Beta Round 1 findings (`qa_report/OPEN_BETA_REPORT.md`):
- **`OB1-02` (P1)**: In Round 1, the first big reward (Shotgun) arrived at `8.74s` while the screen was still dimmed by `blocking=true`, and the big 16-kill Prism Overdrive chain landed at `10.45s` (just past the 10-Second Rule!).
- **`OB1-04` (P2)**: Pre-boss empty road gaps (`4.19s` in Lv 1, `4.90s` in Lv 2) caused the player's `×40` / `×49` combo to expire right before Boss contact!

## Strict File Ownership
You may ONLY modify these files inside `games/012-dead-track-reload/`:
- `src/core/levels.ts`
- `src/core/simulation.ts`
- `scripts/solve_levels.mjs`
- `qa_report/solver_report.json`

DO NOT touch `src/core/types.ts`, `src/render/*`, `src/audio/*`, `src/ui/*`, `src/main.ts`, `index.html`, `cover.jpg`, or run `git commit` (sibling Worker OB-Fix-B is editing UI/boot/cover in parallel).

## Exact Upgrades Required
1. **Lift Dark Spotlight Dimming Instantly on Alignment (`OB1-02`)**:
   - In `src/core/simulation.ts` (`updateTutorial()`):
     - Keep `tutorial.blocking = true` ONLY while the player still needs to steer (`s.lane !== step.highlightLane`) on Lv 1 move beats (`dodge`, `overdrive`)!
     - The **INSTANT `s.lane === step.highlightLane`** (and on `'shoot_gate'` / `'boss_melt'` where the player is already holding lane!), set **`tutorial.blocking = false`** and **`slowMoFactor = 1.0`**!
     - That keeps the pulsing dual rings, 3D glowing runway, bouncing beacon, and crisp banner visible while **lifting the dark veil immediately** so the player sees the barrel explosion, blue gate upgrade, shotgun evolution, and 3-lane Prism lightning in **100% full bright desert sunlight**!
2. **First-Swipe 4–5s Explosive Chain + Sub-9s Prism Overdrive in Lv 1 (`OB1-02`)**:
   - Tune **Lv 1 (`Canyon Warmup`)** entity placement so a natural real-time player (clicking PLAY around `t ≈ 1.0–1.5s` once boot is instant!) hits this explosive dopamine cadence:
     - **0–2.5s after PLAY**: Immediate center zombie pack (`z ≈ 18–23`) mowed down on auto-fire (`0.25s` first kills!), center barricade ahead (`z ≈ 36`), flashing left runway + drag-left hand (`dodge` beat activates around `z ≈ 14`, ends as soon as player steers left!).
     - **~3.5–5.0s wall time (FIRST SWIPE PAYOFF!)**: Place an **Explosive Fuel Barrel + tight 4-zombie pack** right in the left lane (`z ≈ 38–42`) so the player's very first left swipe triggers an unmistakable **`BOOM! ×8` multi-lane chain explosion** within ~4–5 seconds of page load!
     - **~5.5–6.8s wall time**: Blue Evo Gate (`LV.2 SHOTGUN`, `z ≈ 58`) right behind in the left lane — player stays left in full bright sunlight, bullets pump it `+1 → +4`, and buggy evolves into **LV.2 TRIPLE SHOTGUN (`PWR ×5`)**!
     - **~7.5–8.8s wall time (WELL UNDER 10,000 ms!)**: Right-lane **Prism Crystal + 3-lane horde** at `z ≈ 80–84` — player drags right (`overdrive` beat), shatters the Prism, and unleashes the **16-kill 3-lane Z-Lightning wipe + `2× GOLDEN OVERDRIVE`** at **~8.0–9.0 seconds wall time** (comfortably `< 9,500 ms` even with realistic 1s human PLAY reaction time)!
3. **Eliminate Pre-Boss Combo Expiry Gaps in Lv 1 & Lv 2 (`OB1-04`)**:
   - In `src/core/levels.ts`: add compact vanguard zombie packs along the final approach (`~22–28u` before the Boss) on **Lv 1 and Lv 2** (and check `comboTimer` duration in `simulation.ts` — e.g. `4.5s` instead of `3.0–3.5s` if appropriate!) so a player following the optimal route carries an unbroken **`×40–×65+` combo** straight into & through Boss destruction on BOTH Lv 1 and Lv 2!
   - Keep `Lv 2`'s iconic **Red→Blue Flip Gate → Barrel Chain → Gold Crate → Prism Overdrive** sequence intact and even punchier!
4. **Preserve 100% of 40-Level Golden Sawtooth Flow & Solver Contracts**:
   - Keep `R2-04` Lv 21 tailored Boss fail coaching tip 100% intact!
   - Re-run `node scripts/solve_levels.mjs` and verify:
     - **40/40** steering-only zero-damage 3-star clears, **0 deadlocks**, **0 barricade walls**, **0 runtime errors**.
     - **120/120** clears at `30/60/120 Hz` & **280/280** full state + event-identical replays across `20/30/60/90/120/144/165 Hz`.
     - **Endless 12+ waves** across all 7 rates.
     - **20,000 seeded trials — 4/4 dual-policy bands PASS**:
       - `Lv 1–2`: weak `>= 80%`, smart `100%`
       - `Lv 3–10`: weak `25–55%`, smart `85–100%`
       - `Lv 11–30`: weak `10–35%`, smart `75–95%`
       - `Lv 31–40`: weak `< 20%`, smart `65–90%`
     - Verify in solver output that on BOTH Lv 1 and Lv 2 exact routes, **`maxCombo` is carried straight through Boss kill (0 pre-boss combo expiry!)**, Lv 1 triggers its first barrel explosion at `gameTime <= 3.5s` and Prism Overdrive at `gameTime <= 7.5s`!
     - Re-run `SOLVER_REPORT=- node scripts/solve_levels.mjs | cmp - qa_report/solver_report.json` → exit `0` (byte-identical!).
     - Ensure NO DOM/browser words (like `window` in comments) trigger `check_bundle.py --source-only`!

## Verification & Reporting
1. `source ../../scripts/env.sh && npx tsc --noEmit` (or check core files cleanly).
2. `python3 ../../qa/check_bundle.py . --source-only` (0 errors, 0 warnings).
3. `node scripts/solve_levels.mjs` twice confirming byte-identical `qa_report/solver_report.json`.
4. Report exact Lv 1/Lv 2 timings (barrel explosion time, shotgun evolve time, prism overdrive time, pre-boss combo retention) and 4/4 dual-policy bands via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[OB-Fix-A] Sub-5s Barrel Chain + Sub-9s Prism Overdrive + Combo Continuity Complete' --body '<metrics>' --json`
