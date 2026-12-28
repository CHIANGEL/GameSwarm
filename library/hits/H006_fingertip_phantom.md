# H006 · 指尖幻影

- **来源平台**　抖音小游戏 / TapTap 规则交叉核对
- **品类**　`inventory-tower-defense`
- **原子机制**　[M006 背包装备与波次防守](../mechanics/M006_inventory_defense.yaml)
- **H5 可行性**　`medium`
- **收录**　[2026-12-27 首轮调研](../reports/2026-12-27_scout_round1.md)

[游戏茶馆 2025 年 5 月 12–18 日榜](https://youxichaguan.com/archives/148265)列抖音小游戏畅销第 4。[官方主线说明](https://www.taptap.cn/moment/664513579789059972)介绍初始九格、抵挡波次后扩容、武器合成和局内三选一。

## 1. 3 秒钩子

格子装不下新装备，拖两件同阶装备合成，空位马上可以再放一件。下一波怪群直接检验这个选择。

## 2. 核心循环

整理背包并合成 → 已装装备提供攻防 → 波内升级选特性，守住后领钱扩格 → 下一波前决定花钱刷新还是保留现有组合

## 3. 核心爽点

把两件合成一件既提高单件属性，也能释放位置。紧跟其后的群体击退让背包调整的效果在一波内可见。

## 4. 核心卡点

为了未来升阶留下低阶副本，会少带一种当下需要的防御。刷不出配对时，上一波积累的资源无法立刻变成战力。

## 5. 原子机制与判重边界

M006 只提取装载空间决定下一波攻防的因果关系。H003 的槽位由剩余弹药占据，背包布局在这里是跨波保留的配置。

## 6. H5 化与组合潜力

降为少量格形和短波次，按固定逻辑步模拟各路压力，绘制时合并同类投射物。接 M005 时用翻找替代商店刷新，减少菜单。

## Notable Variants

### Backpack Battles · 2026-12-28

[Steam 正式版](https://store.steampowered.com/app/2427700/Backpack_Battles/) · [封面](../media/H006/backpack_battles_cover.jpg) · [作者网页 Demo](https://playwithfurcifer.itch.io/backpack-battles) · [实机视频](https://www.youtube.com/watch?v=ut8e0rGqpdg) · [周报](../reports/2026-12-28_scout_weekly.md)

[商店图](../media/H006/backpack_battles_screen_1.jpg)左边的包几乎塞满，右边的新盾牌还值得买吗？购买并挪动异形物件 → 利用摆位和配方强化 → [两套背包自动对战](../media/H006/backpack_battles_screen_2.jpg) → 回店决定换件还是继续合成。把同一批物件重新摆好就可能提高战力，但为未来配方留格会损失眼前防护。

[CrazyGames](https://www.crazygames.com/game/backpack-battles)约 7,074 票。对手变为其他玩家的配置，局内仍以装载决定下一次自动结算。保留位置增益与对手构筑作微创新，H5 评审可先用固定对手比较同装不同摆位。
