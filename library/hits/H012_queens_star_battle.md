# H012 · 找猪 / LinkedIn Queens / Star Battle

[机制 M012](../mechanics/M012_region_exclusion.yaml) · [原站试玩猪版](https://z2441520172-afk.itch.io/piggy-logic) · [Queens 解题演示](https://www.youtube.com/watch?v=Devp-XMY1uI) · [专项调查](../reports/2026-12-28_scout_logic_deduction.md)

**跨端证据**　[竞赛与纸笔沿革](https://krazydad.com/starbattle/)指向 Hans Eendebak 的 2003 年世界谜题锦标赛作品。2024 年 [LinkedIn 首发三款日题](https://www.linkedin.com/news/story/linkedin-news-introduces-games-6715874/)中包含 Queens。[Oakever 的 Meowdoku](https://play.google.com/store/apps/details?gl=US&hl=en-US&id=com.oakever.meowdoku)已达 Google Play 千万下载档。国内有[微信猫版](https://www.taptap.cn/moment/846664445936534377)及[抖音作者展示](https://www.douyin.com/video/7714678503186189619)，后者仅核公开索引。未核实微信或抖音猪版榜位。

## 1. 3 秒钩子

看[猪版接力图](../media/H012/screen_1.png)。五行五列已经坐好四只小猪。空行是第 4 行，空列是第 4 列，双击交点就找齐了。下一张[普通关](../media/H012/screen_2.png)还缺两只，开始需要看地块颜色。

## 2. 核心循环

点叉排除或确认目标 → 行、列、区余量减少，八邻封闭 → 一次确认带出下一处必选格 → 分区拉长、跨线冲突或目标数增加。

## 3. 核心爽点

一次落子能同时消掉好几组猜想。自动划叉省掉已经得出结论的重复动作，保留玩家发现下一格的时刻。每日同题便于比较用时，独立站的无限局承接想再玩一把的玩家。这是回访假设，缺少单品留存分组数据。

## 4. 核心卡点

一星盘里，如果某一色区仅余同一行两个候选，该行的其他色区都能划掉。换成双星，先放一颗就整行划叉会误杀正确答案。反馈需区分“撞了已知规则”和“尚未发现后续矛盾”。双击误识别若扣心，会惩罚手势。

## 5. 原子机制与判重边界

每行、列、区恰好 k 个，八邻不接触。允许相距两格以上的斜线共存。传统 N 皇后禁整条对角线，不能共用验解器。[Netflix Starstruck](https://help.netflix.com/en/node/747784896099428)、一星和各动物版归入本档。多星改变剩余容量，仍然使用同一个约束模型。数字扫雷须从邻域读数推隐藏集合，另行观察。

## 6. H5 化与组合潜力

Canvas 方格与掩码即可。先计解，再用教学规则逐步推到终局，分开检验唯一性和免猜性。手动叉、候选问号及自动排除应能独立撤销。组合首选 M010，将不同正确落点产生的新增排除格转成不同收益。双星盘接 M014 可以让一个局部合规的落点因抢走另一只动物的搭档而被排除。

## Notable Variants

| 样本 | 值得保留的变化 |
| --- | --- |
| [LinkedIn Queens](https://www.linkedin.com/help/linkedin/answer/a6269510) | 日题、提醒、排行榜，自动叉和红纹校错分别开关，提示可指出区域。 |
| [二星 / Two Not Touch](https://krazydad.com/twonottouch/) | 行列区各二，常见 10×10。任意 2×2 至多容一星。 |
| [三星](https://krazydad.com/starbattle/) | 常见 14×14，跨两行需容六星。用作进阶层，避免手机首屏密度过高。 |
| [Piggy Logic](https://z2441520172-afk.itch.io/piggy-logic) | 先教空行空列交点，再进限时常规关。三盘接力另提供免体力、不限时入口。 |
| [牛独](https://www.taptap.cn/app/936733) | 划叉、4 至 11 阶、双难日题与补签，粗线辅助。 |
| [魔性消消消](https://www.taptap.cn/moment/851102542455639605) | 双牛叠加 12 种纹理，说明推理原因，运营同时提示双击识别风险。 |
| [Find The Cow](https://www.crazygames.com/game/find-the-cow-lqn) | 4×4 起步，单击叉与双击揭晓分工，三心限制试错。 |
| [Paper Queens](https://etched-elk.itch.io/paper-queens) | 长按问号保留假设，自动叉、周内升阶、双星及存档。 |
| [Crown Logic](https://lexostudio.itch.io/crown-logic) | 拖划、纹理、分步解释、连胜与周礼，作者声明唯一且免猜。 |
| [Play Queens Game](https://www.playqueensgame.com/) / [Star Battle Online](https://starbattleonline.com/) / [Queens Ultimate](https://queensultimate.com/) | 观察入口分别强调计时与排位、经典多星及题库、每日三小题和大小盘切换。 |

[封面](../media/H012/cover.jpg)来自 CrazyGames 奶牛版，截图来自 ForgeBit 的猪版，视频演示 LinkedIn 版。三者用于对比，不能直接作项目素材。
