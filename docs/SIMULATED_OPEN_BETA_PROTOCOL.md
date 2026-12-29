# GameSwarm 模拟用户公测与病毒营销评审协议（`SIMULATED_OPEN_BETA_PROTOCOL.md`）

- **地位**：与 `docs/INTERNAL_PLAYTEST_PROTOCOL.md` 并列的第二道强制放行门禁（**全局铁律 #12**）。
- **生效范围**：GameSwarm 全厂所有游戏项目。任何版本提交 `merge_ready` 前，必须同时持有 **`PLAYTEST_CERTIFIED`（内部测试认证）** 与 **`OPEN_BETA_CERTIFIED`（模拟公测与营销评审认证）** 两张独立通行证。

---

## 1. 为什么必须把「内部测试」与「模拟公测」彻底拆开？

| 维度 | 内部测试（`PLAYTEST_CERTIFIED`） | 模拟公测与病毒营销评审（`OPEN_BETA_CERTIFIED`） |
| :--- | :--- | :--- |
| **视角** | 工程师 / QA / 规范审计视角 | **零背景真实路人玩家视角 + 海外买量与病毒营销专家视角** |
| **核心问题** | “有没有 Bug？有没有满足 Spec 每一条？” | **“点进来前 10 秒爽不爽？我会不会第 4 秒直接划走？剪成 5 秒短视频能不能爆量传播？”** |
| **输入介质** | 逐项交互脚本 + 遥测日志 + 静态截图 | **真实时间无思考延迟的连续实录视频（Playwright `recordVideo`）+ 逐秒时间戳长图 + 封面对比** |
| **迭代驱动** | 修 Bug、修卡顿、修越界 | **狠砍前 10 秒废话与拖沓、放大首 10 秒多巴胺爆点、强化买量钩子与晒图传播欲** |

> **核心原则——「黄金前 10 秒定律（The 10-Second Rule）」**：
> 短游戏与短视频一样残酷。真实玩家点开链接后，**0–3 秒决定看不看，3–6 秒决定动不动手，6–10 秒必须吃到第一口明确且炸裂的多巴胺正反馈（First Dopamine Hit）**。如果前 10 秒还在慢吞吞点开始、看弹窗、或者只打出一两下干瘪的反馈，玩家注定流失——无论底层架构多完美、0 Bug 都没用！

---

## 2. 消除 Agent 时延失真：真实时间视频录制与逐秒切片标准

由于智能体直接实时试玩会夹杂模型思考停顿，无法真实还原人类连续操作的前 10 秒节奏，因此本协议强制采用 **「真机实录视频 + 逐秒时间戳拼图 + 实录节奏遥测」** 三件套供公测评审员审片：

1. **工具链（全工作区预装就绪）**：
   - 录屏：Playwright 原生 `browser.newContext({ recordVideo: { dir: '/tmp/open_beta_<slug>', size: ... } })`。
   - 切片/转码：使用共享工具链内置 FFmpeg：
     `/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux`
2. **必录 3 段真实时间连续视频（零人为思考停顿，按真实人类手速连续跑完）**：
   - `first_15s_desktop.webm`（`1280×720`）：从页面加载完成那一刻起连续录制 **15–20 秒**，模拟零经验新玩家冷启动 → 看到首屏 → 顺着引导上手操作 → 吃到第一次爽感爆发的全过程（禁止跳过开场加载/标题屏，必须把开场耗时真实录进去！）。
   - `first_15s_mobile.webm`（`390×844` 触控）：移动端竖屏冷启动到前 15–20 秒单指连续游玩全过程。
   - `full_round_climax.webm`（桌面或竖屏）：完整录制 **1–2 局含高潮与结算页的连续实战**（例如 Lv 1 过关直连 Lv 2/3，或展示中段高潮连击/Boss 击碎 + 结算弹窗 + 点击下一关的完整情绪曲线）。
