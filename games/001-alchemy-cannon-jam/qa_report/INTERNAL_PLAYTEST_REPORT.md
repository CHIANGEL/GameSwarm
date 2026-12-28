# Internal 4-Persona Live H5 Playtest & Certification Report (`001-alchemy-cannon-jam` · Juicy Critter Jam v4)

- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅（v4 Path Slide + Full-Width Mobile + Interactive Onboarding & Rules Modal）
- **Project**: `games/001-alchemy-cannon-jam` — **Juicy Critter Jam v4 (真 3D 鲜果萌宠旋转流沙炮)**
- **Final Certified Build**: Commit `a7c207c`（audit baseline `9e04d55`，`dist/` = `676,445 B` / `660.6 KB`，JS gzip `189,286 B` / `184.9 KB`，`check_bundle.py` 0 errors 0 warnings，测试前后 SHA-256 逐字节一致）
- **Independent QA Methodology**: Strictly followed `docs/INTERNAL_PLAYTEST_PROTOCOL.md` & `ops/specs/upgrade_001_v4_polish_onboarding.md` — independent non-developer **Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`)** certification officer served `dist/` locally (read-only) and executed real Playwright Chromium 1.49.1 (ANGLE SwiftShader WebGL 2) playthroughs across `1280×720` (mouse), `390×844` (CDP touch), `375×667`, and `412×915`, auditing all 5 mandatory v4 test suites (A–E), 20-level live playthrough (`205` moves, `200` tap-to-slide exits), and 44 complete auditable browser sessions (`0` console/page/request errors).

---

## 1. 认证闭环演进（v2 → v3 → v4）

| 版本与轮次 | 送审提交 | 独立审计报告 | 28 项均分 | 低于 8.5 项数 | 未结 P0 / P1 / P2 | 认证结论 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **v2 Round 3** | `748f8ae` | [playtest_round3_audit.md](playtest_round3_audit.md) | `8.71 / 10` | `0` | `0 / 0 / 1` | `PLAYTEST_CERTIFIED` |
| **v3 Round 1** | `92a28dc` | [playtest_v3_round1_audit.md](playtest_v3_round1_audit.md) | `8.65 / 10` | `2` | `0 / 1 / 3` | `REJECTED_NEEDS_FIX` |
| **v3 Round 2** | `7aa959e` | [playtest_v3_round2_audit.md](playtest_v3_round2_audit.md) | `8.72 / 10` | `0` | `0 / 0 / 2` | `PLAYTEST_CERTIFIED` |
| **v4 Round 1** | `a7c207c` | [playtest_v4_round1_audit.md](playtest_v4_round1_audit.md) | **`8.80 / 10`** | **`0`** | **`0 / 0 / 5`** | **`PLAYTEST_CERTIFIED`** ✅ |

---

## 2. v4 终审四类人群 × 七大维度打分矩阵（v3 Round 2 → v4 Round 1）

> 放行红线：4 类人群 28 项全部 `≥ 8.5 / 10`、`P0 = 0`、`P1 = 0`。**实测最低单项 8.5，28/28 全部达标，均分提升至 8.80 / 10！**

| 维度 | P1 · 海外零耐心新客 (`1280×720`) | P2 · 手机单手通勤 (`390×844` Touch) | P3 · 音画爽感老饕 (20 关全通) | P4 · 刁钻 QA 破坏者 (极限并发/边界) |
| :--- | :---: | :---: | :---: | :---: |
| **视觉与平台契合** | 9.0 → **9.0** | 8.7 → **9.0** | 8.6 → **8.7** | 8.6 → **8.7** |
| **3 秒无文字上手** | 9.1 → **9.3** | 8.7 → **8.8** | 8.6 → **8.5** | 8.6 → **8.5** |
| **点击与拖动操作** | 8.9 → **9.0** | 8.7 → **9.0** | 8.6 → **8.9** | 8.5 → **8.6** |
| **解压爽感与动效** | 9.0 → **9.1** | 8.8 → **8.9** | 9.0 → **9.1** | 8.5 → **8.6** |
| **音效层次与耐听度** | 8.8 → **8.8** | 8.7 → **8.8** | 9.0 → **9.0** | 8.7 → **8.7** |
| **触觉震动节奏** | 8.7 → **8.7** | 8.8 → **8.8** | 8.7 → **8.7** | 8.6 → **8.6** |
| **上头度与留存欲望** | 8.6 → **8.7** | 8.6 → **8.7** | 8.6 → **8.7** | 8.5 → **8.5** |
| **v3 → v4 画像均分** | 8.87 → **8.94** | 8.71 → **8.86** | 8.73 → **8.80** | 8.57 → **8.60** |

---

## 3. v4 五大专项实机验证结论（Sections A–E）

| 核验模块 | 实机验证结论（`playtest_v4_round1_audit.md`） | 判定 |
| :--- | :--- | :---: |
| **A · BFS 路径滑行、连点与滑行中 Undo** | 20 关全通实打 `205` 步、**`200/200` 次 Tap-to-Slide 均为精确最短合法正交路径**（`33` 次多拐弯），滑行 **`150–290 ms` + 吸入 `85 ms`**（`4–11` 帧），发光虚线轨迹清晰；`6` 组滑行中极速连点（`36.7–94.0 ms` 间隔）+ `24` 对极快输入（`5.5–59.9 ms`）零锁死零吞操作；双端滑行中/结束后 `Undo` 零鬼块、零残留线，手拖入门平滑 `0 + 85 ms`。 | **PASS** |
| **B · 四屏满幅对称构图量化** | `390×844` 棋盘占宽 **`88.21%`（≥85%）**、3D 舞台占高 **`38.39%`（≥37%）**、棋盘占高 **`40.76%`（≥37%）**，左右对称边距 `22.99 px`，6×6 净格宽 `52.12 px`；`390×844` / `375×667` / `412×915` / `1280×720` 四屏 `16/16` 次 `overlapCount === 0`；HUD `?` 热区 `44 px`，三工具热区 `45.36–75.08 px`；外露颜色胶囊停靠转盘边角无遮挡。 | **PASS** |
| **C · Lv 1 三步聚光新手引导 + 首见轻提示** | 桌面与手机空档盲玩均顺畅完成 Step 1（装填）→ Step 2（`±52°` 正面齐射）→ Step 3（拖转 3D 雕塑）并持久化存档，冷页首奖 `1.14–1.21 s`；`Skip` 秒跳不阻断老手；Lv 5 / Lv 8 / Lv 11 首见单行微提示均不遮挡棋盘且首步即清。 | **PASS** |
| **D · HUD 常驻 `?` 图解规则书弹窗** | 双端点击 `?` 弹出 4 张纯程序化绘制图文卡（`TAP OR DRAG` / `FRONT BLAST` / `SPIN 360°` / `SPECIALS`），含 `375×667` 均零裁切零重叠；**炮击 + 自转 + 滑行中途打开弹窗静置 `1,695–1,771 ms`，损失体素/角度/计时/炮声增量全为 `0`**；`Got It!` / 点遮罩 / `Escape` 均无缝续玩；Lv 5 点击 `Replay Tutorial` 准确跳回 Lv 1 Step 1 并走通。 | **PASS** |
| **E · v3 3D 特性与海外平台合规全量回归** | 全 20 关实通 `60/60★`（另空档直通 Lv 20 准确显示 `1/20`）；背面 `395` 帧 Undo 零漂移、`374` 击零背穿；`1,514` 炮声三音色零错段、事件 gain 峰值 `0.2232 ≤ 0.85`；手机高连击触觉 `33/33` 完整四拍一重三轻；切后台/失焦 **`69/69` 静音且 `0` 非零振动**；满槽重开最慢 `96.3 ms`；Lv 18/20 SwiftShader 桌面 `23.84/23.45 FPS`、手机仿真 `38.50/38.30 FPS`；44 个可核浏览器会话 `0` console/page/request 错误；`10,000` 局求解器 `stuck = 0`。 | **PASS** |

> 保留 5 项非阻断轻微 P2 润色项（不阻塞发版，供后续版本微调）：`P2-01`（终章招财猫正侧面爪脸连片）、`P2-04`（自转恢复后撤回偶带旧休眠计时）、`P2-05`（Lv5 冰提示 `NEARBY` 措辞可更贴近全局融冰）、`P2-06`（Lv11 滑轨提示 `1-WAY` 可改为 `SLIDE ALONG ARROWS`）、`P2-07`（首见提示无人操作自动淡出约 `3.8s`，可收紧至 `3.0s`）。

---

## 4. 关键证据索引

- **独立审计原文**：[playtest_v4_round1_audit.md](playtest_v4_round1_audit.md)（历史归档：[playtest_v3_round2_audit.md](playtest_v3_round2_audit.md) · [playtest_round3_audit.md](playtest_round3_audit.md)）
- **求解器与官方双端试玩 JSON**：[solver_report.json](solver_report.json) · [playtest_summary.json](playtest_summary.json)
- **原始临时截图与遥测归档**（存于 gitignored 本地目录，未把上百张过程 PNG 塞入 Git）：`games/001-alchemy-cannon-jam/test-results/v4_round1/`
