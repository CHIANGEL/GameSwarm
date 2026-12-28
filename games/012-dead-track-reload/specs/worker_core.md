# Worker A Spec: Core Simulation + 20 Deterministic Levels + Exact Headless Solver

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - You may ONLY create/edit these 3 files:
    1. `games/012-dead-track-reload/src/core/levels.ts`
    2. `games/012-dead-track-reload/src/core/simulation.ts`
    3. `games/012-dead-track-reload/scripts/solve_levels.mjs`
  - Read-only reference: `games/012-dead-track-reload/src/core/types.ts` and `games/012-dead-track-reload/BRIEF.md`.
  - DO NOT modify `types.ts`, `package.json`, `render/`, `audio/`, `ui/`, `main.ts`, or any file outside `games/012-dead-track-reload/`.
- **Iron Rule — Zero DOM / Browser / Three.js Dependencies in `src/core/`**:
  - `src/core/levels.ts` and `src/core/simulation.ts` MUST NOT reference `window`, `document`, `HTMLCanvasElement`, `AudioContext`, `navigator`, or `three`. Must run cleanly in pure Node.js.

---

## 1. `src/core/levels.ts` Requirements

Export:
- `export const TOTAL_LEVELS = 20;`
- `export const LEVELS: LevelDefinition[]` — 20 carefully designed deterministic levels across 4 difficulty tiers:
  - **Tier 1 (`intro`, Lv 1–3)**: Gentle speed (`11.2–12.0`), generous ammo (`6` start / `8` max), teaches dodge-to-save-ammo, crystal ricochet (`+2 ammo`), barrel chain blast, and weapon evolution.
    - **Lv 1 ("Canyon Warmup") MUST align with the 3-step Lv 1 Interactive Onboarding**:
      - Start in Lane 1, `startAmmo: 6`, `maxAmmo: 8`, `length: 250`, `baseSpeed: 11.2`, `bossHp: 4`, `threeStarTier: 2`.
      - **Step 1 Dodge Zone (`z = 42`)**: Striped `barricade` in Lane 1 (center), clear Lanes 0 & 2 (plus an optional `ammo_crate` or open road) so switching left or right cleanly dodges with 0 ammo spent.
      - **Step 2 Ricochet Zone (`z = 98`)**: Golden `crystal` in Lane 2, paired with `zombie` blockers in Lanes 0 & 1 (`z = 104–110`) and a red `barrel` in Lane 1 (`z = 108`) so 1 shot into the crystal arcs Z-lightning across all 3 lanes, wipes the wave, and refunds `+2 AMMO`! Also keep Lane 0 or 2 navigable if player dodges instead.
      - **Step 3 Evo Zone (`z = 158`)**: Blue `evo_gate` (`value: 2`, Tier 2 Shotgun) in Lane 0 and green `ammo_crate` (`value: 4`) in Lane 2 (`z = 156`), guarded by 1 `zombie` ahead (`z = 148`) or clear approach so switching lane grabs Shotgun + ammo!
      - **Boss Showdown (`z = 232`, `length = 250`)**: `boss` (`hp: 4`) preceded by a Showdown `crystal` (`z = 206`, Lane 1) and `barrel` (`z = 214`, Lane 0) so shooting either helps obliterate the boss cleanly!
  - **Tier 2 (`standard`, Lv 4–10)**: Speed `12.2–13.5`, `maxAmmo: 8`, introduces Armored `brute` (`hp: 2`), `weapon_crate`, multi-lane barricades forcing zig-zag dodging, barrel clusters, and Tier 3 Saw evolution!
  - **Tier 3 (`tactical`, Lv 11–15)**: Speed `13.6–14.8`, `maxAmmo: 10`, tighter ammo budgets (`startAmmo: 5`), risk-reward side-lane ammo crates guarded by brutes, crystal chains (`1 shot -> +2 ammo -> clear 3 lanes`), Tier 4 Orbital Laser evolution!
  - **Tier 4 (`master`, Lv 16–20)**: Speed `15.0–16.2`, `maxAmmo: 10`, intense corridor gauntlets with barricades + brutes + multi-crystal combos + hefty Stage Bosses (`bossHp: 10–14`), where conservative dodging + showdown crystal/barrel snipes can clear, while aggressive evolution + crystal chaining dominates for 3 stars!
- `export function getLevelDefinition(level: number): LevelDefinition` (clamps 1..20).
- `export function generateEndlessWave(waveIndex: number, startZ: number): { entities: LevelEntitySpec[]; waveLength: number; bossHp: number; speed: number }` — deterministic seeded generator (Mulberry32) producing escalating endless waves every `220` units with balanced ammo crates, crystals, evo gates, barricades (NEVER blocking all 3 lanes simultaneously with barricades!), and wave bosses.

