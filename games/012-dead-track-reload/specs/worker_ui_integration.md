# Worker C Spec: Cartoon HUD + Interactive Lv 1 Onboarding + `?` Visual Rules Modal + Controls + Debug Bridge + Full Integration

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - You may ONLY create/edit/remove these files inside `games/012-dead-track-reload/`:
    1. `games/012-dead-track-reload/index.html`
    2. `games/012-dead-track-reload/src/ui/hud.ts`
    3. `games/012-dead-track-reload/src/debug/debugBridge.ts`
    4. `games/012-dead-track-reload/src/main.ts`
    5. Remove unused starter template `games/012-dead-track-reload/src/render/canvasRenderer.ts`
  - Read-only references (MUST inspect before coding!):
    - `games/012-dead-track-reload/src/core/types.ts`
    - `games/012-dead-track-reload/src/core/simulation.ts`
    - `games/012-dead-track-reload/src/core/levels.ts`
    - `games/012-dead-track-reload/src/render/threeRenderer.ts`
    - `games/012-dead-track-reload/src/audio/synth.ts`
    - `games/012-dead-track-reload/src/audio/haptics.ts`
    - `games/012-dead-track-reload/concept_art/mockup_gameplay.jpg`
    - `games/012-dead-track-reload/concept_art/asset_sheet.jpg`
  - DO NOT modify `src/core/`, `src/render/threeRenderer.ts`, `src/audio/`, or any file outside `games/012-dead-track-reload/`.
- **Iron Rules**:
  - 100% offline CSS/SVG/DOM — ZERO external fonts, ZERO external images, ZERO CDNs!
  - Responsive across BOTH **Desktop 1280×720** AND **Mobile Portrait 390×844** (zero horizontal overflow, zero overlap, zero clipped text, generous mobile thumb ergonomics!).
  - Strict `safeStorage` try/catch around ALL `localStorage` calls (must NEVER throw if `localStorage` is disabled/blocked!).

---

## 1. Visual HUD Alignment (`src/ui/hud.ts` + `index.html`)

Match `concept_art/mockup_gameplay.jpg` and `concept_art/asset_sheet.jpg` — warm sunlit cartoon desert-western metallic/parchment pills with bold dark brown outlines (`#2F1D12`), crisp cream-gold gradients, NEVER dark neon cyberpunk or Poki mint `#83FFE7`!

### Top HUD Bar (Always clean, compact, zero overlap on 390×844 & 1280×720)
- **Top-Left Cluster**:
  - Row 1:
    - Level Pill: Gold star SVG + `LVL 1` (or `ENDLESS W1`) + compact clickable Level Selector badge.
    - Weapon Pill: Custom inline SVG icon matching current tier (`T1 Pistol` / `T2 Shotgun` / `T3 Saw` / `T4 Laser`) + `LV.1 PISTOL` .. `LV.4 LASER` (brief golden pulse animation when tier upgrades!).
    - Shield/Hull Indicator: 2 crisp inline SVG Shield/Armor icons (`2/2` filled blue-gold shields; loses 1 with cracked shake on bumper hit so players clearly understand their remaining armor!).
  - Row 2:
    - Track Progress Bar matching `mockup_gameplay.jpg`: dark slate track with cyan-blue fill, tiny white/cobalt buggy SVG riding the progress tip toward a checkered finish flag SVG!
    - Compact Score & Combo badge (shows glowing `x3 COMBO!` pill when `combo >= 2`).
- **Top-Right Cluster** (4 crisp circular warm cream-gold outlined buttons matching `asset_sheet.jpg`!):
  1. **`?` Help / Rules Button** (`id="btn-rules"`, `aria-label="How to Play"`) — **MANDATORY Iron Rule #9!** Opens 4-Card Visual Rules Modal and immediately pauses simulation & timer.
  2. **Audio Mute Toggle** (`id="btn-audio"`, speaker icon on/muted).
  3. **Haptics Toggle** (`id="btn-haptics"`, vibrating phone icon on/off).
  4. **Pause Button** (`id="btn-pause"`, `||` icon).

### Bottom HUD & Ergonomic Controls (100% WYSIWYG Ammo + Zero Mis-Tap Mobile Play)
- **Bottom-Center Golden WYSIWYG Ammo Tray** (matching `mockup_gameplay.jpg`!):
  - Translucent warm dark-amber/gold-bordered beveled tray showing `state.maxAmmo` slots with bright gleaming inline-SVG golden bullets for `0..ammo-1` and dark recessed slots for spent rounds + clear numeric counter `6/8` (flashes red/amber when `ammo === 0` with tiny `"DODGE OR GRAB CRATE!"` cue).
