# Round 2 Fix Spec C: Background System-Pause Lockout + Rules Modal Weapon Chest Fix (`R1-01` P1, `R1-02`)

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/main.ts`
    2. `games/012-dead-track-reload/src/ui/hud.ts`
    3. `games/012-dead-track-reload/src/debug/debugBridge.ts`
    4. `games/012-dead-track-reload/index.html` (only if CSS tweak needed)
  - DO NOT touch `src/core/`, `src/render/`, `src/audio/`, or `qa_report/`.

---

## Defects to Fix

### 1. `R1-01` (P1 BLOCKER!) — Background `blur` / `hidden` Auto-Pause Could Be Resumed by `Space` While Still Backgrounded!
**Round 1 Certifier Finding**:
> "Lv3 保持中道，z≈24 时触发 blur 或把 hidden 置真并派发 visibilitychange。静置 1 秒，按一次 Space，保持失焦或隐藏。两条路径都在自动静音期间从 2 HP 变为 failed。请分开记录系统暂停与手动暂停，失焦或隐藏时屏蔽全部恢复入口。回前台后再允许玩家继续。分别复测空格、长按连发、触屏、焦点先于可见性恢复，要求距离、时间、护盾均不变。"

**Required Rock-Solid Fix (`src/main.ts` + `src/ui/hud.ts` + `src/debug/debugBridge.ts`)**:
- Maintain explicit separate state flags in `main.ts`:
  - `let windowFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;`
  - `let pageHidden = document.hidden;`
  - `let systemPaused = false;` (true whenever backgrounded while playing, or currently backgrounded)
  - `let manualPaused = false;` (user clicked Pause / pressed P / Esc)
  - `let rulesModalOpen = false;`
  - `const isBackgrounded = (): boolean => pageHidden || !windowFocused;`
- **Lifecycle Handlers**:
  - `window.addEventListener('blur', ...)`: set `windowFocused = false`, `syncBackgroundGuard()`.
  - `window.addEventListener('pagehide', ...)`: set `pageHidden = true`, `windowFocused = false`, `syncBackgroundGuard()`.
  - `document.addEventListener('visibilitychange', ...)`: set `pageHidden = document.hidden`, `syncBackgroundGuard()`.
  - `window.addEventListener('focus', ...)`: set `windowFocused = true`, `syncBackgroundGuard()` — **CRITICAL**: if `document.hidden` is STILL `true` (focus arrived before visibilitychange!), `isBackgrounded()` MUST REMAIN `true`!
- **`syncBackgroundGuard()` behavior**:
  - When `isBackgrounded()` is `true`:
    - `audio.setAutoMuted(true);`
    - `haptics.setAutoMuted(true);`
    - If `sim.getState().phase === 'playing'`: set `systemPaused = true; sim.setPaused(true);`
    - Always cancel any active pointer/touch/held-key repeat state!
  - When `isBackgrounded()` becomes `false` (BOTH visible AND focused!):
    - `audio.setAutoMuted(false);`
    - `haptics.setAutoMuted(false);`
    - Keep the game safely paused on the Pause overlay (`systemPaused` transitions to awaiting user resume — OR shows clear `"PAUSED — TAP RESUME"` state) so the player is NEVER ambushed upon returning, AND now that `isBackgrounded() === false`, clicking `RESUME` or pressing `Space`/`Esc` cleanly resumes!
- **Absolute Input Lockout While Backgrounded**:
  - At the very top of EVERY keyboard handler (`keydown`, `keyup`, held-key repeat), EVERY pointer/touch handler (`pointerdown`, `pointermove`, `pointerup`), EVERY HUD button click handler (`RESUME`, `PLAY`, `RETRY`, `FIRE`, `LEFT`, `RIGHT`, `PAUSE`, `RULES`), AND `debugBridge.setPaused(false)`:
    - **If `isBackgrounded()` is `true`: IMMEDIATELY `preventDefault()` and `return`!**
    - Specifically: pressing `Space`, `Enter`, `Escape`, `KeyP`, `Arrow*`, holding `Space`, or clicking/tapping `RESUME` / canvas while `blur` or `hidden` (including `focus` while still `hidden`) MUST NEVER resume `sim`, NEVER change `z`, NEVER advance `elapsedTime`, NEVER change `hp`, and NEVER emit audio/haptics!
  - Also in the `requestAnimationFrame` loop: double-guard so if `isBackgrounded()` is `true` and `sim.getState().phase === 'playing'`, force `sim.setPaused(true)` before `sim.tick(dt)`! (Belt-and-suspenders zero-leak guarantee!)
- Expose `systemPaused`, `manualPaused`, `backgrounded` in `getTelemetry()` so Round 2 Certifier can verify directly!

### 2. `R1-02` — Rules Modal Card 3 vs Card 4 Crate Icon Mismatch + Mobile Weapon Label Legibility + First Weapon Crate Hint (`src/ui/hud.ts`)
**Round 1 Certifier Finding**:
> "桌面或手机点 ?，第 3、4 卡都出现绿色三枚白弹箱。Lv6 右道 z=30 的升级物是金色锁箱，绿箱只补弹。第 3 卡改用金色锁箱并保留蓝门，第 4 卡保留绿色弹药箱。竖屏复查四种武器的小字，首遇金箱时补短提示。"

**Required Fixes**:
- **Card 3 (`EVOLVE 4 WEAPONS`) SVG**:
  - Replace the green 3-bullet box icon next to the Blue Evo Gate with a crystal-clear **Golden-Trimmed Timber Weapon Chest** (warm brown wood slats + bright gold iron corner straps + golden center clasp + rising emerald glow wisps, matching `concept_art/asset_sheet.jpg` and the in-game 3D `weapon_crate`!).
  - Label/contrast: Make the 4 weapon icons & labels (`T1 PISTOL`, `T2 SHOTGUN`, `T3 SAW`, `T4 LASER`) **larger and higher-contrast on 390×844 portrait** (increase font size / crisp 2-line or clean spacing inside the Card 3 SVG viewBox so it's effortlessly readable without squinting on mobile!).
  - Update Card 3 caption clearly: `"DRIVE THROUGH BLUE GATES OR GRAB GOLD WEAPON CRATES!"`
- **Card 4 (`BARRELS, CRATES & BOSS`) SVG**:
  - Keep the **Bright Green `+4 AMMO` Crate** with 3 white bullet icons cleanly distinct from Card 3's Gold Weapon Chest!
- **First Weapon Crate Short Hint**:
  - When a `weapon_crate` is first approaching within `z in [playerZ + 6, playerZ + 44]` in a session (e.g. Lv 6 right lane `z=30`), display a sleek, non-blocking, compact top-below-HUD micro-pill for ~`2.2s` (only once per session, never overlapping onboarding or boss bar!): `"GOLD CRATE = WEAPON UPGRADE!"` so players immediately recognize the golden chest on first sight!

### 3. Wire Up Batch Audio & Haptics Calls in `src/main.ts`
- Note: Fix B is adding `audio.playEvents(events)` and `haptics.playEvents(events)` (while keeping `playEvent(ev)` backwards-compatible). In `main.ts`, invoke `(audio as any).playEvents ? audio.playEvents(events) : events.forEach(...)` — OR simply call `audio.playEvents(events)` and `haptics.playEvents(events)` directly (Wait: check if Fix B is already adding them in parallel; using feature-safe check or calling them once Fix B lands guarantees zero race condition! Even better: write a clean helper in `main.ts` that calls `playEvents` if present, or once Fix B lands, calls `audio.playEvents(events)` and `haptics.playEvents(events)` cleanly with full TypeScript typing!).

---

## Verification & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` — 0 errors.
2. Test `R1-01` directly via a quick check or verify logic thoroughly against: `blur` + Space, `hidden` + Space, `blur` + held Space, `focus` while still `hidden` + Space, `blur` + touch tap on RESUME/canvas — confirm `z`, `elapsedTime`, `hp` delta === 0 in ALL cases!
3. Report completion to Sub-Project Lead via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[Fix C] System-Pause Lockout + Rules Modal & Crate Hint Complete (R1-01, R1-02)" \
  --body "<summary of R1-01 lockout logic, R1-02 SVG & label updates, and tsc verification>" \
  --json
```
