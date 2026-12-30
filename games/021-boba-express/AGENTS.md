# Sub-Project Charter (`AGENTS.md`)

本目录是一个由 **GameSwarm HQ** 分发的独立 H5 游戏子项目。

- **子项目负责人**：Gemini Neon (`antigravity`)
- **研发执行工人**：由负责人调度的多名 Codex (`gpt-6.3-astra`) workers
- **完整开发手册**：见仓库根目录 `../../docs/SOP_SUBPROJECT_LEAD.md`
- **本游戏需求书**：见本目录 `BRIEF.md`
- **上架防拒审铁律**：见仓库根目录 `../../docs/CRAZYGAMES_QA_CHECKLIST.md`

## 必须死守的 6 条工程硬规则
1. **文件边界**：只修改本游戏子目录内的文件，禁止改动其他游戏目录或 HQ 文件。
2. **相对路径与离线构建**：`vite.config.ts` 保持 `base: './'`，首包目标 `< 5MB`。`dist/` 零外链，仅 `dist-crazygames/` 允许插件注入官方 SDK v3。
3. **帧率无关**：所有动画/物理严格绑定 `deltaTime`（`Math.min(dt, 0.05)`）。
4. **核心逻辑解耦**：`src/core/` 严禁引用 `window`/`document`/`Canvas`，必须支持纯 Node.js 跑 500x 无头求解器校验关卡 100% 可解。
5. **调试桥与存档**：先 `await save.init()` 再初始化对局。保留派发时的 `gameId` 和 `window.__GAME_DEBUG__`（状态、关卡、胜负态、可点击目标坐标及 `save` 接口），按 `../../docs/SAVE_SYSTEM_GUIDE.md` 验收两个构建，并用 `../../qa/run_playtest.mjs` 自动化试玩。
6. **切后台自动静音 & 10 秒进局**：监听 `visibilitychange`/`blur` 自动静音；打开即玩，无长文教程，同时兼容 1280×720 横屏与 390×844 竖屏触屏。
