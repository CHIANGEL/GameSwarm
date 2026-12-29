# Worker OB-Polish-R1 Spec: Open Beta & Viral Marketing P1 Overhaul (`OB-01` + `OB-02` + `OB-03`)

> Branch: `game/001-alchemy-cannon-jam`
> Upstream Audit: `games/001-alchemy-cannon-jam/qa_report/OPEN_BETA_REPORT.md` & `qa_report/open_beta_audit.json` (Round 1: `REJECTED_NEEDS_POLISH`, `6.5/10`, `P0=0`, `P1=3`)
> Protocol: `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/SIMULATED_OPEN_BETA_PROTOCOL.md` (Global Iron Rule #12)
> Zero-Regression Mandate: Must preserve 100% of Global Iron Rule #11 (`PLAYTEST_CERTIFIED`, 50 levels, 1-cell-4-shots, 3.20 Hz pulse ring, Shared Save SDK, dual builds `< 900 KB`, 0/0 `check_bundle.py`, 6/6 `test_persistence.mjs`, 20,000-game solver `stuck=0`)!

---

## 1. Strict File & Process Boundaries

- **ONLY modify these files inside `games/001-alchemy-cannon-jam/`** (do **NOT** touch `src/core/*`, `scripts/*`, `qa_report/*`, `GAME_META.json`, `cover.jpg`, or any file outside `games/001-alchemy-cannon-jam/`):
  1. `games/001-alchemy-cannon-jam/index.html`
  2. `games/001-alchemy-cannon-jam/src/main.ts`
  3. `games/001-alchemy-cannon-jam/src/render/canvasRenderer.ts`
  4. `games/001-alchemy-cannon-jam/src/render/primitives.ts` (only if needed for card/badge helpers)
  5. `games/001-alchemy-cannon-jam/src/debug/debugBridge.ts` (only if exposing any read-only victory-card / thumbnail / tutorial state helpers without breaking existing bridge APIs)
- **NEVER commit** `dist/`, `dist-crazygames/`, `test-results/`, or any `.png`/`.jpg`/`.webm` files.
- **Environment**: Load `source ../../scripts/env.sh` inside `games/001-alchemy-cannon-jam/`. Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`.
- **Zero-Process-Leak & Disk Hygiene**: Close every Playwright browser/context and local HTTP server in `finally` blocks, and delete any temporary verification screenshots before committing.

---

## 2. Three Mandatory Open Beta P1 Upgrades

### Upgrade 1 (`OB-01` — OpenBeta P1): Instant Bright First Frame (`<= 0.50s`) + Sunny Non-Darkening Spotlight + Seamless 2-Move Opening + Lower-Screen Mobile Turntable Swipe

1. **Instant Bright Pre-Paint Shell (`index.html` + `src/main.ts`)**:
   - In `index.html`, add an inline CSS/SVG lightweight pre-paint frame (`#boot-shell`, `< 3 KB`, zero external links/fonts) matching the sunny warm cream wood café backdrop (`#FFF5E4`) + stylized bright cupcake & pastel board composition so cold start renders a sunny, recognizable first visual within `< 0.50s` instead of a blank white/cream screen!
   - Remove `#boot-shell` cleanly in `src/main.ts` immediately after the very first `redraw()` canvas paint!
   - Also keep `await save.init()` fast and safe (strictly preserving `SaveManager` hydration order before saving/patching — NEVER overwrite cloud save before `save.init()` resolves!).
2. **Bright, Sunny Spotlight Onboarding (Eliminate Muddy Full-Screen Blackout!)**:
   - In `src/render/canvasRenderer.ts` (`drawFocus()` & `tutorialFocus()`):
     - **NEVER darken the 3D Cupcake or black out the whole viewport during Lv 1 onboarding!**
     - **Step 1 (`load`)**:
       - Keep **BOTH** the 3D Cupcake stage (`toy`) **AND** Red block `0` (`12` shots) + Top Red Gate **100% BRIGHT AND UNDIMMED**! Use only a very light warm vignette (`rgba(58, 28, 12, 0.14)` or soft warm edge framing) on inactive areas so the entire first frame looks sunny, vibrant, and Poki-ready!
       - Keep the unmistakable **`3.20 Hz` golden+cyan double flashing pulse ring (`drawSpotlightPulseRing`)**, animated pointing hand, and flowing dashed trajectory pointing Red block `0` straight into the Top Red Gate!
     - **Step 2 (`front_fire` → Instant Dual-Critter Crossfire!)**:
       - The **INSTANT** Red block `0` drains, **immediately transition Step 2 to highlight Blue block `6` (`16` shots, already touching the Left Blue Gate on Lv 1!) + Left Blue Gate** with the `3.20 Hz` flashing pulse ring + animated pointing hand + dashed arrow (`"TAP BLUE FOR DUAL-CRITTER BARRAGE!"`), while keeping BOTH the firing Strawberry Cat, the 3D Cupcake, and Blue block `6` **100% BRIGHT & UNDIMMED**!
       - Allowing players to tap Blue block `6` while Strawberry Cat is mid-barrage guarantees **genuine dual-color Strawberry Cat + Blueberry Duck simultaneous crossfire** inside the first 5 seconds (`OB-02`)!
       - If Blue block `6` is already drained (e.g., player tapped Blue `6` first), automatically target the next ready drainable block (e.g., Red `8` or Blue `2`) so Step 2 never points at a missing block!
     - **Step 3 (`rotate_3d` → On-Demand, Non-Blocking!)**:
       - After the 2nd drain (`Blue 6`), transition to Step 3 (`rotate_3d`), **WITHOUT dimming the board or blocking block taps!** Show the bright `3.20 Hz` 3D swipe arc + animated hand over the Cupcake (and on mobile portrait, also a subtle lower-edge swipe indicator) so the player can either keep tapping blocks for continuous carnage OR swipe to spin 360° seamlessly!
       - Complete tutorial cleanly (`YOU GOT IT!` brief non-blocking pill placed cleanly above/aside without covering cannon slots!) as soon as the player rotates the turntable OR wins Lv 1.
     - **Strict Rule #11 Telemetry Compatibility**:
       - `getTutorialState()` MUST keep returning `{ active, step, stepId: 'done'|'load'|'front_fire'|'rotate_3d', completed, skipped, mechanicToast }`.
       - `getTutorialVisuals()` MUST keep returning `{ spotlightActive, mechanicFlashActive, pulsePhase, pulseAlpha, handX, handY, targetRect, targetScale }` with `3.20 Hz` game & wall-clock frequency!
       - Prominent `SKIP` button (persisting across reload) and `? → Replay Tutorial` MUST keep working 100%!
3. **Mobile Portrait One-Thumb Lower-Screen Turntable Swipe (`src/main.ts`)**:
   - On portrait viewports (`renderer.getLayoutMetrics().portrait === true`), when the user presses down on any non-button, non-block area in the lower half of the screen (e.g., the `NEXT` strip area, margins around the board frame, or empty space beside bottom tools — never stealing clicks from blocks or buttons!) and drags horizontally (`|dx| >= 10`), smoothly rotate the 3D turntable (`turnTo` + inertia spin) — so single-thumb mobile commuters can spin the 3D sculpture without reaching across the cannon rail or covering the sculpture!
   - Keep direct 3D stage drag working identically on both Desktop and Mobile!

---

### Upgrade 2 (`OB-02` — OpenBeta P1): Authentic First-5s Dual-Critter Crossfire (`>= 0.30s` Overlap, `<= 188/212` by 5s, Zero Stall!)

- Verified directly through Upgrade 1's seamless Lv 1 opening (`Red 0` 12-shot Strawberry Cat → instant highlighted `Blue 6` 16-shot Blueberry Duck → open `Red 8` 16-shot Strawberry Cat reload!):
  - Ensure tapping `Blue 6` while `Red 0` is sliding/charging/firing works with **zero input lock**, smoothly pouring into Slot 1 so **Strawberry Cat (pink stream) AND Blueberry Duck (blue stream) fire simultaneously with distinct clear trajectories**!
  - Verify visually & via telemetry that on BOTH Desktop `1280×720` and Mobile `390×844`:
    1. Cold start renders bright Lv 1 Cupcake composition within `<= 500 ms`.
    2. First 5 seconds have **0 full-screen dark blackout**, **`>= 0.30s` genuine overlapping dual-color dual-critter crossfire**, visible blue core peel, and **`remainingVoxels <= 188 / 212`**!
    3. Between first shot and `t = 10s`, continuous gap with no new shatters is **`<= 1.5s`** (eliminating the Round 1 3.88s stall at `200/212`!).
    4. Both Desktop & Mobile `timeToFirstDopamineHitMs <= 10000 ms` (targeting `2–4s`!).

---

### Upgrade 3 (`OB-03` — OpenBeta P1): Screenshot-Ready Viral Victory Card + Sculpture Thumbnail + Real `maxCombo` + Rematch Challenge + Optional `SAVE CARD`

In `src/render/canvasRenderer.ts` & `src/main.ts`:
1. **Intact 3D Sculpture Thumbnail Capture**:
   - On each level reset / first intact WebGL render (`s.remainingVoxels === s.totalVoxels`), capture a crisp square offscreen thumbnail (`sculptureThumb`, e.g., `192×192`, cropped squarely around the sculpture in `stage.canvas`) so even after the entire sculpture shatters into confetti, the Victory Card proudly displays the gleaming intact sculpture (Cupcake / Corgi / Sundae / Mecha Dragon)!
   - Preserve live celebratory confetti particles behind/around the Victory Card!
2. **Upgraded Viral Screenshot-Ready Victory Card (`modalCard()`)**:
   - Must fit cleanly on ALL 4 viewports (`375×667`, `390×844`, `412×915`, `1280×720`) with **`overlapCount === 0`** and remain 100% self-contained even if the top HUD bar is cropped out!
   - Include INSIDE the card:
     - Top brand + level ribbon: **`JUICY CRITTER JAM · LV.${s.level} ${s.levelName.toUpperCase()}`**
     - Heading (`SWEET VICTORY!` / `LEVEL 50 CLEAR!` / `ALL 50 CLEAR!`) + **3 big golden stars**
     - **Hero Flex Panel**:
       - Left: Circular gold-framed **Intact 3D Sculpture Thumbnail** (`sculptureThumb`)
       - Right: **GIANT REAL MAX COMBO CALLOUT** (`${s.maxCombo}× COMBO`, e.g., `212× COMBO` / `248× COMBO`, strictly real `s.maxCombo`!) + **`${s.moves} MOVES`** + **`SCORE ${s.score}`** (`+${s.efficiencyBonus} BONUS`, `BEST`, `MIN`)
       - For finale (`LV.50` / `ALL 50 CLEAR`), preserve the `X/50 LEVELS · Y/150 ★` progress line cleanly!
     - **Same-Level Rematch Challenge Strip**:
       - **`CAN YOU MATCH IT IN ${s.moves} MOVES?`** (always uses exact real `${s.moves}` — NEVER an impossible `beat 212` combo prompt!).
     - **Non-Blocking Action Buttons**:
       - Primary big green **`NEXT LEVEL`** (or `PLAY AGAIN` on Lv 50) — 1 tap immediate next level, zero popups!
       - Secondary row right below: **`REPLAY`** + optional **`SAVE CARD`** (`id: 'ui:save_card'`).
3. **Optional `SAVE CARD` Action (`ui:save_card` in `main.ts` / `canvasRenderer.ts`)**:
   - Clicking `ui:save_card` renders a clean standalone `720×720` PNG summary card on an offscreen `<canvas>` (showing warm café frame, `JUICY CRITTER JAM`, intact sculpture thumbnail, stars, `LV.${s.level} ${s.levelName}`, `${s.maxCombo}× COMBO · ${s.moves} MOVES`, `CAN YOU MATCH IT IN ${s.moves} MOVES?`) and triggers a standard non-blocking `<a download="juicy-critter-jam-lv${s.level}.png">` download (with `try/catch` graceful fallback & brief `"SAVED!"` label feedback on the button).
   - **STRICTLY ZERO**: no external URLs, no popups blocking `NEXT LEVEL` or `REPLAY`, no console errors even if download is blocked!
   - Also keep `TRAY FULL!` loss modal (`failTip` single-line + `RETRY` + `UNDO`) 100% unchanged!

---

## 3. Mandatory Self-Verification Before Committing

Run ALL checks from `games/001-alchemy-cannon-jam/` after `source ../../scripts/env.sh`:
1. `npx tsc --noEmit` — 0 errors.
2. `node scripts/test_core.mjs` — all PASS (including 30/60/120 Hz).
3. `npm run build` AND `npm run build:crazygames` — BOTH `< 900 KB` (`921,600 B`).
4. `python3 ../../qa/check_bundle.py .` AND `python3 ../../qa/check_bundle.py . --platform crazygames` — BOTH `0 errors / 0 warnings`.
5. `node ../../qa/test_persistence.mjs --dir dist` AND `node ../../qa/test_persistence.mjs --dir dist-crazygames` — BOTH `6/6 PASS`.
6. **Playwright Chromium SwiftShader Visual & Functional Self-Test**:
   - Verify Desktop `1280×720` & Mobile `390×844` cold start: `#boot-shell` paints `< 500 ms` and removes cleanly on canvas mount; Step 1 highlights Red `0` with bright undimmed Cupcake; tapping Red `0` immediately transitions Step 2 to Blue `6`; tapping Blue `6` triggers overlapping Red + Blue dual-critter crossfire (`>= 0.30s`) with `remainingVoxels <= 188/212` within 5s!
   - Verify Mobile `390×844` lower-screen horizontal swipe rotates the 3D turntable smoothly without blocking blocks or buttons!
   - Verify Lv 1 & Lv 2 Victory Cards on BOTH Desktop `1280×720` AND Mobile `390×844` (plus `375×667`, `412×915`): inspect screenshots to verify intact sculpture thumbnail, `212× COMBO` / `248× COMBO`, `16 MOVES` / `19 MOVES`, `CAN YOU MATCH IT IN 16 MOVES?`, `NEXT LEVEL` + `REPLAY` + `SAVE CARD` (`overlapCount === 0`), clicking `SAVE CARD` works with 0 errors and does not block `NEXT LEVEL`!
   - Verify Lv 50 `7 1 6 3 q1 q0 q6` wall-clock fire rate stays inside `16–22` shots/sec (`~21.5`), Lv 3 mechanic L-ring still has 0 overlap on Green `12`, `?` rules modal freezes with 0 drift, and `run_playtest.mjs` passes on both viewports (`0/0/0` errors).
7. **Close all browsers/servers and delete all temporary screenshots/files** before committing!
8. Commit ONLY your modified source files (`index.html`, `src/main.ts`, `src/render/canvasRenderer.ts`, and `primitives.ts`/`debugBridge.ts` if touched) on `game/001-alchemy-cannon-jam` with prefix `[game/001-alchemy-cannon-jam]`.
9. Report back to Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 --type status --subject '[Worker OB-Polish-R1 Done] OB-01 + OB-02 + OB-03 Implemented & Verified' --body '...' --json`.
