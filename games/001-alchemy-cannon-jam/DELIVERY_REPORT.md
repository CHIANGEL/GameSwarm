# Delivery Report (v4 · Certified): `001-alchemy-cannon-jam` — Juicy Critter Jam (真 3D 鲜果萌宠旋转流沙炮)

- **Branch**: `game/001-alchemy-cannon-jam`
- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅（v4 Round 1 独立四人群 Playwright WebGL 认证 **8.80 / 10**，28/28 单项全 ≥ 8.5，**P0 = 0、P1 = 0**）
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **Execution & Independent QA Squad**: 全部采用 **Codex (`gpt-6.3-astra`, `--surface chat`)**：v4 研发组（Worker v4-Core `2491622`、Worker v4-UI `a7c207c`）+ 独立 v4 四人群 WebGL 认证官（Round 1 `9ee7bb1`）
- **Date**: 2026-12-28

---

## 1. v4 四项核心体验精修升级（严格落实老板实机反馈）

在保留 v3 认证版 **Three.js 真 3D 可旋转高密体素雕塑（8 主题 · 96 → 520 块递进 · ±52° 正面外露锁定开火 · 360° 惯性手转）** 与阳光鲜果萌宠画风的基础上，全面落地 4 项核心打磨：

1. **智能单点（Tap-to-Slide）真实 BFS 网格路径滑行动画（彻底告别“瞬移闪现”）**：
   - `src/core/` 新增精确最短合法正交 BFS 寻路（完整遵守 `1×1` / `1×2` / `L` / `T` / `2×2` 占位、障碍、冰封、锁门与单轴滑轨约束），输出真实 `path` 路径点与 `exitVector`。
   - 速度曲线精准落在 **`48 ms / 格`、钳制 `150–290 ms`** + **`85 ms` 丝滑吸入同色果汁管**，滑行过程附带柔和发光路径虚线拖尾与方向挤压拉伸；支持**高速连点并发滑行零锁死**、**滑行中干净撤回（Undo）无鬼块**，手拖入门无缝衔接 `0 + 85 ms`。
   - `window.__GAME_DEBUG__.getSlideAnimTelemetry()` 完整暴露路径点数、目标耗时、帧采样与并发列表。
2. **移动端竖屏（`390×844`）底部华容道棋盘满幅对称扩容**：
   - 保住上方 3D 雕塑靶区气势（`323.98 px`，占视口高 **`38.39% ≥ 37%`**），将外露剩余颜色胶囊优雅叠放至 3D 舞台底部两角，彻底消除中段空白。
   - 底部华容道木框棋盘扩宽至 **`344.02 px`（占视口宽 `88.21% ≥ 85%`、占高 `40.76% ≥ 37%`）**，左右对称边距 `22.99 px`，6×6 净格宽达 `52.12 px`，上下黄金对称且单手拇指爽感倍增。
   - 经 `getLayoutMetrics()` 实测，`390×844` / `375×667` / `412×915` / `1280×720` 四屏 `16/16` 次 `overlapCount === 0`。
3. **Lv 1 三步交互式聚光灯新手引导 + 首见机关轻提示**：
   - 纯陌生新客空档进局自动呈现 **Step 1（Match & Tap/Drag，涟漪+路径箭头+`Skip`）→ Step 2（Front-Face Firing，高亮炮台+`±52°` 金弧）→ Step 3（Spin 3D Toy，双向弧形手势）**，走完自动持久化存档，老手可随时自由操作或秒跳 `Skip`。
   - Lv 5（冰封）、Lv 8（钥匙预告）、Lv 11（钥匙锁门+滑轨）首见展示不挡棋盘的单行微胶囊，首步立即消退。
