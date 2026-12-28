# H018 · Stickman Hook

[机制 M018](../mechanics/M018_swing_release.yaml) · [Poki 原作试玩](https://poki.com/en/g/stickman-hook) · [移动版演示](https://www.youtube.com/watch?v=s_c6uhdH5ag) · [周报](../reports/2026-12-28_scout_weekly.md)

[Poki Popular](https://poki.com/en/popular)可见，原作页约 802 万票。Madbox [Google Play](https://play.google.com/store/apps/details?id=com.mindy.grap1&hl=en_US&gl=US)达一亿下载档，提供[图标](../media/H018/cover.png)与两张移动版商店截图。投票和下载分开看。

## 1. 3 秒钩子

[图一](../media/H018/screen_1.jpg)里一根绳把角色吊在锚点下方，身后留着弧形拖尾。按住绕圈，松手飞出去。

## 2. 核心循环

按住挂接 → 绳长约束把下坠变为摆荡 → 松手跨过障碍并重新接点 → 更远的缺口收紧下一次脱手时机。

## 3. 核心爽点

一根手指就能连过几个缺口。斜向出射后借弹板二次起跳，看起来险些跌落却还能接回下一点。[图二](../media/H018/screen_2.jpg)为移动端 Grapple Mode，斜向链条与弹板同屏，不能据此认定网页版也有该模式。

## 4. 核心卡点

松早了会低飞，松晚了可能向上折返。下一锚的可接范围才是短期目标，单纯把速度做大未必有利。

## 5. 原子机制与判重边界

M018 让按住时长决定脱离速度方向。M009 留下静态屏障，M011 约束走边次数，两者都不用掌握相位。

## 6. H5 化与组合潜力

用距离约束和固定步长，保留松手瞬间速度。低帧率下也要按时间戳处理放手。接 M015 时以摆锤发射替代角度按钮，让第一次松手改变下次可用的碰撞面。

## Notable Variants

本轮未合并变体。[Swing Monkey](https://www.crazygames.com/game/swing-monkey)页面直接注明灵感来自 Stickman Hook，公开目标与按住摆荡的操作一致。
