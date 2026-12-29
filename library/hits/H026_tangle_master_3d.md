# H026 · Tangle Master 3D

[M026 · 绳端换位与交叉消解](../mechanics/M026_endpoint_untangle.yaml) · [CrazyGames · Tangle Master 网页版](https://www.crazygames.com/game/tangle-master) · [实机演示](https://www.youtube.com/watch?v=Vj-rJd62Qzk) · [专题](../reports/2026-12-29_scout_portfolio_expansion.md)

截至 2026-12-29，[Google Play 美区](https://play.google.com/store/apps/details?id=com.rollic.tanglemaster3D&hl=en&gl=US)显示 100M+ 累计下载。仅作整款产品覆盖证据。图像限调研使用。

[App Store · 图标与 iOS 版](https://apps.apple.com/us/app/tangle-master-3d/id1512799121) · [Google Play · 100M+ 下载档](https://play.google.com/store/apps/details?id=com.rollic.tanglemaster3D&hl=en&gl=US) · [AppGet · 关卡实测与截图](https://appget.com/appli/view/74557/) · [GameFoliage · 五个固定位置及解法说明](https://gamefoliage.com/2020/06/13/tangle_master_3d/)

[封面](../media/H026/cover.jpg) · [App Store 应用图标](https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/1f/11/ff/1f11fff3-d469-b046-6f98-4470eb2c3f06/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg)

[图一](../media/H026/screen_1.jpg) · [AppGet 实测并排图。左侧手势指向绳端，右侧三条绳共用两个空位，剩余 6 步。](https://appget.com/c/wp-content/uploads/2020/06/74557_1.jpg)

[图二](../media/H026/screen_2.jpg) · [AppGet 实测并排图。第 13 关和第 17 关都只有三条绳，交叉次数和上下关系不同。](https://appget.com/c/wp-content/uploads/2020/06/74557_3.jpg)

## 1. 3 秒钩子

两根绳交成叉，下排多一个空孔。把压在上面的绳端拖过去，交叉松开，空孔也换了位置。

## 2. 核心循环

将绳端挪到空位，改变绳路的上下交叉，解开后收绳，在空位与步数约束下理清余绳。

## 3. 核心爽点

绷紧、松弛、抽离分三个时点，最后一个交叉解除时整条绳离场，刚才压住的端点变得清楚。

## 4. 核心卡点

有限步挑战里，直接把一根拉直可能封住下一根的必经孔。同样的端点排列还可能有不同编织次序。

## 5. 原子机制与判重边界

移动允许操作的绳端至合法空锚，保持连接并更新沿绳的交叉与上下顺序。解脱的绳退出。若移动制造新交叉，后续还得再解。M004 的撤点越多遮板越少。此处端点移动仍连着，能解掉也能重新制造交叉，需保留绳路状态。

## 6. H5 化与组合潜力

Canvas 2D / polyline crossings。离线简版用锚点占位、折线和有序交叉对模拟合法移端，共端不算交叉。只对离散版做 BFS，随机构造后反解。弹性样条仅作表现，任意三维绳结不在此解法内。 可接 M004 (抽出整绳才释放板上相应支点)。

## Notable Variants

- [Twisted Tangle](https://www.crazygames.com/game/twisted-tangle-nmt)　在固定销和锁的限制下挪动绳端，解开绳结。固定销与钥匙限制可移动端点，先解锁还是先搬端成为新取舍。