3. **必产逐秒时间轴切片拼图 + 真实时间节奏遥测**：
   - 用内置 `ffmpeg-linux` 从 `first_15s_desktop.webm` 与 `first_15s_mobile.webm` 抽取 **0s, 1s, 2s, ..., 15s（每秒 1 帧，带清晰 `t=00s..15s` 秒标）** 拼成两张紧凑横向/网格拼图：
     - `games/<slug>/qa_report/open_beta_10s_desktop.jpg`（`<= 400 KB`）
     - `games/<slug>/qa_report/open_beta_10s_mobile.jpg`（`<= 400 KB`）
   - 同步输出真实时间节奏 JSON（写入 `qa_report/open_beta_audit.json`）：
     - `timeToInteractiveMs`：进页到可操作耗时
     - `timeToFirstInputMs`：真实人类节奏首次有效动作时刻
     - `timeToFirstDopamineHitMs`：首次强视觉/听觉爆点时刻（连消/连射/爆碎/翻倍/满盒等），**硬指标必须 `<= 10000 ms`（越接近 3–6 秒越强！）**
     - `eventsPerSecond`（`0..15s` 每秒触发的反馈/命中/音效事件数）与 `audioPeakPerSecond`
   - **同时提供 `games/<slug>/cover.jpg`** 给评审员，做「封面承诺 vs 前 5 秒实录兑现」对照。
4. **磁盘与 Git 清洁红线**：
   - 原始 `.webm` / `.mp4` 录像文件**一律存放在 `/tmp/open_beta_<slug>/` 或 gitignored 的 `qa_report/open_beta_videos/`，严禁提交进 Git**！评审完成后清理超大临时视频。
   - 归档入 Git 的文件仅限：`qa_report/OPEN_BETA_REPORT.md`、`qa_report/open_beta_audit.json`、`qa_report/open_beta_10s_desktop.jpg`、`qa_report/open_beta_10s_mobile.jpg`。

---

## 3. 四大公测与营销评审角色（独立非研发 Codex `gpt-6.3-astra`, `--surface chat`, `ultra`）

公测评审员**严禁由刚写完代码的研发工人兼任**，必须启动全新独立 Codex 会话，同时读取 3 段实录视频/逐秒拼图、节奏遥测 JSON 与大厅封面 `cover.jpg`，彻底抛弃工程师思维，按以下 **4 个角色** 毒舌审片：

### 视角一：真实目标玩家群（3 位玩家画像）
1. **角色 A — 零耐心短视频划走型路人（TikTok / Poki 10-Second Scroller）**
   - 问自己三个致命问题：
     - **0–3 秒**：画面有没有立刻让我停下来？是不是被多余的标题屏、按钮、文字墙挡住了游戏本身？
     - **3–6 秒**：我根本不想读字，一眼扫过去知不知道手指往哪动？
     - **6–10 秒**：前 10 秒里有没有让我嘴角上扬或心里喊出一声“卧槽好解压/好爽”的瞬间？**如果前 10 秒平淡如水，直接给 `< 8.5` 判流失！**
2. **角色 B — 手机单手通勤玩家（Mobile 1-Thumb Instant Hook）**
   - 专审 `first_15s_mobile` 竖屏实录：单手大拇指一上来滑/点是不是零门槛？竖屏画面重心够不够饱满炸裂？第 1 局打完手指是不是下意识想秒点“下一关”？
3. **角色 C — 品类核心玩家（Core Casual Retention & "One More Try"）**
   - 专审 `full_round_climax`：前 10 秒爽完后，第 15–60 秒的节奏是否持续拉高？有没有“哇这局差点赢了 / 我能打出更离谱连击”的强复玩驱动力？

### 视角二：爆款买量与病毒传播专家（1 位非玩家商业/增长视角）
4. **角色 D — 海外短视频买量与病毒营销总监（Viral UA & Growth Marketing Director）**
   - **彻底跳出玩家视角**，站在 **TikTok / YouTube Shorts / Poki / CrazyGames 爆款投放与自然裂变** 角度评审：
     - **3 秒买量停滑钩子（Thumb-Stopping Ad Hook）**：把 `first_15s` 前 3–8 秒直接剪成信息流广告或实况短视频，能不能让路人停下大拇指？有没有一眼看懂的**视觉奇观、夸张倍率反差、满屏崩塌解压感、或让人急得想替他操作的悬念**？
     - **封面承诺 vs 首 5 秒兑现（CTR Promise vs Delivery）**：对比 `cover.jpg` 与实录前 5 秒，封面吹的牛（比如巨型 Boss 碎块、满屏弹幕、高倍率翻倍）在进局前 5 秒内有没有立刻兑现，还是存在“封面很炸、首关太素”的照骗落差？
     - **社交晒图与裂变梗点（Shareability / Viral Flex Loop）**：结算页、大数字暴涨、Boss 爆裂、险胜翻盘或高连击瞬间，有没有让人忍不住截屏发朋友/评论“谁能破我记录”的天然传播钩子？
     - **强制产出**：营销专家必须给出 **Top 3 高杠杆可落地的爆款/首 10 秒/传播钩子改造建议**！

