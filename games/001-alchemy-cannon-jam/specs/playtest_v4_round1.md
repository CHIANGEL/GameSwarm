# Independent Playtest Audit Brief — v4 Round 1 (`001-alchemy-cannon-jam` · Juicy Critter Jam)

> **Role**: Independent Playtest & Certification Officer (QA / Player Advocate — NOT a developer).
> **Target Build**: Current built `games/001-alchemy-cannon-jam/dist/` on branch `game/001-alchemy-cannon-jam` (commit `a7c207c`, v4 Path Slide + Full-Width Mobile + Interactive Onboarding + `?` Rules Modal).
> **Mandatory References**:
> 1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
> 2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_v4_polish_onboarding.md`
> 3. `games/001-alchemy-cannon-jam/qa_report/playtest_v3_round2_audit.md` (v3 baseline: 8.72/10, 28/28 >= 8.5)

---

## 1. Non-Negotiable Audit Rules (Strict Independence & Zero Tampering)

1. **READ-ONLY on Game Source & Build**:
   - You MUST **NOT** edit any file in `src/`, `index.html`, `package.json`, `vite.config.ts`, `scripts/`, or `dist/`.
   - Record SHA-256 hashes of `dist/index.html` and `dist/assets/*.js` at the start and end of your audit to prove zero tampering.
2. **Real Live Browser Interaction Only**:
   - Load toolchain via `source ../../scripts/env.sh` (from `games/001-alchemy-cannon-jam/`).
   - Serve `games/001-alchemy-cannon-jam/dist/` over a local HTTP server and open it in real **Playwright Chromium 1.49.1** (loaded via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')`) with WebGL SwiftShader flags:
     `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
   - Perform genuine mouse clicks, touch taps, pointer/touch drags, 3D turntable drags, keyboard `Escape`, visibility/blur transitions, and storage-disabled tests.
   - Use `window.__GAME_DEBUG__` ONLY to query telemetry, layout metrics, hitboxes/coords, tutorial/rules state, audio/haptics logs, and level navigation where needed — NEVER to fabricate player actions or skip actual input verification.
3. **Storage & Git Hygiene**:
   - Save ALL raw screenshots (`.png`), Playwright test scripts, and raw telemetry `.json` ONLY inside the gitignored directory:
     `games/001-alchemy-cannon-jam/test-results/v4_round1/`
   - Write your formal audit report to:
     `games/001-alchemy-cannon-jam/qa_report/playtest_v4_round1_audit.md`
   - Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v4_round1_audit.md` (NEVER commit transient PNGs or `test-results/`).
4. **Honest & Strict Verdict**:
   - Visually inspect your captured screenshots yourself (do not rely on numbers alone!).
   - Certify **`PLAYTEST_CERTIFIED`** ONLY if:
     - `P0 = 0`, `P1 = 0`
     - ALL 4 Personas × 7 Dimensions = **28 / 28 cells `>= 8.5 / 10`**
     - All v4 mandatory acceptance tests (Sections A–E below) PASS cleanly.
   - If ANY `P0`, `P1`, or `< 8.5` score occurs, issue **`REJECTED_NEEDS_FIX`** with exact repro coordinates, screenshots, and fix guidance.

---

## 2. Mandatory v4 Test Matrix (A–E) + 4-Persona Playthrough

Play genuinely as all 4 Personas defined in `INTERNAL_PLAYTEST_PROTOCOL.md`:
- **P1: Casual Newcomer (1280×720 Desktop Mouse)** — Fresh save (cleared `localStorage`), plays blind from Lv 1 through the 3-step onboarding, opens `?` rules modal, plays Lv 1–4.
- **P2: One-Handed Mobile Commuter (390×844 Touch + 375×667 & 412×915 layout checks)** — Thumb taps & drags, full-width mobile board ergonomics, Lv 1–6 playthrough, 3D turntable thumb-spin, `?` modal readability.
- **P3: Audiovisual Veteran (1280×720 + Lv 5 / Lv 8 / Lv 11 / Lv 15 / Lv 18 / Lv 20)** — Fast chained tap-to-slide speed & path clarity, rapid concurrent taps, 3D multi-face voxel sculptures, audio/haptics feel, first-seen mechanic toasts, skip-friendly onboarding.
- **P4: Chaos / Edge-Case Tester (390×844 + 1280×720)** — Mid-slide rapid clicks, mid-slide Undo, opening `?` modal mid-slide & mid-volley, `Escape` / backdrop / `Replay Tutorial`, OOB drag cancel (top/bottom/left/right), 4-slot full & `WAIT SLOT!`, disabled `localStorage`, blur/hidden mute + 0 non-zero haptics, `Retry` latency `< 500ms`.

### Mandatory Evidence Sections

#### A. BFS Path Slide Animation Proof (No Teleportation, Snappy, Non-Blocking)
1. Tap multi-turn blocks (e.g., Lv 1 Strawberry block `2` with bend, plus L/1×2/multi-turn blocks on Lv 3–5 & Lv 11+):
   - Query `getSlideAnimTelemetry()`: verify `waypointCount >= 2` (and multi-turn `>= 4`), `150 <= durationMs <= 290`, `frameSampleCount >= 4`, monotonic progress, and exit suction phase (`suctionSec ≈ 0.085s`).
   - Capture mid-slide screenshots showing the block visibly rounding a corner with its glowing trail (visually inspect them!).
2. **Rapid Consecutive Taps**: On Lv 5 (e.g. `0 → 8` or any valid pair) and Lv 1/3, fire rapid consecutive taps `< 100ms` apart while the first block is mid-slide. Verify zero dropped clicks, concurrent/queued sliding works, board stays valid, and final ammo/voxels remain exact.
3. **Mid-Slide Undo**: Tap a block to trigger a path slide, then hit `Undo` mid-slide (`~60–120ms` in) AND also test `Undo` right after slide finishes. Verify zero ghost blocks, zero lingering slide trail, restored move count & block coordinates, and `autoRotate` preserved.
4. **Manual Drag Compatibility**: Drag a block manually into its matching gate and confirm smooth zero-step suction without bogus path replay.

#### B. Mobile Full-Width Symmetrical Layout Quantitative & Visual Proof
1. Measure `getLayoutMetrics()` on **`390×844`** (portrait touch), **`375×667`** (iPhone SE), **`412×915`** (Android tall), and **`1280×720`** (desktop):
   - Assert on **`390×844`**: `boardWidthRatio >= 0.85`, `stageHeightRatio >= 0.37`, `boardHeightRatio >= 0.37`, `overlapCount === 0`.
   - Assert `overlapCount === 0` on ALL 4 viewports (`390×844`, `375×667`, `412×915`, `1280×720`).
2. Visually inspect screenshots of all 4 viewports (both Lv 1 and a dense 6×6 board like Lv 15/18):
   - Verify floating remaining-color chips sit cleanly in 3D stage corners without obstructing the sculpture or overlapping HUD/dock.
   - Verify bottom toolbar (`Undo / Melt / Hint`) buttons have `>= 44px` hit targets and zero overlap with board frame or safe area.
   - Verify HUD `?` button has `>= 44px` hit target and sits cleanly without crowding sound/haptics/retry/levels buttons.

#### C. 3-Step Interactive Spotlight Onboarding + First-Seen Mechanic Toasts
1. **Fresh Save Blind Flow** (desktop `1280×720` AND mobile `390×844`):
   - Confirm `getTutorialState()` starts at Step 1 (`active: true, step: 1`) on Lv 1 with spotlight + tap/drag gesture cue + `Skip` button visible.
   - Complete Step 1 via real tap (or drag) → advances cleanly to Step 2 (`step: 2`), highlighting active cannon + `±52°` golden arc.
   - Observe first volley / advance to Step 3 (`step: 3`), showing 2-way drag cue over 3D turntable.
   - Perform real pointer/touch drag on the 3D turntable → tutorial completes (`completed: true, active: false`) and persists across page reload.
2. **Skip & Non-Blocking Veteran Flow**:
   - Fresh save → click `Skip` during Step 1 (and verify veteran tapping another valid block or spinning early never deadlocks the game).
3. **First-Seen Mechanic Toasts**:
   - Visit Lv 5 (Ice), Lv 8 (Key preview / Ice), and Lv 11 (Key + Locked Gate + One-Way Rail) on a fresh save and confirm concise non-blocking micro-toasts appear, auto-dismiss cleanly on timer or first move, and do NOT block clicks or cover the board.

#### D. Permanent HUD `?` Button & Illustrated 4-Card `HOW TO PLAY` Modal
1. Click the actual HUD `?` button (using real pointer/touch click at its rendered coords, plus verify `openRulesModal()` / `closeRulesModal()` debug hooks) on BOTH `1280×720` and `390×844`:
   - Visually inspect screenshots of the modal on both viewports: confirm all 4 illustrated cards (`TAP OR DRAG`, `FRONT BLAST`, `SPIN 360°`, `SPECIALS`) render cleanly with ZERO text clipping, ZERO card overlap, and crisp procedural illustrations.
2. **Strict Pause / Resume Integrity**:
   - Open `?` modal WHILE a cannon is actively firing AND turntable is auto-rotating AND a block is mid-slide (test active firing/rotation and mid-slide).
   - Hold open for `>= 1.5s`: assert `0` voxels lost, `0°` turntable angle drift, `0` elapsed time advance, and `0` cannon shots fired while modal is open.
   - Close via `Got It!`, via backdrop click, and via `Escape` key (on desktop): assert seamless resume with zero stuck state or lost shots.
3. **`Replay Tutorial`**:
   - From another level (e.g., Lv 5) with tutorial already completed, open `?` modal and click **`Replay Tutorial`**.
   - Assert game switches cleanly to Lv 1, closes modal, resets tutorial to Step 1 (`active: true, step: 1`), and plays cleanly through to completion.

#### E. Full v3 Regression & Platform Compliance Sweep
1. **3D Front-Face Lock-On (Zero Back-Face Penetration)**:
   - Lv 1 with auto-rotate paused at `180°` (red voxels on back): load red cannon, hold `>= 1.5s` → `0` shots fired, `96/96` voxels intact; rotate to `0°` → immediate front-face firing!
2. **Undo Preserves `autoRotate` & Angle** (v3 P1-01 regression):
   - Pause auto-rotate, load 2 cannons, hit `Undo`, wait `>= 2.5s` → `autoRotate` stays `false`, no unwanted rotation/shots.
3. **OOB Drag Cancel (4 edges)** (`v2 P1-12` regression):
   - Drag block outside top/bottom/left/right viewport edge and release → `0` moves consumed, `0` cannons loaded.
4. **Full 4-Slot & `WAIT SLOT!`** + **Lv 20 All-Clear / Partial-Clear** (`v2 P1-09` & `P2-03` regressions).
5. **Audio & Haptics Telemetry**:
   - `gain <= 0.85`, 3-stage timbre cycle (`marimba / bell / chime`), `slide` sound throttled (`>= 55ms`), high-combo haptics 1/4 double-pulse cadence.
   - Blur & `document.hidden`: `100%` muted (`gain === 0`) and `0` non-zero `navigator.vibrate` calls.
6. **Reliability & Performance**:
   - `consoleErrors === 0`, `pageErrors === 0`, `failedRequests === 0` across ALL sessions.
   - `Retry` latency `< 500ms`.
   - Disabled `localStorage` (throws on get/set) completes Lv 1 cleanly without crash.
   - High-density Lv 18 / Lv 20 SwiftShader WebGL stability check (playable, zero WebGL context crash, no major regression vs v3).

---

## 3. Completion & Reporting

1. Write the complete report to `games/001-alchemy-cannon-jam/qa_report/playtest_v4_round1_audit.md` including:
   - Verdict banner (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`)
   - 4 Personas × 7 Dimensions Scoring Matrix (comparing v3 Round 2 → v4 Round 1)
   - Quantitative tables for Sections A–E (BFS telemetry, 4-viewport layout metrics, onboarding & rules pause proof, audio/haptics/regression stats, dist SHA-256 before & after)
   - Complete defect list (`P0 / P1 / P2`) with exact repro steps & evidence paths under `test-results/v4_round1/`.
2. Commit ONLY `games/001-alchemy-cannon-jam/qa_report/playtest_v4_round1_audit.md` on the current branch (`[qa][001] v4 Round 1 independent 4-persona playtest audit`). Verify `git status` shows ZERO modified source/dist files and ZERO tracked PNGs.
3. Report your verdict and full summary back to Sub-Project Lead (`orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647`) via:
   ```bash
   /home/chiangel/.orca/cli/bin/orca orchestration send \
     --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
     --type status \
     --subject '[v4 Playtest Round 1 Done] Verdict + Telemetry Summary' \
     --body '<concise verdict, 28-cell matrix, P0/P1/P2 list, key metrics, commit hash>' \
     --json
   ```
