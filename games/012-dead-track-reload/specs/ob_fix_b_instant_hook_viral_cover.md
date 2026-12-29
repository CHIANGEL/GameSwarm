# Worker OB-Fix-B Spec: Instant First-Frame Boot (<500ms) + Viral Branded Victory Flex Card + New v3.1 Cover Art (OB1-01, OB1-03, OB1-05)

## Mission
Address Open Beta Round 1 findings (`qa_report/OPEN_BETA_REPORT.md`):
- **`OB1-01` (P1)**: On cold load, `t=00s` and `t=01s` were completely empty orange gradients because boot waited `~1,530 ms` before showing the 3D canyon, blue buggy, and PLAY button! Fix cold startup so the **live 3D canyon, roaring blue buggy, left zombie pack, shootable gate, and giant PLAY button are visible within `< 400–600 ms` (clearly visible in `t=00s` or `t=01s`!)**, AND allow **dragging directly on the title road** (or tapping PLAY) to launch straight into driving immediately — WITHOUT regressing `V3-01` (`0` consecutive frames `> 50.5 ms` on PLAY and Replay Tutorial)!
- **`OB1-03` (P1)**: `games/012-dead-track-reload/cover.jpg` was still the outdated v2.0 cover advertising `"DODGE TO SAVE AMMO ★ SHOOT CRYSTALS TO RELOAD!"` and a green `+4 AMMO` crate. Replace `cover.jpg` with a **brand-new high-CTR 16:9 v3.1 cover (`1280×720`, JPEG `80–180 KB`, outside `dist/`)** captured directly from our live v3.1 3D engine showing the blue buggy spraying blazing auto-fire tracers, a **Blue `LV.2 SHOTGUN` Gate + Red→Blue Flip Gate / Barrel + Prism Lightning**, and crisp banner **`SLIDE TO STEER ★ AUTO-FIRE BULLET STORM!`** matching seconds 1–5 of real gameplay!
- **`OB1-05` (P2)**: The victory card showed `BEST COMBO ×49` & `ZERO HITS`, but a cropped screenshot had no game name, level ID, or viral challenge prompt! Upgrade the victory card into a **branded, screenshot-worthy viral flex card** while keeping `NEXT` giant and 1-tap!

## Strict File Ownership
You may ONLY modify these files inside `games/012-dead-track-reload/`:
- `src/main.ts`
- `src/ui/hud.ts`
- `src/render/threeRenderer.ts`
- `index.html`
- `cover.jpg`

DO NOT touch `src/core/*`, `scripts/solve_levels.mjs`, `qa_report/*`, `dist*`, or run `git commit` (sibling Worker OB-Fix-A is editing `levels.ts` + `simulation.ts` + `solve_levels.mjs` in parallel).

## Exact Upgrades Required

### 1. Instant Recognizable First Frame (`OB1-01` P1 — ZERO `V3-01` Regression!)
- Inspect why `timeToInteractiveMs` was `1,530 ms` in Round 1:
  - Right now `src/main.ts` / `threeRenderer.ts` runs heavy synchronous software-GL warmup + hidden HUD/rules pre-painting BEFORE revealing the first title frame or mounting `#title`!
  - **Clean Fix**:
    1. On startup, paint the **first live 3D title frame** (showing the blue buggy, desert canyon, zombie pack, shootable Blue/Red gates, crystal, and bold `DEAD-TRACK RELOAD` emblem + `SLIDE TO STEER · AUTO-FIRE IS ON!` + giant `PLAY` button) **IMMEDIATELY as soon as `save.init()` resolves** (`~150–400 ms` total so **`t=01s` — and ideally `t=00s` — ALREADY shows the full vibrant 3D truck & canyon scene!**).
    2. Run the remaining off-screen shader / HUD / rules-card warmup **incrementally across idle `rAF` slices (1 tiny task per frame over frames 2–6 while the title screen is already visible & clickable!)**, so by the time a human clicks/drags PLAY (~0.6–1.0s later), the warmup is 100% done and clicking `PLAY` or `Rules → Replay Tutorial` STILL produces **0 consecutive frames `> 50.5 ms` and `Δ layout = 0`**!
    3. **Zero-Friction Title Drag-to-Start**: On the title screen (`phase === 'title'`), in addition to tapping `PLAY`, **dragging horizontally (`>= 24px`) on the 3D road immediately starts Lv 1 AND steers the buggy in that swipe direction** — zero wasted tap! (Keep `PLAY`, `ENDLESS`, `LEVELS`, `?` buttons 100% clickable as usual, and preserve `qa/test_persistence.mjs` `getInteractiveTargets()[0]` = `#btn-play` on title!).
    4. Also remove any opaque full-screen gradient fallback hiding the canvas after frame 1 — keep the subtle sky gradient only before WebGL's very first draw (~150 ms).

