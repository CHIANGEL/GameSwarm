# H004 · 打个螺丝

- **来源平台**　微信小游戏
- **品类**　`layered-screw-puzzle`
- **原子机制**　[M001 有限槽位排堵匹配](../mechanics/M001_color_slot_jam.yaml) + [M004 移除支点揭开遮板](../mechanics/M004_support_release.yaml)
- **H5 可行性**　`high`
- **收录**　[2026-12-27 首轮调研](../reports/2026-12-27_scout_round1.md)

[游戏茶馆 2025-05-20 周报](https://youxichaguan.com/archives/148265)记录微信人气、畅玩双榜第一。[尊悦团队分享](https://youxituoluo.com/534524.html)披露持续投放逾 600 天，以及四层面板可操作数偏低时提前开放第五层的办法。[玩法实测](https://m.bengku.com/yxgl/2912.html)补充同色集三与暂存孔规则。

## 1. 3 秒钩子

一块透明板只剩一枚露出的钉，旁边收纳盒恰缺同色。点一次，同时看见盒盖合上和板面掉落。

## 2. 核心循环

点外露钉 → 按色入盒或占暂存孔 → 凑三封盒、拆空支点露底板 → 新露出的钉与剩余孔位争夺下一手

## 3. 核心爽点

封盒与掉板是两笔分开的回报。先用一个孔位换来一大片可点目标，再连续填盒，玩家能看懂上一步冒险的收益。

## 4. 核心卡点

拆最后一钉可能占掉仅剩的孔。团队所述的加层保底提示一个可测指标，即还有多少个可合法移除的支点。具体阈值未披露。

## 5. 原子机制与判重边界

复用 M001 的限槽配色。M004 单独记录一块板必须解除全部支点才改变下层可见性的条件。H001 依据出车方向检查沿途阻挡，M004 还需要逐件记录剩余支点。

## 6. H5 化与组合潜力

用二维遮挡表处理露出顺序，板片旋转只做动画。可让 M008 清掉的行列解除对应铰链，玩家为打开新地块规划落位。

## Notable Variants

### Word Jam - Screw Puzzle · 2026-12-28

[Google Play 规则](https://play.google.com/store/apps/details?hl=en_US&id=com.webyerim.game.word.jam) · [封面](../media/H004/word_jam_cover.jpg) · [移动版实机视频](https://www.youtube.com/watch?v=dFyOWkEia6I) · [同核拆板试玩](https://www.crazygames.com/game/screwtopia-fqn) · [周报](../reports/2026-12-28_scout_weekly.md)

[第一张商店图](../media/H004/word_jam_screen_1.jpg)同时展示 BAG、CHECK 两个当前词和五个暂存格。[第二张](../media/H004/word_jam_screen_2.jpg)的 ROSE 与 BASKET 需要不同数量的字母。拆字母钉 → 填词框或暂存 → 松开木板看见下层 → 在扩展新词与占满暂存之间做选择。补完词和整板掉落能在同一手出现。

规则写明从两个框起步、可扩到四框。原本同色集三的需求变成不同字母的组合，H004 的遮挡和暂存仍决定能否继续。H5 可用图符配方降低语言成本。对照试玩 Screwtopia 按色入盒，只用于观察支点，拼字请看原片。
