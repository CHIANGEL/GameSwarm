# Worker V2-C Spec: Shared Save SDK Integration + 4-Chapter 40-Level HUD + Dual Builds + Persistence Verification

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload v2.0
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/main.ts`
    2. `games/012-dead-track-reload/src/ui/hud.ts`
    3. `games/012-dead-track-reload/src/debug/debugBridge.ts`
    4. `games/012-dead-track-reload/index.html`
  - Read-only references (MUST read before coding!):
    - `docs/SAVE_SYSTEM_GUIDE.md`
    - `qa/test_persistence.mjs`
    - `templates/h5-game-starter/src/main.ts`
    - `src/core/types.ts`, `src/core/levels.ts`, `src/core/simulation.ts`
  - DO NOT modify `src/core/`, `src/render/`, `src/audio/`, or any file outside `games/012-dead-track-reload/`.

---

## 1. Shared Cross-Platform Save SDK Integration (`src/main.ts` & `src/debug/debugBridge.ts`)

Replace the old custom `safeStorage` completely with `SaveManager` from `../../../shared/save-sdk`!
1. **Flat Schema (`Progress`)**:
   ```ts
   const defaults = {
     currentLevel: 1,
     highestUnlockedLevel: 1,
     bestScore: 0,
     endlessBestScore: 0,
     soundEnabled: true,
     hapticsEnabled: true,
     tutorialCompleted: false,
     crateHintSeen: false,
     levelStars: '0'.repeat(TOTAL_LEVELS), // compact 40-char string ('0'..'3')
   };
   export type Progress = typeof defaults;
   ```
2. **`SaveManager` Configuration**:
   - `gameId: '012-dead-track-reload'` (exact slug!)
   - `schemaVersion: 1`
   - `defaults`
   - `legacyMigrate(readLocal)`:
     - Migrate ONLY `dead-track.*` keys (NEVER read shared `gameswarm_best`!):
       - `dead-track.best` → `bestScore`
       - `dead-track.stars.1`..`dead-track.stars.40` → assemble `levelStars` string + derive `highestUnlockedLevel` (max cleared level + 1, clamped `1..40`) + `currentLevel`
       - `dead-track.muted` → `soundEnabled: raw !== '1'`
       - `dead-track.haptics` → `hapticsEnabled: raw !== '0'`
       - `dead-track.guided` → `tutorialCompleted: raw === '1'`
     - Return `null` if none of the legacy `dead-track.*` keys exist!
   - `normalize(data)`:
     - Clamp `currentLevel` (`1..TOTAL_LEVELS`), `highestUnlockedLevel` (`Math.max(currentLevel, clamp(highestUnlockedLevel))`), `bestScore >= 0`, `endlessBestScore >= 0`.
     - Sanitize `levelStars` to exact length `TOTAL_LEVELS` containing only `'0'|'1'|'2'|'3'`, and ensure `highestUnlockedLevel` is at least `lastNonZeroStarLevel + 1` (clamped `1..TOTAL_LEVELS`).
3. **CRITICAL Startup Hydration Gate (Required by `qa/test_persistence.mjs` Scenario 5!)**:
   - Wrap boot in `async function boot(): Promise<void>`:
     1. **`await save.init();`** FIRST — BEFORE creating `DeadTrackSimulation`, attaching `window.__GAME_DEBUG__`, binding storage-writing listeners, or starting the RAF loop!
     2. Read `const p = save.get();`
     3. Initialize `sim = new DeadTrackSimulation(p.currentLevel, p.bestScore)` (Note: on Title screen, `sim.getState().level` MUST equal `p.currentLevel` so `test_persistence.mjs`'s `read()` check `assert.equal(result.level, result.data.currentLevel)` passes 100% of the time!!).
     4. Apply `p.soundEnabled` (`audio.setUserMuted(!p.soundEnabled)`), `p.hapticsEnabled` (`haptics.setEnabled(p.hapticsEnabled)`), `p.tutorialCompleted`, `p.crateHintSeen`, and parse `p.levelStars` into HUD stars array!
     5. Attach `window.__GAME_DEBUG__` INCLUDING complete `save: SaveDebug<Progress>`:
        - `get: () => save.get()`
        - `meta: () => save.meta()`
        - `jumpToLevel(level: number)`: updates `save.patch({ currentLevel: clamped, highestUnlockedLevel: Math.max(save.get().highestUnlockedLevel, clamped) })` AND immediately syncs `sim` & HUD (on title or playing, `getState().level === clamped`!).
        - `patch(changes)`: calls `save.patch(changes)` and immediately applies `soundEnabled`, `hapticsEnabled`, `currentLevel`, `levelStars`, `tutorialCompleted` to live game (`audio`, `haptics`, `sim`, `hud`)!
        - `reset()`: calls `save.reset()`, resets `sim` to Level 1, resets `stars`, `audio`, `haptics`, `hud` to defaults!
        - `flush: () => save.flush()`
   - **ZERO per-frame writes**: ONLY call `save.patch(...)` on discrete state changes (level win, new best score, level switch, audio/haptics toggle, tutorial completion, crate hint seen)!
   - Preserve 100% of v1's certified **R1-01 System-Pause Background Lockout** (`blur` / `hidden` / `pagehide` / focus-before-visibility)! Note: `SaveManager` automatically flushes on `visibilitychange`/`pagehide`/`beforeunload`.

---

## 2. 4-Chapter 40-Level HUD, Badges, Instant Fail Diagnostics & Updated `?` Rules (`src/ui/hud.ts` + `index.html`)

Preserve ALL v1 certified ergonomics & visual polish (custom SVG lettering for headless font determinism, zero overlap on `1280×720` & `390×844`, `76×76` mobile FIRE button, zero-misfire swipe!) and upgrade cleanly:
1. **4-Chapter 40-Level Select Panel (`menu` / `#level-grid`)**:
   - Add **4 crisp Chapter Tabs** at the top of the Level Select panel:
     - `CH 1` (`1–10`) · `CH 2` (`11–20`) · `CH 3` (`21–30`) · `CH 4` (`31–40`)
     - Each tab displays chapter progress stars (e.g., `★ 18/30`) and switches smoothly to show that chapter's 10 level tiles (`2×5` grid on desktop & mobile — clean, roomy, zero cramped scroll!).
     - Clicking a locked level stays disabled (`level > highestUnlockedLevel`), while `window.__GAME_DEBUG__.loadLevel(n)` and `save.jumpToLevel(n)` can still jump to any level 1..40 directly!
   - **Distinct Flow Badges on Level Tiles**:
     - `flowTag === 'hard'` (`Lv 4, 9, 14, 19, 24, 29, 34, 39`): fiery crimson-orange **`HARD`** mini-tag on tile!
     - `flowTag === 'boss'` (`Lv 10, 20, 30, 40`): royal gold **`BOSS`** crown mini-tag on tile!
     - `flowTag === 'relief'` (`Lv 5, 15, 25, 35`): emerald **`BONUS`** mini-tag on tile!
