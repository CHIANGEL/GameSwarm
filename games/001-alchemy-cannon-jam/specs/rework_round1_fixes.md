# Worker FIX-R1 Spec: Resolve ALL 12 P1 + 2 P2 Findings from Round 1 Independent Playtest

## Context & Boundaries
- Project: `games/001-alchemy-cannon-jam/` (*Juicy Critter Jam*)
- Source of Truth: Read `games/001-alchemy-cannon-jam/qa_report/playtest_round1_audit.md` IN FULL first! Every single P1 (`P1-01` through `P1-12`) and P2 (`P2-01`, `P2-02`) MUST be completely resolved so an independent Round 2 4-Persona Playtester awards **PLAYTEST_CERTIFIED (P0=0, P1=0, all 7 dimensions ≥ 8.5/10 across all 4 personas)**!
- **STRICT FILE BOUNDARY**: Only edit files inside `games/001-alchemy-cannon-jam/` (`src/core/*`, `src/audio/*`, `src/render/*`, `src/debug/*`, `src/main.ts`, `index.html`). NEVER touch files outside `games/001-alchemy-cannon-jam/`.
- **CORE INVARIANT**: Do NOT break the 20/20 solver proof or 4-tier Monte Carlo win rates (`100.0% / 72.5% / 45.8% / 33.1%`)! Re-run `node scripts/solve_levels.mjs` after any `src/core/` edit to prove 100% parity!
- **Environment**: Always run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- **Report Back**: When all fixes are built, verified, and committed cleanly, report back to Sub-Project Lead via:
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
    --type status \
    --subject '[Worker FIX-R1 Done] All 12 P1 + 2 P2 Fixed & Verified' \
    --body '<concise checklist of all 12 P1 + 2 P2 fixes, Lv18 p95 frame time, solver parity, bundle size, and playtest pass>' \
    --json
  ```

## Mandatory Fix Checklist (EVERY SINGLE ITEM REQUIRED)

### P1-01: Frozen Blocks Must Reveal Fruit + Tap Feedback
- `src/render/canvasRenderer.ts`: When rendering a frozen block (`block.iceCount > 0`), ALWAYS render the underlying fruit jelly color AND fruit emblem (`drawAlchemyRune`) — do NOT skip the fruit!
- `src/render/primitives.ts` (`drawIceOverlay`): Make the ice layer crystal-clear translucent frost (semi-transparent frosty glaze `alpha ~0.28–0.36` in center, bright frosty cyan/white crystalline corners & subtle specular crack lines) so the Strawberry / Kiwi / Blueberry / Mango underneath is 100% unmistakably recognizable at BOTH 390×844 and 1280×720! Place the icy countdown badge (`1`/`2`/`3`) cleanly in the **bottom-right corner** (far from the top-left ammo pill and center fruit icon!).
- `src/main.ts` + `src/render/canvasRenderer.ts`: When the player taps a frozen block (`block.iceCount > 0`), trigger a snappy frosty horizontal micro-jiggle on that block, play a crisp icy knock sound (`audio.playIceBlocked()` / crisp frost tap), trigger a light `warn` haptic, and emit a clean popup (`ICE -${block.iceCount}` or `FROZEN ${block.iceCount}`) so tapping ice immediately teaches the player!

### P1-02: Separate 3-Slot Warning vs 4-Slot Jam Signals (No Contradictory `100%` on Stalled Critters!)
- `src/render/canvasRenderer.ts`:
  - NEVER show the cheerful `100%` badge on a stalled `'waiting'` critter! Show `100%` ONLY while charging finishes / actively firing. For a `'waiting'` critter (no exposed matching targets), dim its pipe gently and show a clear subtle amber `"WAIT"` pill (or pulsing waiting indicator) + sweat drop.
  - When ≥3 slots are occupied and waiting (`slot_jam_warn` danger state): draw a pulsing warm-coral warning ring around the remaining empty 4th wooden cradle (`"1 SLOT!"`) AND pulse/glow the currently **exposed target fruit chips** so the player IMMEDIATELY sees which colors can safely fire vs which will jam slot 4!
  - On the `TRAY FULL!` defeat modal: do NOT completely obliterate context; show the 4 jammed critter colors vs currently needed exposed fruit colors right on the card, explain `ALL 4 SLOTS FULL — NO MATCHING FRUIT!`, and surface `UNDO` (if `canUndo`) right alongside `RETRY`!
- `src/audio/haptics.ts` & `src/main.ts`:
  - Add a dedicated `'warn'` haptic pattern `[14, 35, 14]` for `slot_jam_warn` (3 slots waiting), strictly distinct from `'fail'` `[40, 30, 40]` (reserved ONLY for actual `level_lost` 4-slot jam!).

### P1-03: Idempotent Hint + Disabled Tool Feedback + High-Contrast Setup Hint
- `src/core/simulation.ts`: When `applyAction('tool:hint')` is called and `before.hintMove !== null` (same board state, hint already active!), do NOT consume another hint charge! Simply keep `before.hintMove` active and return `{ accepted: true, ... }` (so renderer replays a fresh pulse animation without double-charging!).
- `src/main.ts` & `src/render/canvasRenderer.ts`:
  - Visually dim/desaturate any toolbar button whose charge is `0` or currently inapplicable (`tool:undo` when `!canUndo`, `tool:melt` when `tools.melt === 0` or no ice/locks, `tool:hint` when `tools.hint === 0`).
  - Do NOT trigger `'tap'` success haptic or `playToolUse()` when clicking an exhausted/disabled tool button!
  - Make setup-slide hint (`hintMove.gateId === ''`, e.g. Lv 11/14/19/20) super high-contrast at 390×844: thick pulsing bright coral-gold rounded dashed target box + animated glowing arrow from block to target cell, cleanly offset from axis-lock directional chevrons!

### P1-04: Clear Melt Target Preview & Fair Undo Refund
- `src/core/simulation.ts`: Record whether a history snapshot was created by `tool:melt`. When `tool:undo` reverts a Melt action, **refund that 1 Melt charge** (`melt + 1`) so undoing a Melt never costs BOTH Undo AND Melt!
- `src/render/canvasRenderer.ts`:
  - Visually signal what Melt will hit next: when any gate is locked (`gates.some(g => g.locked)`), show a small golden padlock-break/key glint next to Melt (or highlight the exact target locked gate / most-frozen block with a pulsing warm preview ring while pressing/hovering the Melt button, and allow sliding finger off the button to cancel before release!).

### P1-05: Priority-Based Haptics Coalescing (Zero Overlapping API Floods)
- `src/audio/haptics.ts`:
  - Implement priority & global minimum-spacing coalescing across ALL haptic events:
    - Priority tiers: `win`/`fail` (4, always preempts & resets cooldown), `unlock` (3), `charge`/`ice_melt` (2), `hit`/`combo` (1, 95ms spacing), `tap`/`slide`/`warn` (0, minimum `70ms` spacing and suppressed if any higher-priority haptic fired within the last `65ms`!).
    - Still log suppressed events with `throttled: true` so QA can audit exact throttling and prove ZERO burst floods (e.g. 20 rapid clicks in 300ms must emit ≤ 5–6 physical `navigator.vibrate` calls, NOT 40; and a single key-drain triggering `tap` + `charge` + 4×`ice_melt` + `unlock` must coalesce into clean non-overlapping tactile beats!).
- `src/main.ts` (`playEvents`): Coalesce multiple same-frame `ice_melt` events into ONE single `ice_melt` haptic! And if `level_won` occurs in the same frame as `cannon_fire`, let `win` preempt `hit`/`combo` so their waveforms never collide!

### P1-06: Suspend Haptics During Blur / Hidden (Zero Background Vibrations!)
- `src/audio/haptics.ts`: Add `setAutoSuspended(suspended: boolean)` (independent of user `enabled` toggle!). When `autoSuspended === true`, call `navigator.vibrate(0)` once to cancel any active buzz, and NEVER call `navigator.vibrate(pattern)` for any subsequent trigger while suspended (log `throttled: true` or `suspended: true` without invoking the API!). When `autoSuspended` returns to `false`, restore the user's `enabled` state cleanly.
- `src/main.ts` (`autoMute` / `syncMute`): Sync `haptics.setAutoSuspended(true/false)` whenever `audio.setAutoMuted(...)` changes!

### P1-07 & P2-01: Coalesce Simultaneous Ice-Melt SFX, Evolve Long Combo Audio & Align `gate_unlock` Name
- `src/main.ts` (`playEvents`): Coalesce multiple same-frame `ice_melt` events into ONE call `audio.playIceMelt(meltCount)` (never 4 stacked identical 1318.51 Hz pings at the exact same millisecond!). When `gate_unlock` fires in the same frame as `sand_drain`, stagger `playKeyUnlock(0.08)` by 80ms so the player hears both the smoothie pour AND the cheerful unlock chime distinctly!
- `src/audio/synth.ts`:
  - **P2-01**: Log `playKeyUnlock()` with `sound: 'gate_unlock'` (matching protocol spec!).
  - **Long-Combo Musical Evolution (`playCannonShot`)**:
    - Combo 1–10: Bright playful marimba pentatonic ascent (`C5..A6`).
    - Combo 11–20: Shift into shimmering glockenspiel/bell upper harmonic color + crisp consonant 5th/octave sparkle accent every 4th hit!
    - Combo 21+: Joyful festival chime climax with alternating bright harmonic intervals (staying comfortable `<= 2350 Hz` and `gain <= 0.72` so a 58-hit Lv 18 salvo stays genuinely musical and exciting, never monotonous!).
  - Add `playIceBlocked()` (short gentle frosty crystal tap for tapping frozen blocks).
  - Update `playIceMelt(count = 1)` to play 1 crisp frosty sparkle cascade (with subtle ascending pitch variations if `count > 1`, logged as 1 clean `ice_melt` event).

### P1-08: Meaningful Efficiency Score, Combo Decay & 1–3 Star Mastery
- `src/core/types.ts`, `src/core/rules.ts`, `src/core/simulation.ts`:
  - Add JSON-serializable mastery fields to `CoreState`: `hintsUsed: number`, `undosUsed: number`, `meltsUsed: number`, `maxCombo: number`, `starsEarned: number` (0 while playing, `1 | 2 | 3` when `won`), `efficiencyBonus: number`.
  - Combo idle decay: If `status === 'playing'` and NO cannon is charging or firing, track `idleSinceHitSec += dt`; if `idleSinceHitSec > 3.5`, reset `combo = 0` so smooth rapid play earns genuinely higher combo scores than hesitant paused play!
  - On `level_won`: Compute `efficiencyBonus` (e.g., `+150` for 0 hints, `+100` for 0 undos, `+50` per saved move under par) added to `score`, and compute `starsEarned`:
    - `3 stars`: `hintsUsed === 0 && undosUsed === 0 && moves <= initialBlockCount + 2`
    - `2 stars`: `(hintsUsed + undosUsed <= 1) || moves <= initialBlockCount + 4`
    - `1 star`: any other clear (casual players always advance!).
  - Verify `node scripts/solve_levels.mjs` still passes **20/20** with identical 4-tier rates (`100.0% / 72.5% / 45.8% / 33.1%`)!
- `src/main.ts` & `src/render/canvasRenderer.ts`:
  - Persist per-level `{ stars, bestScore }` in `localStorage` (`try/catch`, backward-compatible if old array format exists!).
  - Victory modal displays the earned `1–3` filled gold stars (unfilled outlines for missed stars), `SCORE` (with `+BONUS`), `MOVES`, and `BEST`!
  - Level Select grid tiles display `1–3` crisp tiny gold stars beneath each completed level number!

### P1-09: Proper Grand Finale Victory Screen on Level 20
- `src/render/canvasRenderer.ts` & `src/main.ts`:
  - When `state.level === state.maxLevels && state.status === 'won'`:
    - Show celebratory **`ALL 20 CLEAR!`** (or **`GRAND VICTORY!`**) card with total stars collected (`X/60`)!
    - Primary button: **`LEVEL SELECT`** (`ui:levels`)
    - Secondary button: **`PLAY AGAIN`** (`ui:next` which cleanly starts Lv 1)
    - NEVER display `NEXT LEVEL` on Level 20!

### P1-10: Optimize Software/Desktop Frame Time (Lv 18 Salvo p95 ≤ 33.4ms!)
- `src/render/canvasRenderer.ts`:
  - **Cache the entire static scene layer** (sunlit backdrop gradient + wooden tabletop planks + wooden board frame + recessed grid tiles + static wooden 4-slot rail + glass pipe outlines) onto an offscreen canvas (`staticCache`) invalidated ONLY on `resize()` or `level` change! Blit it with a single `ctx.drawImage(staticCache, 0, 0, width, height)` per frame!
  - **Eliminate `ctx.shadowBlur` inside hot per-frame loops** (voxels, particles, beams, popups, HUD badges): replace expensive software-rasterized Gaussian `shadowBlur` with crisp translucent double-stroke / offset shadow fills!
  - **Eliminate per-frame `ctx.filter = 'blur(...)'`** on modal overlays: use a fast translucent cream-cocoa scrim (`rgba(74, 44, 42, 0.36)`) instead of full-canvas Gaussian blur every rAF tick!
- `src/main.ts`:
  - Avoid redundant `sim.getState()` deep clones inside `loop`: tick once, drain events, get state ONCE per frame!
- Verify on Lv 18 headless SwiftShader (3 full runs, no screenshots) that practical p95 frame time drops cleanly to **≤ 33.4ms**!

### P1-11: Tighter Voxel-to-Toy Integration, Clean Popups & 0.65s Victory Celebration Reveal
- `src/render/canvasRenderer.ts`:
  - **Cohesive Toy Silhouette**: Seat the voxel cluster naturally inside each chapter's toy body (tucking side voxels smoothly without awkward detached floating side-paws, aligning Corgi Cupcake frosting rim / Sundae bowl rim / Cake frosting tier / Duck bubble chest / Dino belly right around the voxel bounds so the sculpture feels like ONE unified voxel-dessert toy!).
  - **De-Cluttered Popups**: Coalesce rapid voxel-shatter popups within `180ms` into a single escalating juicy badge (`+24`, `+36`, etc.) spawned cleanly along the **side/outer rim** of the impact (clamped strictly OUTSIDE the toy's cute face bounding box so `+12` NEVER covers the Corgi/Sundae/Cake/Duck/Dino eyes or mouth!).
  - **Victory Celebration Reveal Beat**: When `state.status === 'won'`, track `winRevealTimer` (`0 -> 0.65s`). During the first `0.65s`, keep the modal hidden so the player enjoys the newly unmasked happy toy bouncing with rainbow confetti! Tapping anywhere on the canvas during those `0.65s` skips straight to the modal so impatient/automated play is never blocked.

### P1-12: Commit Drag ONLY on Pointer Release (True Cancelable Touch & Mouse Drag!)
- `src/main.ts` (`dragTo`, `pointerup`, `pointercancel`):
  - **NEVER commit `drain:` or `slide:` during `pointermove`!**
  - During `pointermove`: smoothly track the block along valid reachable adjacent steps (`anchor.r`, `anchor.c`) and check if the player has dragged onto or slightly outward toward a matching unlocked gate (`readyGateId`). Update `renderer.drag` (`{ id, r, c, reachable, gateId, readyGateId }`) so the renderer displays a bright pulsing snap-preview glow on that gate!
  - If the player drags BACK away from the gate toward the original cell, clear `readyGateId` seamlessly — ZERO moves consumed!
  - On `pointercancel` or `lostpointercapture`: cleanly release and restore original position — **ZERO moves consumed**!
  - On `pointerup`:
    - If `!moved` (`< 10px`): execute snappy `tap_block:<id>`!
    - Else if pointer was dragged far outside the canvas (`x < -24 || y < -24 || x > width + 24 || y > height + 24`) without an aligned outward gate: cancel cleanly (snap back, 0 moves, `dragMissteps++`)!
    - Else if `drag.readyGateId` is set: commit `drain:<block.id>:<drag.readyGateId>`!
    - Else if `anchor.r !== block.r || anchor.c !== block.c`: commit `slide:<block.id>:<anchor.r>:<anchor.c>`!
    - Else: snap back cleanly (`dragMissteps++`, 0 moves)!

### P2-02: Consistent Branding (`Juicy Critter Jam`)
- Keep `JUICY CRITTER JAM` consistently across `index.html` (`<title>Juicy Critter Jam</title>`), mobile top pill, and desktop subtle crest (per HQ's `rework_001_reskin_and_playtest.md` canonical name!).

## Mandatory Self-Verification Before Reporting Back
From `games/001-alchemy-cannon-jam/` (after `source ../../scripts/env.sh`):
1. `npm run build` — 0 errors, `dist/` `< 200 KB`.
2. `python3 ../../qa/check_bundle.py .` — `PASSED (0 errors, 0 warning(s))`.
3. `node scripts/solve_levels.mjs` — `20/20 PASS` and 4-tier win rates preserved (`100.0% / 72.5% / 45.8% / 33.1%`).
4. `node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir dist --out qa_report --steps 8` — BOTH desktop & mobile PASS with 0 errors.
5. Run targeted Chromium regression checks proving EVERY P1 fix:
   - P1-01: Lv 5/18 frozen blocks clearly show fruit icons & tapping frozen block gives feedback.
   - P1-03: Repeated Hint on same board does NOT double-charge.
   - P1-04: Undoing Melt refunds the Melt charge.
   - P1-05 & P1-06: 20 rapid clicks coalesce haptics cleanly AND blur/hidden produces ZERO `navigator.vibrate` calls.
   - P1-07 & P2-01: `gate_unlock` logged, simultaneous ice melt coalesced, long combo evolves past 10 hits.
   - P1-08 & P1-09: Stars/score differ for clean vs messy Lv 1 run; Lv 20 win shows `ALL 20 CLEAR!` + `LEVEL SELECT`.
   - P1-10: Lv 18 3-run SwiftShader p95 frame time `<= 33.4ms`.
   - P1-12: Dragging 36px toward gate and cancelling (`pointercancel` / dragging back) consumes **0 moves**!
