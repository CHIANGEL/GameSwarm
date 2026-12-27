# Weekly Task (a): GameSwarm Viral Hit Scout Run (Ultra Reasoning)

你是 GameSwarm HQ 的执行侦察兵（Codex `gpt-6.3-astra`，思考强度 `ultra`，普通速度模式，非终端聊天模式）。
请严格按照 `AGENTS.md` 与 `docs/SOP_SCOUT.md` 执行本轮全网爆款游戏深度调研与素材库扩充任务：

## 执行步骤
1. **盘点现有素材库**：
   - 运行 `python3 scripts/vault_cli.py summary` 查看当前已收录的爆款（`Hxxx`）、原子机制（`Mxxx`）与皮囊库（`Sxxx`）。
2. **多信源深度扫描（国内外 + 跨端）**：
   - 必须覆盖以下三大阵地，挖掘 **8~12 款**近期真实走红或经久不衰的高成瘾性爆款候选：
     - **国内小游戏阵地**：微信小游戏畅玩榜/人气榜、抖音小游戏热玩榜/买量爆款（如螺丝/拧螺母、整理/收纳、羊了个羊变体、合成大西瓜/物理合并、塔防割草/肉鸽小游戏、解谜排堵等近期新变种）。
     - **海外 H5 与独立站**：CrazyGames（Trending / Puzzle / Casual）、Poki（Popular）、itch.io（Top HTML5 / Web）、TikTok Mini Games、YouTube Playables。
     - **跨端降维源**：App Store / Google Play 混合休闲益智畅销榜（Hybrid-Casual Puzzle），以及 Steam 近期适合降维成 H5 的病毒式微体量独立游戏（如卡牌/背包整理/桌面博弈/物理堆叠类）。
3. **本质拆解 + 严格程序化判重 + 媒体与平台空缺采集（红线）**：
   - 对每款候选必须拆解透 6 个维度：**3 秒钩子、核心循环、核心爽点（Juice）、核心卡点（Tension）、可抽取的原子机制、H5 化与组合潜力**。
   - **结构化媒体采集**：为每款新入库/更新爆款保存真实封面与实机截图至 `library/media/Hxxx/`，并在 `library/index.json` 的 `media` 字段记录 `cover_image`、`screenshots[]`、`playable_url`（可直接点开试玩的网页链接）、`demo_video_url`（演示/实机视频链接）与 `sources[]`。
   - **目标平台生态空缺核查**：核查每个核心机制在 **CrazyGames / Poki / itch.io / YouTube Playables / TikTok Mini Games** 上的竞争饱和度，更新 `library/platform_landscape.json`（标记 `SATURATED` / `EMERGING` / `WHITE_SPACE` 及依据）。
   - **每款候选入库前必须逐一运行判重脚本**：
     `python3 scripts/vault_dedup.py --title "..." --mechanics "..." --tags "..." --summary "..."`
   - 严格按结果三档处置：
     - `REJECT`（≥ 0.65 或纯换皮）：禁止入库，写入报告的“已去重拦截清单”并说明拦截理由。
     - `MERGE_VARIANT`（0.35~0.65 且有明确高价值微创新）：不新建独立 Hit，将其微创新记录到对应 `library/hits/Hxxx_*.md` 的 `## Notable Variants` 并更新 `library/index.json`。
     - `ACCEPT_NEW`（新骨架 / 新原子机制）：分配递增编号 `Hxxx` 与新原子机制 `Mxxx`，分别写入 `library/hits/Hxxx_<slug>.md`、`library/mechanics/Mxxx_<slug>.yaml`，并更新 `library/index.json`。
   - **皮囊与文化热点扩充**：顺手把调研中发现的高吸量视觉皮囊（区分 `global` 出海高接受度与 `domestic_optional` 国内热梗皮囊）补充进 `library/skins/skin_bank.yaml`。
4. **产出空缺优先组合火花 + 生成图文 HTML 报告 + 校验 + Git 提交**：
   - 写出本轮深度调研报告 `library/reports/<YYYY-MM-DD>_scout.md`，并运行 `python3 scripts/build_scout_html.py` 生成**图文并茂的可交互 HTML 报告**（含平台空缺矩阵、实机图画廊、试玩/视频入口与判重审核表）。
   - 基于目标平台 `WHITE_SPACE` 空缺，提出 **3~5 个组合式创新立项建议**（严格按 `空缺机会 × (机制 A + 机制 B + 原创皮囊)`），同步更新 `ideation/backlog.json` 中最强的 2~3 个候选，**但严禁未经老板 Greenlight 批准提前启动任何开发子项目**！
   - 运行 `python3 scripts/vault_cli.py validate` 确保 **VALIDATION OK**（零错误）。
   - 更新 `ops/ledger.json` 的 `scout_runs` 记录。
   - 使用规范提交信息（前缀 `[scout]`）提交所有素材库、媒体与 HTML 报告改动到当前 `main` 分支。
5. **汇报**：
   - 完成后向 HQ 汇报：本次扫描覆盖范围、新增了哪些 `Hxxx`/`Mxxx`/`Sxxx`、拦截了哪些重复项、以及最推荐的 Top 3 组合式创新候选。
