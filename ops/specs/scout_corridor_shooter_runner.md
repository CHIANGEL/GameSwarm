# 专项调研工单：通道/走廊跑酷射击 × 算术翻门 × 武器进化打僵尸（`scout_corridor_shooter_runner`）

> **触发来源**：老板专项指示（2026-12-28）——现有素材库（`M001–M018`）尚未收录“类《神庙逃亡》通道向前推进 + 吃道具/钻门强化武器 + 射击打僵尸/碾压敌潮”品类，要求先行开展最完备、最深入的全网调研、判重入库与五站空缺扫描，补全素材库；随后由 HQ（Gemini Neon）基于扩充后的素材库产出多个组合式创新立项 Proposal。
> **执行 Agent**：Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`, 普通速度)
> **严守红线**：
> 1. **严禁触碰 `games/` 任何文件**（当前 `001` v5 与 `005` v2 正在独立子 worktree 施工，HQ 主干绝对禁止动 `games/`）。
> 2. **严禁启动任何开发或派发**，也不要 `git push`（本地验证通过后提交到 `main` 即可，由 HQ 审核后统一推送）。
> 3. **绝不灌水**：严格双轮运行 `python3 scripts/vault_dedup.py`；把同骨架纯换皮（例如无数个火柴人 `×2` 算术门换皮）全部拦截或仅提炼有证据的微创新并入 `variants`，只把**真正正交、可独立复用的原子机制**新增入库！

---

## 一、调研范围与深度目标（必须全网覆盖、交叉核证）

请系统调研以下四大细分分支，覆盖**微信小游戏、抖音小游戏、App Store / Google Play、Poki、CrazyGames、itch.io、YouTube Playables、TikTok Mini Games（仅观察题材，低置信不加分，牢记 2026-08-28 停收 H5）及 Steam 微独立灵感**：

1. **分支 A · 射击翻门 / 算术增益门走廊射击（Shoot-to-Flip Gate-Runner Shooter）**
   - 核心参考：***Last War: Survival*** 前线通道玩法、***Age of Origins / Evony / Top War*** 同源买量通道打僵尸玩法、国内微信/抖音热玩同类（如《左右移动打僵尸》《最后一战》《通道突围》等可公开核证样本）、***Arrow Fest / Bridge Shooter*** 变体。
   - 必须拆透的爽点机制：**开枪把红门（`-5` / `÷2`）打翻成蓝门（`+15` / `×2`）** 的“射击即投资”抉择、打爆滚动油桶抢高级枪械/队友、双门二选一时的走位贪心与风险博弈、关底 Boss 火力倾泻压迫感。
2. **分支 B · 武器组装进化跑酷（Weapon Craft / Tier Evolution Runner）**
   - 核心参考：***Weapon Craft Run***、Poki 的 ***Guns Guns Guns***、***Gun Sprint / Weapon Evolution*** 类。
   - 必须拆透的爽点机制：通道吃属性门（射速 / 射程 / 弹道数 / 年代进化）触发**肉眼可见的枪械形态阶梯进化**（手枪 → 冲锋枪 → 散弹 → 加特林 → 未来激光炮）、配件拼装可视化成长、终点靶场/奖励墙连爆拆解爽感。
3. **分支 C · 三道《神庙逃亡》式末日僵尸通道跑酷射击（Lane-Switch Zombie Survival Runner）**
   - 核心参考：***Into the Dead 2（勇闯死人谷 2）***、***Zombie Tsunami / Zombie Rush / Subway-style Shooter*** 网页及移动端代表。
   - 必须拆透的爽点机制：三道/多道高速切换闪避尸潮与路障 + 有限弹药/沿途补给箱拾取 + 环境掩体/油桶引爆清屏 + 临场压迫感。
4. **分支 D · 乘数门兵潮炮台 / 反向通道推进（Multiplier-Gate Crowd Cannon & Steam 可降维灵感）**
   - 核心参考：***Mob Control***、***Count Masters***（及其在 Poki/CrazyGames 的网页变体如 *Count War*、*Count Control Legends*）、以及 Steam 平台上适合降维进 H5 通道射击的微创新机制（如武器合成进化树、轨道掩体/子弹时间/弹道折射/可破坏体素护甲墙等，严禁盲目大而全，只收能真正改变玩家下一秒操作的原子规则）。

---

## 二、结构化交付物与严格校验清单

1. **双轮判重与证据归档**：
   - 对全部收集到的候选样本（建议 16–24 个代表性跨平台样本）逐一运行 `python3 scripts/vault_dedup.py`，保存完整原始输入与机器+人工判定日志至 `library/reports/2026-12-28_corridor_evidence/dedup.json` 与 `samples.json`。
   - 从 `M019` / `H019` / `S018` 起顺延编号（先检查 `library/index.json` 当前最大编号确认无冲突！），只为**机制骨架真正独立**的核心爆款建新主档，其余同核改皮合并为 `variants` 或 `REJECT`。
   - 同步扩充 `library/mechanics/`、`library/hits/`、`library/skins/skin_bank.yaml`（新增 3–4 套高辨识度、避开 Poki `#83FFE7` 薄荷绿、适合 Three.js/2.5D 程序化低包体实现的欧美/全球向新皮囊，例如非写实暗黑僵尸、而是阳光卡通/科幻玩具/蒸汽机械/萌系史莱姆等过审友好题材！）与 `library/index.json`。