4. **HUD 顶栏常驻 `?` 按钮 → 4 张纯程序化图解 `HOW TO PLAY` 规则弹窗**：
   - 顶栏常驻 `44 px` 木纹圆钮 `?`，打开后**严格冻结 3D 转盘、炮火、计时器与进行中的路径滑行**（实测保持 ~1.7s 零体素/角度/计时/炮声漂移）。
   - 4 张纯矢量绘本图解卡（`TAP OR DRAG` / `FRONT BLAST` / `SPIN 360°` / `SPECIALS`）在桌面 2×2 与手机单列（含 `375×667`）均零裁切零重叠；支持 `Got It!` / 点遮罩 / `Escape` 续玩，以及一键 **`Replay Tutorial`** 跳回 Lv 1 Step 1 重播；暴露 `openRulesModal()` / `closeRulesModal()` / `getTutorialState()`。

---

## 2. 20 关 + 500x 无头求解器（零退化验证）

报告：[qa_report/solver_report.json](qa_report/solver_report.json)
- **精确证明 + 即时 & 4 朝向实时回放**：**20 / 20 PASS（100% 有解）**，80/80 逐关逐色弹药严格守恒，30/60/120 Hz 一致，`solver_report.json` 与 v3 认证基线逐字节一致。
- **500x 蒙特卡洛（10,000 局，`seed=42`，`stuck=0`）**：
  - **Lv 1–3**：**100.0%**（目标 95%–100%）✅
  - **Lv 4–10**：**70.5%**（目标 65%–80%）✅
  - **Lv 11–15**：**46.1%**（目标 35%–55%）✅
  - **Lv 16–20**：**33.2%**（目标 25%–40%）✅

---

## 3. 构建体积、静态预检与双端试玩

- **打包体积**（纯离线零外部 CDN）：`dist/` 仅 2 文件，总计 **676,445 B（660.6 KB，JS gzip 184.9 KB）** —— 远低于 `< 1.0 MB` 目标与 `< 10 MB` 平台硬上限。
  - `dist/index.html`: `1.30 kB`
  - `dist/assets/index-O0xwCcTE.js`: `675.14 kB` (gzip `189.29 kB`)
- **静态预检**：`python3 ../../qa/check_bundle.py .` → **`RESULT: PASSED (0 errors, 0 warning(s))`**。
- **官方双视口试玩**（[qa_report/playtest_summary.json](qa_report/playtest_summary.json)）：Desktop (`1280×720`) 与 Mobile (`390×844`) 均 PASS，`consoleErrors = 0`、`pageErrors = 0`、`failedRequests = 0`。

---

## 4. 四人群独立真机 WebGL 内测认证结论 (`PLAYTEST_CERTIFIED`)

完整认证总报告：[qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · v4 审计原文：[qa_report/playtest_v4_round1_audit.md](qa_report/playtest_v4_round1_audit.md)

- **认证成绩**：**v4 Round 1 一次通过 `PLAYTEST_CERTIFIED`！** 28 项均分由 v3 `8.72` 跃升至 **`8.80 / 10`**，28/28 单项全 ≥ 8.5（最低 8.5），**`P0 = 0`、`P1 = 0`**（仅 5 项非阻断 P2 润色项）。
- **四画像均分（v3 → v4）**：
  - **P1 海外零耐心新客**：`8.87` → **`8.94`**（3 秒上手 **`9.3`**）
  - **P2 手机单手通勤**：`8.71` → **`8.86`**（视觉与点击操作双 **`9.0`**）
  - **P3 音画爽感老饕**：`8.73` → **`8.80`**（解压动效 **`9.1`**、音效 **`9.0`**）
  - **P4 刁钻 QA 破坏者**：`8.57` → **`8.60`**
- **核心量化铁证**：20 关实打 205 步 / 200 次点按全最短合法路径（33 次多拐弯，150–290 ms + 85 ms，6 组高速连点与双端滑行中 Undo 零故障）；`390×844` 棋盘宽 `88.21%` / 舞台高 `38.39%` / 棋盘高 `40.76%`、四屏 16 次零重叠；`?` 弹窗中途冻结 ~1.7s 零漂移；395 帧背面撤回零漂移、374 击零背穿；69/69 切后台静音且 0 非零振动；重开最慢 `96.3 ms`；44 个可核浏览器会话 0 报错。