---

## 4. 模拟公测评分维度与放行硬门槛（`OPEN_BETA_CERTIFIED`）

评审员必须对以下 **6 大公测与营销维度** 独立打分（1–10 分，精确到 0.1），并逐秒点评 `0–3s / 3–6s / 6–10s / 10–20s` 真实观感：

| # | 维度 | 核心评审标准 | 放行红线 |
| :-: | :--- | :--- | :-: |
| 1 | **0–3 秒停滑吸睛度（First-3s Hook）** | 首屏是否瞬间抓眼、零拖沓废屏、一眼懂核心奇观 | **≥ 8.5** |
| 2 | **10 秒首次爽感兑现（10-Second Dopamine Hit）** | `timeToFirstDopamineHitMs <= 10000 ms`，前 10 秒必有强解压/连击/爆发瞬间 | **≥ 8.5** |
| 3 | **单手直觉与零摩擦上手（Zero-Friction Flow）** | 不看文字、单指 3 秒上手，零误触与节奏打断 | **≥ 8.5** |
| 4 | **15–60 秒上头续玩力（One-More-Try Pull）** | 过关爽感递进、结算衔接极速、强驱动下一局 | **≥ 8.5** |
| 5 | **封面与前 5 秒兑现一致度（CTR Promise Delivery）** | 进局首 5 秒观感匹配 `cover.jpg` 预期，无“照骗落差” | **≥ 8.5** |
| 6 | **短视频买量与病毒传播潜力（Viral & UA Clipability）** | 前 10 秒即天然短视频爆款切片，具备视觉奇观/情绪张力/晒图炫耀钩子 | **≥ 8.5** |

### 放行裁决规则
- **`OPEN_BETA_CERTIFIED`（通过）**：
  1. 6 大维度 **6/6 全部 ≥ 8.5 / 10**；
  2. `timeToFirstDopamineHitMs <= 10000 ms`（桌面与手机双端均满足）；
  3. 公测与营销阻断项（`OpenBeta P0 / P1`）全部归零；
  4. 营销专家 Top 3 建议中所有 P1 级（直接影响前 10 秒爽感/停滑率/封面落差）项已全部落地。
- **`REJECTED_NEEDS_POLISH`（打回迭代）**：
  - 凡任一维度 `< 8.5` 或前 10 秒爽感不足/存在明显营销落差，**严禁放水！必须回到研发循环真正打磨产品（例如：砍掉多余标题页直入战场、提前首 5 秒爆发奇观、强化第一击视听冲击、给结算页加病毒级数据/称号徽章等）**，重录视频再审！

---

## 5. 双证零回归闭环（铁律：公测改完必须重过内测！）

每次因公测/营销建议修改游戏后，提交 `merge_ready` 前**必须严格跑完以下双证闭环**：
1. **重录视频 + 独立公测复审** → 获得 **`OPEN_BETA_CERTIFIED`**（归档 `qa_report/OPEN_BETA_REPORT.md` + `qa_report/open_beta_audit.json` + 2 张 10 秒逐秒拼图）。
2. **全量内部测试复验（严防旧 Bug 回归！）**：
   - 无头求解器（40–50 关 0 死局、4/4 双策略区分度 PASS、30/60/120 Hz 一致）
   - `npm run build` & `npm run build:crazygames` + `qa/check_bundle.py`（双目标 0 错 0 警）+ `qa/test_persistence.mjs`（双包 6/6 PASS）
   - 独立内测复核确认 **`PLAYTEST_CERTIFIED`（28/28 ≥ 8.5，`P0 = 0 / P1 = 0`）零退化**！
3. **仅修改各自 `games/<slug>/` 目录**，清理临时 `.webm`/`.mp4` 录像文件，保持工作区干净后向 HQ 发送 `merge_ready`（汇报中必须同时列明 **内测得分** 与 **公测+营销得分 + 实测 `timeToFirstDopamineHitMs` + 落地了哪些营销/前 10 秒爆点升级**）！
