# GameSwarm 平台中台工单：全厂共享跨平台轻量存档系统（`platform-save-sdk`）

> **立项角色**：GameSwarm 平台中台工作区（`platform-save-sdk`，分支 `platform/save-sdk`）
> **执行负责人**：Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`, 普通速度)
> **CEO 战略要求（2026-12-29）**：所有游戏共享同一套跨平台轻量存档中台，由本中台工作区专门负责设计、研发、单元测试、Playwright 端到端持久化验收脚本与脚手架接入，**严禁修改 `games/` 下任何具体游戏目录**（中台验收合入 `main` 后，由 HQ 统一派发给各游戏子工作区接入）。

---

## 一、业务目标与发布平台

- 面向海外 H5 市场，主攻 **itch.io** 和 **CrazyGames**，日常在 **GitHub Pages（`https://linjianghao.com/games/<slug>/` 同域名多子路径）** 做多款游戏原型测试。
- 坚持**游客即玩、零注册门槛**，不需要自建后端服务器和账号系统，但玩家退出或刷新后再次进入必须无缝续玩。

---

## 二、五大核心技术与体验硬指标（必须 100% 落地并有自动化测试实证）

1. **存档内容轻量且类型安全**：
   - 仅保存轻量核心进度与偏好（当前关、最高解锁关、金币/道具数、音效/震动开关、教程完成态等），不保存单局中途重型棋盘快照；单档体积硬保护 `< 900 KB`（留足 CrazyGames 1 MB 上限余量）。
2. **多平台无缝适配 + 易扩展解耦架构**：
   - **GitHub Pages & itch.io（默认 `npm run build`）**：100% 纯离线构建，**严禁在 `dist/index.html` 注入任何外部平台脚本**，零外链、零报错，默认稳定落盘 `localStorage`。
   - **CrazyGames（`npm run build:crazygames` 或宿主已注入环境）**：
     - 提供 Vite 构建插件（如 `VITE_PLATFORM=crazygames` 时向独立输出目录 `dist-crazygames/index.html` 注入官方 `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>`，不影响纯离线 `dist/`）。
     - 运行时自动探测 `window.CrazyGames?.SDK`，带超时保护执行 `await window.CrazyGames.SDK.init()` 并探活 `SDK.data`（正确处理 `dataModuleDisabled`、`environment === 'disabled'` 或断网异常），支持登录玩家跨设备云同步与游客态平滑降级，写入云端时可同步热备本地 `localStorage`。
   - **未来平台扩展**：定义清晰 `StorageAdapter` 接口与可注册适配器链，未来接入 Poki / YouTube Playables / GameDistribution 时只需新增适配器文件，**零修改游戏核心玩法代码**。
3. **同域多游戏严格隔离**：
   - 在 GitHub Pages 同域名不同子路径下，采用强校验的唯一游戏命名空间键（如 `gameswarm:<slug>:save`），禁止任何通用键名，确保多款游戏存档 100% 独立、绝不互覆盖或串档。
4. **体验与容错底线**：
   - **严禁丢档/覆写（Load-Before-Write 水合锁）**：启动时必须先完成 `await save.init()` 读档、迁移与水合，再初始化首屏/游戏状态；水合完成前严格阻断一切写入，**杜绝默认第 1 关反向覆盖云端或本地已有进度**。
   - **永不阻断游玩**：隐私模式、第三方严格 iframe（`localStorage` 抛 `SecurityError`/`QuotaExceededError`）、平台 SDK 异常/超时、或旧存档 JSON 损坏时，必须平滑降级至 `local` 或 `memory` 适配器正常开玩，**零白屏、零未捕获异常**。
   - **向后兼容与旧键迁移**：外层采用带 `schemaVersion` 的版本信封，支持有序 `migrations` 逐版迁移、字段增删自动安全合并（保留老玩家有效字段并补齐新默认值），并提供 `legacyMigrate` 钩子方便已有老游戏无缝继承旧 `localStorage` 键。
   - **不频繁刷盘**：只在关键时机（过关、道具/设置变动）节流/防抖写盘（且内容无变化不写），并自动监听 `visibilitychange (hidden)`、`pagehide`、`beforeunload` 立即刷盘，杜绝每帧读写或触发平台限频。
