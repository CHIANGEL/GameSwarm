# Internal 4-Persona Live H5 Playtest & Certification Report (`001-alchemy-cannon-jam` · Juicy Critter Jam v3)

- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅（v3 True 3D Rotatable Voxel Edition）
- **Project**: `games/001-alchemy-cannon-jam` — **Juicy Critter Jam v3 (真 3D 鲜果萌宠旋转流沙炮)**
- **Final Certified Build**: Commit `7aa959e` (`dist/` = `660,384 B` / `644.9 KB`, gzip `183.0 KB`, `check_bundle.py` 0 errors 0 warnings)
- **Independent QA Methodology**: Strictly followed `docs/INTERNAL_PLAYTEST_PROTOCOL.md` & `ops/specs/upgrade_001_3d_rotatable_voxels.md` — independent non-developer **Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`)** certification officers served `dist/` locally and executed real Playwright Chromium (SwiftShader WebGL 2) playthroughs across `1280×720` (mouse) & `390×844` (CDP touch emulation), auditing 3D multi-angle visuals, 180°/0° firing cones, 360° gesture rotation, audio/haptics/frame telemetry, and adversarial edge cases.

---

## 1. v3 认证闭环演进（Round 1 → Round 2）

| 审计轮次 | 送审提交 | 独立审计报告 | 28 项均分 | 低于 8.5 项数 | 未结 P0 / P1 / P2 | 认证结论 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **v3 Round 1** | `92a28dc` | [playtest_v3_round1_audit.md](playtest_v3_round1_audit.md) | `8.65 / 10` | `2` | `0 / 1 / 3` | `REJECTED_NEEDS_FIX` |
| **v3 Round 2** | `7aa959e` | [playtest_v3_round2_audit.md](playtest_v3_round2_audit.md) | **`8.72 / 10`** | **`0`** | **`0 / 0 / 2`** | **`PLAYTEST_CERTIFIED`** ✅ |

> （注：此前 v2 阳光换皮版亦经三轮独立内测达成 `PLAYTEST_CERTIFIED` `8.71/10`，历史审计归档于 `playtest_round1_audit.md` / `playtest_round2_audit.md` / `playtest_round3_audit.md`。）

---

## 2. v3 终审四类人群 × 七大维度打分矩阵（Round 2）

> 放行红线：4 类人群 28 项全部 `≥ 8.5 / 10`、`P0 = 0`、`P1 = 0`。**实测最低单项 8.5，28/28 全部达标！**

| 维度 | P1 · 海外零耐心新客 (`1280×720`) | P2 · 手机单手通勤 (`390×844` Touch) | P3 · 音画爽感老饕 (5 章 8 主题) | P4 · 刁钻 QA 破坏者 (Lv 15–20) |
| :--- | :---: | :---: | :---: | :---: |
| **视觉与平台契合** | 9.0 | 8.7 | 8.6 | 8.6 |
| **3 秒无文字上手** | 9.1 | 8.7 | 8.6 | 8.6 |
| **点击与拖动操作** | 8.9 | 8.7 | 8.6 | 8.5 |
| **解压爽感与动效** | 9.0 | 8.8 | 9.0 | 8.5 |
| **音效层次与耐听度** | 8.8 | 8.7 | 9.0 | 8.7 |
| **触觉震动节奏** | 8.7 | 8.8 | 8.7 | 8.6 |
| **上头度与留存欲望** | 8.6 | 8.6 | 8.6 | 8.5 |
| **R1 → R2 画像均分** | 8.87 → **8.87** | 8.57 → **8.71** | 8.67 → **8.73** | 8.50 → **8.57** |

---

## 3. v3 核心 3D 特性与 Round 1 问题整改闭环验证

| 核验项 | 整改内容 (`7aa959e`) 与实机验证结论 | 判定 |
| :--- | :--- | :---: |
| **真 3D 雕塑四向外观** | Lv 1 (96 块柯基)、Lv 9 (244 块双层生日蛋糕)、Lv 13 (335 块萌鸭)、Lv 18 (446 块恐龙)、Lv 20 (520 块招财猫) 共 20/20 个 0°/90°/180°/270° 视角 `webglActive=true`、`gl.getError()=0`，零黑屏、零裁切；3D 靶区竖屏占高 44.1%、桌面占宽 48.4%。 | **PASS** |
| **朝向正面锁定开火（背面绝不穿打）** | 三关合计 146 帧背面待机 0 发 0 伤，清晰展示 `TURN` / `ROTATE TO AIM`；旋转回 0° 下一帧立刻锁定连射（22–32.4 发/秒）；293 次击碎独立射线复核 **0 次背穿**。 | **PASS** |
| **360° 手势旋转 + 惯性 + 隔离** | 桌面鼠标与手机单指拖转 360°、松手惯性滑行（+25°）、约 1.8s 恢复自转、15°–38° 垂直俯仰、暂停/恢复按钮、靶区与棋盘跨区拖动隔离全部通过。 | **PASS** |
| **P1-01（Undo 保留自转开关与视角）** | `src/core/simulation.ts` 撤回时保留最新 `autoRotate`、`turntableAngle` 与 `autoRotateResumeIn`。双端 180° 装红 27+20 → 暂停 → Undo → 离手静置 **6,128ms / 6,078ms** 全程保持暂停、96/96 块与 27 发 0 炮声，手拖回正首伤 22.0 / 6.7ms；反向恢复+撤回及 Lv9/15 Melt 退费保暂停全通过。 | **FIXED & VERIFIED** |
| **P2-02（长连击音色循环）** | `src/audio/synth.ts` 30 击后每 10 击循环 `marimba/bell/chime`。Lv18/20 全连 446/520 击分布均衡（`46/44/42` 与 `56/51/50`），2,638 炮声错配 0，最小间隔 55ms，峰值 gain `0.2232 ≤ 0.85`。 | **FIXED & VERIFIED** |
| **P2-03（高连击触觉 1/4 双脉冲降疲）** | `src/audio/haptics.ts` 长连射改为“1 重 3 轻”节拍。手机 Lv1–6 全三星，41/41 完整四拍全吻合，双脉冲占比降 69.7%–75%，232 次放行逐笔匹配 `navigator.vibrate`。 | **FIXED & VERIFIED** |
| **稳定性与平台防拒审红线** | 39 个 Round 2 页面 + 4 个对照会话 `consoleErrors = 0`、`pageErrors = 0`、`failedRequests = 0`；满槽重开最慢 `137.2 ms`（<500ms）；后台/失焦 **101/101 条静音** 且 **0 次非零振动**；禁 `localStorage` 与跨序补齐 Lv20 `ALL 20 CLEAR!` 全通过。 | **PASS** |

> 保留 2 项非阻断轻微润色建议供下轮迭代参考：`P2-01`（Lv20 招财猫正侧面抬爪轮廓可进一步外凸）、`P2-04`（自转已恢复后撤回偶带旧 `autoRotateResumeIn` 短暂休眠 ~1.6s，零误射且可随时手拖）。

---

## 4. 关键代表截图与本地证据索引

- **本地代表实机截图**（位于 `games/001-alchemy-cannon-jam/qa_report/`，未把上百张临时过程 PNG 强行入库）：
  - `qa_report/desktop_00_initial.png`（1280×720 桌面首屏：大靶区 3D 萌柯基 + 奶油木盘 + 引导箭头）
  - `qa_report/desktop_step_03.png`（1280×720 桌面实战：双草莓猫 + 蓝莓鸭高频齐射 + 3D 翻滚碎片）
  - `qa_report/mobile_00_initial.png`（390×844 竖屏首屏：44.1% 高 3D 靶区 + 金色瞄准弧 + 单手果冻棋盘）
  - `qa_report/mobile_step_03.png`（390×844 竖屏实战：三萌宠齐射爆碎 3D 体素）
- **独立审计原文**：[playtest_v3_round1_audit.md](playtest_v3_round1_audit.md) · [playtest_v3_round2_audit.md](playtest_v3_round2_audit.md)
- **求解器与官方试玩 JSON**：[solver_report.json](solver_report.json) · [playtest_summary.json](playtest_summary.json)
