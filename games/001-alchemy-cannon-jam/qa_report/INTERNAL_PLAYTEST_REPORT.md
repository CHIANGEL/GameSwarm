# Internal 4-Persona Live H5 Playtest & Certification Report (`001-alchemy-cannon-jam` · Juicy Critter Jam v7.0)

- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅（v7.0 Studio-Wide v3.0 / Global Iron Rule #11: Ultra-Simple 1-Finger Core Loop · Dark Spotlight + 3.2 Hz Flashing Onboarding · 1-Cell-4-Shots `212→1,200` Subdivided Mini-Voxel 3D Sculptures · 21.16–21.87 Shots/Sec Rapid Barrages · 14-Voice Anti-Clipping Audio · 50 Levels Golden Flow · Shared Cross-Platform Save SDK · Synced 16:9 Cover）
- **Project**: `games/001-alchemy-cannon-jam` — **Juicy Critter Jam v7.0 (鲜果萌宠3D体素炮 · v3.0 全厂体验升级认证版)**
- **Final Certified Build**: Code commit `a2ca7f8` + Cover commit `818aefc` + Final Audit commit `53029fe`（`dist/` = `745,224 B` / `727.8 KB`，`dist-crazygames/` = `745,301 B` / `727.8 KB`，双包 `check_bundle.py` 均为 `0 errors 0 warnings`，双包 `qa/test_persistence.mjs` 均 **`6/6 PASS`**，测试前后 33/33 源码与构建文件 SHA-256 逐字节一致）
- **Independent QA Methodology**: Strictly followed `docs/INTERNAL_PLAYTEST_PROTOCOL.md`, `ops/specs/studio_wide_v3_juice_controls_onboarding.md`, `ops/specs/studio_wide_difficulty_and_content_upgrade.md`, and `docs/SAVE_SYSTEM_GUIDE.md` — two independent non-developer **Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`)** blind certification officers served `dist/` read-only over local HTTP and executed real Playwright Chromium 1.49.1 (ANGLE SwiftShader WebGL 2) playthroughs across `1280×720` (mouse), `390×844` (CDP touch), `375×667`, and `412×915`. Round 1 caught 1 blocking P1 (Desktop Lv 50 SwiftShader wall-clock fire rate) + 2 P2s (Lv 3 L-ring pill graze, v6 cover sync) and rejected; after `v7-FIX-R1` (`a2ca7f8`) and v7 cover sync (`818aefc`), Round 2 verified **3/3 `FIXED & VERIFIED`**, **`P0 = 0 / P1 = 0 / P2 = 0`**, **28/28 cells ≥ 8.5/10**, **8.87 / 10 all-time high**, **84 closed browser contexts with 0/0/0 console/page/request errors**, **72 closed ports**, and **0 leftover processes/temp PNGs**!

---

## 1. 全版本认证闭环演进（v2 → v3 → v4 → v5 → v6 → v7.0）

| 版本与轮次 | 送审提交 | 独立审计报告 | 28 项均分 | 低于 8.5 项数 | 未结 P0 / P1 / P2 | 认证结论 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **v2 Round 3** | `748f8ae` | [playtest_round3_audit.md](playtest_round3_audit.md) | `8.71 / 10` | `0` | `0 / 0 / 1` | `PLAYTEST_CERTIFIED` |
| **v3 Round 2** | `7aa959e` | [playtest_v3_round2_audit.md](playtest_v3_round2_audit.md) | `8.72 / 10` | `0` | `0 / 0 / 2` | `PLAYTEST_CERTIFIED` |
| **v4 Round 1** | `a7c207c` | [playtest_v4_round1_audit.md](playtest_v4_round1_audit.md) | `8.80 / 10` | `0` | `0 / 0 / 5` | `PLAYTEST_CERTIFIED` |
| **v5 Round 2** | `ab2bf2c` | [playtest_v5_round2_audit.md](playtest_v5_round2_audit.md) | `8.77 / 10` | `0` | `0 / 0 / 0` | `PLAYTEST_CERTIFIED` |
| **v6 Round 2** | `652f786` | [playtest_v6_round2_audit.md](playtest_v6_round2_audit.md) | `8.75 / 10` | `0` | `0 / 0 / 0` | `PLAYTEST_CERTIFIED` |
| **v7 Round 1** | `62b2023` | [playtest_v7_round1_audit.md](playtest_v7_round1_audit.md) | `8.80 / 10` | `2` | `0 / 1 / 2` | `REJECTED_NEEDS_FIX` |
| **v7.0 Round 2** | `a2ca7f8` / `818aefc` | [playtest_v7_round2_audit.md](playtest_v7_round2_audit.md) | **`8.87 / 10`** | **`0`** | **`0 / 0 / 0`** | **`PLAYTEST_CERTIFIED`** ✅ |

---

## 2. v7.0 终审四类人群 × 七大维度打分矩阵（v7 Round 1 → v7 Round 2）

> 放行红线：4 类人群 28 项全部 `≥ 8.5 / 10`、`P0 = 0`、`P1 = 0`。**实测最低单项 8.5，28/28 全部达标，P0/P1/P2 全部清零，均分刷新全厂新高至 8.87 / 10！**

| 维度 | P1 · 海外零基础新客 (`1280×720`) | P2 · 手机单手通勤 (`390×844` Touch) | P3 · 音画老玩家 (50 关 / 1,200 体素) | P4 · 边界与存档测试 (双包/云存档) |
| :--- | :---: | :---: | :---: | :---: |
| **视觉与平台契合** | 9.0 → **9.1** | 8.8 → **9.0** | 8.9 → **9.0** | 8.6 → **8.7** |
| **3 秒无文字上手** | 9.3 → **9.3** | 9.1 → **9.2** | 9.0 → **9.0** | 8.6 → **8.6** |
| **点击与拖动操作** | 8.8 → **8.8** | 8.9 → **8.9** | 8.6 → **8.6** | 8.7 → **8.7** |
| **解压爽感与动效** | 9.1 → **9.1** | 8.8 → **9.0** | 8.2 → **8.7** | 8.1 → **8.5** |
| **音效层次与耐听度** | 9.0 → **9.0** | 9.0 → **9.0** | 9.2 → **9.2** | 8.8 → **8.8** |
| **触觉震动节奏** | 8.6 → **8.6** | 8.9 → **8.9** | 8.8 → **8.8** | 8.7 → **8.7** |
| **上头度与留存欲望** | 8.9 → **8.9** | 8.8 → **8.8** | 8.6 → **8.8** | 8.6 → **8.7** |
| **R1 → R2 画像均分** | 8.96 → **8.97** | 8.90 → **8.97** | 8.76 → **8.87** | 8.59 → **8.67** |

---

## 3. v7 Round 1 全部 3 项缺陷整改复验闭环（3/3 `FIXED & VERIFIED`）

| 缺陷编号 | 整改方案 (`a2ca7f8` / `818aefc`) 与 Round 2 独立复验证据 | 裁决 |
| :--- | :--- | :---: |
| **P1-01 · 桌面 Lv 50 墙钟连射偏慢与长帧** | `voxelStage3d.ts` 压缩可见体素实例（Lv 50 首帧 `1,200 → 768`，剔除 432 埋藏体素）、12 三角糖果方块解析倒角着色器、软件 WebGL 快速路径与角度照明节流；`main.ts` 单帧 `dt` 上限放宽至 `150 ms`。独立隔离实测双端 12/12 轮墙钟射速 **`21.16–21.87` 发/秒**（远稳于 16–22 区间），桌面/手机 SwiftShader 旋转帧率提升至 **`18.39 / 24.91 FPS`**（`p95 = 66.8 / 50.1 ms`），`blocks.count = 768`，0 GL 错误与丢失。 | **FIXED & VERIFIED** |
| **P2-01 · Lv 3 可可 L 环压住邻块绿 `12` 弹标** | `primitives.ts` 与 `canvasRenderer.ts` 新增 `drawPolyominoPulseRing` 沿骨牌精确外轮廓裁剪描边与双色发光。双端 99 帧共 **`87,114` 像素**逐像素比对 **0 像素差异**，绿 `12` 全程清晰无遮挡。 | **FIXED & VERIFIED** |
| **P2-02 · 封面与 v7 4 联果粒棋盘同步** | 基于 Lv 50 实机 `7 → 1` 局面重制 `cover.jpg`（`1280×720` JPEG，`153,967 B`，SHA-256 `6402099e...`），左盘清晰展示 2×2 四联果粒的 **`12 / 16 / 24`**（底部 `q0` 六格可可 `24`），下方 **`NEXT 24/24/24 +42`**，四炮 **`24 / 48 / 36 / 16`** 零重叠齐射 1,200 体素机甲龙，未打入任一构建包。 | **FIXED & VERIFIED** |

---

## 4. v7.0 六大核心专项实机验证汇总（Suites A–F 全 PASS）

| 专项 | Round 2 实机量化证据（[playtest_v7_round2_audit.md](playtest_v7_round2_audit.md)） | 判定 |
| :--- | :--- | :---: |
| **A · 铁律 #11 单指闭环** | 鼠标与触屏均实拖 360°（`360.00004° / 359.99996°`）、实拖装炮、单点 BFS 滑行、自动瞄准连发与自动合槽补波，必需额外战斗按键 `0`；新档首击到首中 `365.7 / 465.7 ms`，`firstRewardSec` `1.415 / 1.192 s`。 | **PASS** |
| **B · 铁律 #11 聚光灯闪烁引导** | Lv 1 三步均启用暗幕聚光与动态手势，游戏时钟 `3.20 Hz`、墙钟恢复至 **`3.19–3.29 Hz`**（桌面已由 2.70 恢复至 `3.199 Hz`）；Lv 3/6/8/11 首见环与提示 `8/8` 准时显示并在首步立刻清除；`SKIP` 持久化与 `? → Replay Tutorial` 全过。 | **PASS** |
| **C · 铁律 #11 四联果粒、高密弹幕与多声部反馈** | 21 场胜局 `9,324` 命中、`10,165` 次 `block.ammo === cells * 4` 逐色守恒全真；Lv 50 12/12 墙钟实速 `21.16–21.87` 发/秒；2 秒并发窗达 13–14 路声部、56–68 射击/碎裂事件，AudioWorklet 总线峰值 `0.205–0.375`（远 `< 0.85` 零削波）；55 ms 闪白、360 碎块池、微抖屏 `<= 3.5 px`、`520/520` 完整四拍一重三轻、`super_merge` 与 `boss_win` 全过；失焦/隐藏/原生 CDP 冻结 100% 静音且 `0` 非零振动。 | **PASS** |
| **D · 50 关黄金心流与 20,000 局双策略求解** | 新档盲玩连过 Lv 1–5 均三星；Lv 4 故意满槽 `failTip` 四屏单行、Retry 最慢 `154.1 ms`、单次 `Undo` 稳定回退不连败；`50/50` 确定解、`650/650` 四向×多帧率回放、`20,000` 局双策略 `stuck = 0`（Naive/Smart 四段：`100/100`、`41.94/96.56`、`23.53/84.90`、`18.13/80.88%`，五组 HARD→BONUS 全过）。 | **PASS** |
| **E · 双目标构建、共享存档、四屏布局与封面** | `dist/`（`745,224 B`）与 `dist-crazygames/`（`745,301 B`）均 `< 900 KB`、`check_bundle.py` `0 错 0 警`、`test_persistence.mjs` **各 `6/6 PASS`**；老档迁移与禁存储回退通过；四屏 `148` 组 `overlapCount = 0`（`390×844` 盘宽 `86.54%` / 舞台高 `37.51%` / 盘高 `39.99%`）；封面 `153,967 B` 通过 `P2-02`。 | **PASS** |
| **F · 历史回归与零残留卫生** | 406 条 BFS 最短路、18/18 隐形补块防重、桌面竖槽 `+24` 无遮挡、180° 零背穿、`?` 规则卡零漂移冻结、四边越界零步、Lv 2 非震荡提示全过；84/84 浏览器上下文关闭、72/72 端口无监听、0 报错、0 临时图片与进程残留。 | **PASS** |

---

## 5. 关键证据索引

- **v7.0 独立审计原文**：[playtest_v7_round2_audit.md](playtest_v7_round2_audit.md) · [playtest_v7_round1_audit.md](playtest_v7_round1_audit.md)
- **双策略求解与官方试玩 JSON**：[solver_report.json](solver_report.json) · [playtest_summary.json](playtest_summary.json)
- **16:9 大厅封面与元数据**：[cover.jpg](../cover.jpg) · [GAME_META.json](../GAME_META.json)