- **Mobile & Touch Ergonomics (`390×844`)**:
  - Bottom-right ergonomic thumb **`FIRE`** button (large `76×76px` golden-orange target trigger button with recoil press animation, visible on touch/narrow viewports and also cleanly clickable on desktop or compact pill!) + optional subtle left/right lane tap chevrons flanking the bottom tray so single-hand mobile players can EITHER swipe left/right anywhere on the canvas OR tap left/right lane buttons OR tap `FIRE` without ever mis-tapping!
  - **Swipe vs Tap Disambiguation (CRITICAL!)**:
    - On `pointerdown` → `pointermove` → `pointerup` on the canvas:
      - Horizontal movement `|dx| >= 26px` (and `|dx| > |dy| * 1.15`) immediately triggers `shiftLane(dx > 0 ? 1 : -1)` (once per gesture, crisp and lag-free!) and marks gesture as a swipe so `pointerup` does NOT fire a bullet!
      - Quick tap (`|dx| < 22px && |dy| < 22px && duration < 320ms`) on the upper/center canvas fires a bullet (`sim.fire()`), OR if tapping directly on the explicit left/right lane control zone, switches lane cleanly!
  - **Desktop Keyboard Controls**:
    - `ArrowLeft` / `KeyA`: shift lane left
    - `ArrowRight` / `KeyD`: shift lane right
    - `Space` / `KeyW` / `ArrowUp` / `Enter`: fire (when playing) or Start/Next/Retry (on overlays!)
    - `KeyP` / `Escape`: toggle pause or close rules modal
    - `KeyR`: instant restart when playing/failed
    - `KeyH` / `?`: toggle `?` Visual Rules Modal

### Overlays (Snappy, 10s Instant Play, < 0.3s Instant Retry)
1. **Title / Instant-Play Overlay (`phase === 'title'`)**:
   - Compact sunlit western-metal emblem `DEAD-TRACK RELOAD`, snappy 1-line tagline (`"DODGE TO SAVE AMMO • SHOOT CRYSTALS TO RELOAD!"`), big tactile golden **`PLAY`** button (`id="btn-play"`), plus secondary compact **`ENDLESS`** & **`LEVELS`** buttons.
   - Live 3D canyon + cobalt buggy + shimmering crystal render live behind it (never a dead black screen!).
   - Clicking `PLAY` or pressing `Space` starts Level 1 in `< 50ms`!
