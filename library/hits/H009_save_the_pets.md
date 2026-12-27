# H009 · Save The Pets

- **来源平台**　TikTok Mini Games / Google Play 同名玩法参照
- **品类**　`draw-to-protect`
- **原子机制**　[M009 画线限时防护](../mechanics/M009_drawn_barrier.yaml)
- **H5 可行性**　`medium`
- **收录**　[2026-12-27 首轮调研](../reports/2026-12-27_scout_round1.md)

[Ecomdy 投放案例](https://ecomdymedia.com/casestudy/save-the-pets-tiktok-mini-games)将 TikTok 版归于 Bravestars Games，报告其首日广告支出回报较 App Store 版高 80%，未注明日期。[Google Play 版](https://play.google.com/store/apps/details?id=com.bravestars.savethedog.drawgame)署名 Brave Labs，显示 5000 万以上下载。下述十秒与短线评星取自该商店版，未假定各端关卡一致。

## 1. 3 秒钩子

蜂群和目标间留一段空白。用手指划一道弧，观察第一批来袭者被挡开的位置。

## 2. 核心循环

画出屏障 → 屏障截断来袭路径 → 目标安全至少十秒，短线得更多星 → 新的地形与危险源限制下一次落笔

## 3. 核心爽点

手迹在松手后继续发挥作用。看着一条很短的线反复挡下冲击，能直接判断自己画得是否巧妙。

## 4. 核心卡点

一小段漏缝可能让防线失效。全包围容易耗掉长度评价，过分省线又会留下侧向入口。

## 5. 原子机制与判重边界

M009 把任意笔迹变成后续模拟的边界。H011 只接受预设边上的遍历，笔迹本身就是校验对象，不能混为同一种画线玩法。

## 6. H5 化与组合潜力

将轨迹等距采样为有限线段，用扫掠碰撞避免高速穿透。接 M007 后屏障还能改变合成物的落点，能否挡住下一波与本次合成挂钩。

## Notable Variants

本轮无新增变体。
