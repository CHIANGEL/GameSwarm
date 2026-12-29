# GameSwarm 轻量存档接入指南

新项目由 `scripts/dispatch_project.py` 自动填写 `gameId`。老项目从[模板入口](../templates/h5-game-starter/src/main.ts)接入，保留游戏自己的关卡上限、数值规则和反馈控制器。不要在 `src/core/` 引入浏览器或平台 API。

## 读写路径

```mermaid
flowchart TD
  A["await save.init()"] --> B["已注册平台 / CrazyGames SDK v3"]
  B -->|可用| E["迁移、校验、补默认值"]
  B -->|缺失、超时或读失败| C["localStorage"]
  C -->|可用| E
  C -->|受限| D["memory"]
  D --> E
  E --> F["创建关卡、应用设置、挂载调试桥"]
  F -->|通关、道具或偏好变化| G["patch → 去重、防抖 → flush"]
  G --> H["主存储"]
  G -.平台写入时可选.-> I["本地热备"]
```

- 一个游戏只创建一个 `SaveManager`。唯一键为 `gameswarm:<slug>:save`。slug 长 3–49 位，使用小写字母、数字和单个内连字符。发布后保持稳定。模板保留 `h5-game-starter`。
- 信封为 `{"schemaVersion":1,"data":{...}}`。只在 `defaults` 声明有限数值、布尔值和短字符串。拒绝棋盘、数组及未知字段。整个信封按 UTF-8 编码须小于 900,000 字节。超限更新保留原状态。
- 初始化期间禁止读取进度，`patch/reset/flush` 不生效。初始化幂等。无旧档时不会写入默认第 1 关。坏 JSON 在下次有效变更时修复。过大、版本超前或迁移失败的档案保留原样，本次会话改用下一层。
- 平台初始化默认限时 3.5 秒。禁用、超时、读写异常时自动降级。内存模式可继续游玩，刷新后无法恢复。正常平台读到空档时以当前账号或游客为准，避免把其他账号的备份当作新玩家进度。平台写入默认同步热备本地，可用 `localBackup: false` 关闭。
- `patch` 立即更新内存，默认防抖 300 ms。内容未变不写盘。页面隐藏、`pagehide`、`beforeunload` 会同步调用 `flush()`。不要在帧循环中读写。销毁实例时调用 `dispose()` 刷盘并解绑事件。

## 标准接入

把[模板 Vite 配置](../templates/h5-game-starter/vite.config.ts)中的插件、开发服务器共享目录授权和 `base: './'` 合入项目。TypeScript 开启 `strict`、`allowImportingTsExtensions` 和 `noEmit`。在 `package.json` 增加 `"build:crazygames": "tsc --noEmit && vite build --mode crazygames"`。

```ts
// games/<slug>/src/main.ts
import { SaveManager } from '../../../shared/save-sdk';

const defaults = {
  currentLevel: 1, highestUnlockedLevel: 1, coins: 0, bestScore: 0,
  soundEnabled: true, hapticsEnabled: true, tutorialCompleted: false,
};
const save = new SaveManager<typeof defaults>({
  gameId: '001-demo', // 改为项目真实 slug
  schemaVersion: 1,
  defaults,
  normalize(d) {
    d.currentLevel = Math.max(1, Math.min(15, Math.trunc(d.currentLevel)));
    d.highestUnlockedLevel = Math.max(d.currentLevel, Math.min(15, Math.trunc(d.highestUnlockedLevel)));
    return d;
  },
});

async function start() {
  await save.init();
  const p = save.get();
  // 此处才创建模拟器、渲染器和调试桥，并应用音效与震动开关
  startGame(p.currentLevel, p.soundEnabled, p.hapticsEnabled);
}

function onWin(nextLevel: number, reward: number) {
  save.patch({ currentLevel: nextLevel, coins: save.get().coins + reward });
}

void start();
```

