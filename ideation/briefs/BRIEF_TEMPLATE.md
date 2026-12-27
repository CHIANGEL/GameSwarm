# Game Project Brief: <Working Title>

- **Project Slug**: `<001-slug-name>`
- **Candidate ID**: `<Cxxx>`
- **Target Funnel**: `GitHub Pages (L0) -> itch.io (L1) -> CrazyGames (L2)`
- **Target Market / Theme**: `Global (English-first, zero-text intuitive onboarding)`

---

## 1. Combinatorial Formula (组合式创新公式)
- **Mechanic A (Core Addictive Engine)**: `<Mxxx - Name>`
- **Mechanic B (Twist / Juice Amplifier)**: `<Mxxx - Name>`
- **Theme / Skin**: `<Sxxx - Name>`
- **One-Line Pitch**: `<一句话说明玩家做什么、为什么爽>`

## 2. Anti-Clone Verification (防抄袭差异化声明)
1. **决策维度差异**：`<相比来源爆款 A 和 B，新增或改变了什么核心策略决策？>`
2. **视听循环差异**：`<视觉皮囊、反馈链路如何彻底脱离原版？>`

## 3. Core Loop & Rules Specification (核心规则与解耦要求)
- **核心循环**: `<Input -> Rule Transform -> Juice Feedback -> Escalating Tension>`
- **失败/卡点条件**: `<明确的失败条件与濒危紧张提示>`
- **解耦要求**: 全部规则状态、合法动作查询、步进结算必须纯 TypeScript 写在 `src/core/`，严禁引用 `window`/`document`/`Canvas`。
- **关卡与求解器指标**:
  - MVP 关卡数量：`15 关`（1~3 关极速上手，4~10 关引入障碍/变数，11~15 关高紧张卡点）
  - 求解器验收：`500x` 无头启发式/随机模拟，确保 100% 关卡有解且难度曲线平滑递增。

## 4. Visual & Audio Juice Direction (程序化视听爽感)
- **渲染方案**: `<Canvas 2D / PixiJS / Three.js InstancedMesh>`
- **色板与风格**: `<高饱和干净色块 + 清晰对比度，拒绝拼凑杂乱贴图>`
- **Web Audio 合成音效**: `<点击声、充能/流沙声、连击升调音阶、通关和弦、失败低沉提示>`

## 5. Technical & QA Acceptance Criteria
必须 100% 满足 `docs/CRAZYGAMES_QA_CHECKLIST.md`：
- `vite.config.ts` 固定 `base: './'`，离线零外部 CDN，包体 `< 5MB`
- 所有动画物理绑定 `deltaTime`
- 完整实现 `window.__GAME_DEBUG__`
- 通过 `qa/check_bundle.py` + `qa/run_playtest.mjs`（1280×720 与 390×844 零报错）+ VLM 视觉审片
