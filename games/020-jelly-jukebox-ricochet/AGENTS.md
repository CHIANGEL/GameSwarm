# Sub-Project Charter (`AGENTS.md`)

本目录是一个由 **GameSwarm HQ** 分发的独立 H5 游戏子项目（`020-jelly-jukebox-ricochet`）。

- **子项目负责人 & 全栈主力研发（老板 2026-12-29 专项模式）**：**Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`, 默认速度)** —— 本工作区**只使用 GPT 6.3 Astra 直接同时担任 Leader 与全栈开发**（不设 Gemini Neon 子主管，亦严禁以终端模式启动任何 Agent）。
- **独立内测认证官**：开发完成并通过 `npm run build` + `check_bundle.py` 后，由本工作区 Codex Leader 通过 `/home/chiangel/.orca/cli/bin/orca agent launch --agent codex --worktree current --surface chat --model gpt-6.3-astra --effort ultra` 启动**全新独立盲测 Codex 认证官**执行 `../../docs/INTERNAL_PLAYTEST_PROTOCOL.md`（若需并行子任务也可按需启动聊天模式 Codex 协助，严禁终端模式）。
- **本游戏需求书**：见本目录 `BRIEF.md` 及 `concept_art/mockup_gameplay.jpg`
- **完整研发与质检规范**：见 `../../docs/SOP_SUBPROJECT_LEAD.md`、`../../docs/CRAZYGAMES_QA_CHECKLIST.md`、`../../docs/INTERNAL_PLAYTEST_PROTOCOL.md`

## 必须死守的 8 条工程与验收硬规则
1. **文件边界**：只允许修改 `games/020-jelly-jukebox-ricochet/` 目录内的文件，严禁改动仓库其他目录或 HQ 文件。
2. **相对路径与纯离线构建**：`vite.config.ts` 保持 `base: './'`；零外部 CDN；纯程序化几何/矢量/Web Audio 合成音效与分级震动 (`src/audio/haptics.ts`)；首包尽量轻量化。
3. **帧率无关**：所有动画/物理严格绑定 `deltaTime` 固定物理步（`Math.min(dt, 0.05)`），确保跨 30/60/120Hz 一致。
4. **核心逻辑解耦 + 无头验证**：`src/core/` 严禁引用 `window`/`document`/`Canvas`，必须支持纯 Node.js 跑 `scripts/solve_levels.mjs` 精确求解 / 500x 蒙特卡洛 0 死局验证并产出 `qa_report/solver_report.json`。
5. **调试与遥测桥在线**：完整维护 `window.__GAME_DEBUG__`（暴露状态、关卡、胜负态、坐标、`getAudioLog()`、`getHapticsLog()`、`getTelemetry()` 等），供 Playwright 自动化真机试玩与认证。
6. **切后台自动静音零震动 & 双端自适应**：监听 `visibilitychange`/`blur` 自动静音且 0 非零振动；同时完美适配 1280×720 横屏与 390×844 手机竖屏触控，无裁切无重叠。
7. **全局铁律 #9（新手引导 + 常驻 `?` 规则书）**：必须交付 (a) Lv 1 分步交互式聚光新手引导（含动态手势、简短英文短语、非阻断一键 `Skip`）+ (b) HUD 顶栏常驻 `?` 按钮，点开即真正冻结暂停对局并以 3–4 张纯矢量/SVG 图解卡清晰展示规则，含 `Replay Tutorial` 按钮与无缝续玩。
8. **全局铁律 #8（强制独立四人群真机认证）与 Git 洁净度**：严禁交付毛坯原型！必须独立四人群 Playwright 认证达到 **28/28 单项全 >= 8.5/10、P0=0、P1=0 (`PLAYTEST_CERTIFIED`)**，产出 `qa_report/INTERNAL_PLAYTEST_REPORT.md` 与 `DELIVERY_REPORT.md`，且 **Git 仅跟踪 4–6 张代表截图**（大量过程 PNG 请放在 `.gitignore` 忽略目录如 `test-results/` 下，严禁把图海提交进 Git）。