### Level Integrity Constraints (MUST hold for all 20 levels)
1. **Never put 3 barricades at the same `z` slice** (within `±12` units) — barricades are dodge-only for T1–T3, so at least 1 lane must be open or shootable!
2. **Boss Showdown Fairness**: Every level places the `boss` at `z = length - 18` (`wideTarget: true`) and includes at least one `crystal` or `barrel` in `[length - 54, length - 30]` so even a low-ammo player can skillfully clutch-kill the boss.
3. **Dual-Path Design**: Every level MUST have BOTH:
   - A **Zero-Collision Clear Path** (conservative dodging + minimal shots to beat boss)
   - A **3-Star Aggressive Path** (zero hits + triggering crystal/evolving weapon + crushing boss).

---

## 2. `src/core/simulation.ts` Requirements

Implement `export class DeadTrackSimulation`:
- Constructor: `constructor(initialLevel = 1, bestScore = 0)` — starts in `phase: 'title'` on Level 1 so the 3D canyon renders live behind the start screen.
- Key Methods:
  - `startCampaign(level = 1, enableTutorial?: boolean): void` — enters `phase: 'playing'` on `level` (Lv 1 enables interactive tutorial by default unless `tutorialCompleted` is true and `enableTutorial` is not explicitly true).
  - `startEndless(): void` — enters `phase: 'playing'` in `mode: 'endless'`, wave 1, `startAmmo: 6`, `maxAmmo: 10`.
  - `loadLevel(level: number, options?: { autoPlay?: boolean; replayTutorial?: boolean }): void` — defaults `autoPlay: true` so debug/level-select immediately plays.
  - `resetLevel(): void` — restarts current level or endless run immediately (`< 1ms`), preserving `bestScore` and `tutorialCompleted` (unless replaying tutorial).
  - `setPaused(paused: boolean): void` — cleanly toggles `'playing' <-> 'paused'` without mutating `z` or `elapsedTime`.
  - `setLane(target: LaneIndex): LaneResult` — switches lane (`0`, `1`, `2`), emits `'lane_switch'`, advances Lv 1 tutorial Step 1 (`dodge`) if active and moved off Lane 1, and increments `dodgesCount` when dodging away from an imminent hazard (`dz in [2, 26]`).
  - `shiftLane(delta: -1 | 1): LaneResult` — convenience wrapper calling `setLane`.
  - `fire(): FireResult`:
    - Only works when `phase === 'playing'`.
    - Respects `fireCooldown` (`0.22s` for T1/T2, `0.25s` for T3, `0.28s` for T4).
    - If `ammo <= 0`: emits `'dry_fire'`, returns `{ fired: false, reason: 'no_ammo', ammoLeft: 0, tier }`.
    - Otherwise: decrements `ammo` by 1, increments `shotsFired`, sets `fireCooldown`, `muzzleFlashTimer = 0.12`, `recoilTimer = 0.14`, spawns projectile(s) according to `weaponTier`, emits `'fire'`.
    - **Weapon Tier Projectile & Hit Behavior**:
      - **T1 (`PISTOL`)**: Fast single bolt (`speed: 95`, `damage: 1`, `maxZ: z + 38`). Hits first solid target in lane (`zombie`, `brute`, `barrel`, `crystal`, `ammo_crate`, `weapon_crate`, `boss`, `barricade`). Does NOT get blocked by `evo_gate`!
      - **T2 (`SHOTGUN`)**: Twin spread! Primary bolt (`speed: 92`, `damage: 2`, `maxZ: z + 34`) down current lane (`pierceRemaining: 1` so it can hit 2nd zombie behind it for `1` dmg) PLUS automatic adjacent-lane pellet splash hitting the closest shootable enemy/barrel/crystal within `dz <= 6` of primary impact (or within `[z+4, z+24]` in adjacent lane if primary misses? Keep deterministic: if primary hits a target at `hitZ`, splash hits nearest living enemy/barrel/crystal in `|lane - hitLane| === 1` with `|e.z - hitZ| <= 6` for `1` dmg!).
      - **T3 (`SAW`)**: Spinning sawblade (`speed: 86`, `damage: 2`, `ricochetRemaining: 1`, `maxZ: z + 40`). On hitting a living enemy/barrel/crystal, immediately bounces to the nearest living enemy/barrel/crystal in an adjacent lane within `|e.z - hitZ| <= 14`, dealing `2` dmg and emitting arcPoints!
      - **T4 (`LASER`)**: Instant/ultra-fast piercing beam (`speed: 180`, `damage: 3`, `pierceRemaining: 99`, `maxZ: z + 52`) piercing ALL targets down the current lane (and shattering `barricade` too!), dealing `3` dmg to every zombie/brute/boss and triggering barrels/crystals in its path!
  - **Special Entity Interactions**:
    - **Crystal Pillar (`crystal`)**: When hit by ANY shot/explosion: destroyed, `crystalsTriggered++`, **adds `+2` ammo** (clamped to `maxAmmo`), sweeps **ALL 3 LANES** in `[crystal.z - 6, crystal.z + 26]`: kills all `zombie` and `brute`, detonates any `barrel` in that zone, deals `3` damage to `boss` if within `[crystal.z - 6, crystal.z + 34]`, builds combo, emits `'crystal_ricochet'` with `arcPoints` across all 3 lanes and `label: 'RICOCHET +2 AMMO!'`, triggers brief `hitStopTimer = 0.045`.
    - **Explosive Fuel Barrel (`barrel`)**: When hit by shot or crystal: detonates in radius `|e.z - barrel.z| <= 11` and `|e.lane - barrel.lane| <= 1`, killing `zombie`/`brute`, dealing `3` dmg to `boss` if within `18` units, chaining other barrels, emitting `'barrel_explode'` (`barrelsDetonated++`, `hitStopTimer = 0.035`).
    - **Ammo Crate (`ammo_crate`)**: Collected when player drives through (`|e.z - z| <= 2.4 && e.lane === lane`) OR when shot! Grants `+e.value` ammo (default `+4`, clamped to `maxAmmo`), emits `'ammo_pickup'` (`label: '+4 AMMO'`), records `firstRewardTime` if null.
    - **Weapon Crate (`weapon_crate`)**: Collected when driven through OR shot! Upgrades `weaponTier` by `+1` (up to `4`) AND grants `+2` ammo (or `+3` ammo & `+300` score if already Tier 4), emits `'weapon_evolve'` (`label: 'EVOLVED: ...'`).
    - **Evo Gate (`evo_gate`)**: Non-shootable (bullets pass through!). Triggered when player drives through (`|e.z - z| <= 2.2 && e.lane === lane`): sets `weaponTier = Math.max(weaponTier, Math.min(4, e.value || weaponTier + 1))` + grants `+1` ammo! Emits `'weapon_evolve'`.
    - **Barricade (`barricade`)**: Blocks T1–T3 shots (`'barricade_clank'`), shattered by T4 Laser. Colliding deals `1` dmg to buggy.
    - **Boss (`boss`)**: `wideTarget: true` — ANY shot fired from ANY lane when `boss.z - z <= 42` hits the Boss (after passing any closer enemy in that lane)! As `z >= length - 46`, speed eases smoothly down to `0.58 * baseSpeed` for an exhilarating Boss Showdown. When `boss.hp <= 0`: `bossDefeated = true`, emits `'kill_boss'`, `hitStopTimer = 0.07`, `+500` score!
      - If player reaches `z >= boss.z - 2.2` while `boss.alive`:
        - If `boss.hp <= 2 && hp >= 2`: player performs a desperate armor-ram! Takes `1` dmg (`hp--`, `hitsTaken++`), shatters boss (`boss.alive = false`, `bossDefeated = true`), emits `'player_hit'` & `'kill_boss'`.
        - Else: fatal crash (`hp = 0`, `phase = 'failed'`, emits `'player_hit'` & `'level_failed'`).
    - **Finish Line (`z >= length`)**:
      - In `campaign`: `phase = 'won'`, calculates `starsEarned` (1–3), awards remaining ammo bonus (`ammo * 50`) + no-hit bonus (`hitsTaken === 0 ? 300 : 0`), updates `bestScore`, emits `'level_won'`.
      - In `endless`: seamlessly advances `endlessWave++`, appends next deterministic wave ahead, heals `+1 hp` (up to `maxHp`), awards wave bonus, and continues!
  - **Lv 1 Interactive Onboarding (`tutorial`)**:
    - Active only in `mode === 'campaign' && level === 1 && !tutorial.completed && !tutorial.skipped`.
    - Step 0 (`dodge`): triggers around `z in [14, 42]` while barricade at `z = 42` is ahead in lane 1. `slowMoFactor = 0.30`. Prompt: `"SWIPE or A/D — Dodge & save ammo!"`. Advances immediately when player switches off lane 1 (or passes `z = 44`).
    - Step 1 (`ricochet`): triggers around `z in [66, 98]` while Lv 1 crystal at `z = 98` is alive. `slowMoFactor = 0.28`, `highlightLane: 2`, `highlightFire: true`. Prompt: `"TAP or SPACE — Shoot Crystal for +2 AMMO!"`. Advances immediately when crystal is triggered (or passes `z = 102`).
    - Step 2 (`evolve`): triggers around `z in [128, 160]` while Lv 1 evo gate at `z = 158` is alive. `slowMoFactor = 0.34`, `highlightLane: 0`, `highlightFire: false`. Prompt: `"SWITCH LANE — Grab Shotgun Gate to evolve!"`. Completes (`tutorial.completed = true`, `tutorial.active = false`) as soon as player evolves weapon or passes `z = 162`.
    - Methods: `skipTutorial(): void` and `replayTutorial(): void` (loads Lv 1 with tutorial re-enabled).
  - **Tick & Determinism**:
    - `tick(dt: number): void` — clamps `dt = Math.min(Math.max(dt, 0), 0.05)`. Respects `hitStopTimer` (decays timers while pausing world advance briefly for juicy impact freeze-frame, max 70ms). Smoothly lerps `laneVisualX` toward `targetLane - 1` and decays `laneTilt`, `invulnTimer`, `fireCooldown`, `comboTimer` (`3.5s` window).
  - **Event Drain**:
    - `drainEvents(): SimEvent[]` — returns all events emitted since last drain and clears the pending queue.
  - `getState(): Readonly<CoreState>` — returns current state snapshot.

