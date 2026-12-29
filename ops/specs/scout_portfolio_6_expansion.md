# 专项调研工单：十款旗舰产品矩阵扩容调研——补全六大高留存空白品类（`scout_portfolio_6_expansion`）

> **触发来源**：老板战略指示（2026-12-29）——在现有 4 个进行中/已上线项目（`001` 滑块3D体素炮、`005` 一笔画四则灯市、`012` 三道限弹突围射击、`013` 翻门进化体素Boss）基础上，**再立 6 个全新项目凑齐 10 款旗舰矩阵**，要求先做全网深度调研与五平台空缺扫描，补全素材库盲区，再由 HQ（Gemini Neon）统筹筛选并产出 6 份高区分度组合式创新 Proposal。
> **执行 Agent**：Codex (`gpt-6.3-astra`, `--surface chat`, `--effort ultra`, 普通速度)
> **严守红线**：
> 1. **严禁触碰 `games/` 任何文件**（`013-voxel-gate-blitz` 等子项目正在独立 worktree 施工，HQ 主干绝对禁止动 `games/`）。
> 2. **严禁启动开发、派发子项目或写入 `ideation/pitches/`**，也不要 `git push`（本地验证通过后提交到 `main` 即可，由 HQ 审核后统一产出 6 份立项包并推送）。
> 3. **绝不灌水**：严格双轮运行 `python3 scripts/vault_dedup.py`；凡与库中已有 `M001–M022` 同骨架的换皮一律拦截或合并为 `variants`，只把**真正正交、可独立复用的新原子机制**新增入库（从 `M023` / `H023` / `S022` 起顺延，务必先核对 `library/index.json` 当前最大编号防冲突！）。

---

## 一、调研范围：扫描素材库尚未覆盖的 6 大海内外吸金/高留存大类

请全面扫描 **微信小游戏、抖音小游戏、App Store / Google Play（AppMagic 畅销/下载榜）、Poki、CrazyGames、itch.io、YouTube Playables、TikTok Mini Games（仅题材观察、低置信不加分，停收 H5 勿直投）及 Steam 轻独立降维灵感**，重点攻克以下 6 个与现有 4 款游戏完全不同品类维度的新机制家族：

1. **分支 A · 六边形/柱状彩色叠片自动吸合连消（Hexa Stack Cascade Sort）**
   - 参考样本：***Hexa Sort***（Lion Studios）、***Stacky Hexa / Color Hexa***、微信/抖音同类叠牌连消。
   - 核心拆解：把多色叠片拖放到六边形邻格后触发同色自动翻叠吸合，达阈值（如 10 片）清栈并引发连锁翻叠；核查与现有 `M008`（摆块清整行整列）的正交性。
2. **分支 B · 托盘打包 / 颜色盒自动吸合装箱（Tray-Pack / Coffee Pack Logistics）**
   - 参考样本：***Coffee Pack***、***Drink Pack / Cup Jam***、***Box Pack Sort*** 等 2025–2026 混合休闲黑马。
   - 核心拆解：在有限桌面放入装有不同颜色物品的托盘，相邻托盘同色自动互吸归整，凑齐整盒自动打包发走腾空；核查其与 `M001`（车位队列）及分支 A 的核心区别。
3. **分支 C · 单指割草生存竞技场（Bullet-Heaven / Auto-Shooter Survivors Arena）**
   - 参考样本：***Vampire Survivors***、***Survivor.io（弹壳特攻队）***、***Brotato*** 及 Poki/CrazyGames 热门网页割草代表。
   - 核心拆解：360° 单指/摇杆走位风筝怪潮 + 定时自动开火 + 拾取经验晶石升级三选一 + 武器/被动组合进化超武；核查 H5 轻量化（<2MB、3–5 分钟短局高潮）与现有走廊射击 `M019–M021` 的完全正交性。
4. **分支 D · 毛线/织带/箭头/绳结空间解绕（Knit / Yarn / Rope / Arrow Spatial Untangle）**
   - 参考样本：***Knit Out / Wool Sort***（2025 爆火织物抽线消除）、***Tangle Master 3D***、***Arrow Out / Snake Escape***（微信/抖音霸榜脱困解绕）。
   - 核心拆解：观察交织阻挡或无遮挡指向，一指抽取/解开纠缠结构，丝滑抽出并解放底层；核查与 `M004`（移除支点揭板）的边界，剔除纯同核样本，只提炼真正正交的空间解绕/抽线机制。
5. **分支 E · 物理挖沙引流 / 钻地切割（Physics Sand-Cut / Gravity Digging）**
   - 参考样本：***Sand Balls***、***Where's My Water?***、***Dig This / Cut the Rope*** 现代 H5 物理变体。
   - 核心拆解：单指直接划开泥土/沙层形成自定义重力通道，引导球群/水流避开陷阱、触碰倍增或机关抵达终点；核查 Canvas 2D / 位图掩码物理在纯离线 H5 中的性能与手感可行性。
