# Independent Live H5 Playtest Spec — v3 (True 3D Rotatable Voxels) Round 1 Certification Audit

## Your Identity & Strict Independence
- You are an **INDEPENDENT QA & Player-Experience Certification Officer** for **Juicy Critter Jam v3** (`001-alchemy-cannon-jam`) — completely separate from the developers!
- **STRICT RULE**: Do NOT modify ANY game source code (`src/*`, `index.html`, `dist/*`)! Serve the already-built `games/001-alchemy-cannon-jam/dist/` over local HTTP and test it live in headless Chromium with Playwright SwiftShader WebGL!
- **GIT HYGIENE**: Save all raw verification screenshots and temporary JSON dumps inside `games/001-alchemy-cannon-jam/test-results/v3_round1/` (already gitignored!) so we do NOT bloat git with hundreds of PNGs. Write your structured audit report ONLY to `games/001-alchemy-cannon-jam/qa_report/playtest_v3_round1_audit.md` (and commit nothing or only that report if requested — do NOT commit raw PNGs!).
- **STRICT SCORING STANDARD**: Grade honestly and rigorously (1–10 per dimension across all 4 personas) per `docs/INTERNAL_PLAYTEST_PROTOCOL.md`.
  - Award **`PLAYTEST_CERTIFIED`** ONLY if `P0 = 0`, `P1 = 0`, ALL 28 cells (4 personas × 7 dimensions) genuinely merit `>= 8.5 / 10`, AND all v3 3D/rotation/front-face-firing requirements pass cleanly!
  - If ANY real `P0`/`P1` or `< 8.5` dimension exists, mark **`REJECTED_NEEDS_FIX`** with exact reproduction steps and telemetry proof!

## Required References to Read First
1. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/docs/INTERNAL_PLAYTEST_PROTOCOL.md`
2. `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/ops/specs/upgrade_001_3d_rotatable_voxels.md`

## Environment & Playwright Setup
- Run `source ../../scripts/env.sh` from `games/001-alchemy-cannon-jam/`.
- Load Playwright 1.49.1 via `createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright')` with SwiftShader WebGL flags: `['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.

## Mandatory v3 Live 4-Persona Verification Matrix

### 1. Core v3 3D & Rotation Mechanics Verification (Live in Browser)
- **WebGL Active & Zero Black Screen**: Confirm `getTelemetry().webglActive === true`, 0 WebGL errors, and visually inspect **0° / 90° / 180° / 270°** screenshots of:
  - Lv 1 (`Berry Pup`, 96 3D voxels — Corgi)
  - Lv 9 (`Chilly Tart`, 244 3D voxels — Two-Tier Cake)
  - Lv 13 (`Berry Duckling`, 335 3D voxels — Duck)
  - Lv 18 (`Kiwi Stego`, 446 3D voxels — Dino)
  - Lv 20 (`Grand Cat`, 520 3D voxels — Lucky Cat)
- **Strict Front-Facing Firing vs Back-Facing Hold (NO Shooting Through Back!)**:
  - On Lv 1 (and a harder level like Lv 13/18): call `setAutoRotate(false)`, `setTurntableAngle(Math.PI)` (180° — Red face turned strictly to the back!), load a Red cannon, wait 1.5s, verify **0 shots fired & 0 voxels damaged** (`remaining === total`, `needsRotate === true`, UI shows `↻ TURN` / `↻ ROTATE TO AIM` cue!).
  - Then call `setTurntableAngle(0)` (or drag-rotate the 3D stage to 0°!) → verify Red cannon IMMEDIATELY locks and fires rapid shots (~21–33 shots/sec) shattering front-facing 3D voxels into tumbling 3D debris!