5. **标准化测试与验收能力**：
   - 提供统一调试验收入口 `window.__GAME_DEBUG__.save`（包含 `get()`、`meta()`、`jumpToLevel(n)`、`patch(...)`、`reset()`、`flush()`），方便手动与自动化验收。

---

## 三、交付清单与验证门禁

请在独立分支 `platform/save-sdk` 完成以下全部模块（严禁触碰 `games/`）：

1. **共享中台库 `shared/save-sdk/`**：零第三方运行时依赖、纯 TypeScript 严格模式，包含 `types.ts`、`adapters.ts`、`SaveManager.ts`、`vitePlugin.ts`、`index.ts` 及独立单元测试 `test_save_sdk.mjs`（不依赖非标准外部包，使用 Node 原生或项目工具链可一键执行并 100% 通过）。
2. **模板与脚手架升级**：
   - 接入 `templates/h5-game-starter/`（`package.json` 增加 `build:crazygames`、`vite.config.ts` 接入插件、`src/main.ts` 严格先 `await save.init()` 再启动、`src/debug/debugBridge.ts` 挂载 `save` 调试接口）。
   - 更新 `scripts/dispatch_project.py`，在新建游戏脚手架时自动把模板中的 `gameId` 替换为当前项目的真实 `<slug>`。
   - 更新 `qa/check_bundle.py`，默认严格检查 `dist/` 100% 离线零外链，并新增 `--platform crazygames` 模式校验 `dist-crazygames/` 正确包含官方 `sdk.crazygames.com/crazygames-sdk-v3.js` 且无其他违规 CDN。
3. **通用端到端持久化自动化验收脚本 `qa/test_persistence.mjs`**：
   - 使用共享 Playwright 对任意已构建游戏 `dist/` 在真实 Chromium 下自动验收全部 6 大场景：
     1. 本地保存 + 跳关 + 改偏好 → 刷新精准恢复；
     2. 同域多游戏隔离（不碰其他游戏键）+ `reset()` 清档恢复第 1 关；
     3. 坏档 JSON 自动无报错恢复；
     4. 受限 iframe（`localStorage` 抛 `SecurityError`）自动降级 `memory` 正常开玩；
     5. Mock CrazyGames SDK v3 异步延迟 `init()`（验证水合锁不覆写云端高关卡 + 云端同步写回）；
     6. Mock CrazyGames `dataModuleDisabled` 自动降级 `local`。
   - 必须实测对 `templates/h5-game-starter` 构建 `dist/` 和 `dist-crazygames/` 并跑通 `test_save_sdk.mjs` + `check_bundle.py`（双模式）+ `qa/test_persistence.mjs` 全部 PASS！（注意测试完清理 `templates/h5-game-starter/` 内的 `node_modules/`、`dist/`、`dist-crazygames/`，勿提交构建产物）。
4. **文档规范**：
   - 编写简洁清晰的 `docs/SAVE_SYSTEM_GUIDE.md`（架构图、各游戏标准接入示例、老游戏旧键迁移写法、CrazyGames 提审勾选 Progress Save 清单、手动与自动化验收命令）。

完成后提交到本地分支 `platform/save-sdk`（commit 前缀 `[platform]`），并运行：
```bash
/home/chiangel/.orca/cli/bin/orca orchestration send \
  --to orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85 \
  --type merge_ready \
  --subject '[platform-save-sdk] Cross-Platform Save System Ready' \
  --body '<commit hash、单元测试与 Playwright 端到端持久化验收结果、双目标构建核验结果与接入指南路径>' \
  --json
```
