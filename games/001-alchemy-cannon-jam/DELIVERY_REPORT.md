# Delivery Report: `001-alchemy-cannon-jam` — Alchemy Cannon Jam (魔药流沙炮台)

- **Branch**: `game/001-alchemy-cannon-jam`
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **Execution Squad**: 3 Codex (`gpt-6.3-astra`, Chat Mode) Workers — Worker A (Core Engine & 500x Solver, `ultra`), Worker B (Web Audio Synth & 2.5D Primitives/VFX Pool, `max`), Worker C (Dual-Layout Renderer, Input, HUD & Debug Bridge, `max`)
- **Date**: 2026-12-28
- **Status**: **PLAYABLE PROTOTYPE READY FOR HQ MERGE & DEPLOY**

---

## 1. 核心玩法与组合式创新摘要

本作完整落地了获批立项书（`C001`, 28/30）的 **双向因果耦合机制**：
- **机制 A (`M002` 华容道滑块 + 物理流沙灌注)**：5×5（Lv 1–3）至 6×6（Lv 4–20）紧凑棋盘，支持**触屏/鼠标拖拽滑动**与**智能单点滑行入闸**双模式操作；L/T/2×2 异形连体晶石块、冰封倒计时块（每次灌沙解冻 1 层）、钥匙块与带锁玻璃管道、单向滑轨障碍块（水平/垂直限制）渐进解锁。
- **机制 B (`M003` 4 槽炼金炮台连射 + 2.5D 体素怪兽剥层)**：色块对接同色玻璃管后化作发光流沙充能（0% → 100%），在 4 格黄铜轨道上激活对应炼金炮台高频连射，轰碎上方/右侧晶石体素怪兽当前**外露甲层**；剥落后暴露的新内层颜色即时触发已待命炮台连锁开火，同时动态改写下方华容道下一手最优顺序；误灌无目标颜色塞满 4 格轨道则触发卡槽失败。
- **原创皮囊 (`S003 + S004`)**：100% 程序化暗岩炼金工坊 × 暖黄铜铆钉边框 × 四色晶石与色盲友好几何符文（红宝菱形 `#FF4D6D` / 翡翠叶片 `#2EE59D` / 蓝宝水滴 `#38BDF8` / 琥珀星芒 `#FBBF24`），并配备内置矢量字形引擎确保无系统字体环境下依然清晰锐利。
- **辅助工具与体验细节**：底部 3 枚黄铜道具（撤回×3、融冰/解锁扳手×1、求解器提示灯泡×2）、1–20 关选关面板与安全 `localStorage` 通关星标持久化、第 1 关零文字发光虚线箭头 3 秒上手引导、12 种带动态压缩器的 Web Audio 程序化合成音效与失焦/切后台自动静音。

---

## 2. 20 关 + 500x 无头求解器数值报告

运行命令：`source ../../scripts/env.sh && node scripts/solve_levels.mjs`  
详细报告：[qa_report/solver_report.json](qa_report/solver_report.json)

- **精确求解 + 公开接口重放**：**20 / 20 PASS（100% 有解）**，全 20 关逐色弹药与体素总数严格守恒，30/60/120 Hz 事件与轨迹一致；Lv 11/14/19/20 最短解均包含真实华容道腾位挪块。
- **500x 蒙特卡洛模拟**：`20 × 500 = 10,000` 局（`seed = 42`），总耗时 **708 ms**，卡死/超步数 **0**。
- **四档难度梯度验收（全档精准命中立项红线）**：

| 关卡区间 | 盘面 & 机制 | 求解器实测胜率 | 立项目标区间 | 验收结果 |
| :--- | :--- | :---: | :---: | :---: |
| **Lv 1 – Lv 3** | 5×5，2→3 色无障碍上手 | **100.0%** | 95% – 100% | **PASS** |
| **Lv 4 – Lv 10** | 6×6，4 色异形块 + 冰封块 | **72.5%** | 65% – 80% | **PASS** |
| **Lv 11 – Lv 15** | 6×6，钥匙锁管 + 滑轨 + 3 层厚甲 Boss | **45.8%** | 35% – 55% | **PASS** |
| **Lv 16 – Lv 20** | 6×6，全机制融合终局 Boss 挑战 | **33.1%** | 25% – 40% | **PASS** |

