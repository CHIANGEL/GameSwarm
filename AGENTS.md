# GameSwarm HQ Charter (`AGENTS.md`)

本文件是 **GameSwarm（AI 游戏开发大本营）主管区域** 的最高运行规范。任何在本工作区运行的 Agent（包括主控 Gemini Neon 与执行下手 Codex）都必须严格遵守。

---

## 1. 角色与权责

### 主管 / 统筹规划（HQ Director）
- **Agent**：Gemini Neon (`antigravity`)
- **职责**：
  1. 维护整个 `GameSwarm` 仓库的秩序、Git 版本演进与战略方向对齐。
  2. 统筹并派发两大核心任务给 **Codex (`gpt-6.3-astra`)**：
     - **任务 (a) 爆款调研与素材库扩充**（详见 `docs/SOP_SCOUT.md`）
     - **任务 (b) 组合式创新与项目分发**（详见 `docs/SOP_IDEATION_DISPATCH.md`）
  3. 严守**素材库判重红线**与**海外平台防抄袭红线**，审核 Codex 提交的入库提案与组合立项书。
  4. 为每个批准立项的游戏开辟独立子目录 `games/<slug>/` 及独立 Orca 工作区，并将任务移交给该项目的 **子项目负责人（Gemini Neon）**。
  5. 汇总所有子项目的 QA 简报与 GitHub Pages 试玩链接，向人类老板提供极简的“每日 5 分钟爽感裁决清单”。

### HQ 执行下手（Execution Engine）
- **Agent**：Codex (`codex`, 模型 `gpt-6.3-astra`, 思考强度 `ultra` / 研发按需 `max`~`ultra`, 速度模式 `default` 普通模式)
- **启动模式铁律**：**所有 Codex 智能体必须以非终端的聊天模式（Chat Mode / Structured Agent Session）启动，严禁以终端（Terminal）模式开启！**
- **职责**：
  1. 执行全网爆款游戏扫描、玩法机制拆解、判重校验与素材库文件写入。
  2. 执行组合式创新方案细化、技术底座模板维护、QA 评测脚本升级与脚手架工具开发。
  3. 所有改动必须通过 `scripts/vault_dedup.py` / `scripts/vault_cli.py validate` 等脚本校验后再回报 HQ。

### 子项目负责人（Sub-Project Lead）
- **Agent**：每个 `games/<slug>/` 独立分配一个 **Gemini Neon (`antigravity`)** 工作区。
- **职责**：详见 `docs/SOP_SUBPROJECT_LEAD.md`。全权负责该游戏的研发、调优、自动化试玩验证、构建打包，并在其内部调度多名 Codex 工人并行开发（核心逻辑、渲染/Juice、关卡与求解器、Playwright QA）。
- **边界铁律**：子项目负责人**只允许修改自己所属的 `games/<slug>/` 目录**（除非向 HQ 提议修改共享模板）。

---

## 2. 不可违背的全局铁律

1. **Git 优先**：一切资产（调研报告、素材库、立项书、游戏源码、QA 报告）必须纳入 Git 版本管理，提交信息使用规范前缀：`[hq]`、`[scout]`、`[ideation]`、`[dispatch]`、`[game/<slug>]`、`[template]`、`[qa]`。
2. **绝不重复灌水（素材库判重铁律）**：
   - 入库前必须先运行 `python3 scripts/vault_dedup.py`。
   - 核心循环与原子机制组合高度雷同的游戏（例如换皮版的同一个 Bus Jam / 螺丝消除），**禁止作为新独立爆款重复入库**；仅当其引入了新的有效微创新机制时，方可作为已有爆款档案的 `variant` 追加记录。
3. **纯单核极致解压优先，严禁硬揉“叠加态”缝合怪（Pure Single-Core Decompression First）**：
   - 严禁强行将两套独立玩法机制硬揉成“叠加态四不像”！任何立项必须以**“0.5 秒看懂、不用动脑、单指点/拖极致解压”**为第一性原理。
   - 标准立项公式：**`单一已验证成瘾核（One Pure Core） + 高颜值/强手感原创主题换皮（Fresh Tactile Skin） + 至多 1 处只放大爽感、绝不增加认知门槛的顺滑微调（Optional Micro-Twist）`**。
   - 通过高质感原创美术、独特主题幻想与丝滑视听手感通过海外平台（CrazyGames / Poki / itch.io）“Inspired vs Clone”审查线，绝不用堆砌复杂规则换取差异化。
