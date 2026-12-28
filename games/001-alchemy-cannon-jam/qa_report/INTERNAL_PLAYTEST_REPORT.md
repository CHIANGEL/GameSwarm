# Internal 4-Persona Live H5 Playtest & Certification Report (`001-alchemy-cannon-jam` · Juicy Critter Jam)

- **Certification Status**: **`PLAYTEST_CERTIFIED`** ✅
- **Project**: `games/001-alchemy-cannon-jam` — **Juicy Critter Jam (鲜果萌宠流沙炮)**
- **Final Certified Build**: Commit `748f8ae` (`dist/` = `107,007 B` / `104.5 KB`, `check_bundle.py` 0 errors 0 warnings)
- **Independent QA Methodology**: Strictly followed `docs/INTERNAL_PLAYTEST_PROTOCOL.md` — 3 independent, non-developer **Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`)** certification officers served `dist/` locally and executed real Playwright Chromium (`1280×720` mouse & `390×844` touch emulation) playthroughs, telemetry audits (`getAudioLog()`, `getHapticsLog()`, `getTelemetry()`), and screenshot inspections across all 4 target personas.

---

## 1. 认证闭环演进（Round 1 → Round 2 → Round 3）

| 审计轮次 | 送审提交 | 独立审计报告 | 28 项均分 | 低于 8.5 项数 | 未结 P0 / P1 / P2 | 认证结论 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **Round 1** | `b9c2962` | [playtest_round1_audit.md](playtest_round1_audit.md) | `7.14 / 10` | `25` | `0 / 12 / 2` | `REJECTED_NEEDS_FIX` |
| **Round 2** | `b61fe26` | [playtest_round2_audit.md](playtest_round2_audit.md) | `8.44 / 10` | `10` | `0 / 2 / 1` | `REJECTED_NEEDS_FIX` |
| **Round 3** | `748f8ae` | [playtest_round3_audit.md](playtest_round3_audit.md) | **`8.71 / 10`** | **`0`** | **`0 / 0 / 1`** | **`PLAYTEST_CERTIFIED`** ✅ |

---

## 2. 终审四类人群 × 七大维度打分矩阵（Round 3）

> 放行红线：4 类人群 28 项全部 `≥ 8.5 / 10`、`P0 = 0`、`P1 = 0`。**实测最低单项 8.5，28/28 全部达标！**

| 内测人群 | 视觉契合 | 3 秒上手 | 点击拖拽 | 动效解压 | 音效 | 触觉 | 留存 | R1 → R2 → R3 均分 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **P1 · 海外零耐心新客** (`1280×720`) | 8.9 | 9.1 | 9.0 | 8.6 | 8.6 | 8.5 | 8.5 | 7.89 → 8.70 → **8.74** |
| **P2 · 手机单手通勤玩家** (`390×844` Touch) | 8.8 | 8.8 | 9.0 | 8.7 | 8.6 | 8.8 | 8.6 | 7.33 → 8.44 → **8.76** |
| **P3 · 音画与爽感老饕** (5 章 × 4 萌宠) | 8.6 | 8.6 | 8.9 | 8.9 | 8.8 | 8.6 | 8.6 | 6.99 → 8.47 → **8.71** |
| **P4 · 刁钻 QA 破坏者** (Lv 15–20 边界压测) | 8.6 | 8.5 | 9.0 | 8.5 | 8.7 | 8.6 | 8.5 | 6.37 → 8.13 → **8.63** |
| **全维度综合均值** | **8.73** | **8.75** | **8.98** | **8.68** | **8.68** | **8.63** | **8.55** | **7.14 → 8.44 → 8.71** |

---

## 3. Round 1 / Round 2 问题整改闭环台账（15/15 全部清零）

| 缺陷编号 | 问题摘要 | 整改举措（`b61fe26` & `748f8ae`） | 独立复测验证结果 |
| :--- | :--- | :--- | :--- |
| **P1-01** | 冰层遮挡底层水果且点击无反馈 | 改为半透明结晶冰罩、冰数移至右下角标与弹数分区；点冰触发抖动、`FROZEN N` 提示、`ice_blocked` 音效与 `warn` 震动 | **PASS**（双端 Lv5/18 可辨四色水果，点冰 0 步有反馈） |
| **P1-02** | 三槽待命仍标 `100%` 且预警与失败同震动 | 待命萌宠改为 `WAIT` + 汗滴；三槽高亮 `1 SLOT!` 与可击鲜果；失败卡对照 `TRAY` vs `NEED` 并列 `UNDO`/`RETRY`；区分 `warn [14,35,14]` 与 `fail [40,30,40]` | **PASS**（Lv15 `5→7→8→9` 全链路验证通过） |
| **P1-03** | 同盘重复 Hint 扣费、耗尽按钮给成功触感、腾位框对比低 | 同盘 Hint 免费重播动画；不可用按钮置灰且无成功音震；加强腾位橙黄虚线框与箭头 | **PASS**（Lv18 连点 3 次仅扣 1 次，禁用按钮 0 增音震） |
| **P1-04** | Melt 优先开锁不可预期且撤回双扣道具 | 按住预览 Melt 目标、移出取消；撤回 Melt 自动返还 1 次 Melt 次数 | **PASS**（双端 Lv15/18 预览、取消与撤回返还通过） |
| **P1-05** | 普通点击与复合事件密集覆盖振动 | `HapticsEngine` 实施全局优先级与间隔合批；同帧融冰合并，终局 `win` 抢占末发 `combo` | **PASS**（20 连点 238ms 仅 4 次非零 API；钥匙+四冰仅 1 次 `unlock`） |
| **P1-06** | 失焦/隐藏静音后仍发起振动请求 | `setAutoSuspended(true)` 同步 `blur`/`visibilitychange`，挂起时发 `vibrate(0)` 并阻断非零调用，恢复遵从用户开关 | **PASS**（95/95 静音对照 0 增益、0 非零振动） |
| **P1-07** | 同帧融冰叠音与长连击单调循环 | 同帧融冰合批错峰播音；58 连击分三阶段音色演进（马林巴 → 钟琴 → 风铃高潮重音） | **PASS**（Lv18 58 连击分三段，最大 gain `0.2232 ≤ 0.85`） |
| **P1-08** | 步数/停顿/提示未体现到评分与星级 | 增设 3.5s 闲置连击衰减、效率加分与 1–3 星评级，选关页与结算页展示最佳纪录 | **PASS**（Lv1 纯净 673 三星 / 停顿 607 三星 / 误步+提示 473 两星） |
| **P1-09** | Lv 20 仍显示 `NEXT LEVEL` 及跳关误报全通 | 按不同关卡完成数判定全通：跳关过 Lv 20 显示 `LEVEL 20 CLEAR! 1/20 LEVELS`，全通 20 关才显示 `ALL 20 CLEAR! 20/20 LEVELS · 60/60 ★` | **PASS**（空档跳关 1/20、双关 2/20、连过 20 关 20/20 均准确） |
| **P1-10** | 桌面高难射击帧时间波动（p95 50ms） | 静态底图/木盘/轨道离屏缓存 + 去除热路径 `shadowBlur` 与每帧全画布 `blur` | **PASS**（Lv18 无截图主测 3 局 p95 **33.4 / 33.3 / 33.4 ms**，追加 5 局全达线） |
| **P1-11** | 体素与玩具贴合度、齐射飘分遮脸与弹窗抢镜 | 5 章体素贴合杯壁/泡沫/肚皮轮廓；同区飘分合并侧移不遮脸；通关先展示 0.65s 完整玩具庆祝（支持点击秒跳过） | **PASS**（5 章造型与揭晓节拍均目检通过） |
| **P1-12** | 未松手即入闸及沿门方向拖出视口仍提交 | 改为松手提交，且在 `dragTo` 与 `pointerup` 优先判定视口越界清除预览并取消 | **PASS**（双端上/下/左 6/6 次越界 + 1px/双角/回拖/取消均 **0 步 0 炮**，合法出门 1 步） |
| **P2-01** | 开锁音频日志名不一致 | 统一日志名为 `gate_unlock` 并与灌注错峰 +80ms | **PASS** |
| **P2-02** | 标题不统一 | 标签页、竖屏与横屏统一为 `Juicy Critter Jam` | **PASS** |
| **P2-03** | 四槽齐射快点误变挪块 | 四槽暂满且有炮充能/射击时，快点可出门块保持原位并弹 `WAIT SLOT!` + 轨道脉冲（显式拖拽仍可腾位） | **PASS**（双端 Lv18 与四炮同射对照均不误挪，空槽后顺滑装炮） |

> 仅余 1 项非阻断建议 **P2-04**：若玩家先跳过 Lv 19 打通 Lv 20，再回头补齐 Lv 19 凑满 20/20，当次结算仍为普通胜利卡（选关页与重打 Lv 20 均正确显示 20/20 全通，零进度损失），可留作后续版本锦上添花。

---

## 4. 关键遥测与稳定性证据（Round 3 汇总）

- **音频遥测（`getAudioLog()`）**：共记录 **9,720 条**音频事件、12 类全覆盖；全周期峰值 `gain = 0.2232`（远低于 `0.85` 削波红线，实测压缩器旁路采样 0 满幅）；20 次快速移格合批为 5 次 `slide`（最短间隔 `55.8 ms`）；失焦/隐藏/手动静音 **95 / 95 条**严格 `muted=true, gain=0`。
- **触觉遥测（`getHapticsLog()`）**：共记录 **6,474 条**请求、放行 **2,310 次**非零 API 调用，9 类波形分级清晰；失焦/隐藏期间 **0 次非零振动调用**（注：浏览器仿真核验调用与参数，实体马达强度需真机复听）。
- **性能与容错（`getTelemetry()`）**：
  - 桌面 / 手机首奖时间：**0.694 s / 0.881 s**；满槽失败重开延迟：**75.8 – 134.6 ms**（远优于 `< 500 ms` 红线）。
  - Lv 18 无截图实战 p95：**33.4 / 33.3 / 33.4 ms**（稳定 ~50 FPS）。
  - 禁 `localStorage` 正常通关与内存星标持久化；全量 29 个归档会话 `consoleErrors = 0`、`pageErrors = 0`、`failedRequests = 0`。

---

## 5. 关键对比截图与原始证据归档

- **Round 1 基线截图与日志**：`qa_report/round1/`（58 张 PNG + 12 份 JSON）
- **Round 2 复测截图与日志**：`qa_report/round2/`（148 张 PNG + 24 份 JSON）
- **Round 3 终审认证截图与日志**：`qa_report/round3/`（174 张 PNG + 29 份 JSON）
  - 首屏盲玩：`qa_report/round3/blind_start.png`
  - 半透明透果冰层与密盘可读性：`qa_report/round3/p2_tools_ice18.png`
  - 三槽 `WAIT` + `1 SLOT!` 预警与 `TRAY FULL!` 对照：`qa_report/round3/p2_jam_warn.png`、`qa_report/round3/p4_stress_lost.png`
  - 四槽齐射 `WAIT SLOT!` 保护：`qa_report/round3/p2_four_wait1.png`
  - 跳关 Lv 20 诚实进度 vs 全通 20/20 终局庆祝：`qa_report/round3/p4_jump_finale.png`、`qa_report/round3/p4_all_finale.png`
