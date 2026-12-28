# Delivery Report (v5 · Certified): `001-alchemy-cannon-jam` — Juicy Critter Jam (1:1 格弹 × 连续波次 × 5 色多彩 3D 雕塑 × 6×6/7×7 华容道)

- **Branch**: `game/001-alchemy-cannon-jam`
- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅（v5 Round 2 独立四人群 Playwright WebGL 认证 **8.77 / 10**，28/28 单项全 ≥ 8.5，**P0 = 0、P1 = 0、P2 = 0**）
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **Execution & Independent QA Squad**: 全部采用 **Codex (`gpt-6.3-astra`, `--surface chat`)**：v5 研发组（Worker `v5-Core` `270c7c6`、Worker `v5-Visuals-Audio` `7f9ec3d`、Worker `v5-UI-Integration` `453ab87`、Worker `v5-FIX-R1` `ab2bf2c`）+ 2 任独立 v5 四人群 WebGL 认证官（Round 1 `fbf107c`、Round 2 `d1254fe`）
- **Date**: 2026-12-28

---

## 1. v5 核心玩法重铸亮点（严格落实老板深度试玩指令）

1. **彻底取消抽象大数字 → 严格 `1 格 = 1 发子弹 = 1 个 3D 体素`（100% 所见即所得）+ 同色合槽蓄能**：
   - 全 20 关每块果冻（含开盘与队列）严格满足 **`block.ammo === block.cells.length`**，彻底移除方块上不直观的大数字，每格呈现饱满鲜果图标，一眼看懂格数即弹量！
   - 逐色严格守恒：`initialBlocks(c) + spawnQueue(c) === sculptureVoxels(c)`（20 关总计 `3,058` 格 = `3,058` 弹 = `3,058` 个 3D 体素）。
   - **同色合槽叠加弹药**：滑出同色方块优先合并进已有同色萌宠炮台并叠加弹药（即使 4 槽已满仍允许合入同色，触发 `+k` 累加飘字、弹性脉冲与合槽音效/震动），第 5 色满槽则优雅提示 `WAIT SLOT!` 或触发真实策略堵槽。
2. **方块源源不断动态补给系统（`spawnQueue` + `NEXT` 预告条 + 精准 `Undo` 退队）**：
   - 每关配置 **3 → 7 轮连续补给波次**（单局共 `22 → 62` 个多联骨牌源源不断流经棋盘，20 关累计 `644` 次动态补块）；释放空位即以 **`220 ms easeOutBack`** 金光弹入，内置防死锁智能补位保护与隐形等待块防误触保护。
   - 紧贴布局嵌入超紧凑 **`NEXT` 下 3 块多联缩略预告条 + `+N` 余数**；`Undo` 100% 精准将本步补入块退回 `spawnQueue` 队首并保持 3D 自转状态与倒计时零漂移。
3. **第 5 色葡萄紫小狐狸 + 20 关 20 主题 3→5 色精致 3D 雕塑 + `6×6 → 7×7` 进阶咬合华容道**：
   - 新增第 5 色 **🍇葡萄紫小狐狸（Grape Fox `#9B5DE5`）** 炮台、葡萄果串图标、紫果汁粒子与右侧双门布局。
   - 全线升级 **20 个独立 3D 体素雕塑主题**（`72 → 232` 体素递进：Lv 1 起即 3 色 `cupcake` 纸杯蛋糕、Lv 2 金冠 `corgi`、Lv 3 起 4 色 `sundae`、Lv 11 起 5 色 `owl` / `boba` / `fox` / `dino` / `rocket` / `castle` / `luckycat`），兼顾紧凑实心观感与 4 角度高辨识度。
   - 棋盘升级为 **`6×6`（Lv 1–8）→ `7×7`（Lv 9–20）** 高密度紧咬合多联骨牌（`L/J/T/S/Z/2×2/2×3/P5/U5`，初始占满率 **`69.39%–81.63%`**），外层方块真实阻挡内层去路，策略感显著提升！