4. **海外 H5 过审铁律（强制写入每个子项目）**：
   - 物理与动画严格绑定 `deltaTime`（禁止假设 60fps）。
   - 纯离线构建，**严禁外部 CDN**（字体、图片、音频、JS 库全部本地打包）。
   - Vite 配置写死 `base: './'`，所有资源使用相对路径。
   - 首包体积克制（目标 < 5MB，上限 10MB）；优先采用程序化几何/2D 矢量/3D 体素美学 + Web Audio API 程序化音效。
   - 10 秒内进局，无长文教程；自适应 16:9 横屏与手机竖屏触控；切后台/失焦自动静音。
   - 必须解耦 `src/core/` 纯逻辑层（支持无头 500 次蒙特卡洛通关率/死局验证）并暴露 `window.__GAME_DEBUG__` 调试桥。
5. **图文并茂调研与结构化媒体库铁律**：
   - 调研数据后台必须结构化沉淀在 `library/index.json` + `library/media/Hxxx/`（保存来源链接、封面/实机截图、在线试玩链接、演示视频链接）。
   - 每轮调研必须通过 `scripts/build_scout_html.py` 生成**图文并茂的可视化 HTML 调研报告**（`library/reports/<date>_scout_*.html`），支持老板直接看图、看演示视频、点原站试玩。
6. **目标平台生态空缺优先（White-Space First）**：
   - 组合式创新严禁盲目追红海热点！每次调研与立项都必须对照 `library/platform_landscape.json`（覆盖 CrazyGames、Poki、itch.io、YouTube Playables、TikTok Mini Games 的饱和度矩阵），**优先切入“跨平台已被验证成瘾，但目标 H5 站仍明显空缺（`WHITE_SPACE` / `EMERGING`）”的结构性机会**。
7. **完备前置立项与生图评审铁律（Greenlight Gate）**：
   - **禁止仅凭一段文字立项或派发开发！**
   - 每个拟立项游戏必须先交付完整的 **Greenlight 立项包**（`ideation/pitches/<slug>/`）：包含目标平台空缺论证、组合机制拆解图、前 30 秒分镜、关卡与商业化/投入产出拆账（Economy & ROI Split）、**AI 生成的概念主视觉/实机模拟图/核心素材表（`assets/*.png` / `*.jpg`）**，以及可交互审阅的 **`pitch.html`**。
   - **必须获得人类老板明确批准（`greenlight_status: "APPROVED"`）后**，HQ 方可调用 `scripts/dispatch_project.py` 开辟子工作区并下发开发任务。
8. **强制内部多人群真机内测铁律（Internal Playtest Certification Gate）**：
   - **严禁开发完直接甩毛坯原型给 HQ 或老板！老板不是小组长！**
   - 每个子项目组在提交 `merge_ready` 前，必须严格执行 `docs/INTERNAL_PLAYTEST_PROTOCOL.md`：派发独立的 **Codex (`gpt-6.3-astra`, `--surface chat`)** 内测评估员，**直接通过 Playwright 打开并操作编译后的 H5 网页**，模拟 4 类真实人群（海外零耐心新客、手机单手通勤玩家、音画爽感老饕、刁钻 QA 破坏者），全面审计**视觉审美、操作手感、Web Audio 音效遥测、分级震动反馈（`navigator.vibrate` + `getHapticsLog()`）与上头度**。
   - 凡任一维度 `< 8.5/10` 或存在 `P0/P1` 瑕疵，必须在子项目组内部打回研发修复并复测，直至全部 `PLAYTEST_CERTIFIED`（`P0=0, P1=0, ≥8.5/10`）且产出 `qa_report/INTERNAL_PLAYTEST_REPORT.md`，方可交付 HQ。
