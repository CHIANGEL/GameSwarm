# Worker V3-A Spec: Auto-Fire Bullet-Storm Core + 40 Horde/Gate Levels + Dual-Policy Solver

## Mission (Owner Direct Critique Overhaul)
The owner explicitly criticized v2.0 for requiring manual 1-tap-per-bullet shooting and sparse combat. Transform `012-dead-track-reload` into a **non-stop continuous AUTO-FIRE arcade bullet-storm** (like *Last War* / *Bridge Runner* on a cartoon desert highway) while keeping **real 3–5 second lane-routing depth from Lv 3+** across 40 levels (4 chapters) + Endless!

## Strict File Ownership
You may ONLY modify these files inside `games/012-dead-track-reload/`:
- `src/core/levels.ts`
- `src/core/simulation.ts`
- `scripts/solve_levels.mjs`
- `qa_report/solver_report.json`

DO NOT touch `src/core/types.ts` (already locked by Lead), `src/render/*`, `src/audio/*`, `src/ui/*`, `src/main.ts`, `index.html`, or anything outside `games/012-dead-track-reload/`.

## Required Exports (Locked Contract for Parallel Workers V3-B & V3-C)
- `src/core/levels.ts`: export `TOTAL_LEVELS = 40`, `ENDLESS_WAVE_LENGTH`, `LEVELS`, `getLevelDefinition(level)`, `generateEndlessWave(wave, startZ)`
- `src/core/simulation.ts`: export `DeadTrackSimulation`, `bossTarget(s)`, `bossDirectRange(s)`, `BOSS_DIRECT_HIT_RANGE`
- `DeadTrackSimulation` methods: `getState()`, `fork()`, `drainEvents()`, `startCampaign(level, enableTutorial?)`, `loadLevel(level, options?)`, `startEndless()`, `resetLevel()`, `setPaused(paused)`, `skipTutorial()`, `replayTutorial()`, `switchLane(delta)`, `setLane(lane)`, `fire()` (backwards-compatible shim returning `{ fired: false, reason: 'auto_fire', ammoLeft: s.ammo, tier: s.weaponTier }`), `step(dt)`.

## Core Gameplay Mechanics (v3.0)
1. **100% Continuous Infinite Auto-Fire (ZERO manual fire button, ZERO running dry!)**:
   - While `phase === 'playing'`, `autoFireActive = true` ALWAYS.
   - The roof turret continuously fires rapid bullet streams whenever `fireCooldown <= 0` — **right from z = 0 all the way to victory!**
   - **High-RPM Multi-Barrel Streams**:
     - Weapon Tier base fire rates & streams:
       - `T1 TWIN SMG`: base `8.5` rounds/sec, damage `1`, alternating dual barrels (`barrelOffset: ±0.28`), range `44u`.
       - `T2 TRIPLE SHOTGUN`: base `11.5` rounds/sec, damage `1.5` (or 2 pellets/shot / higher damage), triple barrel offsets (`-0.42, 0, +0.42`), range `44u`.
       - `T3 HYPER MINIGUN`: base `15.5` rounds/sec, damage `2`, rapid quad-offset rotary tracer stream + 1 pierce, range `48u`.
       - `T4 PLASMA GATLING`: base `20.0` rounds/sec, damage `3`, rapid twin plasma bolts + 2 pierce, range `54u`.
     - **Firepower (`firepower: 1..10`)** boosts fire rate & DPS smoothly (e.g. `effectiveFireRate = baseRpm * (1 + (firepower - 1) * 0.14) * (overdriveActive ? 1.85 : 1.0)`, capped cleanly around `36` rounds/sec so physics & visuals stay crisp and 60fps!).
     - **Continuous firing emits `auto_fire` events** with `tier`, `overdrive`, `barrelIndex` so the polyphonic audio engine delivers an addictive continuous *rat-tat-tat* soundtrack!
   - **Critical Fixed-Step Determinism**: Step internal auto-fire and collision cleanly with fixed substeps (e.g. max substep `<= 0.02s`) so **20 / 30 / 60 / 90 / 120 / 165 Hz** replays produce IDENTICAL outcomes!