2. **五平台空缺矩阵扩充（`library/platform_landscape.json`）**：
   - 对本次新增的每一条原子机制（`M019+`），逐一核查 **CrazyGames（英文 sitemap）、Poki（全目录与 Shooting/Gun/Running 分类页）、itch.io（HTML5 浏览器作品）、YouTube Playables（Radar 英文地图与直链截图）、TikTok Mini Games（公开榜，标明低置信且已停收 H5 勿直投）**。
   - 明确回答老板最关心的核心问题：**“在 Poki / CrazyGames / YouTube Playables 上，哪些通道射击细分玩法已经拥挤（如火柴人 `Count Masters` 换皮），哪些细分能力或跨品类组合仍然是明显的 `WHITE_SPACE` 或品质空缺？”**
   - 针对关键竞品截取/留存实证对比图至 `library/reports/2026-12-28_corridor_evidence/`。
3. **结构化真实媒体库与图文 HTML 报告**：
   - 为每个新增主档 `H019+` 在 `library/media/Hxxx/` 留存 **1 张封面 + 2 张真实实机截图**，并在 `library/index.json` 写入真实可核的来源链接、试玩入口与演示视频链接（仅供调研参考，严禁入游戏发行包）。
   - 使用 `python3 scripts/build_scout_html.py`（如需轻量增强以支持本专题筛选或对比卡片，可小幅维护并保持向后兼容）生成图文并茂的可视化报告：
     - `library/reports/2026-12-28_scout_corridor_shooter.html`
     - `library/reports/2026-12-28_scout_corridor_shooter.md`
   - 使用 Playwright（记得 `source scripts/env.sh`）验证生成的 HTML 在桌面与手机视口 **0 破图、0 报错**！
4. **组合方向原始素材观察（把最终立项 Proposal 留给 HQ）**：
   - 在报告末尾附上 **3–4 条“机制互补与 H5 降维可行性观察”**（重点分析：3D 透视走廊/伪 3D Canvas 2.5D 渲染成本、60fps `deltaTime` 与 `< 2MB` 包体策略、触屏单手左右滑手感要点、以及和库中已有机制如 `M010` 顺序加乘 / `M015` 耗钉补盘 / `M016` 格位增幅 / `M006` 背包构筑 / `M003` 体素剥离的化学反应），**暂不写进 `ideation/pitches/` 也不启动开发**；可把观察到的高潜组合要点同步记入报告供 HQ（Gemini Neon）统筹筛选后正式拟定 Proposal 呈报老板。
5. **台账与校验**：
   - 更新 `ops/ledger.json` 的 `scout_runs` 记录本次专项侦察摘要。
   - 运行 `python3 scripts/vault_cli.py validate` 确认返回 **`VALIDATION OK`**。
   - 核验 `git status` 确认 `games/` 零改动，提交到本地 `main`（commit 前缀 `[scout]`），**不要 `git push`**。
6. **回传 HQ**：
   - 完成后务必运行：
     ```bash
     /home/chiangel/.orca/cli/bin/orca orchestration send \
       --to orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85 \
       --type status \
       --subject '[scout-corridor-shooter] Corridor Runner-Shooter & Weapon Evolution Scout Complete' \
       --body '<包含本地 commit、新增 H/M/S 编号、判重统计、五站空缺核心结论与 HTML/MD 报告路径>' \
       --json
     ```