---

## 3. `scripts/solve_levels.mjs` Requirements

Write a standalone Node.js ESM verification script (`node scripts/solve_levels.mjs`) that imports/compiles or runs `src/core/` (note: you can use `esbuild` from Vite's bundled `node_modules/esbuild` or TypeScript strip-types in Node 22 `--experimental-strip-types` — verify it runs cleanly with `source ../../scripts/env.sh && node scripts/solve_levels.mjs`! Note Node is `v22.24.0`, which supports `--experimental-strip-types` OR you can invoke esbuild/vite build or import compiled JS—making `node scripts/solve_levels.mjs` work directly out-of-the-box with zero extra flags by using `esbuild` from `node_modules` to bundle `src/core/simulation.ts` to a temp in-memory module or `.mjs` in memory is super slick and rock-solid!).

What `scripts/solve_levels.mjs` MUST prove and print as a structured report (and also save JSON summary to `games/012-dead-track-reload/qa_report/solver_report.json`):
1. **Exact Deterministic Search (20/20 Levels)**:
   - For every level 1..20, run a deterministic forward state-space / beam-DP solver over discrete time steps (`dt = 0.1s` or event-aligned checkpoints) choosing actions `{ stay, left, right, fire }` to prove:
     - **Zero-Collision Clear Path Exists (`hitsTaken === 0`, `phase === 'won'`)**: MUST be **20/20 (100%)**!
     - **3-Star Aggressive Evolution Path Exists (`starsEarned === 3`, `hitsTaken === 0`)**: MUST be **20/20 (100%)**!
     - Record min ammo used, max stars, peak weapon tier, crystals triggered, and clear time for each level.
2. **500x Monte Carlo Stress & Difficulty Curve Validation (10,000 runs = 500 runs × 20 levels)**:
   - Simulate a realistic bounded-rational human player agent (with reaction jitter, imperfect aiming, occasional greedy crate-chasing) across 500 seeded runs per level (10,000 total runs) and report per-tier clear rates:
     - Lv 1–3 (`intro`): high clear rate (`~88–100%`)
     - Lv 4–10 (`standard`): smooth challenge (`~68–88%`)
     - Lv 11–15 (`tactical`): tactical tension (`~48–72%`)
     - Lv 16–20 (`master`): spicy mastery (`~32–58%`)
   - Verify **0 runtime exceptions**, **0 unsolvable levels**, **0 all-barricade softlocks**.
3. **Endless Mode Verification**:
   - Simulate 5 consecutive Endless waves without crash or impossible barricade walls.
4. Exit with code `0` ONLY if all 20 levels pass exact zero-collision & 3-star solvability AND 0 errors occur; exit `1` otherwise.

---

## 4. Verification & Reporting

Before reporting done:
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` — MUST pass with 0 errors.
2. Run `source ../../scripts/env.sh && node scripts/solve_levels.mjs` — MUST pass 20/20 exact zero-collision + 20/20 3-star + 10,000 Monte Carlo runs cleanly.
3. Run `python3 ../../qa/check_bundle.py . --source-only` — verify ZERO errors in `src/core/`.
4. Report completion to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Worker A] Core + 20 Levels + Exact Solver Complete" \
  --body "<include 20/20 exact solver table + 4-tier 500x Monte Carlo pass rates + file list>" \
  --json
```