以上 `startGame` 和 `onWin` 由项目对接。按[调试桥](../templates/h5-game-starter/src/debug/debugBridge.ts)暴露 `window.__GAME_DEBUG__.save`。跳关、改设置和重置必须同时作用于对局。通用测试读取 `getState().level`、可选的 `maxLevels` 和 `save.get()` 的 `currentLevel`、`soundEnabled`，需要至少两关。

新平台在独立文件实现 [StorageAdapter](../shared/save-sdk/types.ts)，启动前调用 `save.registerAdapter(adapter)`。后注册的先探测。在 `init(key)` 中完成异步预取，不可用时返回 `false`。提供同步的 `getItem` 和 `setItem`，可用平台的本地缓存接收退出时写入。不要让平台逻辑进入玩法层。

## 旧档迁移

以下选项可合入上面的构造参数。仅当当前键缺失才调用 `legacyMigrate`。只读本游戏可确认归属的旧键，避免导入同域共享的 `gameswarm_best`。旧键保留以便核对。成功导入的进度会写成新版信封，`reset()` 写回默认信封，防止旧档复活。

```ts
schemaVersion: 3,
legacyMigrate(readLocal) {
  const raw = readLocal('001-demo:old-level');
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? { currentLevel: n } : null;
},
migrations: {
  1: old => ({ ...old, currentLevel: old.stage }), // v1 → v2
  2: old => ({ ...old, soundEnabled: old.muted !== true }), // v2 → v3
},
```

迁移函数按源版本连续执行，保持纯函数。最后按默认值的字段和类型合并，补齐新增字段并忽略已删字段。仅增删字段无需改版本。若升版但无需转换，提供 `n: old => old`。

## 构建与验收

在仓库根目录执行。共享 Node 22 工具链可直接运行单测，共享 Playwright 通过 `NODE_PATH` 加载。验收其他项目时替换 `project`。

```bash
source scripts/env.sh && export npm_config_cache="/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/npm-cache-hq"
project=templates/h5-game-starter
node --test shared/save-sdk/test_save_sdk.mjs
python3 -B -m unittest qa.test_check_bundle scripts.test_dispatch_project
(cd "$project" && npm install --no-package-lock --no-audit --no-fund && npm run build && npm run build:crazygames)
"$project/node_modules/.bin/tsc" -p shared/save-sdk
python3 qa/check_bundle.py "$project"
python3 qa/check_bundle.py "$project" --platform crazygames
node qa/test_persistence.mjs --dir "$project/dist"
node qa/test_persistence.mjs --dir "$project/dist-crazygames"
python3 -m http.server 8080 --bind 127.0.0.1 --directory "$project/dist"
```

手动打开 `http://127.0.0.1:8080/`，在控制台执行以下命令。刷新后确认实际关卡、开关与 `save.get()` 一致，再执行 `window.__GAME_DEBUG__.save.reset()`，刷新应回到第 1 关。

```js
const save = window.__GAME_DEBUG__.save;
save.jumpToLevel(5);
save.patch({ soundEnabled: false, hapticsEnabled: false });
save.flush();
console.log(save.meta(), save.get());
location.reload();
```

两份构建各验收六项，覆盖刷新恢复、同域隔离与重置、坏档、受限 iframe、延迟云读写和禁用回退。Chromium 测试使用模拟 SDK，不访问真实账号。

## CrazyGames 提审清单

- [ ] GitHub Pages 和 itch.io 只发 `dist/`。CrazyGames 只上传 `dist-crazygames/` 的内容，入口位于包根，唯一外链为[官方 v3 脚本](https://docs.crazygames.com/sdk/intro/)。
- [ ] 在 Developer Portal 的 **Progress Save** 勾选 **Yes, using the Data Module from the CrazyGames SDK**。未启用时平台可能抛出 `dataModuleDisabled`。详见[官方 Data 模块说明](https://docs.crazygames.com/sdk/data/)。
- [ ] 在 Preview 验证游客与登录玩家的 `meta().adapter` 均为 `crazygames`。确认游客刷新、登录后已有账号进度、同账号第二台设备恢复。SDK 自行处理游客及云端同步，`flush()` 只保证将变更交给适配器，云端同步有延迟。
