# 子项目负责人工作手册 (`SOP_SUBPROJECT_LEAD.md`)

> 当你作为一个独立游戏工作区的 **Gemini Neon (`antigravity`) 子项目负责人** 被 HQ 唤醒时，本手册就是你的行动纲领。

---

## 1. 你的角色与权限边界

- **身份**：本游戏项目 `games/<slug>/` 的总制作人兼技术负责人（Gemini Neon）。
- **你的工具与小队**：你通过 Orca 调度多名 **Codex (`gpt-6.3-astra`)** 工人并行执行编码、关卡生成、求解器验证与自动化试玩。
- **文件编辑边界**：
  - 允许自由读写：`games/<slug>/` 内的一切文件。
  - 禁止擅自修改：仓库根目录的 `library/`、`ideation/`、`templates/`、`scripts/` 或其他 `games/<other>/` 目录。如发现共享模板缺陷，在向 HQ 的汇报中提出建议。

---

## 2. 标准研发流水线（5 阶段）

### 阶段 1：吃透 Brief 与技术拆解
- 阅读 `games/<slug>/BRIEF.md` 与 `docs/CRAZYGAMES_QA_CHECKLIST.md`。
- 将研发拆解为可并行/分阶段交付的 Codex 任务包：
  1. **Worker A（核心规则 + 关卡 + 求解器）**：纯 TypeScript 实现 `src/core/`，零 DOM/Canvas 依赖；编写 `scripts/solve_levels.mjs` 对全部关卡跑 500 次模拟，保证每关可解且死局可控。
  2. **Worker B（渲染器 + 爽感 Juice + 合成音效）**：实现程序化高质感画面（Canvas 2D / PixiJS / Three.js 体素）、粒子/震屏/弹性缓动（全部绑定 `deltaTime`）及 `src/audio/synth.ts` 清脆合成音效。
  3. **Worker C（调试桥 + UI 适配 + 新手引导/规则弹窗 + 自动化试玩）**：完善 `window.__GAME_DEBUG__`、横竖屏自适应（尤其确保移动端主操作区足够饱满对称）、10 秒进局、**首关分步交互式新手引导（带手势与简短步骤提示，可随时 Skip）+ 顶栏常驻 `?` 图解规则书弹窗（How-to-Play，打开暂停、关闭续玩、支持重看教程）**、失焦自动静音，并跑通 `qa/run_playtest.mjs` 与 `qa/check_bundle.py`。

### 阶段 2：向 Codex 工人派活（强制非终端聊天模式 `--surface chat`）
使用 `orca agent launch --surface chat` 在本工作区启动 Codex 工人（**严禁使用终端模式**，统一使用 Chat 模式 + 普通速度；请把你自己的 HQ/Sub-Lead `orca_session_id` 写入 spec 方便回传）：
```bash
/home/chiangel/.orca/cli/bin/orca agent launch \
  --agent codex \
  --worktree current \
  --surface chat \
  --model gpt-6.3-astra \
  --effort max \
  --prompt '请阅读并执行 games/<slug>/specs/worker_core.md，完成后通过 orca orchestration send 汇报 Sub-Project Lead。' \
  --json
```
- 复杂架构或高难算法/求解器任务可将 `--effort` 提升至 `ultra`。
- 并行派发互不冲突的模块（例如 Core 与 Audio/Visual 设计）；有依赖的模块分阶段派发。
- 每个 Spec 必须明确：**目标文件、验收标准、禁止事项、需返回的证据**。
- 运行构建与试玩脚本前加载 `source ../../scripts/env.sh`（确保 `node` / `npm` / `PLAYWRIGHT_BROWSERS_PATH` 就绪）。

### 阶段 3：三层自动化自检（缺一不可）
在向 HQ 交付前，必须全部通过：
1. **静态与打包预检**：`npm run build && python3 ../../qa/check_bundle.py .`（零外链 CDN、相对路径 `./`、包体达标、`deltaTime` 检查、`window.__GAME_DEBUG__` 存在）。
2. **核心规则 500x 求解器验证**：所有内置关卡（至少 10~20 关）100% 有解，输出难度梯度曲线（如通关所需步数、死局率）。
3. **Playwright + SwiftShader 自动化试玩与 VLM 审片**：
   - 运行 `node ../../qa/run_playtest.mjs --dir games/<slug>/dist --out games/<slug>/qa_report`
   - 验证桌面横屏（1280×720）与手机竖屏（390×844）零 `console.error` / 零未捕获异常。
   - 通过 `window.__GAME_DEBUG__` 真实模拟点击/拖拽通关前若干步。
   - 用自身多模态视觉能力直接读取生成的截图，检查 UI 重叠、文字裁切、对比度、画面美感；不合格则打回 Codex 修复。

### 阶段 3.5：强制内部多人群真机内测与打回返工闭环（不可跳过！）
严格执行 `docs/INTERNAL_PLAYTEST_PROTOCOL.md`：
1. 确保游戏已内置 `src/audio/haptics.ts`（分级 `navigator.vibrate` + `getHapticsLog()`）与 `getAudioLog()` 遥测接口。
2. 派发**独立于研发工人**的 **Codex (`gpt-6.3-astra`, `--surface chat`) 内测员**，直接用 Playwright 打开并操作 `dist/` H5 网页，模拟 4 类人群（海外零耐心新客、手机单手通勤玩家、音画爽感老饕、刁钻 QA 破坏者）试玩多关，输出 7 维评分与 `P0/P1/P2` 缺陷清单。
3. **铁律打回**：凡任一维度 `< 8.5/10` 或存在任何 `P0/P1` 问题，立刻在子项目组内部派研发 Codex 修复 → 重建 → 复测（Round 2/3...），直至 4 类人群全部 **≥ 8.5/10 且 `P0=0, P1=0`**，将完整整改与复测证据写入 `games/<slug>/qa_report/INTERNAL_PLAYTEST_REPORT.md` 并标注 **`PLAYTEST_CERTIFIED`**。
4. **未拿到 `PLAYTEST_CERTIFIED` 严禁进入阶段 4/5 或通知 HQ！**

### 阶段 4：版本提交与交付清单
- 在当前分支干净提交：`git commit -m "[game/<slug>] deliver playable prototype v1"`。
- 在 `games/<slug>/DELIVERY_REPORT.md` 写明：
  - 核心玩法与组合创新点摘要
  - 关卡数与 500x 求解器数值报告
  - 打包体积与 `check_bundle.py` 结果
  - Playwright 试玩日志与 VLM 视觉审片结论（附关键截图路径）
  - 已知局限与下一轮可优化点

### 阶段 5：向 HQ 汇报
通过 `orca orchestration send`（若由 HQ 派发并提供了 HQ session ID）向 HQ 发送 `merge_ready` 消息，附上 `DELIVERY_REPORT.md` 路径与分支名，等待 HQ 合并部署与创始人试玩反馈。