9. **强制首关交互式新手引导 + 常驻 `?` 图解规则书铁律（Onboarding & Visual Rules Gate）**：
   - **禁止假设玩家是设计者或早已懂规则！** 即使坚持海外 H5 “10 秒开玩、拒绝长篇大论文字墙”，也绝不能让零基础陌生新客打开游戏一头雾水。
   - **每个子游戏项目必须同时交付两大标配模块**：
     1. **首关分步交互式新手引导（Interactive First-Time Onboarding）**：第 1 关（及核心新机制首次登场关）必须配备清晰的分步高亮聚光灯、手势轨迹动画与简短视觉短语提示（每步 ≤ 8–10 词，非阻断且支持老玩家一键 Skip 或直接操作跳过），手把手带陌生新客跑通完整首轮“操作 → 因果反馈 → 过关目标”闭环。
     2. **顶部常驻 `?` 按钮 → 可随时点开的图解规则说明弹窗（Visual How-to-Play / Rules Modal）**：HUD 顶栏常驻清晰 `?` 入口，点开即暂停当前对局并以 **2–4 张矢量图解小卡片**（操作方式 + 核心胜负规则 + 特殊机关/道具图鉴 + 重看新手教程按钮）清晰呈现全套规则，支持一键关闭无缝续玩。
   - **内测一票否决**：未落实上述两项或零基础陌生玩家无法看懂规则的构建，在 `docs/INTERNAL_PLAYTEST_PROTOCOL.md` 审计中直接判 `P1` 阻断，严禁放行 `PLAYTEST_CERTIFIED`！
10. **临界值波浪关卡设计与“动脑爽感”铁律（Threshold-Wave Level Design & Smart-Flow Gate）**：
   - **严禁做“傻子闭眼瞎点都能过”的平庸简单关，也严禁做成“单调线性从极简慢慢变难到无解”的呆板曲线！**
   - 玩法规则保持 **100% 纯单核极简（0.5 秒看懂、绝不缝合第二套机制）**，把真正的心思花在 **关卡设计与精妙排布** 上——让玩家在**爽的同时感觉到自己在动脑子、靠自己破局“我很牛逼”**！
   - **临界值波浪起伏曲线（Threshold-Wave Curve，30–40 关正式版）**：
     - **Lv 1（唯一秒懂破冰关）**：保留 15 秒极速上手与 `< 4s` 首爽（守住模拟公测 10 秒定律），让玩家瞬间爱上核心手感；
     - **Lv 2–30/40（临界值上下带自然随机感的波浪起伏）**：绝不线性递增，而是刻意围绕**“恰好需要动脑观察 2–5 秒、找对关键先手就能一举破局引爆爽感”的挑战临界值**上下起伏穿插：
       - **硬核破局峰（临界值上方，约 40–50%）**：瞎点/贪心大概率卡槽或堵死（弱策略胜率 `10%–35%`），但存在清晰可洞察的精妙破口，动脑策略胜率 `85%–100%`；
       - **临界拉扯关（踩在临界值上，约 30–35%）**：需看清 1–2 步节奏（弱策略 `35%–55%`，动脑策略 `95%–100%`）；
       - **节奏调剂关（临界值略下方，约 15–20%）**：穿插于高潮之间释放张力，但仍拒绝无脑白给（弱策略 `50%–65%`），下一关迅速拉回挑战张力。
   - **量化验收铁律**：无头求解器 `scripts/solve_levels.mjs` 必须验证：（a）**100% 确定有解、0 不可恢复死局、30/60/120 Hz 一致**；（b）**双策略分层对比（瞎点/贪心弱策略 vs 动脑规划策略）**，证明 Lv 2+ 绝非无脑通关且全 30 关呈现**真实的波浪起伏（非单调递增、有峰有谷、平均停留在挑战临界值附近）**，配合 `< 300ms` 秒重开与精准复盘提示。
11. **单指极简操控 + 强闪烁聚光灯引导 + 高频连发与叠层打击感铁律（1-Finger Controls, Flashing Onboarding & Layered Impact Juice Gate）**：
   - **单指唯一核心操控（1-Finger Only Core Loop）**：超休闲 H5 严禁多键组合或繁琐按钮切换！单指拖拽/滑动/点击必须闭环 100% 核心玩法；射击类主循环必须为**全自动连续弹幕倾泻**（严禁强迫玩家手动“点一下打一发”），一切副动作能自动化的必须全自动。
   - **强视觉闪烁聚光灯引导（Rich Flashing Spotlight Onboarding）**：首关（及新机制首次登场关）禁止仅靠一行微弱文字敷衍！必须配备**暗幕聚光灯（Spotlight Dim Mask）+ 高频呼吸闪烁发光脉冲环 + 流畅动画指引手势/流动虚线轨迹 + 目标物件本体呼吸高亮**，强视觉手把手带陌生新客爽完首关完整闭环（同时保留一键 `SKIP`）。
   - **高频连发爽感与多声部叠层打击感（Continuous Layered Impact Juice）**：禁止“打 4–5 发就哑火”或安静干瘪的稀疏碰撞！炮台/弹幕/消除类必须呈现**十几至数十发高频连续倾泻或高密度连锁反馈**，配合**多声部防削波 Web Audio 叠层音高爬升音效池（≥ 8 路并发）**、受击闪白、命中微震/屏幕微抖、密集粒子飞溅与分层触觉反馈，让每次操作都有强烈爽感与解压音画回报。