- **浏览器端到端真机回归**：Worker C 额外将全部 20 关求解序列转化为 204 次真实 Chromium 指针点击与拖拽操作，确认 **20 / 20 关浏览器内真实可通关**。

---

## 3. 打包体积与静态预检 (`check_bundle.py`)

- **构建命令**：`npm run build`（`tsc --noEmit && vite build`）耗时 `476ms`，0 错误。
- **首包体积**：`dist/` 共 2 个文件，总计 **77,263 B（75.5 KB，gzip 后 30.0 KB）** —— 远低于 `< 2 MB` 目标与 `< 10 MB` 平台硬上限。
  - `dist/index.html`: `1.12 kB` (gzip `0.56 kB`)
  - `dist/assets/index-*.js`: `76.14 kB` (gzip `29.45 kB`)
- **静态预检**：`python3 ../../qa/check_bundle.py .` → **`RESULT: PASSED (0 errors, 0 warning(s))`**
  - `vite.config.ts` 保持 `base: './'`；零外部 CDN；零 DOM/浏览器全局侵入 `src/core/`；完整 `deltaTime` 钳位（`≤ 0.05s`）；完整 `visibilitychange`/`blur`/`pagehide` 自动静音；完整 `window.__GAME_DEBUG__`。

---

## 4. Playwright 双视口自动化试玩与 VLM 视觉审片

运行命令：`node /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs --dir games/001-alchemy-cannon-jam/dist --out games/001-alchemy-cannon-jam/qa_report --steps 8`  
详细日志：[qa_report/playtest_summary.json](qa_report/playtest_summary.json)

| 视口 | 分辨率 | 调试桥 | Console Error | Page Error | 404/请求失败 | 8 步自动操作推进 | 结果 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **Desktop** | `1280×720` | 有 | 0 | 0 | 0 | 通关 Lv 1，推进至 Lv 2（余甲 9/20，得分 176，连击 ×11） | **PASS** |
| **Mobile** | `390×844` | 有 | 0 | 0 | 0 | 通关 Lv 1，推进至 Lv 2（余甲 8/20，双炮齐射） | **PASS** |

### VLM 多模态视觉审片结论（已人工逐张核验 10 张实机截图）
审片覆盖全部 6 张官方试玩截图（`qa_report/desktop_00_initial.png`、`desktop_step_03.png`、`desktop_step_08.png`、`mobile_00_initial.png`、`mobile_step_03.png`、`mobile_step_08.png`）及 4 张高难关/选关补充截图（Lv 7 冰块、Lv 14 钥匙锁+滑轨+3层 Boss 横竖屏、Level Select 弹窗）：
- **美术还原度极高**：暗岩蓝炼金台、暖黄铜铆钉边框、发光流沙玻璃管（含 `100%` 满管标牌）、四色晶石符文、等轴测 2.5D 发光眼罩体素怪兽、激光束与晶石碎裂飘字高度还原已批准的 3 张概念图。
- **双端排版零裁切零重叠**：桌面 16:9 左盘面 + 中 4 槽竖轨 + 右体素怪兽与符文底座；手机 9:16 上怪兽 + 中横轨 + 下盘面 + 底三道具栏，所有文字/图标清晰可读，无滚动条。
- **关键截图路径（本地 `qa_report/`）**：
  - `games/001-alchemy-cannon-jam/qa_report/desktop_00_initial.png`
  - `games/001-alchemy-cannon-jam/qa_report/desktop_step_08.png`
  - `games/001-alchemy-cannon-jam/qa_report/mobile_00_initial.png`
  - `games/001-alchemy-cannon-jam/qa_report/mobile_step_08.png`

---

## 5. 已知局限与下轮可优化点

1. **工具链共享说明（供 HQ 参考）**：子 worktree 下 `qa/` 目录未安装 `node_modules/playwright`，试玩时通过主仓库 `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/run_playtest.mjs` 复用了共享 Playwright 1.49.1（未修改公共文件）。建议 HQ 后续在 `scripts/env.sh` 或模板中补充 `NODE_PATH` / 共享 Playwright 探测以方便各子工作区直接调用。
2. **下一轮可打磨项（如进入 CrazyGames Full Launch 精修）**：
   - 增加第 16–20 关的“双色分裂块（Dual-Color Split Block）”变体以进一步丰富高阶关卡体验；
   - 接入 CrazyGames SDK 激励视频钩子（对应底部道具补充与满槽复活）及关卡间自然插屏节流器（≥120s）。