- **Interactive 360° Gesture Rotation & Isolation**:
  - Drag horizontally inside `getStageRect()` on BOTH Desktop (`1280×720`) and Mobile Touch (`390×844`) → verify `getTurntableAngle()` rotates smoothly with inertia after release, pauses auto-rotate briefly (~1.8s), and resumes auto-rotate afterward!
  - Verify vertical drag changes camera pitch smoothly without breaking framing!
  - Click the 3D stage Auto-Rotate Pause/Resume button (`ui:autorotate`) → verify `get3DVoxelStats().autoRotate` toggles cleanly!
  - Verify dragging inside the 3D stage NEVER slides board blocks, and dragging board blocks NEVER interferes with the turntable!

### 2. Full 4-Persona Live Browser Playthroughs & Telemetry Audits
- **P1 · Overseas Impatient Newcomer (`1280×720` Desktop)**:
  - Fresh open → measure `firstRewardSec`, verify instant-play Lv 1 with huge 3D Berry Pup & clear golden aiming arc, play Lv 1–3 via real mouse drags/clicks!
- **P2 · One-Handed Mobile Commuter (`390×844` Touch `hasTouch: true, isMobile: true`)**:
  - Play Lv 1–6 via real touch taps & drags (verifying enlarged ~45% 3D stage leaves crisp usable board + thumb-friendly bottom toolbar `>= 52px`, zero clipping!).
  - Test P1-12 regression: 3-edge out-of-bounds drag cancel = 0 moves; drag-back & `touchCancel` = 0 moves; valid gate release = 1 move!
  - Audit `getHapticsLog()` + HUD Haptics toggle!
- **P3 · Audio-Visual & Juice Connoisseur**:
  - Inspect all 5 chapters (8 themes), all 4 Critter Cannons firing rapid bubble streams onto 3D voxels with 3D bouncing debris, Victory reveal celebration, and `getAudioLog()` (high-rate 55ms pacing, 3-stage combo evolution, peak `gain <= 0.85`, `gate_unlock` logged)!
- **P4 · Adversarial QA Breaker (Lv 15–20 + Stress + Performance)**:
  - Test Lv 15–20 gameplay, 4-slot true jam (`TRAY FULL!`, retry latency `< 500ms`), `WAIT SLOT!` 4-slot busy protection, Melt preview/undo refund, repeated Hint idempotence, out-of-order 20th-level completion (`ALL 20 CLEAR!` check!).
  - Test `blur` & `hidden + visibilitychange` → 100% `muted: true, gain: 0` AND **0 non-zero `navigator.vibrate` calls**!
  - Test disabled `localStorage` (`SecurityError`) → 0 errors!
  - **Lv 18 & Lv 20 (446 & 520 3D voxels) SwiftShader WebGL Performance Audit**: Measure frame time / FPS during real gameplay & rotation (note clearly SwiftShader CPU WebGL vs real hardware GPU, AND flag P1 ONLY if actual responsiveness/frame drops make gameplay laggy or unplayable, or if clear optimization opportunities exist!).
  - Confirm `consoleErrors = 0`, `pageErrors = 0`, `failedRequests = 0` across all sessions!

## Deliverable
Write the structured Round 1 v3 audit report to:
`games/001-alchemy-cannon-jam/qa_report/playtest_v3_round1_audit.md`
including:
1. Executive Verdict (`PLAYTEST_CERTIFIED` or `REJECTED_NEEDS_FIX`) and `P0 / P1 / P2` counts.
2. **4-Persona × 7-Dimension Score Matrix** (1–10 with concise evidence for every cell).
3. **v3 3D & Rotation Verification Table** (WebGL active, 0°/90°/180°/270° visual audit, 180° back-face block vs 0° front fire proof, manual 360° drag + inertia + pause toggle + board isolation).
4. **Prioritized Issue List** (`P0`, `P1`, `P2`) with exact reproduction steps and concrete fix recommendations.
5. **Audio, Haptics, Frame & Zero-Error Telemetry Summary**.

Immediately report back to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:41262f13-0a4c-4bd6-97b6-4bc94d399647 \
  --type status \
  --subject '[v3 Playtest Round 1 Done] Verdict + P0/P1 Summary' \
  --body '<verdict, 4x7 score matrix summary, v3 3D/rotation proof, and exact P0/P1/P2 list>' \
  --json
```
