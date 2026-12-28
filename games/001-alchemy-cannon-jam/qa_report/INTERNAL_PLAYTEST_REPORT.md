# Internal 4-Persona Live H5 Playtest & Certification Report (`001-alchemy-cannon-jam` · Juicy Critter Jam v5)

- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅（v5 1:1 Cell-to-Ammo + Continuous Waves + 5-Color Rich 3D & Harder 6×6/7×7 Klotski）
- **Project**: `games/001-alchemy-cannon-jam` — **Juicy Critter Jam v5 (真 3D 鲜果萌宠旋转流沙炮 · 1:1 连续波次重铸版)**
- **Final Certified Build**: Commit `ab2bf2c`（audit baseline `fc2761e`，`dist/` = `704,488 B` / `688.0 KB`，JS gzip `199,383 B` / `194.7 KB`，`check_bundle.py` 0 errors 0 warnings，测试前后 SHA-256 逐字节一致）
- **Independent QA Methodology**: Strictly followed `docs/INTERNAL_PLAYTEST_PROTOCOL.md` & `ops/specs/upgrade_001_v5_1to1_waves_challenge.md` — two consecutive independent non-developer **Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`)** certification officers served `dist/` locally (read-only) and executed real Playwright Chromium 1.49.1 (ANGLE SwiftShader WebGL 2) playthroughs across `1280×720` (mouse), `390×844` (CDP touch), `375×667`, and `412×915`. Round 1 caught 1 blocking P1 + 4 P2 polish items and rejected; after `v5-FIX-R1` (`ab2bf2c`), Round 2 verified **5/5 `FIXED & VERIFIED`**, **`P0 = 0 / P1 = 0 / P2 = 0`**, **28/28 cells ≥ 8.5/10**, and **58 browser sessions with 0/0/0 console/page/request errors**!

---

## 1. 认证闭环演进（v2 → v3 → v4 → v5）

| 版本与轮次 | 送审提交 | 独立审计报告 | 28 项均分 | 低于 8.5 项数 | 未结 P0 / P1 / P2 | 认证结论 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **v2 Round 3** | `748f8ae` | [playtest_round3_audit.md](playtest_round3_audit.md) | `8.71 / 10` | `0` | `0 / 0 / 1` | `PLAYTEST_CERTIFIED` |
| **v3 Round 2** | `7aa959e` | [playtest_v3_round2_audit.md](playtest_v3_round2_audit.md) | `8.72 / 10` | `0` | `0 / 0 / 2` | `PLAYTEST_CERTIFIED` |
| **v4 Round 1** | `a7c207c` | [playtest_v4_round1_audit.md](playtest_v4_round1_audit.md) | `8.80 / 10` | `0` | `0 / 0 / 5` | `PLAYTEST_CERTIFIED` |
| **v5 Round 1** | `453ab87` | [playtest_v5_round1_audit.md](playtest_v5_round1_audit.md) | `8.53 / 10` | `8` | `0 / 1 / 4` | `REJECTED_NEEDS_FIX` |
| **v5 Round 2** | `ab2bf2c` | [playtest_v5_round2_audit.md](playtest_v5_round2_audit.md) | **`8.77 / 10`** | **`0`** | **`0 / 0 / 0`** | **`PLAYTEST_CERTIFIED`** ✅ |

---

## 2. v5 终审四类人群 × 七大维度打分矩阵（v5 Round 1 → v5 Round 2）

> 放行红线：4 类人群 28 项全部 `≥ 8.5 / 10`、`P0 = 0`、`P1 = 0`。**实测最低单项 8.5，28/28 全部达标，P0/P1/P2 全部清零，均分跃升至 8.77 / 10！**

| 维度 | P1 · 海外零耐心新客 (`1280×720`) | P2 · 手机单手通勤 (`390×844` Touch) | P3 · 音画爽感老饕 (20 关全通) | P4 · 刁钻 QA 破坏者 (极限并发/边界) |
| :--- | :---: | :---: | :---: | :---: |
| **视觉与平台契合** | 9.0 → **9.0** | 8.8 → **8.8** | 8.7 → **8.8** | 8.6 → **8.7** |
| **3 秒无文字上手** | 8.6 → **8.9** | 8.6 → **8.7** | 8.6 → **8.6** | 8.5 → **8.5** |
| **点击与拖动操作** | 8.6 → **8.8** | 7.8 → **8.9** | 8.5 → **8.7** | 7.3 → **8.8** |
| **解压爽感与动效** | 9.0 → **9.0** | 8.7 → **8.9** | 8.4 → **8.9** | 8.4 → **8.7** |
| **音效层次与耐听度** | 8.8 → **8.8** | 8.8 → **8.8** | 9.0 → **9.0** | 8.7 → **8.7** |
| **触觉震动节奏** | 8.5 → **8.6** | 8.2 → **8.9** | 8.3 → **8.8** | 8.4 → **8.7** |
| **上头度与留存欲望** | 8.5 → **8.5** | 8.5 → **8.6** | 8.8 → **8.8** | 8.1 → **8.6** |
| **R1 → R2 画像均分** | 8.71 → **8.80** | 8.49 → **8.80** | 8.61 → **8.80** | 8.29 → **8.67** |

---

## 3. Round 1 全部 5 项缺陷整改复验闭环（5/5 `FIXED & VERIFIED`）

| 缺陷编号 | 整改方案 (`ab2bf2c`) 与 Round 2 实机复验证据 | 裁决 |
| :--- | :--- | :---: |
| **P1-01 · 隐形等待补块同点双击误装** | `CanvasRenderer.isBlockInteractable()` + `main.ts` / `debugBridge.ts` 严格屏蔽 `waiting` / `progress <= 0` 不可见补块，按下无可见块松手绝不补选。双端 Lv 6 三档（`72 / 140 / 180 ms`）及跨首帧共 `10/10` 保持 `1` 步 `116/120`，待红块可见后再点 `10/10` 进第 `2` 步 `112/120`；Lv 4/11 另 `8/8` 零误触，可见异点连按 `30` 对 `60/60` 即时生效。 | **FIXED & VERIFIED** |
| **P2-01 · 高连触觉重震偏密（`60.34%`）** | `haptics.ts` 改为跨 `charge` / `merge` / `spawn` 保持连击计数，仅在终局/低连/静默超 1.2s 时复位。390 单指 Lv 1–6 高连重震降至 **常速 `59/231 (25.54%)`、加速 `53/202 (26.24%)`**，**`105/105` 完整四拍严格一重三轻**，切后台/禁用非零调用 `0`。 | **FIXED & VERIFIED** |
| **P2-02 · 同槽短窗合槽 `+2/+4` 飘字叠印** | `particles.ts` 短窗同槽合槽飘字自动累加并刷新弹跳。双端 `90 / 145 / 190 ms` 三档 `6/6` 截图均只显示单条清晰蓝色 **`+6`**。 | **FIXED & VERIFIED** |
| **P2-03 · 自转按钮轻遮宽体素轮廓** | `canvasRenderer.ts` 贴角微调 + `voxelStage3d.ts` 宽体素相机留白。四屏 Lv 9 壶嘴 / Lv 17 恐龙鼻尖共 `48` 张审图零覆盖，最短净距 **`21.26 px`**，四屏布局 `overlapCount = 0`。 | **FIXED & VERIFIED** |
| **P2-04 · Lv 1 首步引导漏讲同色叠加** | 首步更新为 **`1 CELL = 1 SHOT · SAME COLOR STACKS!`**，双端清晰无裁切，三步引导 + `Skip` + `Replay Tutorial` 全通过。 | **FIXED & VERIFIED** |

---

## 4. v5 四大核心专项实机验证汇总（Sections A–D 全 PASS）

| 专项 | Round 2 实机量化证据（[playtest_v5_round2_audit.md](playtest_v5_round2_audit.md)） | 判定 |
| :--- | :--- | :---: |
| **A · 严格 1:1 格弹守恒、同色合槽与堵槽恢复** | 20 关全通实打 `20/20` 三星、`846` 次出门、`62` 次合槽、**`3,058` 格 = `3,058` 弹 = `3,058` 同色 3D 体素**（`57,852` 块次逐块满足 `ammo === cells.length`，`16,735` 次采样 `exact1to1Verified = true`）；满 4 槽紫 `5→8` 正常合槽、第 5 色 `WAIT SLOT!` 11/11 零步；Lv 16 真败局 6 次 `Retry` 最慢 `270.7 ms`（<500 ms）。 | **PASS** |
| **B · 连续补给波次、`NEXT` 预告与精准 `Undo`** | 全 20 关 `644/644` 补块全部顺滑落位（`220 ms` 弹入，无重叠无乱序）；四屏 `24` 帧 `72` 预告位与队首严格匹配；双端 `20/20` 次滑行中/等待中/落位中/落位后 `Undo` 精确退回 `spawnQueue` 并保留自转开关、视角与倒计时。 | **PASS** |
| **C · 20 主题多彩 3D 雕塑 & `6×6 → 7×7` 咬合华容道** | 20 主题 `72 → 232` 体素（Lv 1 即 3 色纸杯蛋糕、Lv 3 起 4 色、Lv 11 起 5 色葡萄紫小狐狸 + 右侧双门），`110/110` 帧 WebGL `gl.getError() = 0`；开盘占用 `69.39%–81.63%`，外块清障顺序真实影响内块出门。 | **PASS** |
| **D · v4 亮点与平台合规零退化** | `846/846` 条最短合法 BFS 路径（`112` 条多拐弯，最多 `7` 弯，`150–290 ms` + `85 ms`）；`390×844` 棋盘宽 **`86.54%`** / 舞台高 **`37.51%`** / 棋盘高 **`39.99%`** / `NEXT` 高 `29.54 px`，四屏 `overlapCount = 0`；`14/14` 次 `?` 弹窗中途冻结 ~1.7 s 零漂移；Lv 5/8/11 首见提示 `~3.0 s` 淡出；`180°` 零背穿；`1,596` 炮声三音色错段 `0`、峰值 gain `0.2232`；后台/失焦 `100%` 静音且 `0` 非零振动；Lv 18/20 SwiftShader 桌面 `27.80/25.09 FPS`、手机仿真 `41.86/38.50 FPS`；58 浏览器会话 `0/0/0` 错误；`dist/` 前后 SHA-256 逐字节一致。 | **PASS** |

---

## 5. 关键证据索引

- **v5 独立审计原文**：[playtest_v5_round2_audit.md](playtest_v5_round2_audit.md) · [playtest_v5_round1_audit.md](playtest_v5_round1_audit.md)
- **求解器与官方双端试玩 JSON**：[solver_report.json](solver_report.json) · [playtest_summary.json](playtest_summary.json)
- **原始临时截图与遥测归档**（存于 gitignored 本地目录，未把上百张过程 PNG 塞入 Git）：`games/001-alchemy-cannon-jam/test-results/v5_round2/`