6. **分支 F · 3D 弹射合大 / 多球连弹破砖（Aimed Shoot-Merge / Multi-Ball Brick Cascade）**
   - 参考样本：***Chain Cube 2048 3D***（弹射物理碰撞合大）、***Ballz / Bricks Breaker Quest / Holedown***（蓄力连发几十颗球疯狂弹跳清屏，注意与 `M015` Peglin 单发碰钉补盘的差异对比！）、***Slice Master*** 等 3 秒爽感街机动作核。
   - 核心拆解：重点甄别哪些具备高 H5 爽感上限、且在 Poki/CrazyGames 仍有明显组合创新空间的新原子机制（如与 `M007` 碰撞合成或 `M015` 碰钉严格判重，绝不重复建档！）。

---

## 二、结构化交付物与严格校验清单

1. **双轮判重与证据归档**：
   - 对全部收集到的候选样本（建议 20–30 个跨平台代表样本）逐一运行 `python3 scripts/vault_dedup.py`，保存完整原始日志至 `library/reports/2026-12-29_portfolio_evidence/dedup.json` 与 `samples.json`。
   - 先核对 `library/index.json` 当前最大编号（当前为 `M022` / `H022` / `S021`），从 `M023` / `H023` / `S022` 起顺延，只为**真正正交且经市场验证**的 4–6 个新核心机制建新主档，其余同核变体严格合并至已有或新建主档的 `variants` 或 `REJECT`。
   - 同步扩充 `library/mechanics/`、`library/hits/`、`library/skins/skin_bank.yaml`（新增 4–6 套**欧美海外审美友好、亮色高饱和卡通/玩具/阳光奇幻风格、避开 Poki `#83FFE7` 薄荷绿、适合纯离线 Canvas 2D / Three.js 程序化实现**的新皮囊）与 `library/index.json`。
2. **五平台空缺矩阵扩充（`library/platform_landscape.json`）**：
   - 对本次新增的每一条原子机制（`M023+`），逐一核查 **CrazyGames、Poki、itch.io、YouTube Playables、TikTok Mini Games（低置信不加分）**，并附可核验原站链接与证据截图至 `library/reports/2026-12-29_portfolio_evidence/`。
   - 同时对全库（`M001–M028`）输出一份**“十款旗舰矩阵·六席扩容空缺全景对比表”**：把库里原本就是 `WHITE_SPACE` 的高潜王牌（如 `M005` 四站全空白抓大鹅、`M022` Poki 空缺后置发兵、`M015` Poki 空缺碰钉补盘、`M006` 背包塔防、`M017` 黑洞扩径吞噬）与本轮新入库机制（`M023+`）拉齐同台对比，清晰标出哪些最适合与现有 4 款游戏（`001`/`005`/`012`/`013`）形成**零品类重叠**的 10 款梦幻矩阵！
3. **结构化媒体库与图文并茂 HTML 报告**：
   - 为每个新增主档 `H023+` 在 `library/media/Hxxx/` 留存 **1 张封面 + 2 张真实实机截图**，写入 `library/index.json` 的真实来源、试玩与演示视频链接。
   - 使用 `python3 scripts/build_scout_html.py` 生成可视化图文报告：
     - `library/reports/2026-12-29_scout_portfolio_expansion.html`
     - `library/reports/2026-12-29_scout_portfolio_expansion.md`
   - 使用 Playwright（先 `source scripts/env.sh`）验证生成的 HTML 在桌面与手机视口 **0 破图、0 报错**！
4. **为 HQ 提供“6 席扩容组合池原始素材建议”（最终 6 份正式 Proposal 与生图由 HQ 统筹定稿）**：
   - 在 MD/HTML 报告末尾附上 **6–8 个互不重叠品类维度的组合创新方向观察**（覆盖：解谜整理、物理解压、策略构筑、动作割草、兵潮攻防、街机弹射/叠牌），每条写明：`推荐机制组合 A + B`、`目标平台空缺依据`、`与 001/005/012/013 的差异化`、`纯离线 H5 实现复杂度与核心风险`，并**避免偏干枯纯数独推理类**（老板已明确淘汰过 `006` 找猪纯推理，偏好强操作反馈、高视觉爽感、3 秒秒懂、欧美明亮卡通画风！）。
   - **不要创建 `ideation/pitches/`，不要启动开发**。
5. **台账与校验**：
   - 更新 `ops/ledger.json` 的 `scout_runs`。
   - 运行 `python3 scripts/vault_cli.py validate` 确认返回 **`VALIDATION OK`**。
   - 核验 `git status` 确认 `games/` 零改动，提交到本地 `main`（commit 前缀 `[scout]`），**不要 `git push`**。
6. **回传 HQ**：
   - 完成后运行：
     ```bash
     /home/chiangel/.orca/cli/bin/orca orchestration send \
       --to orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85 \
       --type status \
       --subject '[scout-portfolio-6] 10-Game Portfolio Expansion Scout Complete' \
       --body '<包含本地 commit、新增 H/M/S 编号、双轮判重统计、全库高潜空缺对比 Top 6-8 方向与 HTML/MD 报告路径>' \
       --json
     ```
