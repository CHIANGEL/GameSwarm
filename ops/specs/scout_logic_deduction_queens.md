# Task (a) Specialist Scout: 「找猪 / LinkedIn Queens / Star Battle」区域逻辑推理品类深度调研与素材库扩充

你是 GameSwarm HQ 派发的专项爆款侦察兵（Codex `gpt-6.3-astra`，思考强度 `ultra`，普通速度模式，非终端聊天模式）。
老板提出了一个非常经典的新游戏方向——**「找猪」类网格逻辑推理（每行 1 个、每列 1 个、每色区 1 个、通常八邻域不相邻，类似数独又比数独门槛低得多、节奏快得多）**。HQ 已核查 `library/index.json` 并运行 `vault_dedup.py`（得分 `0.108`，`ACCEPT_NEW`），确认素材库目前**完全空白**，现正式下发专项深度调研任务！

请严格遵守 `AGENTS.md`、`docs/SOP_SCOUT.md` 与 `library/SCHEMA.md` 执行以下 5 步：

---

## 1. 深度品类与国内外变种扫描
必须覆盖国内外与跨端信源，彻底摸清这一赛道及核心变种：
1. **核心母体与经典变种（去重归类！）**：
   - **国内微信/抖音小游戏爆款**：“找猪 / 抓小猪 / 每日找猪 / 找皇冠 / 动物排雷”等本土化萌宠换皮与每日一题/关卡制变体。
   - **海外现象级引爆点**：**LinkedIn *Queens***（全球破圈源头）、**World Puzzle Championship *Star Battle***（1-Star / 2-Star / 3-Star 多星进阶）、**Netflix *Starstruck***、***Two Not Touch***、独立网页站（`playqueensgame.com`、`starbattleonline.com`、`queensultimate.com` 等）为何高留存、有哪些手感微创新（自动划叉 Auto-X、拖拽连划、冲突高亮、无猜唯一解生成）。
2. **高价值相邻逻辑网格机制（甄别是否值得作为独立新机制 `Mxxx` 入库）**：
   - 例如：**LinkedIn *Tango* (Binairo / 0h h1 平衡符号约束)**、***Tents and Trees*（帐篷与树：行列计数 + 邻接配对 + 不相邻）**、***Nonogram / Picross*（数织：行列连续段线索画像素图）**、**Steam *14 Minesweeper Variants* / *Tametsi*（规则叠加逻辑排雷）**、***Murdle* / 每日逻辑矩阵**。
   - 对每一款拟入库候选**必须逐一运行 `python3 scripts/vault_dedup.py`**！
   - **判重铁律**：`找猪`、`LinkedIn Queens`、`Netflix Starstruck`、`1-Star Star Battle` 底层骨架完全一致，**严禁拆成 4 个重复 Hit 灌水**！应归并为一个权威核心档案 **`H012`** + 原子机制 **`M012`**（并在 `variants[]` 与档案正文中详细记录 2-Star/3-Star、自动划叉、找猪萌宠皮囊、连胜打卡等全部变体）；只有真正具备不同约束/决策骨架的相邻品类（建议精选 2~3 个最具 H5 爆款与组合潜力的，如 `M013` / `M014`）才独立入库为 `H013`/`H014`！

---

## 2. 5 大目标发布平台生态空缺核查（White-Space First）
实际联网核查 **CrazyGames、Poki、itch.io、YouTube Playables、TikTok Mini Games** 这 5 个目标发布平台上，针对本次新增的 `M012`（找猪 / Queens / Star Battle）及新增的相邻逻辑原子机制：
- 核实每个平台上究竟是 **`WHITE_SPACE`**（明显空缺）、**`EMERGING`**（刚冒头/粗陋网页版）还是 **`SATURATED`**（已有精品霸榜），收集真实代表作与链接证据！
- 特别回答老板最关心的问题：**LinkedIn / 微信小游戏上极度上头的“找猪 / Queens”，在 CrazyGames、Poki、YouTube Playables 上到底有没有高质量卡通精品？真正的结构性空缺在哪里？**
- 将新机制的 5 平台评估完整补充进 **`library/platform_landscape.json`**，并视实测结果更新 `top_whitespace_opportunities`。

---

## 3. 结构化媒体库沉淀（图文并茂 + 原站试玩 + 视频）
- 为本次新增的每一款 `Hxxx` 抓取真实封面图与 1~2 张实机截图存入 **`library/media/Hxxx/`**（校验为有效图片、非 HTML 报错页、单图尽量 `< 300 KB`）。
- 在 `library/index.json` 的 `media` 字段结构化写入：`cover_image`、`screenshots[]`、`playable_url`（可直接点开试玩的网页链接！）、`demo_video_url`（实机演示/解说视频链接）与 `sources[]`。
- 同步补充 1~2 套极度适配“找猪 / 网格逻辑 + 海外欧美卡通审美”的原创视觉皮囊到 **`library/skins/skin_bank.yaml`**（如阳光农场找懒猪 / 甜品店躲藏小猫 / 童话森林露营等，明确避开 Poki `#83FFE7` 撞色）。

---

## 4. 组合式创新立项候选（仅入 `ideation/backlog.json`，严禁启动开发！）
基于 `M012`（找猪/区域排他推理）与素材库现有机制（`M001`–`M011`）或本次新机制，设计 **2~3 个高胜率“组合式创新”候选**写入 `ideation/backlog.json`（按 6 维 30 分制评分，含 `platform_whitespace`），思考方向示例（仅供参考，请基于真实平台空缺自由发挥更强创意）：
- 如何解决纯逻辑推理对休闲玩家“爽感不够炸裂 / 偏静态”的短板？（例如：`M012 找猪区域排他` + 每次锁定小猪触发连击爆破/种田收获/护符倍率构筑 `M010` / 限时连猜解压 Juice / 3D 可翻转积木岛面找猪等！）
- **严禁**调用 `dispatch_project.py` 或创建任何 `games/` 目录！

---

## 5. 生成图文 HTML 报告、全量校验、提交并回报 HQ
1. 撰写专项深度调研报告 **`library/reports/2026-12-28_scout_logic_deduction.md`**（含国内外“找猪 / Queens / Star Battle”全景拆解、全部主流变种对比表、判重记录、5 大目标平台空缺结论与 Top 组合立项火花）。
2. 运行 **`python3 scripts/build_scout_html.py --out library/reports/2026-12-28_scout_logic_deduction.html`**（并验证所有新增媒体图片在 HTML 中存在且无破图）。
3. 运行 **`python3 scripts/vault_cli.py validate`** 确保 `VALIDATION OK`（零错误）。
4. 更新 **`ops/ledger.json`** 的 `scout_runs` 记录。
5. 提交到 `main`（commit 前缀 `[scout]`，不要触碰 `games/` 目录，不要 push `CHIANGEL/games`）。
6. 完成后立刻用以下命令通知 HQ：
   ```bash
   /home/chiangel/.orca/cli/bin/orca orchestration send \
     --to orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85 \
     --type status \
     --subject '[scout-logic-queens] 找猪/Queens/Star Battle 专项调研与素材库扩充完成' \
     --body '<汇总：新增Hxxx/Mxxx/Sxxx清单、合并变体与判重拦截数、5大目标平台对找猪/Queens的真实空缺结论、HTML报告路径、以及最推荐的Top 2-3组合立项候选>' \
     --json
   ```

Placement: this machine (local), the user requested it.