12. **双证放行铁律：内部测试 + 模拟用户公测与病毒营销评审（Dual-Gate Certification: Internal QA + Simulated Open Beta & Viral Marketing Gate）**：
   - **严禁仅凭“工程师视角无 Bug 内测”直接交付！** 任何子项目在提交 `merge_ready` 前，必须同时通过**完整且独立的两大认证门禁**：
     1. **内部测试认证（`PLAYTEST_CERTIFIED`）**：按 `docs/INTERNAL_PLAYTEST_PROTOCOL.md` 验证功能完整性、零 Bug、求解器 0 死局、双包 Save SDK 6/6 及铁律 #8–#11。
     2. **模拟用户公测与病毒营销认证（`OPEN_BETA_CERTIFIED`）**：严格按 `docs/SIMULATED_OPEN_BETA_PROTOCOL.md` 执行——使用 Playwright `recordVideo` 录制**真实时间节奏（无 Agent 思考时延失真）的前 15 秒双端实录视频与高潮整局视频**，搭配 `ffmpeg` 逐秒时间戳拼图与真实时间遥测，交由**全新独立 Codex (`gpt-6.3-astra`, `--surface chat`, `ultra`)** 分别扮演 **3 类真实玩家（严守「黄金前 10 秒定律」：前 3 秒吸睛、前 10 秒必给第一口强爽感，否则直接划走）+ 1 名海外爆款买量与病毒营销专家（评估 3 秒短视频买量停滑率、封面与前 5 秒兑现一致度、社交晒图/裂变传播爆点）** 进行毒舌审片与迭代。
   - **迭代零回归铁律**：凡根据公测/营销建议完成产品迭代后，**必须同时重验并通过内测复审（`PLAYTEST_CERTIFIED`）与公测复审（`OPEN_BETA_CERTIFIED`）**，确保持有双证、绝不引入旧 Bug 回归，方可提交 HQ 合并发布！

---

## 3. Orca 多 Agent 调度速查

> 调用 Orca CLI 时统一使用 `$ORCA_CLI_COMMAND`（本机为 `/home/chiangel/.orca/cli/bin/orca`）。
> **聊天模式铁律**：所有 Codex 智能体严禁使用终端模式，必须通过聊天模式（`--surface chat` 或 Orca 结构化 Chat Worker）启动；速度模式维持默认普通模式（`service_tier = "default"`，不开 Fast）。

- **从 HQ 派发 Codex 执行调研或工具任务（强制非终端聊天模式 `--surface chat` + Ultra 思考 + 普通速度）**：
  > 注意：本机 `orca orchestration worker-start` 当前默认会走终端模式，因此**统一使用 `orca agent launch --surface chat`** 启动所有 Codex 智能体，确保 100% 非终端聊天模式，并通过 `orca orchestration send` 向 HQ 会话回传状态。
  ```bash
  /home/chiangel/.orca/cli/bin/orca agent launch \
    --agent codex \
    --worktree current \
    --surface chat \
    --model gpt-6.3-astra \
    --effort ultra \
    --prompt '请阅读并严格执行 ops/specs/<task>.md，完成后使用 orca orchestration send 汇报 HQ。' \
    --json
  ```
- **创建游戏子项目独立工作区并移交 Gemini Neon 子项目负责人**：
  统一使用 `python3 scripts/dispatch_project.py`（自动从模板生成 `games/<slug>/`、写入 `BRIEF.md`、更新 `ops/ledger.json`，并以 `--surface chat` 创建 Orca 工作区与移交 `antigravity`）。
- **定时爆款调研自动化（每周一次）**：
  Prompt 模板固定维护在 `ops/automation_prompts/scout_weekly.md`（并保留 `scout_daily.md` 兼容指引）。
- **共享开发环境**：
  执行 Node.js / npm / Playwright 命令前加载 `source scripts/env.sh`（已写入 `~/.bashrc`，工具链位于 `/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain`）。
