# Internal 4-Persona Live H5 Playtest & Dual-Certification Summary (`001-alchemy-cannon-jam` · Juicy Critter Jam v7.1)

- **Dual Certification Status**: **`PLAYTEST_CERTIFIED (8.89 / 10)` + `OPEN_BETA_CERTIFIED (9.0 / 10)`** ✅（双证严格绑定至同一最终代码提交 `89b8996` 与同一双目标构建包 `dist/` & `dist-crazygames/`）
- **Project**: `games/001-alchemy-cannon-jam` — **Juicy Critter Jam v7.1 (鲜果萌宠3D体素炮 · 全局铁律 #11 + #12 双证放行正式版)**
- **Final Certified Binary**: Code commit `89b8996`（`dist/` = `750,865 B` / `733.3 KB`，`dist-crazygames/` = `750,942 B` / `733.3 KB`，双包 `check_bundle.py` 均为 `0 errors 0 warnings`，双包 `qa/test_persistence.mjs` 均 **`6/6 PASS`**，两项独立认证报告前后 SHA-256 逐字节一致）
- **Passports Bound to `89b8996`**:
  1. **Internal Playtest (`PLAYTEST_CERTIFIED`)**: Commit `01a9262` — [playtest_v7_ob_regression_audit.md](playtest_v7_ob_regression_audit.md)（**`8.89 / 10`** 全厂新高，**28/28 单项全 ≥ 8.6**，**`P0 = 0 / P1 = 0`**，71 个完整浏览器会话 `0/0/0` 错误，0 进程与端口残留）
  2. **Simulated Open Beta & Viral Marketing (`OPEN_BETA_CERTIFIED`)**: Commit `5484b16` — [OPEN_BETA_REPORT.md](OPEN_BETA_REPORT.md) & [open_beta_audit.json](open_beta_audit.json)（**`9.0 / 10`**，**6/6 单项全 ≥ 8.6**，**`P0 = 0 / P1 = 0`**，桌面/手机首爆 **`2,306.5 ms` / `1,802.7 ms`**，营销 Top 3 P1 全部闭环）

---

## 1. 全版本双证闭环演进（v2 → v7.1）

| 阶段与轮次 | 送审代码 | 独立审计报告 | 得分 | 达标数 | 未结 P0 / P1 | 结论 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **v2–v6 历次内测** | `748f8ae`..`652f786` | `playtest_*_audit.md` | `8.71–8.80 / 10` | `28/28` | `0 / 0` | `PLAYTEST_CERTIFIED` |
| **v7.0 内测 R2** | `a2ca7f8` / `818aefc` | [playtest_v7_round2_audit.md](playtest_v7_round2_audit.md) | `8.87 / 10` | `28/28` | `0 / 0` | `PLAYTEST_CERTIFIED` |
| **v7.0 公测 R1** | `a2ca7f8` | `OPEN_BETA_REPORT.md` (`3e48ae0`) | `6.5 / 10` | `0/6` | `0 / 3` | `REJECTED_NEEDS_POLISH` |
| **v7.1 公测 R3** | `570661f` | `OPEN_BETA_REPORT.md` (`f3364c5`) | `8.9 / 10` | `6/6` | `0 / 0` | `OPEN_BETA_CERTIFIED` |
| **v7.1 内测零回归 R1** | `570661f` | `playtest_v7_ob_regression_audit.md` (`70b4d19`) | `8.46 / 10` | `16/28` | `0 / 2` | `REJECTED_NEEDS_FIX` |
| **v7.1 内测零回归 R2** | **`89b8996`** | [playtest_v7_ob_regression_audit.md](playtest_v7_ob_regression_audit.md) | **`8.89 / 10`** | **`28/28` (最低 8.6)** | **`0 / 0`** | **`PLAYTEST_CERTIFIED`** ✅ |
| **v7.1 终版公测核签** | **`89b8996`** | [OPEN_BETA_REPORT.md](OPEN_BETA_REPORT.md) | **`9.0 / 10`** | **`6/6` (最低 8.6)** | **`0 / 0`** | **`OPEN_BETA_CERTIFIED`** ✅ |

---

## 2. 终版 `89b8996` 独立内测零回归核心实证（`PLAYTEST_CERTIFIED · 8.89 / 10`）

| 复验专项 | 终审实测证据（[playtest_v7_ob_regression_audit.md](playtest_v7_ob_regression_audit.md)） | 裁决 |
| :--- | :--- | :---: |
| **P1-01 · 胜利卡后续关帧稳定** | 根因定位为 `sculptureThumb` 缺少 `willReadFrequently` 引发 SwiftShader GPU 栅格回退；修复后双端 A/B/C 共 `1,331` 个 rAF 间隔 **0 帧超 150 ms**（`Next` 最长桌面 `69.6 ms` / 手机 `59.0 ms`），手机单档经 `Next` 连打 Lv 1–6 稳定 **`28.0–34.1 FPS`**。 | **CLOSED & PASS** |
| **P1-02 · 受限沙箱 `SAVE CARD`** | 跨 realm 安全宿主 `sandbox` 检查 + 同步 CPU PNG 编码；双包 5 种环境 `20/20` 实胜全过：顶层及 `allow-downloads` `8/8` 真下 `720×720` PNG 并示 `Saved!`，禁下载沙箱/不透明 `allow-scripts`/同步抛错 `12/12` 均 `0` 文件 `0` 假成功并如实提示 `Screenshot!`，`Next`/`Replay` 各 `10/10`。 | **CLOSED & PASS** |
| **50 关核心与 20,000 局双策略** | `50/50` 确定解、`650/650` 四向×`30/60/120 Hz` 回放全过；`20,000` 局双策略 `stuck = 0`（Naive/Smart 四段 `100/100`、`41.94/96.56`、`23.53/84.90`、`18.13/80.88%`，5/5 HARD→BONUS 达标）。 | **PASS** |
| **Lv 50 墙钟连射、引导与回归** | Lv 50 `7 1 6 3 q1 q0 q6` 双端 **12/12** 原始墙钟 **`21.316–21.841` 发/秒**（全落 `16–22`），`blocks.count = 768`；四屏引导 `3.20 Hz`、`917` 帧规则零漂移、手机下沿横拖转盘与按钮隔离、Lv 3 绿 `12` `0/74,211` 像素差、Lv 4 败局单行 `failTip` + `< 170 ms` Retry + 单撤回不连败、2 秒音频峰 `0.203/0.185`、后台与 CDP 冻结 `0` 音震；71 完整会话 `0/0/0` 错误。 | **PASS** |
| **双包预检与共享存档 SDK** | `dist/`（`750,865 B`）与 `dist-crazygames/`（`750,942 B`）均 `< 900 KB`、`check_bundle.py` 均 `0/0`、`test_persistence.mjs` 均 `6/6` + 老档迁移 + 禁存储回退通过。 | **PASS** |

---

## 3. 终版 `89b8996` 模拟公测与病毒营销认证（`OPEN_BETA_CERTIFIED · 9.0 / 10`）

| 公测与营销维度 | Round 1 | Final (`89b8996`) | 核心实录证据（[OPEN_BETA_REPORT.md](OPEN_BETA_REPORT.md)） |
| :--- | :---: | :---: | :--- |
| **0–3 秒停滑吸睛度** | 5.9 | **8.6** | `index.html` 明亮杯糕预绘壳（整局与空档新页 `0.04s` 可见），撤除全屏压暗，首帧即亮 |
| **10 秒首次爽感兑现** | 7.6 | **9.2** | 桌面/手机首爆 **`2,306.5 / 1,802.7 ms`**（`<= 10,000 ms`），10 秒最长无碎裂间隔仅 **`192 / 459 ms`**，5 秒余 `120 / 112` |
| **单手直觉与零摩擦上手** | 7.5 | **8.8** | 红 `0` 即时引导蓝 `6`（反序回退可用），转向非阻塞，手机下沿空带单指横拖转向 |
| **15–60 秒上头续玩力** | 7.6 | **8.9** | 修复 `P1-01` 后 `Next` 到 Lv 2 通关仅 **`12.849 s`**（快 `1.96×`），整局两关连胜 `29.3 s`，手机实录直连 Lv 2 碎块 `237/248` |
| **封面与前 5 秒兑现一致度** | 4.9 | **9.4** | [cover.jpg](../cover.jpg) 100% 实机截取 Lv 1 草莓猫+蓝莓鸭双色剥层，双端前 5 秒实录可辨猫鸭同射 **`360 / 320 ms`** |
| **短视频买量与病毒传播潜力** | 5.5 | **9.0** | 胜利卡内嵌原雕缩略图、`212× / 248×` 真实连击、关名步数、`CAN YOU MATCH IT IN N MOVES?` 与非阻塞 `SAVE CARD` |
| **综合公测均分** | **6.5** | **`9.0 / 10`** | **6/6 全达标（`P0 = 0 / P1 = 0`），`OB-01 / OB-02 / OB-03` 全部闭环** |

---

## 4. 关键证据索引

- **双证终审原文**：[playtest_v7_ob_regression_audit.md](playtest_v7_ob_regression_audit.md) · [OPEN_BETA_REPORT.md](OPEN_BETA_REPORT.md) · [open_beta_audit.json](open_beta_audit.json)
- **公测 10 秒逐秒实录拼图**：[open_beta_10s_desktop.jpg](open_beta_10s_desktop.jpg)（`269.7 KB`）· [open_beta_10s_mobile.jpg](open_beta_10s_mobile.jpg)（`288.7 KB`）
- **求解与官方试玩基线**：[solver_report.json](solver_report.json) · [playtest_summary.json](playtest_summary.json)
- **16:9 可复现大厅封面与元数据**：[cover.jpg](../cover.jpg)（`168.3 KB`）· [GAME_META.json](../GAME_META.json)
