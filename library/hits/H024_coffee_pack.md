# H024 · Coffee Pack

[M024 · 邻盘分杯与满盒出货](../mechanics/M024_tray_consolidation.yaml) · [同机制试玩 · Barista Tray](https://snrgames.itch.io/brew-pack-3d) · [实机演示](https://www.youtube.com/watch?v=UIzhV5mu0Ec) · [专题](../reports/2026-12-29_scout_portfolio_expansion.md)

截至 2026-12-29，[Google Play 美区](https://play.google.com/store/apps/details?id=com.PubtrainGames.CoffeePack&hl=en&gl=US)显示 1M+ 累计下载。仅作整款产品覆盖证据。图像限调研使用。

[App Store · 图标与原作](https://apps.apple.com/us/app/coffee-pack/id6475177029) · [Google Play · Voodoo · 100 万+ 下载档](https://play.google.com/store/apps/details?id=com.PubtrainGames.CoffeePack&hl=en&gl=US) · [YouTube · 第 1–7 关实机录屏](https://www.youtube.com/watch?v=UIzhV5mu0Ec) · [YouTube · 第 12–14 关实机录屏](https://www.youtube.com/watch?v=J1uFYBVmtfc)

[封面](../media/H024/cover.jpg) · [App Store · 原作图标](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/a8/4c/bd/a84cbd60-130e-5fc1-2e58-6a2056135de6/Placeholder.mill/512x512bb.jpg)

[图一](../media/H024/screen_1.jpg) · [YouTube 实机录屏预览帧，第 4 关。绿杯订单已完成，盘面仍有混色托盘和封箱。](https://i.ytimg.com/vi/UIzhV5mu0Ec/maxres2.jpg)

[图二](../media/H024/screen_2.jpg) · [YouTube 实机录屏预览帧，第 13 关。下方三只粉杯待放，上方蓝杯订单已打勾。](https://i.ytimg.com/vi/J1uFYBVmtfc/maxres2.jpg)

## 1. 3 秒钩子

把两杯草莓色放到四杯旁，杯子逐个跳进空洞，纸盖啪地合上，空桌面重新露出来。

## 2. 核心循环

放下混装托盘，邻盘同类按余位自动转移，满盒同品交单退场，桌面塞满前腾出下一格。

## 3. 核心爽点

一只盘红四蓝二，旁边红二。只要红四能跳进红二那一盘，就能发走一整盒，原盘留下两蓝。示例说明容量，原作多路争杯的优先级待验证。

## 4. 核心卡点

当两边都想拿同一色，归属直接决定哪边能发货。商店评论也提到相邻不一定按预期合并。需要在松手前预览接收方。

## 5. 原子机制与判重边界

每个托盘有容量和各类物件计数。摆盘建立邻接，同类向有余位的盘归并，供盘可留下其他颜色。整盘单色满额后退场，符合订单才推进对应目标。M001 要出队等需求，M023 只读栈顶。此处一盘可同时供给多色，接收方剩余容量决定能否成盒。

## 6. H5 化与组合潜力

Canvas 2D / tray counters。用颜色计数和空位表枚举合法转移，先满盒，再按落位和稳定编号决胜。禁止帧间反复搬移，记录待发货、已交单和余杯三本计数，随机检查每色守恒和无处落盘。 可接 M005 (翻找到的三件作为半盒补给)。

## Notable Variants

- [Drink Pack](https://play.google.com/store/apps/details?id=com.kgames.drinkpack)　拖近两盘使同类饮料自动转移，空盘退出，按订单分别凑数。玩家指定配对的两盘，空盘就能退出。可为腾桌先清空供盘，再补订单。
