# H007 · Watermelon Drop

- **来源平台**　Poki · yeqwep
- **品类**　`physics-merge`
- **原子机制**　[M007 碰撞合成升级](../mechanics/M007_drop_pair_merge.yaml)
- **H5 可行性**　`medium`
- **收录**　[2026-12-27 首轮调研](../reports/2026-12-27_scout_round1.md)

[Poki 规则与投票](https://poki.com/en/g/watermelon-drop)显示约 68.7 万票，杯沿溢出结束。另见 [itch.io 的 PICO-8 浏览器样本](https://spoike.itch.io/suika-game-demake)，只用于确认同类交互能在小屏网页上表达，未合计人气。

## 1. 3 秒钩子

杯中两个小果子隔着一点空隙。把同种果子投到旁边，看它滚进缺口，碰出一颗大果子。

## 2. 核心循环

横向瞄准松手 → 同阶相撞合为大件 → 新物滚落再触发合成 → 大件改变坡度，下一次可能越过杯沿

## 3. 核心爽点

一次松手能触发多次局部重排。玩家看见第二对即将相遇时，会继续盯着数秒前自己的选择。

## 4. 核心卡点

想把大件留在底部，却可能先用小件塞住接触点。即便还剩很多空隙，堆顶某一侧也可能先越界。

## 5. 原子机制与判重边界

M007 的关键是连续空间中的接触。H006 的合并由玩家选择，落下后不会自动碰撞，两个系统的可控性不同。

## 6. H5 化与组合潜力

只保留圆形碰撞、阶数及杯壁，用固定步长和稳定的碰撞结算次序。让 M009 的短线同时挡浪与导流，落点就有第二个可调参数。

## Notable Variants

- [Suika Game Planet](https://store.steampowered.com/app/4650440/Suika_Game_Planet/) 在球面四周找缝投放，连续进化时要赶在光环走完前续接，短时飞离后回落可以续局。角度和容错窗口改变出手时机，合成条件保持不变。

- [Chain Cube 2048: Number Merge](https://play.google.com/store/apps/details?id=com.colobolo.chainball&hl=en&gl=US)　发射数字方块使同值碰撞升级，追求连续翻倍。发射入场让切入角与前排遮挡影响能否撞到后排同值块。仍按同阶接触合大。 [商店图标](../media/H007/chain-cube-cover.webp) · [商店图 · 前排阻挡后方目标](../media/H007/chain-cube-1.webp) · [商店图 · 锥桶使可用入射线路收窄](../media/H007/chain-cube-2.webp)
