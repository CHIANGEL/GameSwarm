# H027 · Sand Balls

[M027 · 擦除地形与重力送达](../mechanics/M027_terrain_carve.yaml) · [同机制试玩 · Trickle](https://trickle1.itch.io/trickle) · [实机演示](https://www.youtube.com/watch?v=vqt2_-zYQjY) · [专题](../reports/2026-12-29_scout_portfolio_expansion.md)

截至 2026-12-29，[Google Play 美区](https://play.google.com/store/apps/details?id=com.water.balls&hl=en&gl=US)显示 100M+ 累计下载。仅作整款产品覆盖证据。图像限调研使用。

[App Store · 原作与图标](https://apps.apple.com/us/app/sand-balls-digger-puzzle/id1474046667) · [Google Play · 累计下载档 100M+](https://play.google.com/store/apps/details?id=com.water.balls&hl=en&gl=US) · [AppGet · 规则与实测截图](https://appget.com/appli/view/73667/) · [SayGames · 原作商店索引](https://say.games/games/) · [KuGo · 第 70–80 关实录](https://www.youtube.com/watch?v=vqt2_-zYQjY)

[封面](../media/H027/cover.jpg) · [App Store 应用图标](https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/5f/bf/ab/5fbfab49-0008-b206-19a2-5b474773d520/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg)

[图一](../media/H027/screen_1.jpg) · [AppGet 实测并排图。第 1 关直槽通向货车，第 18 关沿挡板边缘挖出弯道。](https://appget.com/c/wp-content/uploads/2019/10/73667-3.jpg)

[图二](../media/H027/screen_2.jpg) · [AppGet 实测并排图。左侧第 40 关穿过挡板装车，右侧第 21 关挖穿外沿导致漏球。](https://appget.com/c/wp-content/uploads/2019/10/73667-5.jpg)

## 1. 3 秒钩子

指尖从沙袋下划出一条弧，彩球沿弯道冲下去，把一串白球染亮，一起落进车斗。

## 2. 核心循环

手指抹去地形，球群沿新坡滚落，碰白球扩群，绕开漏口汇入终点让装载达标。

## 3. 核心爽点

把薄薄一层沙当临时闸门，先挖好接球弯道再开口。几粒变一群，车斗进度从缓慢增长突然跳满。

## 4. 核心卡点

槽太窄会卡，太宽会打穿隔墙。先扩群还是先保底送达，取决于白球后方有没有第二个漏口。

## 5. 原子机制与判重边界

笔刷沿手势删除可挖区域，重力驱动颗粒或球沿新边界运动，固定岩架保留。抵达目标的数量单独累计，挖穿外沿会造成不可逆流失。M002 推块后播放流沙，M009 加实体挡线。这里直接删除介质，改变连续坡面和通道连通性。

## 6. H5 化与组合潜力

Canvas 2D / occupancy mask。笔刷用插值胶囊扫过低分辨率掩码，仅重绘脏区。固定步扫掠圆和局部法线防穿壁，拥堵时限速并分桶查邻居。以初始加激活数核对在途、抵达和流失总数。 可接 M009 (稀缺挡板抢救误挖漏口)。

## Notable Variants

- [Where's My Water?](https://apps.apple.com/us/app/wheres-my-water/id449735650)　切开泥土引流，按不同物质与目标安排去向。引入多种介质和不同目标，脏水可用于清藻。选错介质时再宽的通道也无益。
- [Flow Well](https://www.crazygames.com/game/flow-well)　手挖沙路送水给花，可回填和转动盘面。允许回填与转盘，能先蓄住一支再改重力分流。CrazyGames 已经有这个解法。