2. **In-Game HUD Flow & Boss Phase Indicators**:
   - Next to `LVL X` pill, display a compact crisp pill badge ONLY on special stages: fiery **`HARD`** badge on hard stages, royal **`BOSS`** badge on Chapter Boss stages, emerald **`BONUS`** on relief stages!
   - During Multi-Phase Chapter Bosses (`bossMaxPhases >= 2`), enhance the single top-center Boss banner to show phase pips (`P1/2`, `P2/3`) AND crisp weak-lane cue (`"AIM LEFT!"` / `"AIM CENTER!"` / `"AIM RIGHT!"` or glowing lane indicator) when `bossWeakLane !== null`, STILL keeping ONLY ONE Boss bar (zero overlap!).
   - On Title screen, `PLAY` starts `save.get().currentLevel` (so returning players jump straight back into their saved progress, and new players start Lv 1!).
3. **Precise `< 300ms` Fail Coaching (`#failed` overlay)**:
   - Display `state.failTip` prominently on the Crash overlay (clean SVG lettering / readable high-contrast pill) so players immediately see WHY they failed (`"Out of ammo at the Boss! Dodge early waves & chain gold crystals (+2 AMMO)."` / `"Ambushed by a Stalker! Watch its side arrow telegraph before switching."`) and smash `RETRY` in `< 300ms`!
4. **Updated `?` Visual Rules Modal (Iron Rule #9)**:
   - Keep the super clean 4-card pure-SVG layout (zero clipping on `1280×720` and `390×844`!), updating:
     - Card 1 (`DODGE & SAVE AMMO`): mention Striped Barricades & Lane-Hopping Stalker arrows!
     - Card 4 (`BARRELS, CRATES & BOSS`): mention Multi-Phase Chapter Bosses & Weak-Lane Bonus (`+1 DMG`) across 4 Chapters (40 Levels)!
   - Preserve `0.0` freeze drift, `REPLAY TUTORIAL`, `SKIP`, and `RESUME`!

---

## 3. Mandatory Full Verification Before Reporting

Run ALL of the following inside `games/012-dead-track-reload` after `source ../../scripts/env.sh`:
1. `npm run build` (`dist/` must stay **`< 900 KB`**, target `< 800 KB`!)
2. `npm run build:crazygames` (`dist-crazygames/` builds cleanly!)
3. `python3 ../../qa/check_bundle.py .` → **`PASSED (0 errors, 0 warnings)`**
4. `python3 ../../qa/check_bundle.py . --platform crazygames` → **`PASSED (0 errors, 0 warnings)`**
5. `node ../../qa/test_persistence.mjs --dir dist` → **`PASS 6/6`**!
6. `node ../../qa/test_persistence.mjs --dir dist-crazygames` → **`PASS 6/6`**!
7. `node ../../qa/run_playtest.mjs --dir dist --out qa_report --steps 8` (note: pass NODE_PATH or let env.sh resolve playwright) → verify 0 errors on desktop & mobile!
8. Report completion with exact sizes & all 6 gate outputs via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2-UI-SaveSDK] Save SDK + 40-Level HUD + Dual Builds + 6/6 Persistence Verified" \
  --body "<include dist & dist-crazygames sizes, check_bundle results, and both 6/6 test_persistence outputs>" \
  --json
```