2. **Shootable Upgrade Gates, Red→Blue Flip Gates & Dense Horde Packs**:
   - **Zombie Hordes (`zombie`)**: Spawn zombies in **juicy staggered packs (3–6 zombies per encounter with varied `subX` in `-0.7..+0.7` and staggered `z` spacing `1.4–2.5u`, 2–5 HP each)** so auto-fire mows them down in a rapid *pop-pop-pop-pop!* chain with climbing combos!
   - **Shootable Blue Evo/Power Gates (`evo_gate`)**:
     - Every `gateHitsPerTick` bullets (e.g. 4–5 hits) that strike a Blue Gate increments `value` by `+1` (up to `maxGateValue`, e.g. `+4` or `+5`) and emits `gate_charge` (`gateValue: entity.value`, `flippedToBlue: false`)!
     - Driving through claims `+value` firepower (clamped `1..10`) and upgrades `weaponTier` to `gateTier` if higher, emitting `gate_claim_blue` + `weapon_evolve`!
   - **Shootable RED Flip Gates (`penalty_gate`)**:
     - Starts negative (`value = -2` or `-3`, visually RED!).
     - Staying in its lane and pouring bullets into it ticks `value` up (`-3 → -2 → -1 → +1 → +2`, skipping `0` straight from `-1` to `+1`!) every `gateHitsPerTick` hits (e.g. 4–6 hits).
     - Crossing into `value >= 1` emits `gate_flip` (`flippedToBlue: true`, `gateValue: 1`)!
     - Driving through while `value < 0` reduces `firepower` by `Math.abs(value)` (min 1) AND deals 1 HP penalty if `firepower` was already 1 (or deducts firepower & emits `gate_hit_red`, slowing DPS critically on Lv 3+!). Driving through after flipping to `value >= 1` grants `+value` firepower (`gate_claim_blue`)!
   - **Prism Overdrive Crystal (`crystal`, 5–9 HP)**:
     - Rapid hits emit `crystal_hit`; shattering it unleashes **3-lane Z-Lightning** wiping nearby enemies across all 3 lanes (`crystal_ricochet` with `arcPoints`), fills `overdriveCharge = 100`, and triggers **3.5s GOLDEN OVERDRIVE FEVER (`overdrive_start`)**!
   - **Explosive Fuel Barrel (`barrel`, 3–5 HP)**:
     - Rapid hits emit `barrel_hit`; exploding emits `barrel_explode` with `arcPoints` wiping enemies within ±12u across all 3 lanes!
   - **Gold Supply Crate (`supply_crate`, 5–8 HP)**:
     - Rapid hits emit `crate_hit`; breaking grants `+value` firepower + `+35` overdrive charge (`crate_break`).
   - **Armored Brute (`brute`, 14–48 HP)** & **Lane-Hopping Stalker (`shifter`, 6–18 HP, Ch 2+ Lv 11+)**:
     - Brutes soak a juicy stream of bullets; Stalkers telegraph (`shiftTelegraph: 0..1`) and hop lanes (`shifter_hop`)!
   - **Striped Barricade (`barricade`)**: Indestructible; bullets spark off (`barricade_clank`), must steer around!
   - **Bosses (`boss`)**:
     - Present at the end of every level (`Lv 1–40`), with juicy HP (`45–460 HP`) so players unload **2–4 seconds of exhilarating continuous fire** (`hit_boss`, `boss_phase_shift`, `kill_boss`)!
     - `Lv 10` (2-phase), `Lv 20` (2-phase), `Lv 30` (3-phase), `Lv 40` (3-phase) Chapter Bosses expose a glowing **`bossWeakLane`** (`1 → 0 → 2`) that deals **2.0× DPS** (`weakHit: true`)!
     - Once the Boss dies, fast sprint to finish (`2.15×` speed if path clear) so finish happens crisply within ~0.9s.

