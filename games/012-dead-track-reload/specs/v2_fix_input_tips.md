# V2 Round 2 Surgical Fix Spec 1: Touch FIRE Reliability (`V2-01` P1) + Honest Boss Fail Coaching (`V2-02` P1) + Step 2 Clarity

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload v2.0
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/main.ts`
    2. `games/012-dead-track-reload/src/core/simulation.ts`
  - DO NOT modify `src/core/levels.ts`, `src/render/`, `src/audio/`, `src/ui/`, `qa_report/`, or any file outside `games/012-dead-track-reload/`.

---

## 1. Fix `V2-01` (P1 BLOCKER) — Touch `#btn-fire` / `#btn-left` / `#btn-right` Dropped After Rapid Swipe (`src/main.ts`)

**Certifier Round 1 Repro**:
> "390×844，Lv 3 单次移动横滑 76 px 后按 FIRE（延迟 120–700 ms，轻点或按住约 65 ms）。按钮收到可信的 pointerdown、pointerup 事件，但 Chromium 偶发未生成合成 click，导致 30 次仅开火 6 次、24 次仅开火 3 次。要求：对有效抬起可靠触发一次开火，避免与合成点击重复；拖出、取消、冷却、后台锁定及键盘都要复查。"

### Required Clean Implementation in `src/main.ts`
- For the 3 real-time driving HUD buttons (`btn-fire`, `btn-left`, `btn-right`):
  - Track active press state: `let deckPress: { id: number; button: HTMLButtonElement } | null = null;` and `let suppressClickButton: HTMLButtonElement | null = null; let suppressClickUntil = 0;`.
  - On `root` `pointerdown` (bubble phase, AFTER the `blockBackgroundInput` capture guard!):
    - If `isBackgrounded()` or `!event.isPrimary` or `event.button !== 0`: return.
    - Find `const button = (event.target as Element)?.closest<HTMLButtonElement>('#btn-fire, #btn-left, #btn-right')`.
    - If found and `!button.disabled`:
      - Set `deckPress = { id: event.pointerId, button }`.
      - Try `button.setPointerCapture(event.pointerId)` (wrapped in `try/catch` for synthetic events).
  - On `window` (or `root`) `pointerup`:
    - If `!deckPress || event.pointerId !== deckPress.id`: return.
    - Capture `const { button } = deckPress; deckPress = null;`.
    - Release pointer capture if held.
    - If `isBackgrounded()` or `button.disabled`: return.
    - Hit-test against `button.getBoundingClientRect()` with a small ergonomic `12px` pad (`clientX >= rect.left - 12 && clientX <= rect.right + 12 && clientY >= rect.top - 12 && clientY <= rect.bottom + 12`):
      - If inside: immediately call `activate(button)` ONCE, AND set `suppressClickButton = button; suppressClickUntil = performance.now() + 500;` so any delayed synthetic `click` on that same button does NOT double-fire!
      - If dragged outside: do NOT fire! (And set `suppressClickButton = button; suppressClickUntil = performance.now() + 500` so stray clicks don't fire either.)
  - On `pointercancel` / `lostpointercapture` / `syncBackgroundGuard()` (when backgrounded): clear `deckPress = null` immediately so cancelled or backgrounded touches NEVER fire!
  - Inside `root`'s existing `click` handler:
    - If `button && button === suppressClickButton && performance.now() <= suppressClickUntil && event.detail > 0`: clear `suppressClickButton = null` and `return` (prevents double-fire while STILL allowing keyboard `Enter`/`Space` clicks where `event.detail === 0` AND normal mouse clicks if somehow `pointerup` wasn't used!).
- **Self-Verify in Playwright Chromium (`390×844`, `hasTouch: true`, `isMobile: true`)**:
  - Reproduce the EXACT certifier touch test: Lv 3, single-move horizontal swipe `76 px` from `(184, 610)`, then tap/hold `FIRE` at `(343, 792)` across `120ms / 240ms / 420ms / 700ms` delays (both quick tap & 65ms hold) → confirm **100% (`24/24` and `30/30`!)** reliable single-shot firing, **0 double-fires**, **0 fires when dragging outside FIRE**, **0 fires on `pointercancel`**, **0 fires while backgrounded**, and full keyboard `Space`/`Enter` support!

---

## 2. Fix `V2-02` (P1 BLOCKER) — Honest Contextual Boss Failure Coaching (`src/core/simulation.ts`)

**Certifier Round 1 Repro**:
> "Lv 1、3 已过蓝门，保留 8、6 发弹撞 Boss。两次均为 `boss_ram`、`bossMaxPhases=1`、`bossWeakLane=null`，失败卡仍写 'aim for its glowing weak lane'。"

### Required Clean Fix in `src/core/simulation.ts`
Replace the static `boss_ram` / `boss_dry` tip logic with exact context-aware diagnostics checking `s.bossMaxPhases`, `s.bossWeakLane`, `s.ammo`, and `s.weaponTier < getLevelDefinition(s.level).threeStarTier`:
- **When failing against a Multi-Phase Boss (`s.bossMaxPhases >= 2 && s.bossWeakLane !== null`)**:
  - `boss_dry` (`s.ammo === 0`): `"Out of ammo on Boss Phase ${s.bossPhase}! Chain gold crystals (+2 AMMO) & fire from the glowing weak lane."`
  - `boss_ram` (`s.ammo > 0`): `"Boss armor held! Switch to the glowing weak lane (+1 DMG) and fire early!"`
- **When failing against a Single-Phase Boss (`s.bossMaxPhases === 1`, e.g., Lv 1–9, 11–19, etc.)**:
  - `boss_dry` (`s.ammo === 0`): `"Out of ammo at the Boss! Dodge early hazards & snipe gold crystals (+2 AMMO)."`
  - `boss_ram` (`s.ammo > 0`):
    - If `s.weaponTier < getLevelDefinition(s.level).threeStarTier`: `"Boss armor held with ${s.ammo} ammo left! Grab Blue Evo Gates & fire early when SHOOT THE BOSS! lights up."`
    - Else: `"Rammed the Boss with ${s.ammo} ammo left! Start firing as soon as SHOOT THE BOSS! lights up."`
- **Step 2 Onboarding Micro-Clarity (`lessons[1]` in `src/core/simulation.ts`)**:
  - Update Lv 1 Step 2 (`ricochet`) prompt to: `"LINE UP RIGHT & FIRE — Shoot Crystal for +2 AMMO!"` (still crisp & short, so even if a newbie dodged left in Step 1, Step 2 explicitly tells them to line up right and shoot!).

---

## 3. Verification & Reporting
1. Run `source ../../scripts/env.sh && npx tsc --noEmit` inside `games/012-dead-track-reload` — 0 errors.
2. Run `source ../../scripts/env.sh && node scripts/solve_levels.mjs` — verify 40/40 & 4/4 dual-policy bands remain 100% PASS!
3. Run Playwright Chromium reproduction of BOTH `V2-01` (exact 76px single-move swipe + FIRE tap/65ms-hold matrix, drag-out, cancel, cooldown, background, keyboard) AND `V2-02` (Lv 1/3 single-phase with ammo, dry ammo, un-upgraded, and Lv 10/40 multi-phase Boss!).
4. Report completion with exact test counts via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2-Fix-1] V2-01 Touch FIRE & V2-02 Boss Fail Coaching Fixed & Verified" \
  --body "<include exact swipe->FIRE pass counts + V2-02 4-case failTip verification + solver status>" \
  --json
```