2. **Pause & Level Select Overlay (`phase === 'paused'` when rules modal is closed)**:
   - `RESUME`, `RESTART`, `HOW TO PLAY (?)`, `ENDLESS MODE`, and clean 20-level grid (`1..20` with earned star counts `★`, unlocking all or allowing jump to unlocked + Lv 1–20 accessible for quick testing/fun — let's keep Lv 1 unlocked + completed+1 unlocked normally, while `window.__GAME_DEBUG__.loadLevel(n)` can always jump to any level 1..20!).
3. **Victory Overlay (`phase === 'won'`)**:
   - Animated 1–3 Golden Stars (`★ ★ ★`), Score, Combo, Boss Defeated & Zero-Hit badges, instant **`NEXT LEVEL`** (or `PLAY AGAIN` after Lv 20 / `TRY ENDLESS`), and `REPLAY` button.
4. **Crash / Fail Overlay (`phase === 'failed'`)**:
   - Crisp playful `"BUGGY WRECKED!"` with 1-line tactical tip (e.g. `"Tip: Shoot golden crystals for +2 AMMO!"` or `"Tip: Swipe around yellow barricades!"`), big instant **`RETRY`** button (`< 0.3s` reset!), and `LEVELS` button.

---

## 2. MANDATORY Iron Rule #9: Interactive Lv 1 Onboarding + `?` 4-Card Visual Rules Modal

### A. Interactive Lv 1 Onboarding (`state.tutorial.active`)
- Floating top-center (just below top HUD, NEVER blocking the buggy or horizon!) compact warm-parchment coach pill with:
  - Step badge (`1/3`, `2/3`, `3/3`)
  - Crisp short instruction (`<= 10 words`, driven by `state.tutorial.prompt`):
    - Step 1: `"SWIPE or A/D — Dodge & save ammo!"` + animated left/right hand-swipe SVG chevron!
    - Step 2: `"TAP or SPACE — Shoot Crystal for +2 AMMO!"` + pulsing golden reticle spotlight projected onto the live 3D Crystal using `renderer.projectTrackToScreen()`!
    - Step 3: `"SWITCH LANE — Grab Shotgun Gate to evolve!"` + glowing lane arrow pointing to Lane 0!
  - Compact **`SKIP`** button (`id="btn-skip-tutorial"`) always clickable so veterans never feel trapped.
  - Non-blocking (`pointer-events: none` on the spotlight backdrop, `pointer-events: auto` only on `SKIP`) so the player can immediately swipe, tap, or press keys right through it!

### B. Top-Right `?` 4-Card Pure-SVG Visual Rules Modal (`id="rules-modal"`)
- Clicking `?` (or calling `window.__GAME_DEBUG__.openRulesModal()`):
  - **Immediately freezes simulation & timer** (`sim.setPaused(true)` if currently playing; remembers whether game was playing vs title so closing restores exact prior phase seamlessly!).
- Renders a gorgeous responsive parchment-and-gold modal (`max-width: 720px`, clean 2×2 grid on desktop `1280×720`, clean scrollable/compact 2×2 or stacked cards fitting comfortably on mobile `390×844` with zero overflow!) containing **4 Pure-SVG Illustrated Rule Cards**:
  1. **Card 1 — `DODGE & SAVE AMMO`**: Inline SVG showing Buggy switching lanes around a Striped Barricade & Zombie (`A/D · ←/→ · SWIPE`), conserving visible rear golden shells.
  2. **Card 2 — `SHOOT CRYSTALS = +2 AMMO!`**: Inline SVG showing golden Z-lightning arcing from a Crystal Pillar across all 3 lanes + `+2 AMMO` badge (`SPACE · TAP · FIRE`).
  3. **Card 3 — `EVOLVE 4 WEAPONS`**: Inline SVG showing `T1 Pistol → T2 Twin Shotgun → T3 Ricochet Saw → T4 Orbital Laser` via Blue Evo Gates & Green Weapon Crates.
  4. **Card 4 — `BARRELS, CRATES & BOSS`**: Inline SVG contrasting Red Explosive Barrels (boom radius!), Emerald `+4 AMMO` Crates, and the Stage Boss + Finish Arch.
- Footer buttons:
  - **`REPLAY TUTORIAL`** (`id="btn-replay-tutorial"`): closes modal and calls `sim.replayTutorial()`, restarting Lv 1 with full 3-step guided onboarding!
  - **`GOT IT! / RESUME`** (`id="btn-close-rules"`): closes modal and seamlessly resumes exact prior game state!

---

## 3. Complete Debug Bridge (`src/debug/debugBridge.ts`) & Main Wiring (`src/main.ts`)

Expose FULL `window.__GAME_DEBUG__`:
- `version: '2.0'`
- `getState: () => sim.getState()`
- `getInteractiveTargets: () => InteractiveTarget[]` — MUST return real visible clickable screen coordinates (`x, y, radius, id, label`):
  - On `title`: `PLAY` button center!
  - On `playing`: real on-screen `FIRE` button (or canvas center) + Left/Center/Right lane screen positions from `renderer.getLaneScreenCenters(state.z)` so `qa/run_playtest.mjs` clicks real interactive controls and progresses the game!
  - On `won` / `failed`: `NEXT` / `RETRY` button center!
- `loadLevel: (level: number) => void` (loads level 1..20 and starts playing immediately)
- `loadEndless: () => void` (starts endless mode immediately)
- `resetLevel: () => void`
- `setLane: (lane: 0 | 1 | 2) => LaneResult`
- `fire: () => FireResult`
- `setPaused: (paused: boolean) => void`
- `skipTutorial: () => void`
- `openRulesModal: () => void`
- `closeRulesModal: () => void`
- `getAudioLog: () => audio.getAudioLog()`
- `getHapticsLog: () => haptics.getLog()`
- `getTelemetry: () => { frameCount, p50FrameMs, p95FrameMs, avgFps, firstRewardSec, misTapCount, swipeCount, tapFireCount, rulesModalOpen, autoMuted, userMuted, hapticsEnabled, storageAvailable }`

### Strict Lifecycle & Telemetry in `src/main.ts`
- `dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05)` — frame-rate independent!
- Track real `frameMs` ring buffer (last 240 frames) to compute accurate `p50FrameMs`, `p95FrameMs`, `avgFps`.
- Track `firstRewardSec` (seconds from game start until first kill / ammo pickup / crystal ricochet / weapon evolve).
- **Mandatory Auto-Mute on Background/Blur**:
  - Listen to `visibilitychange`, `blur`, `focus`, `pagehide`.
  - When hidden/blurred: call `audio.setAutoMuted(true)` AND `haptics.setAutoMuted(true)` (and auto-pause gameplay if hidden so players never crash while alt-tabbed!).
  - When visible & focused again: call `audio.setAutoMuted(false)` AND `haptics.setAutoMuted(false)`.
- **Safe LocalStorage**: wrap all reads/writes in `try/catch`, fall back to in-memory map if `localStorage` throws `SecurityError`. Never crash when storage is blocked!
- First user pointerdown/keydown unlocks Web Audio (`audio.unlock()`).
- Delete obsolete `games/012-dead-track-reload/src/render/canvasRenderer.ts`.

---

## 4. Verification & Reporting

Before reporting done:
1. Run `source ../../scripts/env.sh && npm run build` inside `games/012-dead-track-reload` — MUST compile with 0 TypeScript errors and Vite build cleanly (`dist/` size target `< 1.2 MB`, hard max `< 2 MB`).
2. Run `python3 ../../qa/check_bundle.py .` — MUST return `RESULT: PASSED (0 errors, 0 warning(s))`.
3. Run `source ../../scripts/env.sh && node ../../qa/run_playtest.mjs --dir dist --out qa_report --steps 8` — MUST pass BOTH `desktop` (1280×720) and `mobile` (390×844) with ZERO `consoleErrors`, ZERO `pageErrors`, ZERO `failedRequests`!
4. Report completion to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Worker C] UI + Onboarding + Rules Modal + Integration + Build Verified" \
  --body "<include dist size, check_bundle result, run_playtest summary, and key files>" \
  --json
```
