# H013 · LinkedIn Tango / Binairo

[机制 M013](../mechanics/M013_binary_balance.yaml) · [Tango](https://www.linkedin.com/games/tango/) · [0h h1 网页试玩](https://0hh1.com/) · [Tango 解题演示](https://www.youtube.com/watch?v=LWXQ5oiKKXI) · [专项调查](../reports/2026-12-28_scout_logic_deduction.md)

[LinkedIn 规则](https://www.linkedin.com/help/linkedin/answer/a6861672/)列明等量、禁三连和边线索。[Q42 的移动版](https://play.google.com/store/apps/details?id=com.q42.ohhi)已达 Google Play 50 万下载档。[封面](../media/H013/cover.png)取自 Q42 官网，两图取自[作者的 itch.io 页](https://mrtnkl.itch.io/0hh1)，均为互异规则版本。

## 1. 3 秒钩子

[第一张图](../media/H013/screen_1.png)把连续两个蓝格旁边的空位框出来。再填蓝会凑三连，红色便是唯一选择。

## 2. 核心循环

点格切换符号 → 传播等量、禁三连及附加线索 → 短链自动显出下一处必填格 → 行列交叉令远端配额收紧。

## 3. 核心爽点

[第二张图](../media/H013/screen_2.png)的高亮行已有四红，剩下两格只能补蓝。一手推整行的节奏与 M012 的点状揭晓不同。

## 4. 核心卡点

一条同异链可能在另一列制造三连。均分成立也未必过关，应优先指出最短冲突段。全盘上色的操作量高于一星盘，建议短局从 4×4 开始。

## 5. 原子机制与判重边界

盘内每格都要有值，行列各半，横竖不得三连。没有色块配额及八邻禁。即使相同图标成对接触也可能合法。Binairo 的完整行列互异不能默认为 Tango 的额外规则。

## 6. H5 化与组合潜力

预枚举每线合规的二进制序列，行列交替删去不相容的序列。组合 M004 时，只有完成整条同异链才打开扣件，优先测试玩家能否预见解锁位置。双色之外始终提供轮廓编码。

## Notable Variants

- [0h h1 / Takuzu](https://mrtnkl.itch.io/0hh1)要求行与行、列与列各不重复，无需同异边。不同尺寸可连续练习。
- [Tango 同异边网页样本](https://knitout.itch.io/tango-puzzle-game)用等号和叉号规定相邻两格是否同值。两套规则都复用二元平衡内核。
