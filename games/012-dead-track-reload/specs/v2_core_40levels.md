# Worker V2-A Spec: 40-Level Golden Flow Campaign + Moving Stalkers + Multi-Phase Bosses + Dual-Policy Solver

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload v2.0
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/core/levels.ts`
    2. `games/012-dead-track-reload/src/core/simulation.ts`
    3. `games/012-dead-track-reload/scripts/solve_levels.mjs`
  - Read-only references: `src/core/types.ts` (UPDATED v2.0 contract!), `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/studio_wide_difficulty_and_content_upgrade.md`.
  - **ZERO DOM / Three.js / Browser globals** in `src/core/`!

---

## 1. 40-Level Golden Sawtooth Flow Design (`src/core/levels.ts`)

Export:
- `export const TOTAL_LEVELS = 40;`
- `export const ENDLESS_WAVE_LENGTH = 220;`
- `export const LEVELS: LevelDefinition[]` — **40 compactly encoded deterministic levels** across **4 Chapters** (`10` levels per chapter):
  - **Chapter 1 · `REDROCK HIGHWAY` (Lv 1–10)**:
    - **Lv 1 (`intro`)**: Keeps exact 3-step interactive onboarding landmarks (`z=42 .X.`, `z=98 ..*`, `z=158 2..`, `z=214 .*.`, Boss at `length-12`). Weak bot ≥ 75%, Smart 100%.
    - **Lv 2 (`intro`)**: Warmup with barrel chain + crystal + evo gate. Weak bot ≥ 70%, Smart 100%.
    - **Lv 3 (`standard` — First Brain Hook!)**: **TIGHT AMMO BUDGET (`startAmmo: 3` or `4`)!** Mindless shooting at zombies immediately runs dry before the Boss or armored choke — player MUST dodge zombies/barricades to save ammo, swing into the side-lane Blue Evo Gate / Ammo Crate, and snipe the Golden Crystal (`1 shot → +2 ammo`) to crush the Boss!
    - **Lv 4 (`hard` — 🔥 First HARD Peak!)**: Tight ammo + dual barricades + armored brutes guarding ammo crate + mandatory crystal ricochet economy!
    - **Lv 5 (`relief` — 🎁 Combo Surge!)**: High-juice barrel & crystal chain release stage (fun & generous flow reset!).
    - **Lv 6–8 (`standard`)**: Escalating ammo economy, T3 Saw evolution, tactical split forks (dodge vs shoot-for-crate).
    - **Lv 9 (`hard` — 🔥 Ch 1 Hard Peak!)**: Intense multi-chicane + heavy brute + crystal chain.
    - **Lv 10 (`boss` — 👑 Chapter 1 Finale Boss, `bossPhases: 2`)**: 2-Phase Armored Juggernaut Boss (`bossHp: 10`) with mid-fight Phase Shift & weak-lane vulnerability!
  - **Chapter 2 · `COPPER MESA` (Lv 11–20)**:
    - Introduces **Lane-Shifting Stalker Raiders (`shifter`)** — enemies that telegraph with a clear directional glow (`shiftTriggerDist: 20`, telegraph starts at `36u`) and hop 1 lane laterally! Mindless auto-pilot gets ambushed; reading the arrow lets you dodge cleanly or wipe them with crystal Z-lightning!
    - Sawtooth cadence: Lv 11–13 (`standard`), **Lv 14 (`hard`)**, **Lv 15 (`relief`)**, Lv 16–18 (`standard`), **Lv 19 (`hard`)**, **Lv 20 (`boss`, `bossPhases: 2`)**!
  - **Chapter 3 · `SUNSET BADLANDS` (Lv 21–30)**:
    - Introduces **Heavy 3-HP Brutes** (`H` tile → `brute` with `hp: 3`, requiring T2+ or crystal/barrel blast or 2 shots!) + **Synced Stalker + Barricade Traps** + tight ammo (`startAmmo: 3–4`, `maxAmmo: 10`) + **T4 Orbital Laser** mastery!
    - Sawtooth cadence: Lv 21–23 (`standard`), **Lv 24 (`hard`)**, **Lv 25 (`relief`)**, Lv 26–28 (`standard`), **Lv 29 (`hard`)**, **Lv 30 (`boss`, `bossPhases: 3`)** (3-Phase Boss)!
  - **Chapter 4 · `OBSIDIAN GORGE` (Lv 31–40)**:
    - Peak corridor mastery combining Shifters, Heavy 3-HP Brutes, rapid dual-barricade chicanes, chained Crystals/Barrels, tight ammo margins, and **Lv 40 (`boss`, `bossPhases: 3`) Final Mega-Boss**!
    - Sawtooth cadence: Lv 31–33 (`standard`), **Lv 34 (`hard`)**, **Lv 35 (`relief`)**, Lv 36–38 (`standard`), **Lv 39 (`hard`)**, **Lv 40 (`boss`, `bossPhases: 3`)**!

### Crucial Level Integrity Rules
1. Keep `levels.ts` super compact (row string notation like v1, e.g., `s`/`S` for shifters hopping left/right, `H` for 3-HP Heavy Brute, `B` for 2-HP Brute, `z`, `X`, `o`, `*`, `a`, `w`, `2`, `3`, `4`!) so bundle size stays tiny (`< 20 KB` of level data!).
2. NEVER put 3 barricades at the same `z` slice (within `±12u`) — guaranteed navigable!
3. Every level MUST have BOTH an exact **Zero-Collision Clear Path** AND an exact **Zero-Hit 3-Star Path**!
4. Keep `generateEndlessWave` upgraded so later endless waves also mix in `shifter` and Heavy Brutes while staying 100% deadlock-free!

---

## 2. Core Simulation Upgrades (`src/core/simulation.ts`)

Preserve EVERY v1 certified mechanic (Lv 1 3-step onboarding, `bossTarget`, `finishingShot`, 2.15× Victory Sprint, frame-rate independence across 20–165 Hz!) and cleanly add:
1. **`maxLevels: TOTAL_LEVELS` (`40`)**, `chapter`, `chapterName`, `flowTag`, `bossPhase`, `bossMaxPhases`, `bossWeakLane`, `failReason`, `failTip` populated on `CoreState`.
2. **Lane-Shifting Stalker (`shifter`)**:
   - Treated as a mob (`isMob(e)` includes `'shifter'`, `hp = 1`, `score = 130`).
   - When `e.alive && !e.shifted`:
     - When `e.z - s.z <= (e.shiftTriggerDist ?? 20) + 16`: `e.shiftTelegraph = Math.min(1, 1 - ((e.z - s.z) - (e.shiftTriggerDist ?? 20)) / 16)`.
     - When `e.z - s.z <= (e.shiftTriggerDist ?? 20)` and `e.z > s.z + 4`: executes lane hop `e.lane = e.shiftTargetLane!`, `e.shifted = true`, `e.shiftTelegraph = 0`, emits `'shifter_hop'` (`{ lane: e.lane, z: e.z }`)!
     - Smoothly interpolates `e.visualLaneX` toward `e.lane - 1` (`1 - Math.exp(-18 * moving)`).
3. **Multi-Phase Chapter Bosses (`bossPhases: 2 | 3` on Lv 10, 20, 30, 40)**:
   - Regular levels (`bossPhases === 1`): `bossPhase = 1`, `bossWeakLane = null` (exact same crisp behavior as v1!).
   - Multi-Phase Chapter Bosses (`bossPhases >= 2`):
     - Starts in `bossPhase = 1` with an exposed glowing weak lane (`bossWeakLane`: e.g., `1` in Phase 1 → shifts to `0` or `2` on Phase 2 → shifts to opposite lane on Phase 3!).
     - Shooting the Boss from `s.lane === s.bossWeakLane` deals **`+1` BONUS CRITICAL DAMAGE** (rewarding smart lane positioning during the Boss showdown!).
     - When Boss HP crosses a phase threshold (`<= Math.ceil(bossMaxHp * (bossMaxPhases - bossPhase) / bossMaxPhases)` while still alive):
       - Increments `bossPhase`, shifts `bossWeakLane` to a new lane, grants a brief cinematic `hitStopTimer = 0.05`, awards `+1 AMMO` adrenaline reload if player ammo is `0`? Better: drop a clutch `+1 AMMO` spark OR keep ammo tactical (validate via solver so smart players always have clean ammo, while careless spammers can run dry!), and emits `'boss_phase_shift'` with `{ label: 'PHASE ' + s.bossPhase + '!' }`!
4. **Precise Failure Diagnosis (`failReason` & `failTip`)**:
   - Record the exact fatal cause when `hp` hits `0`:
     - `'barricade'` → `"Hit a striped barricade! Swipe early — save bullets for brutes & crystals."`
     - `'shifter'` → `"Ambushed by a Stalker! Watch its side arrow telegraph before switching."`
     - `'brute'` → `"Blocked by an Armored Brute! Evolve to T2+ or blast a crystal/barrel."`
     - `'zombie'` → `"Crashed into zombies! Dodge to save ammo or snipe a gold crystal."`
     - `'barrel'` → `"Rammed a live fuel barrel! Shoot it early to wipe nearby enemies."`
     - `'boss_dry'` → `"Out of ammo at the Boss! Dodge early waves & chain gold crystals (+2 AMMO)."`
     - `'boss_ram'` → `"Boss armor held! Grab Blue Evo Gates & aim for its glowing weak lane!"`
   - Clear `failReason = null`, `failTip = ''` on every level load / reset.

---

## 3. Dual-Policy Solver & Quantitative Flow Verification (`scripts/solve_levels.mjs`)

Upgrade `scripts/solve_levels.mjs` so running `node scripts/solve_levels.mjs` outputs a comprehensive verification table AND writes `games/012-dead-track-reload/qa_report/solver_report.json` proving EVERY HQ Studio-Wide requirement:

1. **40/40 Exact Deterministic Solvability + Multi-Hz Replay**:
   - Prove **40/40** levels have BOTH a deterministic **Zero-Collision Clear Path** AND a **Zero-Hit 3-Star Evolution Path**.
   - Replay all 40 clear paths across **`30, 60, 120 Hz`** (120/120 replays — 100% consistent!).
   - Verify **0 unrecoverable deadlocks**, **0 3-barricade walls**, **0 runtime errors**, and **Endless 5/5 waves**!
2. **Dual-Policy Separation Benchmark (250–300 seeded Monte Carlo runs per level × 2 policies = ≥ 20,000 total trials!)**:
   - **Policy 1 — `weakBot` (Naive / Trigger-Happy / Greedy Casual Player)**:
     - Represents a player who **doesn't think ahead**: fires eagerly whenever any enemy/target is in front of them (wastes ammo on dodgeable zombies!), rarely prioritizes side-lane Blue Evo Gates or Crystal Z-chains strategically, reacts late to Stalker telegraphs, and switches lanes reactively only at short range!
   - **Policy 2 — `smartBot` (Thinking / Tactical Planner Player — realistic human who thinks 3–5 seconds ahead, NOT omniscient cheating!)**:
     - Conserves ammo by dodging zombies & barricades whenever a safe lane exists; actively prioritizes Golden Crystals (`1 shot → +2 ammo`) & Explosive Barrels; steers into Blue Evo Gates & Gold Weapon Crates; reads Stalker shift telegraphs; aims at Multi-Phase Boss weak lanes; still has realistic human reaction jitter so win rates naturally slope gracefully on late HARD/BOSS levels!
   - **MUST HIT EVERY HQ BANDED TARGET** (tune level ammo/formations iteratively until EVERY band passes cleanly!):
     - **Lv 1–2 (`intro`)**: `weakBot` **`≥ 70%`** | `smartBot` **`100%`**
     - **Lv 3–10 (`early_hook`)**: `weakBot` **`25%–55%`** | `smartBot` **`85%–100%`**
     - **Lv 11–30 (`mid_progression`)**: `weakBot` **`10%–35%`** | `smartBot` **`75%–95%`**
     - **Lv 31–40 (`late_mastery`)**: `weakBot` **`< 20%`** | `smartBot` **`65%–90%`**
     - **Per-level quality guard**:
       - No non-intro, non-relief level may have `weakBot > 75%` (prevents "watery/trivial" levels!).
       - No level may have `smartBot < 55%` (prevents unfair/rage-quit levels!).
       - All 8 `HARD` levels (`4, 9, 14, 19, 24, 29, 34, 39`) and 4 `BOSS` levels (`10, 20, 30, 40`) MUST show clear tactical separation (`smartBot - weakBot >= 35%`)!
3. Save structured `qa_report/solver_report.json` with:
   - `totalLevels: 40`, `exactZeroCollision: "40/40"`, `exactThreeStar: "40/40"`, `multiHzConsistent: true` (`30/60/120 Hz`), `endlessWavesPassed: 5`, `zeroDeadlocks: true`
   - `policyBands`: exact table for `Lv 1-2`, `Lv 3-10`, `Lv 11-30`, `Lv 31-40` showing `weakWinRate`, `smartWinRate`, `separation`, and `pass: true`
   - `levels`: per-level entry (`level`, `chapter`, `name`, `flowTag`, `startAmmo`, `bossHp`, `bossPhases`, `exactMinShots`, `exactThreeStar`, `weakWinRate`, `smartWinRate`, `avgFailReasonWeak`)
   - Exit `0` ONLY when ALL 40 levels & ALL 4 dual-policy bands pass!

---

## 4. Verification & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` (note: check `src/core/` compiles with 0 errors even before Worker V2-C updates `hud.ts`/`main.ts`).
2. Run `source ../../scripts/env.sh && node scripts/solve_levels.mjs` — MUST exit `0` and save `qa_report/solver_report.json`!
3. Run `python3 ../../qa/check_bundle.py . --source-only` — confirm ZERO errors in `src/core/`.
4. Report completion via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2-Core] 40 Levels + Multi-Phase Boss + Dual-Policy Solver Complete" \
  --body "<include 40/40 exact proof + 4-band weakBot vs smartBot table + HARD/BOSS separation>" \
  --json
```
