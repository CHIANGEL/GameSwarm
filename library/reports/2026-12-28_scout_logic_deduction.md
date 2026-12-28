# 找猪 / Queens / Star Battle 到了哪些平台？

2026-12-28 UTC · GameSwarm HQ 专项侦察 · [图文报告与试玩入口](2026-12-28_scout_logic_deduction.html) · [逐项判重输入与结果](2026-12-28_evidence/dedup.json) · [五站矩阵](../platform_landscape.json)

**优先验证 Poki 上的“同题不同收成”。** CrazyGames 已有奶牛、猫咪，YouTube Playables 已有鸭、狗、虫和羊。卡通表现已有成熟样本，公开证据不足以断言哪款手感最好或持续占榜。Poki 的英文样本未核到同构精品，是三站里最值得先查的空缺。把小猪换成别的动物并不能拉开距离。**C006 风车麦收队**让两次正确确认的先后影响收成，保留唯一终盘，也给同一题第二种目标。

本轮 **26 项判重 → 3 个独立主档、10 项微创新合并、9 项重复拦截、4 项观察**。新增 H012–H014、M012–M014、S012–S013。C006–C008 只进候选池。下列分数是选题判断，未做游戏开发、留存实验或送审。

## 一分钟看懂一星盘

| [小猪逻辑 · 接力](https://z2441520172-afk.itch.io/piggy-logic) | 同作普通关 |
| --- | --- |
| <img src="../media/H012/screen_1.png" alt="接力盘，四猪已落位" width="230"> | <img src="../media/H012/screen_2.png" alt="普通关，还缺两只猪" width="230"> |
| 只剩第 4 行、第 4 列没猪，双击交点。 | 还空着第 4、5 行和第 1、3 列。绿色只能用第 4 行第 3 列，第 5 行第 1 列随之确定。 |

第一步只找空行空列，第二步才需要读色区。更难的盘里，某一区的全部候选如果挤在同一行，就能划掉这一行的所有区外格。玩家能先做出确定的排除，再发现正确落点。比数字盘少了选数操作，难度仍取决于盘面。

### 从纸笔赛事到日题与闯关

- **源头**　[出题人资料](https://krazydad.com/starbattle/)和[Grandmaster Puzzles](https://www.gmpuzzles.com/blog/2023/01/star-battle-by-thomas-snyder-10/)将 Star Battle 追溯到 Hans Eendebak 为 2003 年世界谜题锦标赛设计的题型。纽约时报采用的名称是 [Two Not Touch](https://krazydad.com/twonottouch/)。
- **海外传播**　[LinkedIn 首发阵容](https://www.linkedin.com/news/story/linkedin-news-introduces-games-6715874/)将单星规则做成 Queens。独立站提供反复练习，移动端换成易读的宠物形象。[Oakever Meowdoku](https://play.google.com/store/apps/details?gl=US&hl=en-US&id=com.oakever.meowdoku)处于 Google Play 1000 万以上下载档，规则明确包含八邻禁和三次试错。
- **回访证据**　[LinkedIn 2026 年 Wend 公告](https://news.linkedin.com/2026/LinkedIn-AnnouncesWend)披露全体游戏玩家次日回访 86%，七天后仍玩 82%。口径覆盖全产品线和已有玩家，无法据此估算 Queens 单品或新客留存。每日同题、提问式提示、分享用时、无限练习可分别降低重返、卡住、交流和再开局的成本，这些解释仍待验证。
- **国内核查**　[微信小游戏热门样本](https://gamehot.makegame.store/en/minigames?platform=wechat&chart=popular)与[抖音热门样本](https://gamehot.makegame.store/en/minigames?platform=douyin&chart=popular)当日公开数据分别取到 100 和 98 条。未找到足以证实“找猪 / 每日找猪 / 找皇冠 / 动物排雷”这些确切名称在两端霸榜的记录。微信按[猫咪数独账号](https://www.taptap.cn/moment/846664445936534377)及[规则短片](https://www.taptap.cn/moment/866751266473119485)确认同核。抖音[每行每列各一只猫](https://www.douyin.com/video/7714678503186189619)的公开索引提及 200 关，直访遇验证，仅作线索。可复核的中文猪版见上图。玄之网络[《抓小猪》](https://www.taptap.cn/app/656723/all-info)实际是点三个相同物品消除。

### 只建一个 H012，哪些设计值得留下？

| 版本与信源 | 规则或交互差异 | 对应判断 |
| --- | --- | --- |
| [LinkedIn Queens](https://www.linkedin.com/help/linkedin/answer/a6269510) / [Netflix Starstruck](https://help.netflix.com/en/node/747784896099428) / 一星 | 行、列、区各一，目标不碰边角。Queens 可开自动叉、自动检查、红纹警示、撤销，提示能指向区域 | 远对角可共存，别套用国际象棋整条斜线排他。Netflix 只换星标不另立项 |
| [二星、三星题库](https://krazydad.com/starbattle/) / Two Not Touch | 题库常用 8×8 一星、10×10 双星、14×14 三星。每个 2×2 至多一星 | k 大于 1 时第一星不能封整行。两行需容 2k 星，长条与窄区决定容量 |
| [Piggy Logic](https://z2441520172-afk.itch.io/piggy-logic) / [Find The Cow](https://www.crazygames.com/game/find-the-cow-lqn) | 猪版先教单格收尾，三盘接力不限时。牛版单点排除、双击揭晓、三心容错 | 将草稿动作与正式提交分开，误触不该破坏整盘 |
| [牛独](https://www.taptap.cn/app/936733) / [魔性消消消双牛](https://www.taptap.cn/moment/851102542455639605) | 前者 2402 关、4 至 11 阶、滑动划叉、双日题可补签。后者双牛、12 种纹样、提示说明理由 | 双击识别仍有运营反馈。用纹理、轮廓和大热区保护读盘 |
| [Paper Queens](https://etched-elk.itch.io/paper-queens) / [Crown Logic](https://lexostudio.itch.io/crown-logic) | 长按问号、拖叉、周内升阶、周礼、连胜和分步解释 | 问号是暂定，叉是排除，自动叉随撤销重算。彩色区要能靠花纹读懂 |
| [Play Queens Game](https://www.playqueensgame.com/) | 每日多尺寸、计时、无限、排名，登录追踪连胜 | 让同题比较与连续刷关各有入口 |
| [Star Battle Online](https://starbattleonline.com/) | 一星入门、经典双星、日历、连胜。网站声明题目唯一且免猜 | 唯一解和免猜须分两次检查，不能以题库自述代替验题 |
| [Queens Ultimate](https://queensultimate.com/) | Daily Mini 提供三道小题，另有 Daily Max、Unlimited、Archive | 先给一个能收尾的小目标，重度玩家再延长 |

**内容质量门槛**　计解时找到第二个终盘即拒绝。再仅用允许的推理步骤重放，若仍需假设分支，就不能发为免猜新手题。提示先圈相关行区，再解释容量或相邻冲突，最后才给落点。Auto-X 只替玩家执行已确定的排除。冲突高亮指出违反哪条规则，避免把暂时未能推导的候选直接判错。

## 五站供给与结构性空缺

截至本轮抓取，W 表示 `WHITE_SPACE`，即公开样本未核实完整机制。E 表示 `EMERGING`，已有产品或强近邻。S 表示 `SATURATED`，有充分证据表明成熟供给持续占据主要位置。本轮 15 格没有足够的霸榜证据判 S。**低置信 W 不能用来加分**。矩阵中的站点链接可在 [HTML 逐格展开](2026-12-28_scout_logic_deduction.html#whitespace)。

| 原子机制 | CrazyGames | Poki | itch.io | YouTube Playables | TikTok Mini Games |
| --- | --- | --- | --- | --- | --- |
| M012 分区排他 | E 高 · 牛、猫 | **W 中** | E 高 · 猪、皇冠、纸笔 | E 高 · 多款宠物 | W 低 |
| M013 二元平衡 | W 中 | W 中 | E 高 · 两分支 | E 低 · 红蓝近邻 | W 低 |
| M014 正交配对 | W 中 | W 中 | E 高 · 两个树帐版 | W 中 | W 低 |

### 哪些站已经有卡通版？

1. **CrazyGames 有。** [英文站点地图](https://www.crazygames.com/en/sitemap)提取 5114 条游戏路径。蓝蓝的 [Find The Cow](https://www.crazygames.com/game/find-the-cow-lqn)为竖屏、4×4 起、8.9 分约 6200 票。[Catdoku](https://www.crazygames.com/game/catdoku-meow-brain-puzzle)约 360 票，所链 [iOS 规则](https://apps.apple.com/us/app/catdoku-brain-puzzle-game/id6793512191)可核实八邻禁。两者足以排除“首款卡通找猪”的定位。美术包装和投票无法代替真机体验。
2. **Poki 暂未核到。** [全部游戏 20 页](https://poki.com/en/all-games)得 1935 个去重游戏路径，包含[英文地图](https://poki.com/en/sitemaps/games.xml)的 1565 条。查 Queens、Star Battle、Two Not Touch、Crown、动物名、doku 后缀及行列色区文字。[Find a cat](https://poki.com/en/g/find-a-cat)是找物与配对，[Sudoku Calendar](https://poki.com/en/g/sudoku-calendar)为九宫日题。[Nonogram](https://poki.com/en/g/nonogram)说明站内有图形逻辑供给。地域、别名和未公开入口仍有盲点。
3. **YouTube 已有成套卡通产品。** [Radar 英文地图](https://playablesradar.com/sitemap-en.xml)取到 3581 个不同游戏路径，页面总榜口径为 [3459 款](https://playablesradar.com/games)，两组数字不混用。对候选复查 YouTube 官方介绍和公开截图。[Shy Ducks](https://www.youtube.com/playables/UgkxVK-qgTDGlDO_Sk-ad2qt3orHCou2f_Gc?hl=en)有 200 题和日题，[Bugsdoku](https://www.youtube.com/playables/UgkxGPuJ9UWlbITh9Kbyrg5MsqIrsedPoNyY?hl=en)有 1126 关和无计时模式，[SuDogu](https://www.youtube.com/playables/UgkxdB5C_gQcadFfs8rzgXtEAKonzi9E_Wm8?hl=en)有 150 关。[Sheepdoku 首屏](https://playablesradar.com/game/sheepdoku)列全四约束。[Puppydoku](https://playablesradar.com/game/puppydoku-queens-puzzle)约 70 万次启动，第 881 位，说明有需求，简介未写碰角规则，按强近邻计。启动量可重复，多个直链页不在主目录，地区可玩性待核。

| [Shy Ducks · 实机图源](https://playablesradar.com/game/shy-ducks-sudoku) | [Find The Pig · 实机图源](https://playablesradar.com/game/find-the-pig-spot-it) |
| --- | --- |
| <img src="2026-12-28_evidence/shy_ducks.webp" width="206" alt="鸭子放置在彩色区域"> | <img src="2026-12-28_evidence/spot_it.webp" width="206" alt="在黑白乡村插画中找猪"> |
| 分区盘放鸭，规则命中。 | 名叫找猪，玩法是场景寻物，排除。 |

### 还有哪些供给和盲点？

- **itch.io**　按网页作品和作者页核实。[小猪逻辑](https://z2441520172-afk.itch.io/piggy-logic)、[皇冠猫](https://lexostudio.itch.io/crown-logic)、[纸笔版](https://etched-elk.itch.io/paper-queens)都能找到，拿来观察手势与新手引导。还可交叉查看[0h h1](https://mrtnkl.itch.io/0hh1)、[Tango](https://knitout.itch.io/tango-puzzle-game)、[HopToPlay](https://hoptoplay.itch.io/tents-and-trees)及[另一树帐版](https://mangofunplay.itch.io/garden-tents)。无依据把作品数量换算为排名。
- **相邻品类**　另查 Tango、Takuzu、Binairo、0h h1、Tents、Trees、Campsite、Pairing。CrazyGames 的 [Nonogram Square](https://www.crazygames.com/game/nonogram-square)用段长，[Akagram](https://www.crazygames.com/game/akagram)用灯光覆盖，Poki 的[露营小游戏](https://poki.com/en/g/funny-camping-day)是场景任务。YouTube 的 [Color Balance](https://www.youtube.com/playables/Ugkx_djEgcaGFUKGtjaTUK9alekTZ6RjJOnO?hl=en)有[红蓝预填格](https://playablesradar.com/game/color-balance)，未能证实禁三连，保守按近邻。另有[森林三消](https://playablesradar.com/game/forest-match)，不计树帐。
- **TikTok**　[GameHot](https://gamehot.makegame.store/en/minigames?platform=tiktok&chart=popular)页面数据含 200 项，与[引力日榜](https://rank.gravity-engine.com/tiktok/day/)同源。[第 67 名 Star Crown Rush](https://gamehot.makegame.store/en/minigames/tiktok/mgztxbvuchjkvtcp)归建造，[第 49 名 Paint Master](https://gamehot.makegame.store/en/minigames/tiktok/mgslnhgf229instw)仅标脑力益智，[第 30 名 Treetop Twist](https://gamehot.makegame.store/en/minigames/tiktok/mgirkv4180sjkeza)归动作。未确证三个机制，均需在目标地区 [Minis Center](https://developers.tiktok.com/docs/en/mini-games-overview)复核。[官方迁移公告](https://developers.tiktok.com/docs/en/migrate-from-html-to-native-runtime)写明 2026-08-28 停收 HTML，09-09 线上 HTML 版退役。保留题材观察，排除 H5 直投。短视频、滤镜和国内抖音均不当作 TikTok Mini Games 在架信号。

## 相邻品类取舍

选择能改变玩家下一手、能无文字展示且 H5 实现成本可控的两类。观察项即使相似度低，也不占本轮 Hit 编号。

| 样本 | 玩家在决定什么 | 取舍及证据 |
| --- | --- | --- |
| [Tango](https://www.linkedin.com/help/linkedin/answer/a6861672/) / [0h h1](https://mrtnkl.itch.io/0hh1) | 二选一填满每格，行列各半，横竖禁三连。Tango 在边上写同或异，0h h1 另禁重复的整行和整列 | **H013 / M013**。两连迫出一格，均分再翻整排。可绑解锁。Q42 [Google Play](https://play.google.com/store/apps/details?id=com.q42.ohhi)达 50 万下载档。两种附加规则要分开 |
| [Tents and Trees](https://store.steampowered.com/app/2310810/Tents_and_Trees/) | 看边缘数量，把帐篷配给正交相邻的树，帐篷八邻不接触。一顶帐篷可邻多棵树，所有树必须能同时配到不同帐篷 | **H014 / M014**。缺一顶就要回看共用候选，局部有邻居无法证明全局可配。[匹配规则](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/doc/tents.html)与[百万下载档](https://play.google.com/store/apps/details?id=com.frozax.tentsandtrees)可核 |
| [Nonogram / Picross](https://www.conceptispuzzles.com/index.aspx?uri=puzzle%2Fpic-a-pix%2Frules) | 按顺序放连续色段，同色段之间至少隔一空格，逐步揭图 | 机制独立。Poki、CrazyGames 和 [YouTube](https://playablesradar.com/game/nonogram)已有样本，单纯像素揭晓的差距小 |
| [14 Minesweeper Variants](https://store.steampowered.com/app/1865060/14_Minesweeper_Variants/) | 同时辨认布雷限制和读数规则再判断安全格 | 规则叠加适合难题进阶，开局解释负担高。保留规则逐条解锁的思路 |
| [Tametsi](https://store.steampowered.com/app/709920/Tametsi/) | 在不同拼块上读邻域数字，先标注再逐步排雷 | 可借观察范围与草稿工具。邻域定义与高密度线索增加小屏负担 |
| [Murdle](https://murdle.com/) / [作者访谈](https://www.hey.gg/blog/murdle) | 读证词，在人物、地点和凶器的关系表内排除配对，再作指认 | 适合每日叙事。文本和跨语言编校成本高，先留作事件线索参考 |

### 直接看图与试玩

| 档案 | 真实媒体与出处 | 试玩 / 视频 |
| --- | --- | --- |
| [H012](../hits/H012_queens_star_battle.md) | [牛版封面](../media/H012/cover.jpg)来自 CrazyGames，猪版两图来自 ForgeBit Studio 的 itch.io 作品页 | [猪版](https://z2441520172-afk.itch.io/piggy-logic) · [LinkedIn 原版](https://www.linkedin.com/games/queens/) · [Cracking The Cryptic 解题](https://www.youtube.com/watch?v=Devp-XMY1uI) |
| [H013](../hits/H013_tango_binary.md) | [Q42 封面](../media/H013/cover.png)与作者实机图 [禁三连](../media/H013/screen_1.png)、[均分](../media/H013/screen_2.png) | [0h h1](https://0hh1.com/) · [Tango](https://www.linkedin.com/games/tango/) · [Barely Braining 教学](https://www.youtube.com/watch?v=LWXQ5oiKKXI) |
| [H014](../hits/H014_tents_and_trees.md) | Steam 原作[封面](../media/H014/cover.jpg)、[日盘](../media/H014/screen_1.jpg)、[夜盘](../media/H014/screen_2.jpg) | [Simon Tatham 同规则网页](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/js/tents.html) · [Frozax 实机预告](https://www.youtube.com/watch?v=ivJDmGfg2tc) |

每档 1 封面和 2 截图。原图直链按封面、图一、图二顺序写入 [index.json](../index.json) 的 media.image_urls。两张 YouTube 对照图另存于报告证据目录。图片仅供调研，不进入任何发行包。视频可通过原片链接打开，是否允许页内播放取决于浏览器、网络与区域。

## 三个组合候选

排序只比较本次候选，保留 [全库 backlog](../../ideation/backlog.json) 的既有 HQ 推荐与派发状态。每维最高 5 分。空缺分参考 CrazyGames、Poki、YouTube 的两项机制重合度，TikTok 低置信结果不加分。海外适配衡量短局回访与自然停顿点，未推算收入。

| 候选 | 组合 | 3 秒易懂 | 爽感 | 独创 | H5 | 海外适配 | 空缺 | 合计 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C006 风车麦收队 | M012 × M010 × S012 | 4 | 5 | 5 | 5 | 4 | 4 | **27** |
| C007 獾獾夜邮局 | M012 × M014 × S013 | 3 | 4 | 5 | 5 | 4 | 4 | **25** |
| C008 翻篱果园 | M012 × M004 × S012 | 4 | 5 | 4 | 4 | 4 | 3 | **24** |

### 首选 C006 · 两步就能说明差别

普通田 A 和风车田 B 各只有一格，先点谁都对。每次确认把**新排除的空格**变作麦粒，计同行、同列、同区及八邻的并集。只有 B 在收本手之前先翻倍仓中麦粒。下方是原创的纸面算例，字母代表地区。

```text
C A D D
C C D B
C C D D
C C D D
```

A、B 各自能排除 8 格，其中 5 格重合。先 A 再 B 得 8 × 2 + 3 = **19** 粒，先 B 再 A 得 0 × 2 + 8 + 3 = **11** 粒。两条路线的剩余盘面一致。手动叉不计分，撤销同步回滚仓量。过关只需找齐，收成决定额外麦穗章。验证重点是玩家第二次能否主动改序，若只能靠结算页才看懂倍数，先简化反馈。上轮 M010 在三站均缺，单星本体已有多站样本，故空缺给 4 分。

### C007 · 先证明争灯真的发生

每只獾投递到正交相邻的一盏灯，每灯只收一封。**必须选预填双星盘。** 一盏灯的任意两个正交邻格，要么同行同列，要么互为斜角。一星已禁止所有组合，独占不会形成第二层决策。双星允许同排隔灯，例如第 3 行第 2、4 列两只獾可同时够到第 3 列的灯。若它们都只够这盏灯，就要改选落点。只保留移除独占约束会出现额外解、且能解释矛盾的盘。Poki 和 CrazyGames 都未核到树帐同核，但双星教学成本较高。此处只验证局部逻辑，完整关卡可行性仍须评审。

### C008 · 让确认顺序改变下一步

支点连到可见的小猪格。最后一扣被解开时整片果篱翻走，同时露出下一组候选。区界和余量常显，遮板只限制当前可操作的格。看两种前两手能否打开不同区域，并排查遮板和支点互相锁死。三站 M004 已拥挤，单纯换成拆篱笆的动画没有优势，排在第三。

[S012 与 S013 色板](../skins/skin_bank.yaml)分别用暖麦黄、靛蓝篱笆和深紫林地、杏色灯臂，搭配底纹与轮廓，避开 Poki 的 `#83FFE7`。两个主题都须保留格线、触控区和状态差异。

## 逐项判重与人工复核

使用 [vault_dedup.py](../../scripts/vault_dedup.py)。先对基线 `4a560d9` 的 11 档逐一检查 3 个主档。再用原库加这 3 个主档的临时快照，暂置新档 aliases 为空，避免把待判名字先写进去命中自己。其余 19 个同族、4 个观察项逐项传入 `--index`。原始参数及机器与人工两列结论见[判重日志](2026-12-28_evidence/dedup.json)。HQ 预查的 0.108 使用不同输入，本轮以归一化候选的实际输出为准。

同一机制集合且标签交并比达到一半时，脚本会把相似度抬到至少 0.720。因此机器结果为 7 项 ACCEPT_NEW、19 项 REJECT。低分不自动占编号，高分样本只提取有证据的微创新。总体有 19 次独立建档被拦下，10 次转作变体，余下 9 次仅作重复记录。下表“最近”是脚本最近邻，低分近邻不表示同类。

| 输入 | 最高分 | 最近 | 最终处置与依据 |
| --- | ---: | --- | --- |
| 找猪 / LinkedIn Queens / Star Battle | 0.114 | H011 | 新建 H012，原库无行列区定额和八邻互斥 |
| LinkedIn Tango / Binairo | 0.103 | H006 | 新建 H013，二元均分与禁三连 |
| Tents and Trees | 0.102 | H007 | 新建 H014，边数与正交一一配对 |
| 1-Star Star Battle | 0.784 | H012 | 拦截，一星基准 |
| Netflix Starstruck | 0.720 | H012 | 拦截，换星标 |
| 2-Star Star Battle | 0.736 | H012 | 并入 H012，首星后仍有余量 |
| 3-Star Star Battle | 0.738 | H012 | 并入 H012，跨行容量升级 |
| Two Not Touch | 0.720 | H012 | 拦截，双星纸媒名已覆盖 |
| Piggy Logic · 小猪逻辑 | 0.720 | H012 | 并入 H012，预置末格和三盘接力 |
| 微信猫咪数独 | 0.720 | H012 | 拦截，猫皮日题已覆盖 |
| 牛独 | 0.720 | H012 | 并入 H012，双难度补签 |
| 魔性消消消 · 双牛 | 0.720 | H012 | 并入 H012，纹理及原因提示 |
| Find The Cow | 0.720 | H012 | 并入 H012，三心和双击揭晓 |
| Catdoku: Meow Brain Puzzle | 0.720 | H012 | 拦截，猫版标记落点已覆盖 |
| Paper Queens | 0.720 | H012 | 并入 H012，长按问号 |
| Crown Logic | 0.720 | H012 | 并入 H012，拖划和周礼 |
| Shy Ducks Sudoku | 0.720 | H012 | 拦截，鸭版日题 |
| Bugsdoku: Logic Puzzle | 0.720 | H012 | 拦截，虫版题量与模式调整 |
| SuDogu | 0.720 | H012 | 拦截，小狗换皮和盘阶调整 |
| Sheepdoku | 0.720 | H012 | 拦截，羊版双击已覆盖 |
| 0h h1 / Takuzu | 0.720 | H013 | 并入 H013，整线互异分支 |
| HopToPlay · Tents and Trees | 0.741 | H014 | 并入 H014，点零和分步提示 |
| Nonogram / Picross | 0.136 | H013 | 观察，段长已有多站供给 |
| 14 Minesweeper Variants | 0.136 | H012 | 观察，复合规则解释长 |
| Tametsi | 0.136 | H014 | 观察，异形读数小屏成本高 |
| Murdle | 0.083 | H012 | 观察，证词本地化开销大 |
