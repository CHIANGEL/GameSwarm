# H011 · Single Line Drawing Puzzle

- **来源平台**　YouTube Playables / Playgama · Bravestars
- **品类**　`one-stroke-puzzle`
- **原子机制**　[M011 一笔画完所有边](../mechanics/M011_single_stroke.yaml)
- **H5 可行性**　`high`
- **收录**　[2026-12-27 首轮调研](../reports/2026-12-27_scout_round1.md)

[Playables Radar](https://playablesradar.com/game/single-line-drawing-puzzle)记录 2026-04-10 登陆 YouTube，截至 12 月 27 日约 990 万次启动，在四月发布的 68 款中按启动数排第 7。[Playgama 页面](https://playgama.com/game/single-line-drawing-puzzle)说明一笔完成且不得重描。

## 1. 3 秒钩子

一段虚线轮廓上有分叉点。按住一端拖过第一段，已经走过的边变亮，路口还剩几条路一目了然。

## 2. 核心循环

选起点持续拖动 → 沿未经过的边前进 → 逐段补全轮廓 → 过早走断支路会留下无法到达的边

## 3. 核心爽点

最后一个分叉选对后，一次流畅的滑动就能补齐余下图形。先前的停顿与最后的连贯形成明显节奏差。

## 4. 核心卡点

桥边只可走一次。即使眼前这一步合法，也可能把另一侧的必经边隔在身后。起点错误往往到末段才暴露。

## 5. 原子机制与判重边界

M011 的离散化建议是把交点标成显式节点，允许重复到点、禁止重复走边。与 H009 的防护模拟不同，胜负只依赖路径。

## 6. H5 化与组合潜力

用图和已走边集合判定，触控吸附到相邻节点。接 M010 时允许多条走完全图的路径，再按亮灯先后分出收益。

## Notable Variants

本轮无新增变体。
