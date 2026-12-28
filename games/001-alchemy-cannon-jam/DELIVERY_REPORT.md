# Delivery Report (v3 · Certified): `001-alchemy-cannon-jam` — Juicy Critter Jam (真 3D 鲜果萌宠旋转流沙炮)

- **Branch**: `game/001-alchemy-cannon-jam`
- **Certification Status**: **`PLAYTEST_CERTIFIED`**（v3 Round 2 独立四人群 Playwright WebGL 认证 **8.72 / 10**，28/28 单项全 ≥ 8.5，**P0 = 0、P1 = 0**）
- **Sub-Project Lead**: Gemini Neon (`antigravity`)
- **Execution & Independent QA Squad**: 全部采用 **Codex (`gpt-6.3-astra`, `--surface chat`)**：v3 研发组（Worker 3D-Core, Worker 3D-Renderer）+ 2 任独立 v3 WebGL 四人群认证官（Round 1, Round 2）
- **Date**: 2026-12-28

---

## 1. v3 核心升级亮点（Three.js 真 3D 可旋转高密体素雕塑 + 正面锁火）

完整保留老板认可的阳光鲜果萌宠画风（奶油木桌、果冻鲜果滑块、半透明透果冰块、气泡果汁管、草莓猫/猕猴桃蛙/蓝莓鸭/芒果兔 4 只 Q 弹萌宠炮台、马林巴/果汁音效与分级触觉震动），全面升级靶区为 **抖音/海外爆款级真 3D 高密度可旋转体素雕塑**：
1. **Three.js `InstancedMesh` 高密 3D 雕塑（8 主题 · 96 → 520 块递进）**：
   - **Ch 1 (Lv 1–3)**：**96 – 117 块** 3D 体素（3D 萌柯基 `corgi` / 3D 草莓杯子蛋糕 `cupcake`）
   - **Ch 2 (Lv 4–8)**：**146 – 219 块** 3D 体素（3D 彩虹圣代 `sundae` / 3D 菠萝小屋 `pineapple`）
   - **Ch 3 (Lv 9–12)**：**244 – 300 块** 3D 体素（3D 双层插蜡烛生日蛋糕 `cake`）
   - **Ch 4 (Lv 13–16)**：**335 – 378 块** 3D 体素（3D 泡泡大黄鸭 `duck`）
   - **Ch 5 (Lv 17–20)**：**426 – 520 块** 3D 体素（3D 萌恐龙 `dino` / 3D 巨型招财猫 `luckycat`）
   - 放大靶区占比：竖屏（390×844）靶区占高 **44.1%**，横屏（1280×720）靶区占宽 **48.4%**；单次 `InstancedMesh` 渲染 + **260 实例 3D 翻滚弹跳碎片池**（重力砸落木质转盘弹性回弹）+ 3D 到 2D 精准投影瞄准。
2. **360° 木质转盘双模式旋转 + 严格 ±52° 正面外露面锁定开火**：
   - 默认温和自转（`20°/s`）+ 玩家在 3D 靶区随时单指/鼠标 **360° 惯性拖转** 与 `15°–38°` 俯仰观察（松手 1.8s 后恢复自转），附极简暂停/继续自转按钮；转盘正前方绘制温暖**金色瞄准射界弧**。
   - 严格射线遮挡 + 正面扇区判定：**背面体素绝不隔山打牛**，目标在背面时自动提示 `↻ TURN` / `↻ ROTATE TO AIM`，转至正面首帧立刻以 **21–33 发/秒** 倾泻果汁泡泡弹轰碎立体外甲！
3. **纯解耦核心与完整遥测调试桥**：
   - `src/core/` 零 `three`、零 DOM 依赖；`window.__GAME_DEBUG__` 完整暴露 `getTurntableAngle()`、`setTurntableAngle(rad)`、`setAutoRotate(enabled)`、`get3DVoxelStats()`、`getStageRect()`、`getAudioLog()`、`getHapticsLog()`、`getTelemetry()` 与 `getControls()`。
   - 同步修复 v2 遗留的 P2-04（跨序补齐第 20 关即时弹出 `ALL 20 CLEAR!`）。

---

## 2. 20 关 + 500x 无头求解器（4 朝向实时回放验证）

报告：[qa_report/solver_report.json](qa_report/solver_report.json)
- **精确证明 + 即时 & 0°/90°/180°/270° 四朝向实时回放**：**20 / 20 PASS（100% 有解）**，80/80 逐关逐色弹药严格守恒，30/60/120 Hz 一致。
- **500x 蒙特卡洛（10,000 局，`seed=42`，耗时 `1.47–1.89s`，`stuck=0`）**：
  - **Lv 1–3**：**100.0%**（目标 95%–100%）✅
  - **Lv 4–10**：**70.5%**（目标 65%–80%）✅
  - **Lv 11–15**：**46.1%**（目标 35%–55%）✅
  - **Lv 16–20**：**33.2%**（目标 25%–40%）✅

---

## 3. 构建体积、静态预检与双端试玩

- **打包体积**（Three.js 按需 Tree-shaking）：`dist/` 仅 2 文件，总计 **660,384 B（644.9 KB，gzip 183.0 KB）** —— 远低于 `< 1.0 MB` 目标与 `< 10 MB` 平台硬上限。
  - `dist/index.html`: `1.30 kB` (gzip `0.62 kB`)
  - `dist/assets/index-*.js`: `659.08 kB` (gzip `182.38 kB`)
- **静态预检**：`python3 ../../qa/check_bundle.py .` → **`RESULT: PASSED (0 errors, 0 warning(s))`**。
- **官方双视口试玩**（[qa_report/playtest_summary.json](qa_report/playtest_summary.json)）：Desktop (`1280×720`) 与 Mobile (`390×844`) 均 PASS，`consoleErrors = 0`、`pageErrors = 0`、`failedRequests = 0`。

---

## 4. 四人群独立真机 WebGL 内测认证结论 (`PLAYTEST_CERTIFIED`)

完整认证总报告：[qa_report/INTERNAL_PLAYTEST_REPORT.md](qa_report/INTERNAL_PLAYTEST_REPORT.md)

- **闭环演进**：v3 Round 1 (`8.65/10`, P1=1 `Undo 覆盖自转开关` 退回) → 修复 `7aa959e` → **v3 Round 2 (`8.72/10`, 28/28 单项全 ≥ 8.5, P0=0, P1=0, `PLAYTEST_CERTIFIED`)**！
- **Round 2 四画像均分**：P1 海外新客 **8.87** · P2 手机单手通勤 **8.71** · P3 音画老饕 **8.73** · P4 刁钻 QA 破坏者 **8.57**。
- **关键量化实测**：
  - 20/20 四向 3D 核图 `webglActive=true` / `gl.getError()=0`；146 帧背面待机 0 发、293 击 0 背穿；
  - 2,638 炮声三音色循环零错配，最大 gain `0.2232`；高连击触觉 41/41 完整四拍一重三轻（双脉冲降 69.7%–75%）；
  - 失败重开最慢 `137.2 ms`（<500ms），后台/失焦 101/101 静音且 0 非零振动，39 个页面 0 报错。