3. **Rich Flashing Interactive Onboarding State (`tutorial`)**:
   - **Lv 1 (`blocking: true` on 4 clear guided beats, slowMo `0.32–0.38` until player steers into `highlightLane`!)**:
     1. `stepId: 'dodge'` — Early center barricade (`z≈48`): `highlightLane: 0`, `dangerLanes: [1]`, `dragDirection: 'left'`, `targetEntityId: <barricade or first left horde>`, `prompt: 'DRAG LEFT — DODGE BARRICADE!'`, `subHint: 'AUTO-FIRE IS ON! JUST STEER.'` (completes immediately when player enters lane 0!)
     2. `stepId: 'shoot_gate'` — Blue Evo Gate (`LV.2 SHOTGUN`) in lane 0/1: `highlightLane: <gate lane>`, `targetEntityId: <gate.id>`, `dragDirection: 'hold'` (or `'right'`/`'left'` dynamically computed from `s.lane` vs `highlightLane`!), `prompt: 'HOLD LANE — PUMP BLUE GATE!'`, `subHint: 'BULLETS UPGRADE YOUR GUN!'`
     3. `stepId: 'overdrive'` — Prism Crystal in right lane: `highlightLane: 2`, `targetEntityId: <crystal.id>`, `dragDirection` dynamically pointing from `s.lane` to `2`, `prompt: 'DRAG RIGHT — SHATTER PRISM!'`, `subHint: '3-LANE ZAP + 2X OVERDRIVE!'`
     4. `stepId: 'boss_melt'` — Approaching Lv 1 Boss (`z` within 46u): `highlightLane: 1`, `targetEntityId: <boss.id>`, `dragDirection: 'hold'`, `slowMoFactor: 1.0` (no slow-mo — pure hype!), `prompt: 'FULL AUTO — MELT THE BOSS!'`, `subHint: 'STEER & UNLEASH THE STORM!'`
   - **Lv 2 (`blocking: false`, `slowMoFactor: 1.0`, non-blocking flashing cues when `!tutorial.skipped`)**:
     - Highlights the first **Red→Blue Flip Gate** (`stepId: 'flip_gate'`, `prompt: 'SHOOT RED GATE TO FLIP IT BLUE!'`) and the first **Barrel Chain** (`stepId: 'barrel_chain'`, `prompt: 'BLAST BARREL — WIPE ALL LANES!'`).
   - **First-Encounter Flash Hints (`blocking: false`, `slowMoFactor: 1.0`)**:
     - Lv 10 Boss (`stepId: 'boss_weak'`, `highlightLane: bossWeakLane`, `prompt: 'GLOWING LANE = 2X BOSS DPS!'`)
     - Lv 11 first Stalker (`stepId: 'stalker'`, `prompt: 'WATCH ARROW — STALKER HOPS LANES!'`)
     - Lv 21 first Heavy Brute (`stepId: 'brute'`, `prompt: 'HEAVY BRUTE — BOOST DPS OR BLAST!'`)
   - IMPORTANT: For any active tutorial step with `highlightLane !== null`, dynamically update `dragDirection`: `'left'` if `s.lane > highlightLane`, `'right'` if `s.lane < highlightLane`, `'hold'` if `s.lane === highlightLane`! That way the animated hand ALWAYS points in the true direction the player needs to drag!

4. **40 Levels · 4 Chapters · Golden Sawtooth Flow + Dual-Policy Verification**:
   - 4 Chapters: Ch1 `Lv 1–10` (Redrock Highway), Ch2 `Lv 11–20` (Copper Mesa — Stalkers + Flip Gates), Ch3 `Lv 21–30` (Sunset Badlands — Armored Brutes + Dense Hordes), Ch4 `Lv 31–40` (Obsidian Gorge — Master Bullet-Storm + 3-Phase Boss).
   - Flow Tags: `intro` (Lv 1–2), `hard` (Lv 4, 9, 14, 19, 24, 29, 34, 39), `relief` (Lv 5, 15, 25, 35), `boss` (Lv 10, 20, 30, 40), `standard` (remaining).
   - **Dual-Policy Solver (`scripts/solve_levels.mjs` → `qa_report/solver_report.json`)**:
     - Action space is PURE 1-finger lane steering (`setLane(0|1|2)`) — ZERO manual fire calls!
     - Prove **40/40** deterministic zero-damage 3-star solvability AND multi-Hz consistency across **30 / 60 / 120 Hz** (plus 20/90/144/165 Hz), AND Endless 5+ waves!
     - Run **20,000 Monte Carlo trials** (250/policy/level × 40 levels × 2 policies):
       - `weakBot`: naive lane steering (random/greedy reaction without gate-flip planning or Overdrive/weak-lane routing).
       - `smartBot`: tactical lane router (dodges barricades/red gates or commits to flip them, collects Blue Evo Gates, breaks Prisms/Barrels, tracks Boss weak lane).
     - **REQUIRED Banded Separation (4/4 MUST PASS)**:
       - `Lv 1–2`: weakBot `>= 80%`, smartBot `100%`
       - `Lv 3–10`: weakBot `25–55%`, smartBot `85–100%` (Lv 3 itself must already have meaningful weak vs smart separation!)
       - `Lv 11–30`: weakBot `10–35%`, smartBot `75–95%`
       - `Lv 31–40`: weakBot `< 20%`, smartBot `65–90%`
     - Verify `shotsFired` averages **>= 80–250+ bullets/level** (and Lv 1 fires **>= 120+ continuous rounds**) so the bullet-storm density is mathematically guaranteed!

## Verification Before Reporting
1. `source ../../scripts/env.sh && npx tsc --noEmit` (or `npx tsc --noEmit src/core/types.ts src/core/levels.ts src/core/simulation.ts` if B/C are still editing).
2. `node scripts/solve_levels.mjs` exits `0`, writes `qa_report/solver_report.json`, and re-running produces byte-identical JSON.
3. Report results cleanly via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[V3-A] Auto-Fire Core + 40 Levels + Dual-Policy Solver Complete' --body '<summary>' --json`
