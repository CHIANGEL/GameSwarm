# Internal 4-Persona Live H5 Playtest & Certification Report (`001-alchemy-cannon-jam` · Juicy Critter Jam v6)

- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅（v6 Studio-Wide Upgrade: 50 Levels · 5 Chapters · Golden Sawtooth Flow Curve · 6-Color High-Density 3D Sculptures up to 606 Voxels · Shared Cross-Platform Save SDK · 16:9 Portal Cover）
- **Project**: `games/001-alchemy-cannon-jam` — **Juicy Critter Jam v6 (鲜果萌宠3D体素炮 · 50 关黄金心流正式版)**
- **Final Certified Build**: Commit `652f786`（audit baseline `ed0d593`，`dist/` = `731,374 B` / `714.2 KB`，`dist-crazygames/` = `731,451 B` / `714.3 KB`，双包 `check_bundle.py` 均为 `0 errors 0 warnings`，双包 `qa/test_persistence.mjs` 均 **`6/6 PASS`**，测试前后 SHA-256 逐字节一致）
- **Independent QA Methodology**: Strictly followed `docs/INTERNAL_PLAYTEST_PROTOCOL.md`, `ops/specs/studio_wide_difficulty_and_content_upgrade.md`, and `docs/SAVE_SYSTEM_GUIDE.md` — two consecutive independent non-developer **Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`)** blind certification officers served `dist/` read-only over local HTTP and executed real Playwright Chromium 1.49.1 (ANGLE SwiftShader WebGL 2) playthroughs across `1280×720` (mouse), `390×844` (CDP touch), `375×667`, and `412×915`. Round 1 caught 1 blocking P1 + 3 P2 polish items and rejected; after `v6-FIX-R1` (`652f786`), Round 2 verified **4/4 `FIXED & VERIFIED`**, **`P0 = 0 / P1 = 0 / P2 = 0`**, **28/28 cells ≥ 8.5/10**, **80 complete browser sessions with 0/0/0 console/page/request errors**, and **0 lingering processes/ports**!

---

## 1. 全版本认证闭环演进（v2 → v3 → v4 → v5 → v6）

| 版本与轮次 | 送审提交 | 独立审计报告 | 28 项均分 | 低于 8.5 项数 | 未结 P0 / P1 / P2 | 认证结论 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **v2 Round 3** | `748f8ae` | [playtest_round3_audit.md](playtest_round3_audit.md) | `8.71 / 10` | `0` | `0 / 0 / 1` | `PLAYTEST_CERTIFIED` |
| **v3 Round 2** | `7aa959e` | [playtest_v3_round2_audit.md](playtest_v3_round2_audit.md) | `8.72 / 10` | `0` | `0 / 0 / 2` | `PLAYTEST_CERTIFIED` |
| **v4 Round 1** | `a7c207c` | [playtest_v4_round1_audit.md](playtest_v4_round1_audit.md) | `8.80 / 10` | `0` | `0 / 0 / 5` | `PLAYTEST_CERTIFIED` |
| **v5 Round 2** | `ab2bf2c` | [playtest_v5_round2_audit.md](playtest_v5_round2_audit.md) | `8.77 / 10` | `0` | `0 / 0 / 0` | `PLAYTEST_CERTIFIED` |
| **v6 Round 1** | `d48bfb4` | [playtest_v6_round1_audit.md](playtest_v6_round1_audit.md) | `8.65 / 10` | `4` | `0 / 1 / 3` | `REJECTED_NEEDS_FIX` |
| **v6 Round 2** | `652f786` | [playtest_v6_round2_audit.md](playtest_v6_round2_audit.md) | **`8.75 / 10`** | **`0`** | **`0 / 0 / 0`** | **`PLAYTEST_CERTIFIED`** ✅ |

---

## 2. v6 终审四类人群 × 七大维度打分矩阵（v6 Round 1 → v6 Round 2）

> 放行红线：4 类人群 28 项全部 `≥ 8.5 / 10`、`P0 = 0`、`P1 = 0`。**实测最低单项 8.5，28/28 全部达标，P0/P1/P2 全部清零，均分跃升至 8.75 / 10！**

| 维度 | P1 · 海外零基础新客 (`1280×720`) | P2 · 手机单手通勤 (`390×844` Touch) | P3 · 音画老玩家 (50 关 / 5 Boss) | P4 · 边界与存档测试 (双包/云存档) |
| :--- | :---: | :---: | :---: | :---: |
| **视觉与平台契合** | 9.0 → **9.0** | 8.9 → **8.9** | 8.9 → **8.9** | 8.6 → **8.7** |
| **3 秒无文字上手** | 8.7 → **8.9** | 8.6 → **8.6** | 8.6 → **8.6** | 8.5 → **8.5** |
| **点击与拖动操作** | 8.5 → **8.7** | 8.8 → **8.9** | 8.6 → **8.7** | 8.6 → **8.8** |
| **解压爽感与动效** | 9.0 → **8.9** | 8.9 → **8.9** | 8.5 → **8.7** | 8.4 → **8.5** |
| **音效层次与耐听度** | 8.8 → **8.7** | 8.8 → **8.8** | 9.1 → **9.0** | 8.7 → **8.7** |
| **触觉震动节奏** | 8.6 → **8.6** | 8.8 → **8.9** | 8.6 → **8.7** | 8.6 → **8.6** |
| **上头度与留存欲望** | 7.9 → **8.7** | 8.3 → **8.7** | 8.8 → **8.7** | 8.0 → **8.6** |
| **R1 → R2 画像均分** | 8.64 → **8.79** | 8.73 → **8.81** | 8.73 → **8.76** | 8.49 → **8.63** |

---

## 3. v6 Round 1 全部 4 项缺陷整改复验闭环（4/4 `FIXED & VERIFIED`）

| 缺陷编号 | 整改方案 (`652f786`) 与 Round 2 实机复验证据 | 裁决 |
| :--- | :--- | :---: |
| **P1-01 · Lv 2 灯泡提示往返震荡** | `solver.ts` 升级为 1–3 步有界腾挪 BFS（≤512 盘面）+ 反向步过滤。双端 Lv 2 指定第 21 步盘面连点提示依次移 `3`、`q16`，打开红 `7` 左门并在第 36 步顺利通关；Lv 4/20 提示均有效可执行，12 次最慢 `6.8 ms`。 | **FIXED & VERIFIED** |
| **P2-01 · 桌面竖槽合槽 `+6` 贴近上方弹量 `8`** | 桌面竖排炮槽合槽飘字移至槽位右侧小幅漂移。Lv 16 `90°` 第四槽可可 `2→8` 实测 `150/350/450/550 ms` 与蓝鸭 `8` 水平净空 **`20 / 24 / 25 / 27 px`**，双端 `+2/+4` 仍合并为清晰单个 `+6`。 | **FIXED & VERIFIED** |
| **P2-02 · 失败微提示折成两行** | 精炼 `failTip` 文案并在 `canvasRenderer.ts` 严格单行居中自适应渲染。Lv 3/4/50 × 四屏 **`12/12` 严格单行居中清晰无裁切**，露色/埋色准确；`Retry` 最慢 `191.0 ms`、第二帧最慢 `269.7 ms`（`< 300 ms`）。 | **FIXED & VERIFIED** |
| **P2-03 · Lv 4 败局单次 `Undo` 自动再败** | `simulation.ts` 败局撤回自动回溯至最近可行动快照（仍只扣 1 次撤回并保留转盘状态）。Lv 4 单次撤回 `12→10`，D/M 离手静置 **`2,114 / 2,061.5 ms`** 均保持 `playing` 不再败，正常撤回仍单步 `11→10`。 | **FIXED & VERIFIED** |

---

## 4. v6 五大核心专项实机验证汇总（Sections A–E 全 PASS）

| 专项 | Round 2 实机量化证据（[playtest_v6_round2_audit.md](playtest_v6_round2_audit.md)） | 判定 |
| :--- | :--- | :---: |
| **A · 黄金心流锯齿波、双策略求解与 Boss 实打** | 50/50 确定可解 + `650/650` 四向与 `30/60/120 Hz` 回放全过；双策略 `20,000` 局 `stuck = 0`（Naive vs Smart：`100/100`、`47.31/96`、`23.35/88.15`、`16.43/85.90%`）；2 座 HARD + 5 座 Boss 全实打三星，Lv 50 606 体素机甲龙达成 `606` 连击；21 场胜局 `5,146` 命中、`18,410` 次 1:1 校验全真。 | **PASS** |
| **B · 高密多层 3D 雕塑、第 6 色可可熊与性能** | 50 主题 `84 → 606` 体素（含深可可描边层与剥洋葱藏色），`168` 张四向射界审片 `gl.getError() = 0`、零裁切、自转按钮最小净距 `21.73 px`；Lv 50 606 体素 SwiftShader 桌面 `21.07–21.91 FPS`、手机仿真稳定可玩且零上下文丢失。 | **PASS** |
| **C · 5 章节 50 关选关与四屏满幅零重叠** | `CH1–CH5` 共 50 关、分章 `Y/30★` 与总 `X/150★`、`HARD/BOSS/BONUS` 徽章均清晰可点；四屏 `128/128` 组布局 `overlapCount = 0`（`390×844` 棋盘宽 `86.54%` / 舞台高 `37.51%` / 棋盘高 `39.99%` / `NEXT` `29.54 px`）。 | **PASS** |
| **D · 双目标构建、共享存档 SDK、封面图与元数据** | `dist/`（`731,374 B`）与 `dist-crazygames/`（`731,451 B`）均 `< 900 KB`，双包 `check_bundle.py` `0 错 0 警`，双包 `qa/test_persistence.mjs` **各 `6/6 PASS`**；老档 `legacyMigrate`、重置与禁存储沙箱全过；根目录 `cover.jpg`（`1280×720`，`163.1 KB`，两包外）与 `GAME_META.json`（`levels: 50`）齐备。 | **PASS** |
| **E · v4/v5 红线零退化与会话稳定性** | BFS 路径滑行、v5 隐形补块防重 `18/18`、规则四卡冻结 `7/7`、180° 零背穿、四边出界 `0` 步全过；音效 gain 峰 `0.2232`、Boss 和弦可辨、高连触觉 `267/267` 完整四拍一重三轻、后台 100% 静音且 `0` 非零振动；80 个完整会话 `208` 响应 `0/0/0` 报错，61 端口全关、零残留进程、双构建 SHA-256 前后一致。 | **PASS** |

---

## 5. 关键证据索引

- **v6 独立审计原文**：[playtest_v6_round2_audit.md](playtest_v6_round2_audit.md) · [playtest_v6_round1_audit.md](playtest_v6_round1_audit.md)
- **双策略求解与官方试玩 JSON**：[solver_report.json](solver_report.json) · [playtest_summary.json](playtest_summary.json)
- **16:9 大厅封面与元数据**：[cover.jpg](../cover.jpg) · [GAME_META.json](../GAME_META.json)
- **原始临时截图与遥测归档**（存于 gitignored 本地目录，未把上百张过程 PNG 塞入 Git）：`games/001-alchemy-cannon-jam/test-results/v6_round2/`
