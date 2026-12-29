# V2 Round 2 Surgical Fix Spec 2: Heavy Brute HP Bar vs Far Evo Gate Clearance (`V2-03` P2)

- **Project**: `games/012-dead-track-reload` — Dead-Track Reload v2.0
- **Sub-Project Lead Session**: `orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967`
- **File Ownership (STRICT BOUNDARY)**:
  - ONLY edit:
    1. `games/012-dead-track-reload/src/render/threeRenderer.ts`
  - DO NOT modify `src/core/`, `src/ui/`, `src/main.ts`, `src/audio/`, `qa_report/`, or any file outside `games/012-dead-track-reload/`.

---

## Defect to Fix: `V2-03` (P2) — Lv 21 Heavy Brute 3-Segment HP Bar Briefly Occludes Far `T2 SHOTGUN` Evo Gate Plaque

**Certifier Round 1 Finding**:
> "Lv 21 中道约 z 16–23，重甲三格血条短时遮住后方 `T2 SHOTGUN` 左半。蓝门本体仍可见。要求：血条和门牌在屏幕空间避让，双端检查近处重甲与远处升级门。"

### Required Clean Fix in `src/render/threeRenderer.ts`
1. In the entity sync/render pass for visible `brute` entities displaying their mini HP bar (`hpBar`):
   - Collect screen-space bounding boxes of any visible `evo_gate` overhead title plaques ahead of the player (there are at most 1–2 visible Evo Gates at a time — virtually zero CPU cost!).
   - Project the Brute's mini HP bar screen rectangle. If it overlaps ANY visible `evo_gate` title plaque's screen rectangle (with `6px` margin), smoothly shift the Brute's mini HP bar vertically downward (nestled tightly right above the Brute's shoulders/chest at lower `y` offset, or upward above the plaque if closer) until clear — guaranteeing **ZERO screen-space overlap** between any Brute HP bar and any `evo_gate` title plaque on BOTH `1280×720` and `390×844`!
2. Maintain 100% of v2.0's performance (`45–59 fps` on Lv 30/39/40 SwiftShader!) and zero `#83FFE7` pixels!
3. Verify in Playwright Chromium on BOTH `1280×720` and `390×844` on Lv 21 `z = 14..26` (inspect screenshots directly!) that the Heavy Brute's 3-segment HP bar and the `T2 SHOTGUN` Evo Gate plaque are 100% cleanly separated with zero overlap!
4. Run `source ../../scripts/env.sh && npx tsc --noEmit` — 0 errors.
5. Report completion via:
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:5c21ad63-7d03-408d-a0f3-d807164cc967 \
  --type status \
  --subject "[V2-Fix-2] V2-03 Brute HP Bar vs Evo Gate Clearance Complete" \
  --body "<include Lv 21 desktop & mobile clearance check + tsc status>" \
  --json
```
