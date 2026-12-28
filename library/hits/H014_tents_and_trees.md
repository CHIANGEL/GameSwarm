# H014 · Tents and Trees

[机制 M014](../mechanics/M014_orthogonal_pairing.yaml) · [同规则网页试玩](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/js/tents.html) · [Frozax 演示](https://www.youtube.com/watch?v=ivJDmGfg2tc) · [专项调查](../reports/2026-12-28_scout_logic_deduction.md)

[Google Play](https://play.google.com/store/apps/details?id=com.frozax.tentsandtrees)已达百万下载档。[Steam](https://store.steampowered.com/app/2310810/Tents_and_Trees/)另提供本地协作和每日题，是[封面](../media/H014/cover.jpg)与两张实机图的来源。网页试玩为 Simon Tatham 独立实现。

## 1. 3 秒钩子

[日间盘](../media/H014/screen_1.jpg)第 2 行标零，整行无需搭帐。旁边已有孤树，只要找到它唯一剩下的正交空位即可。

## 2. 核心循环

按边数划掉草地 → 给树搭一顶上下左右相邻的帐篷 → 行列余量和其他树的选择同步缩小 → 多棵树争抢同一空位。

## 3. 核心爽点

大片排除后帐篷依次立起。[夜间盘](../media/H014/screen_2.jpg)将提示指向只剩必填位的行，确认动作和阅读数字形成交替节奏。

## 4. 核心卡点

若两棵树只剩同一顶可配的帐篷，逐树看“旁边有帐篷”都会通过，全盘却无解。反过来，一顶帐篷靠近多棵树也可以合法，须看最终能否各配一棵。

## 5. 原子机制与判重边界

[配对规则](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/doc/tents.html)要求存在完整的一一匹配。行列数量可为零或多，缺少 M012 的分区定额。只靠行列计数和八邻检查会漏错，故独立入库。

## 6. H5 化与组合潜力

用四向邻接表与二分图匹配校验，落点相同而配对方式不唯一时只计一个盘解。组合双星版 M012 可让灯塔成为有限的送信目的地，优先验证一个局部可行的落点如何因抢灯而被排除。

## Notable Variants

[HopToPlay](https://hoptoplay.itch.io/tents-and-trees)支持点零整线铺草，依次查看提示位置、理由和操作，完成后为湖边营地添灯。光效已经有先例，组合应让配对反过来改变落点选择。
