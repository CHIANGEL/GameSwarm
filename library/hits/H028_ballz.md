# H028 · Ballz

[M028 · 定角球列与逐击破砖](../mechanics/M028_volley_bricks.yaml) · [同机制试玩 · Volley Bricks](https://zane198302.itch.io/volleybricks) · [实机演示](https://www.youtube.com/watch?v=QrQ4Wj8KWkg) · [专题](../reports/2026-12-29_scout_portfolio_expansion.md)

截至 2026-12-29，[Google Play 美区](https://play.google.com/store/apps/details?id=com.ketchapp.ballz&hl=en&gl=US)显示 10M+ 累计下载。仅作整款产品覆盖证据。图像限调研使用。

[App Store · 原作与图标](https://apps.apple.com/us/app/ballz/id1139609950) · [Google Play · 累计下载档 10M+](https://play.google.com/store/apps/details?id=com.ketchapp.ballz&hl=en&gl=US) · [AppGet · 规则与实测截图](https://appget.com/appli/view/69355/) · [Ketchapp · 官方演示](https://www.youtube.com/watch?v=QrQ4Wj8KWkg)

[封面](../media/H028/cover.jpg) · [App Store 应用图标](https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/27/92/31/279231ec-6edf-a76e-5bc9-05c6b98b037c/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg)

[图一](../media/H028/screen_1.jpg) · [AppGet 实测第 20 轮。白球沿同一角度成串发出，前排已在左侧砖间反弹。](https://appget.com/c/wp-content/uploads/2017/11/69355_screen_2.png)

[图二](../media/H028/screen_2.jpg) · [AppGet 实测第 29 轮。低角度球列碰壁折回，近底线仍有 6、14 两块数字砖。](https://appget.com/c/wp-content/uploads/2017/11/69355_howto_2.png)

## 1. 3 秒钩子

瞄一条侧缝松手，球串钻进后排。数字密集倒跳，前球刚打穿一块，后球就从新缺口飞出去。

## 2. 核心循环

瞄准一次连续发球，沿反射路径逐次削砖，收球增发，每轮砖墙逼近底线。

## 3. 核心爽点

同一发能先开孔再打背面。多球的价值随砖面消失而改变，球多也可能让后半串直接漏回。

## 4. 核心卡点

最后一排高耐久砖迫在眉睫，绕后角度却能顺路吃加球。保这一轮还是养下一轮要在出手前决定。

## 5. 原子机制与判重边界

每轮锁定方向，连续发出一列弹球，每次有效碰撞削减砖的剩余耐久，归零立即移砖。尾球回收后砖阵压近，沿途收集的加球奖励扩大下一轮球列。M015 一球耗钉并主动补盘。这里同角连发，前球破砖改变后球轨道，增发跨轮继承，砖线逼近。

## 6. H5 化与组合潜力

Canvas 2D / swept circles。按时间戳出球，格网筛选扫掠圆与扩张砖面交点，同刻按编号结算并立即移除碎砖。平行死弹需可加速回收。对角度微扰和 30/60/120 Hz 输入回放比较伤害与轮次。 可接 M006 (战前配装改变发球顺序)。

## Notable Variants

- [holedown](https://store.steampowered.com/app/1268370/holedown/)　有限发数向下破块，遇到固定块，收晶升级继续深挖。以下钻深度和限发替换压底，锚固块改变优先瞄准点，水晶可在初始球数和发数间投资。
