# 任务 (a) SOP：爆款游戏定时调研、本质拆解与素材库判重

本 SOP 规范由 HQ（Gemini Neon）下发给 **Codex (`gpt-6.3-astra`)** 执行的定时调研任务，目标是让 `library/` 持续吸收真正具备高价值的**新机制、新爽点、新爆点**，同时杜绝重复灌水。

---

## 1. 扫描信源矩阵（国内外 + 跨端）

每次调研必须覆盖至少 2~3 个不同信源，避免视野单一：
1. **国内小游戏阵地**：微信小游戏畅玩榜/人气榜、抖音小游戏热玩榜/买量榜、GameLook / 点点数据 / DataEye 近期小游戏拆解文章。
2. **海外 H5 与独立站**：CrazyGames（Trending / New / Puzzle）、Poki（Popular）、itch.io（Top HTML5 / Web / Game Jam 热门）、YouTube Playables、TikTok Mini Games。
3. **跨端爆款降维源**：App Store / Google Play 混合休闲益智畅销榜（Hybrid-Casual Puzzle）、Steam 近期病毒式小体量独立游戏（如《Balatro》《Suika Game》《Backpack Battles》《Buckshot Roulette》等可降维 H5 化的强循环玩法）。

---

## 2. 本质拆解框架（必须回答的 6 个问题）

严禁只抄简介！每款拟入库游戏必须拆解到以下 6 个维度：
1. **3 秒钩子（Hook）**：玩家打开前 3 秒看到什么画面、做什么动作就立刻理解规则？
2. **核心循环（Core Loop）**：用 `输入 → 规则变换 → 正反馈 → 风险升级` 一句话写出最小闭环。
3. **核心爽点（Juice / Dopamine）**：为什么玩着解压/停不下来？（物理流沙、连锁消除、清屏炮击、整理强迫症、数值暴涨、音画节奏等）
4. **核心卡点（Tension / Cliffhanger）**：什么机制让玩家在中后期觉得“就差一步就过”？（有限槽位、隐藏信息/盲盒、空间堵塞、倒计时、资源博弈等）
5. **可抽取的原子机制（Atomic Mechanics）**：抽象成脱离题材的通用规则单元，检查是否可复用现有 `Mxxx`，或值得新建一个 `Mxxx` 原子机制卡。
6. **H5 化与组合潜力**：是否适合用 Canvas / PixiJS / Three.js 低成本实现？与素材库里哪些现有机制组合最可能产生化学反应？

---

## 3. 严格判重流程（红线）

> **核心原则**：素材库按**“底层机制骨架”**判重，而不是按“游戏名字或美术皮囊”判重！

每次发现候选爆款后，**入库前必须执行**：

```bash
python3 scripts/vault_dedup.py \
  --title "<游戏名>" \
  --mechanics "<逗号分隔的机制ID或关键词>" \
  --tags "<逗号分隔的玩法标签>" \
  --summary "<一句话核心玩法描述>"
```

根据脚本输出的相似度评分与人工复核结果，严格执行三档处置：

| 判定级别 | 标准 | 处置动作 |
| :--- | :--- | :--- |
| **REJECT（完全重复 / 纯换皮）** | 相似度 ≥ 0.65，且核心循环、约束机制与爽点与库内某条目本质相同（仅换皮肤或数值微调） | **禁止新增条目**！在当次调研报告的“已去重拦截列表”中记录一行原因即可 |
| **MERGE_VARIANT（微创新变体）** | 底层骨架相同（相似度 0.35~0.65），但在表现层或局部规则上有明确高价值微创新（例如把“色块推向出口”改成“色块推向管道灌流沙”） | **不新建独立 Hit 档案**；更新对应现有 `library/hits/Hxxx_*.md` 的 `## Notable Variants` 段落，并将新发现的微创新亮点补充进 `index.json` |
| **ACCEPT_NEW（新爆款/新机制）** | 相似度 < 0.35，或引入了库内尚未收录的新原子机制/新爽感引擎 | 分配新编号 `Hxxx`（以及必要时的新原子机制 `Mxxx`），写入 `library/hits/`、`library/mechanics/` 与 `library/index.json` |

---

## 4. 产出物清单与验收标准

每次定时调研运行完成后，必须产出并提交以下内容：
1. **结构化媒体沉淀**：为每款新收录或更新的爆款抓取/保存真实封面图与实机截图至 `library/media/Hxxx/`，并在 `library/index.json` 的 `media` 字段结构化记录：`cover_image`、`screenshots[]`、`playable_url`（可直接点开试玩的原站/网页链接）、`demo_video_url`（演示视频或 YouTube/B站实机视频链接）与 `sources[]`。
2. **目标平台生态空缺更新（White-Space Audit）**：更新 `library/platform_landscape.json`，标注每个原子机制（`Mxxx`）在 **CrazyGames / Poki / itch.io / YouTube Playables / TikTok Mini Games** 上的竞争饱和度（`SATURATED` / `EMERGING` / `WHITE_SPACE`）与代表竞品，明确指出当前最大的错位切入机会。
3. 若有 `ACCEPT_NEW`：新增 `library/hits/Hxxx_<slug>.md` 及对应 `library/mechanics/Mxxx_<slug>.yaml`（如有新机制），并更新 `library/index.json`。
4. 若有 `MERGE_VARIANT`：更新已有 Hit 档案的变体记录与 `library/index.json`。
5. 顺手补充有价值的皮囊灵感（如有）到 `library/skins/skin_bank.yaml`。
6. 生成 Markdown 报告 `library/reports/YYYY-MM-DD_scout_<run>.md`，并运行：
   ```bash
   python3 scripts/build_scout_html.py --report library/reports/YYYY-MM-DD_scout_<run>.md
   ```
   产出**图文并茂的可交互 HTML 调研展示页**（含目标平台空缺热力矩阵、实机大图画廊、一键跳转试玩/视频演示、判重审核表）。
7. 运行校验命令确认零报错：
   ```bash
   python3 scripts/vault_cli.py validate
   ```
8. 更新 `ops/ledger.json` 的 `scout_runs` 记录并提交 Git（前缀 `[scout]`）。