### 2. Branded Viral Flex Victory Card (`OB1-05` P2)
- In `src/ui/hud.ts` & `index.html`:
  - Upgrade the Victory overlay card (`.parchment` when `phase === 'won'`) so even a **tight phone crop (`390×844`)** is an unmistakable, share-worthy social flex card:
    - **Top Branded Stamp Pill**: **`DEAD-TRACK RELOAD · LV.<N>`** (or `DEAD-TRACK RELOAD · WAVE <N>` in Endless) so every shared screenshot advertises the exact game title & level!
    - **Hero Headline Stat**: Giant bold high-contrast **`MAX COMBO ×<N>`** (or **`×<N> STREAK`**) + **`S+ PERFECT`** (when 3 stars & 0 hits) / **`S RANK`** (3 stars) / **`A RANK`** badge + compact stat pills (`SCORE`, `SHOTS`, `ZERO HITS` when `hitsTaken === 0`)!
    - **Dynamic Viral Challenge Hook**: Bold ribbon right above the buttons: **`CAN YOU BEAT ×<maxCombo>?`** (or `CAN YOU BEAT <score>?` if `maxCombo < 10`)!
    - **One-Tap `NEXT` Priority**: Keep the giant golden `NEXT` button primary and 1-tap instant (`<= 20ms`), with secondary `REPLAY` cleanly alongside.
    - **CRITICAL**: Fit cleanly with **ZERO scrolling/overflow** on BOTH `390×844` and `1280×720`, keep **0 `#83FFE7`** pixels, and keep pre-warmed layer transitions so clicking `NEXT` / `REPLAY` has **ZERO `V3-01` slow-frame chains**!

### 3. Fresh High-CTR 16:9 v3.1 `cover.jpg` (`OB1-03` P1)
- Capture a brand-new, crisp, ultra-vibrant **1280×720 JPEG (`80–175 KB`)** saved at `games/012-dead-track-reload/cover.jpg` (NEVER inside `dist/`!) directly from our live v3.1 build:
  - Must show **real v3.1 3D gameplay spectacle**: roaring blue buggy firing blazing multi-barrel auto-fire tracers, **Blue `LV.2 SHOTGUN` Gate + Red→Blue Flip Gate / Barrel + surging zombies + golden Prism Z-Lightning**, clean zero-clutter framing (NO HUD buttons or top nav bars in the cover!).
  - Overlay crisp high-contrast cartoon emblem **`DEAD-TRACK RELOAD`** + faithful v3.1 tagline ribbon **`SLIDE TO STEER ★ AUTO-FIRE BULLET STORM!`** (ZERO mention of "save ammo", "reload", or "+4 AMMO"!).
  - Visually inspect your generated `cover.jpg` using `read_file` to verify it looks like a #1 Poki / CrazyGames thumbnail with zero clipped text, zero artifacts, and zero `#83FFE7`!

### 4. Minor Visual Polish (`R3-01` Bonus)
- While in `threeRenderer.ts`, give sky callouts (`RICOCHET!`, `OVERDRIVE!`, `PHASE 3!`) slightly cleaner horizontal padding from the left HUD pills on desktop Lv 40 so even triple callouts never crowd the score/Overdrive pill, while keeping `V3-03` (`>= 29–37 px` Boss bar clearance) 100% intact!

## Verification Required Before Reporting
1. Wait/verify `npx tsc --noEmit` passes cleanly (0 errors).
2. Test an in-memory Vite build (do NOT leave broken `dist/`) with Playwright Chromium 131 SwiftShader on BOTH `1280×720` and `390×844`:
   - Confirm **`t=01s` (and `< 600ms` cold load)** ALREADY renders the vibrant 3D canyon, buggy, gate, and `PLAY` button (zero blank gradient at 1s!).
   - Confirm **V3-01 zero regression**: Cold `PLAY`, `Lv 34`, `Lv 40`, and `Lv 3 → ? → Replay Tutorial` still produce **0 consecutive frames `> 50.5 ms`**, `Δ layout = 0`, and smooth `z=15..75` spotlight!
   - Visually inspect screenshots of: (a) `t=01s` cold boot title screen, (b) `390×844` & `1280×720` new branded viral Victory Card (`DEAD-TRACK RELOAD · LV.1`, `MAX COMBO ×...`, `CAN YOU BEAT ×...?`, 1-tap `NEXT`), (c) new `cover.jpg` (`1280×720`, `80–175 KB`).
   - Confirm `R1-01` background lockout, `V3-02`, `V3-03`, `0` `#83FFE7`, and `test_persistence.mjs` 6/6 on in-memory build.
3. Clean up all `/tmp/*` files, confirm `git status` shows ONLY your allowed files, and report via:
   `/home/chiangel/.orca/cli/bin/orca orchestration send --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 --type status --subject '[OB-Fix-B] Instant First-Frame Boot + Viral Flex Victory Card + v3.1 Cover Complete' --body '<exact boot ms, cover KB, victory card & V3-01 zero-regression metrics>' --json`