4. **v4 全部高标准零退化 + 铁律 #9 同步升级**：
   - 完整保留 **BFS 最短正交网格路径滑行动画**（`150–290 ms` + `85 ms` 吸入 + 发光虚线 + 连点不锁死）。
   - `390×844` 实测棋盘占宽 **`86.54% ≥ 85%`**、3D 舞台占高 **`37.51% ≥ 37%`**、棋盘占高 **`39.99% ≥ 37%`**、`NEXT` 条高 `29.54 px`，`390×844 / 375×667 / 412×915 / 1280×720` 四屏 **`overlapCount === 0`**。
   - 升级 **Lv 1 三步聚光新手引导**（明确呈现 `1 CELL = 1 SHOT · SAME COLOR STACKS!`、连续波次与正面 `±52°`、360° 旋转）、Lv 5/8/11 首见 `3.0 s` 轻提示，以及 **HUD `?` 四卡图解规则书**（`1 CELL = 1 SHOT` / `FRONT BLAST` / `CONTINUOUS WAVES` / `SPIN 360° & SPECIALS`，打开精准冻结零漂移，支持 `REPLAY TUTORIAL`）。

---

## 2. 20 关 + 500x 无头求解器（10,000 局验证）

报告：[qa_report/solver_report.json](qa_report/solver_report.json)
- **确定性通关解 + 即时 & 4 朝向实时回放**：**20 / 20 PASS（100% 有解）**，逐关逐色 1:1 严格守恒，30/60/120 Hz 一致，最慢提示耗时 `0.57 ms`。
- **500x 蒙特卡洛（20 × 500 = 10,000 局，`seed=42`，`stuck=0`）**：
  - 按模拟玩家输入预算 `min(95, 15 + 1.25 × pieces)` 秒：
    - **Lv 1–3**：**95.5%**（目标 `85%–100%`）✅
    - **Lv 4–10**：**66.0%**（目标 `55%–75%`）✅（注：因 4 槽+同色合槽且最多 4 色，不限时自然通率为 100%，Lv 11–20 五色入四槽自然通率 `47.4% / 34.8%`）
    - **Lv 11–15**：**43.2%**（目标 `35%–52%`）✅
    - **Lv 16–20**：**28.5%**（目标 `22%–38%`）✅

---

## 3. 构建体积、静态预检与双端试玩

- **打包体积**（纯离线零外部 CDN）：`dist/` 仅 2 文件，总计 **704,488 B（688.0 KB，JS gzip 194.7 KB）** —— 远低于 `< 800 KB` 目标与 `< 10 MB` 平台硬上限。
  - `dist/index.html`: `1.30 kB`
  - `dist/assets/index-LPMib4aE.js`: `703.19 kB` (gzip `199.38 kB`)
- **静态预检**：`python3 ../../qa/check_bundle.py .` → **`RESULT: PASSED (0 errors, 0 warning(s))`**。
- **官方双视口试玩**（[qa_report/playtest_summary.json](qa_report/playtest_summary.json)）：Desktop (`1280×720`) 与 Mobile (`390×844`) 均 PASS，`consoleErrors = 0`、`pageErrors = 0`、`failedRequests = 0`。

---

## 4. 四人群独立真机 WebGL 内测认证结论 (`PLAYTEST_CERTIFIED`)

完整认证总报告：[qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md) · v5 终审原文：[qa_report/playtest_v5_round2_audit.md](qa_report/playtest_v5_round2_audit.md)

- **闭环成绩**：v5 Round 1 检出 1 个 P1（隐形等待补块同点误触）+ 4 个 P2 打回（`8.53/10`） → `v5-FIX-R1` (`ab2bf2c`) 全数修清 → **v5 Round 2 (`d1254fe`) 全部 5/5 `FIXED & VERIFIED`，达成 `PLAYTEST_CERTIFIED`（28/28 全 ≥ 8.5，均分 `8.77 / 10`，`P0 = 0 / P1 = 0 / P2 = 0`）**！
- **Round 2 四画像均分（R1 → R2）**：
  - **P1 海外零耐心新客**：`8.71` → **`8.80`**（视觉 `9.0` / 动效 `9.0` / 上手 `8.9`）
  - **P2 手机单手通勤**：`8.49` → **`8.80`**（操作 `8.9` / 动效 `8.9` / 震动 `8.9`）
  - **P3 音画爽感老饕**：`8.61` → **`8.80`**（音效 `9.0` / 动效 `8.9` / 留存 `8.8`）
  - **P4 刁钻 QA 破坏者**：`8.29` → **`8.67`**（操作 `8.8`）
- **核心实机铁证**：20 关真实浏览器三星通关（`846` 次出门、`3,058` 格弹体素逐色守恒、`644` 补块、`62` 合槽）；高连触觉常速/加速 `25.54% / 26.24%`、`105/105` 完整四拍严格一重三轻；`14/14` 次 `?` 弹窗中途冻结零漂移；`180°` 零背穿；后台/失焦 100% 静音且 `0` 非零振动；58 个浏览器会话 `0/0/0` 报错；`dist/` 前后 SHA-256 逐字节一致。
