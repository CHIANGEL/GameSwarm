# H010 · Balatro

- **来源平台**　Steam · LocalThunk / Playstack
- **品类**　`roguelike-deckbuilder`
- **原子机制**　[M010 按序加成与分数门槛](../mechanics/M010_ordered_modifiers.yaml)
- **H5 可行性**　`high`
- **收录**　[2026-12-27 首轮调研](../reports/2026-12-27_scout_round1.md)

[Playstack 2025-01-21 公告](https://www.playstack.com/news/balatro-5-million-copies-sold/)称累计销量超过 500 万份，未将该数归给 Steam 单端。[Steam 介绍](https://store.steampowered.com/app/2379780/Balatro/)确认牌型、修正牌和目标门槛，[PC Gamer 策略分析](https://www.pcgamer.com/balatro-tips/)解释修正次序。

## 1. 3 秒钩子

选出一对相同点数，基础分亮起，旁边两个效果接力把数字推过目标线。首屏只需呈现一次清楚的加成。

## 2. 核心循环

出牌或弃牌找组合 → 按序触发常驻加成 → 达标获得资源、调整牌组 → 下轮分数线更高，手数仍有限

## 3. 核心爽点

同一手牌因为前后两项效果互相放大而跨过门槛。逐项结算能让玩家指出哪次调整救了这一轮。

## 4. 核心卡点

越早投入成长效果，越可能撑不过近处门槛。只拿固定加分又会被后期要求追上，且针对性限制可能破坏单一路线。

## 5. 原子机制与判重边界

M010 提取判型后的有序加成和有限尝试。H008 的连消只记录连续行为，这里的修正顺序本身就是策略变量。

## 6. H5 化与组合潜力

把组合降为几个图形条件，按事件表回放每段增量。与 M011 组合时让路径决定加成先后，省去扑克牌、牌面资产和长商店流程。

## Notable Variants

本轮无新增变体。
