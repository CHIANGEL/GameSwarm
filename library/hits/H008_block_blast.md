# H008 · Block Blast!

- **来源平台**　App Store / Google Play · Hungry Studio
- **品类**　`block-placement-puzzle`
- **原子机制**　[M008 摆块清除整行整列](../mechanics/M008_placement_line_clear.yaml)
- **H5 可行性**　`high`
- **收录**　[2026-12-27 首轮调研](../reports/2026-12-27_scout_round1.md)

[美国 iPhone 2025 免费游戏年榜](https://apps.apple.com/us/iphone/room/6756363149)第一。[Google Play 商店](https://play.google.com/store/apps/details?hl=en_US&id=com.block.juggle)显示累计下载 10 亿以上，说明经典模式的 8×8 盘面、行列消除与连击。

## 1. 3 秒钩子

一行只差两个格子。把短条拖入缺口，整行马上消失，原来放不下的大块有了落脚点。

## 2. 核心循环

拖动候选形状填空 → 完整行列同时结算 → 腾位并延续连击 → 整批用尽再补发，有块却全无合法落点时结束

## 3. 核心爽点

一块同时补完一行一列，交点向两侧散开。能立即看到新空地，下一手的可能性也跟着增加。

## 4. 核心卡点

空格总数足够也可能容不下一个方块。多清一行的眼前收益，有时小于保留整片连续空地的价值。

## 5. 原子机制与判重边界

M008 从盘外占据新格，整线满足后批量清空。H002 的块已在盘内，需要滑动到同色出口，搜索动作完全不同。

## 6. H5 化与组合潜力

用行位掩码枚举可放位置，清除前先记录所有满行满列。接 M004 以后，优先清哪条线将决定哪扇遮板先开。

## Notable Variants

- [Block Champ](https://www.crazygames.com/game/block-champ) 在 10×10 盘面加入两种例外。[Arkadium 规则](https://support.arkadium.com/en/support/solutions/articles/44002181827--block-champ-how-to-play-tips-scoring)说明冰格要清两遍，双闪电同线则可提前清除。一个延迟腾位，一个允许跳过补格。
