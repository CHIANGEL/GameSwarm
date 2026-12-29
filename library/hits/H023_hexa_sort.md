# H023 · Hexa Sort

[M023 · 顶色迁移与阈值翻叠](../mechanics/M023_top_stack_cascade.yaml) · [CrazyGames · Hexa Sort 网页版](https://www.crazygames.com/game/hexa-sort) · [实机演示](https://www.youtube.com/watch?v=8F9514WmqOc) · [专题](../reports/2026-12-29_scout_portfolio_expansion.md)

截至 2026-12-29，[Google Play 美区](https://play.google.com/store/apps/details?id=com.gamebrain.hexasort&hl=en&gl=US)显示 10M+ 累计下载。仅作整款产品覆盖证据。图像限调研使用。

[App Store · 图标与原作](https://apps.apple.com/us/app/hexa-sort/id6463127238) · [Google Play · Lion Studios Plus · 1000 万+ 下载档](https://play.google.com/store/apps/details?id=com.gamebrain.hexasort&hl=en&gl=US) · [つきブログ · 两张实测原图与同色十片规则](https://tsukitama-blog.com/1241/hexa-sort-pk/) · [AppMagic · 2024 分类回顾](https://appmagic.rocks/research/casual-gaming-2024)

[封面](../media/H023/cover.jpg) · [App Store · 原作图标](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/1b/d3/a7/1bd3a760-555d-3120-830d-e85a6ad13974/Placeholder.mill/512x512bb.jpg)

[图一](../media/H023/screen_1.jpg) · [つきブログ实测，红绿叠片露出异色底层，三摞候选等待落位。](https://i0.wp.com/tsukitama-blog.com/wp-content/uploads/2024/09/hexasort-9.jpg?resize=563%2C1024&ssl=1)

[图二](../media/H023/screen_2.jpg) · [同一攻略中的拥挤残局，进度 397/400，空格和可接的顶色同时受限。](https://i0.wp.com/tsukitama-blog.com/wp-content/uploads/2024/09/hexasort.jpg?resize=473%2C1024&ssl=1)

## 1. 3 秒钩子

手里一摞红顶片对准红塔，松手后顶片成排翻过去，底下的绿片又接上另一座塔。

## 2. 核心循环

落下混色叠片，相邻同色顶段自动翻叠，够数消去后新露顶色再触发，抢在满盘前腾格。

## 3. 核心爽点

八片红接两片红后整段退场。若下面正是相邻塔需要的绿色，同一手就能救回两处空间。十片来自本作攻略，机制卡允许调节。

## 4. 核心卡点

留作桥的空格也能临时放杂色，早占一手可能永远够不到两侧。先看露出的下一色，再决定是否追眼前的十。

## 5. 原子机制与判重边界

每格存有序色段。落栈后只比较六邻的连续顶色，匹配则整段迁移，同色高度达到阈值时清段。新露出的颜色可在本次落子内继续触发。M008 只看整行列占用。这里交换底层次序就会改变下一次吸合，局部满段即可清。

## 6. H5 化与组合潜力

Canvas 2D / axial grid。轴坐标查六邻，按事件队列重算变化格。为多目标争抢定稳定顺序，同轮禁反向搬回，校验各色剩余加已消总量守恒。用起落高度和翻面延迟串行播出因果。 可接 M009 (短线临时阻断一条邻接边，控制归并方向)。

## Notable Variants

本次对照未发现值得单列的规则变化，详见专题拦截表。
