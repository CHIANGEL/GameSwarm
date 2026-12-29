# H025 · Vampire Survivors

[M025 · 自由走位、自动攻击与拾取选技](../mechanics/M025_arena_auto_draft.yaml) · [原作者 · itch.io 网页试玩](https://poncle.itch.io/vampire-survivors) · [实机演示](https://www.youtube.com/watch?v=_hsORN2i0Ac) · [专题](../reports/2026-12-29_scout_portfolio_expansion.md)

截至 2026-12-29，[Google Play 美区](https://play.google.com/store/apps/details?id=com.poncle.vampiresurvivors&hl=en&gl=US)显示 5M+ 累计下载。仅作整款产品覆盖证据。图像限调研使用。

[poncle · itch.io 单关网页试玩](https://poncle.itch.io/vampire-survivors) · [Steam · 正式版与实机截图](https://store.steampowered.com/app/1794680/Vampire_Survivors/) · [App Store · 图标与 iOS 版](https://apps.apple.com/us/app/vampire-survivors/id6444525702) · [Google Play · 5M+ 下载档](https://play.google.com/store/apps/details?id=com.poncle.vampiresurvivors&hl=en&gl=US) · [武器进化条件](https://www.digitaltrends.com/gaming/vampire-survivors-evolution-guide/) · [拾晶与升级](https://daynglsgameguides.com/2024/08/28/vampire-survivors-trophy-guide-roadmap/)

[封面](../media/H025/cover.jpg) · [App Store 应用图标](https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/38/c0/8f/38c08f37-8371-9aec-3367-16144a4490cf/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg)

[图一](../media/H025/screen_1.jpg) · [Steam 实机，蝙蝠从四面压近，蓝色晶石散落在攻击圈外。](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1794680/ss_6c55afe36be2a7784bf18cb9b3218321ae2d10e5.1920x1080.jpg?t=1797451797)

[图二](../media/H025/screen_2.jpg) · [Steam 实机，成片蓝焰隔开怪群，角色周围出现可供走位的空地。](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1794680/ss_054159adc52856d066d48bda02866da524c43439.1920x1080.jpg?t=1797451797)

## 1. 3 秒钩子

手指绕一个小圈，攻击已自行击退前排。趁缝隙回来把脚边一串晶石吃干净。

## 2. 核心循环

全向走位引开包围，武器自动出招，折返拾晶升级选技，配齐进化条件撕开下一波缺口。

## 3. 核心爽点

先把怪引到同侧，再横穿旧战场回收晶石。近身攻击清出的窄道经技能强化变宽。典型超武要主武器升满、持有对应配件并取得符合条件的宝箱。

## 4. 核心卡点

转身收经验会靠近追兵，拿即时伤害可能占掉配方格。三选一是短局建议，原作选择数与进化条件随道具、版本变化。

## 5. 原子机制与判重边界

移动角色引导全向敌潮，武器按各自周期自动攻击。拾取敌人掉落提升等级，从随机选项中构筑火力。进化可附加配件、等级与宝箱条件。M019–021 强制沿轴穿门或绕障。这里可回头穿怪捡晶，自动攻击把操作留给路线与局内配装。

## 6. H5 化与组合潜力

Canvas 2D / spatial hash。空间哈希筛近邻，分离索敌和移动频率，同类弹体池化，伤害数字合批。按 deltaTime 累积固定步，保留伤害判定再裁掉远端粒子。对照回放包围、逆行拾取和技能池枯竭。 可接 M018 (绕锚后松手冲出包围)。

## Notable Variants

- [Brotato](https://store.steampowered.com/app/1942280/Brotato/)　全向走位默认自动开火，拾材料，波间买卖并配置最多六把武器。20–90 秒短波与波间商店分开战斗和采购。保留走位自动火力，材料还影响下一波换装。
