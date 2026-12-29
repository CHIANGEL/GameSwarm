# Pinwheel Pack Jam 015 · v3.0 独立盲测 R4

2026-12-29 UTC · **PLAYTEST_CERTIFIED**（本次锁定 dist 的浏览器体验）

**28/28 ≥ 8.5，P0 0，P1 0，P2 3。** 单指、动态聚光引导、2 秒叠层爆发通过。R3 同点连错的持续卡顿未复现。最接近门槛的是共享机上一次重开，发起点击至第二次 rAF 为 **290.3 ms**，无超限样本。此结论不替代发行工程验收。

## 身份与范围

- 同一位独立评测员分四种画像操作。依据仓库内测规范和全厂 v3 专项。先用 [纯屏鼠标脚本](../test-results/audit-v3-r4/blind.cjs) 和[逐步记录](../test-results/audit-v3-r4/blind.log)连续通关，再读 R3 缺陷节，复用定位和压测脚本框架。未看玩法文档、项目源码、历史解法或旧成绩表，未调用提示、求解器、注入胜负或重建。以下得分只用 R4。
- 仅服务本项目 dist，127.0.0.1 端口 41375。Chromium 131.0.6778.33，桌面 1280×720，触屏仿真 390×844，DPR 1。全程 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`。CDP 回报 SwANGLE / SwiftShader Device (Subzero)，2D Canvas、GPU 合成与光栅化均 enabled。[启动和监听](../test-results/audit-v3-r4/base.cjs) · [输入方法](../test-results/audit-v3-r4/actions.cjs)。
- `assets/index-Cac01PRE.js` 的 SHA-256 为 `51231403c2ec0adeb0af13744558dc93fbc82d304dab2d95e0c140806627abdb`。6 文件共 133,772 B。[前](../test-results/audit-v3-r4/before.sha256)与[后](../test-results/audit-v3-r4/after.sha256)按路径排序的清单逐字节相同，清单 SHA-256 为 `84bdc2c96af034b5daeb4544cccffc4428e50832225ff59cb8ab67a615f42c82`。脚本与过程证据在本机 test-results/audit-v3-r4/，未提交。

## 四人群七维评分

|模拟画像|审美|3 秒清晰|操作|动效|音效|触觉|留存|
|---|---:|---:|---:|---:|---:|---:|---:|
|海外零耐心新客|9.1|9.2|9.0|9.0|8.8|8.7|8.9|
|单手通勤|8.9|8.8|8.8|9.0|8.8|8.8|8.7|
|音画老玩家|9.0|8.9|8.9|9.1|8.7|8.7|8.6|
|破坏测试|8.8|8.6|8.6|8.6|8.6|8.6|8.5|

1. 亮星、空盘和勺槽的对应关系直观。第一轮亲自看到两种玩具分飞，第三关就能独立判断留空位置。文字变短时手势仍在。
2. 竖屏把取件和交货分到手指上下两侧，松手可见结果。底部盘好够，角上的气泡和顶栏对小手有距离。没有物理拇指遮挡实测。
3. 曲线飞行、瞬白、礼盒弹出和不同音区的落点能分辨。跨章仍以同类三连收尾，音色与终盘变化是主要扣分点。
4. 错手有回退，挤满与耗尽回合能分辨。连错时未被密集重复的警示淹没。对性能长尾、提示文字密度和后段重复从严扣分。

### 仍有的 P2

- **01**　桌面首胜偶有短停，压力组也见单个长任务，最慢重开只余 9.7 ms。建议持续跟踪首次结算与重开的尾部耗时。
- **02**　[手机倍率](../test-results/audit-v3-r4/Mintro11.jpg)外圈已经离边，但手势掠过箱数一侧，最亮时和问号下缘很近。建议再给倍率行少量垂直间距。
- **03**　Lv50 新增第一落点分支有效。连续完成 Lv40、50 的末波后，第二手仍容易凭中心盘记忆完成，后续可改变收尾位置。

## 历轮问题、整改与复测

整改描述来自本轮交接和获准查看的缺陷节。实现细节以黑盒可观察结果核验。

|轮次|问题与整改|R4 判断|
|---|---|---|
|R1|光栅偏好不一、玻璃球拥挤、警告过密。统一软件画布偏好、分开首批球并节流|未关闭浏览器加速。Lv31 三球中心最小间距桌面 272.18、手机 158.93 CSS px。[桌面](../test-results/audit-v3-r4/Dintro31.jpg) · [手机](../test-results/audit-v3-r4/Malt31.jpg)。警告间隔见下|
|R2|首胜卡和庆祝切换卡顿、重复警告。改同画布呈现，保留原生弹窗、焦点与点击，音频改 180 ms 实时冷却|首胜、Replay 后均有打开的 DIALOG，焦点落在 Replay，现场点击可重赢。未见连续大停顿，保留单帧尾部 P2|
|R3 P1|Lv16 反复点原坐标显著掉帧。R4 点空不再摇堆，抬起时结算，统一下一帧绘制|固定点、满勺、触屏和简画布对照如下。无声部替换。轻滑与手动 Shake 仍生效。内部绘制次数未从源码核实|
|R3 P2|手机两处贴边，Lv40/50 末波相似。R4 同步内移提示和光圈，增加 Lv50 分支|[3a](../test-results/audit-v3-r4/Mintro3.jpg) · [3b](../test-results/audit-v3-r4/Malt3.jpg) · [11a](../test-results/audit-v3-r4/Mintro11.jpg) · [11b](../test-results/audit-v3-r4/Malt11.jpg) 均未切边。末波两种落点均已实走|

## 路径、单指与引导

- 桌面纯屏只发鼠标左键。[Lv1](../test-results/audit-v3-r4/blind5.jpg) 3 盒、[Lv2](../test-results/audit-v3-r4/blind8.jpg) 3 盒、[Lv3](../test-results/audit-v3-r4/blind12.jpg) 4 回合 6 盒。先看见 [NEXT](../test-results/audit-v3-r4/blind9.jpg)，清中盘后[一次接三邻](../test-results/audit-v3-r4/blind11.jpg)。这里按可见性评价 3 秒清晰度，人工看图停留不当作反应时。
- [手机连续实录](../test-results/audit-v3-r4/phone.json) · [脚本](../test-results/audit-v3-r4/mobile.cjs)。从新档点 Next 连胜 1–6，分别用 2、3、4、5、2、5 手。90 对 touch 按下/抬起，63 次取件、21 次落盘（12 拖、9 点）、1 次滑堆、5 次换关。0 misses、0 dragReverts、0 必需按键，首反馈 0.579 s。[HARD](../test-results/audit-v3-r4/phone4win.jpg) · [过关](../test-results/audit-v3-r4/phone6win.jpg)。不需要 Shake、键盘或辅助攻击按钮。
- [桌面逐帧](../test-results/audit-v3-r4/Dvisual.json)和[手机逐帧](../test-results/audit-v3-r4/Mvisual.json)各采 5 帧。三颗星同时穿透暗幕，青金双圈相位、星体大小、手指和虚线均变。截帧前 scale 桌面 1.020–1.132，手机 1.055–1.118。采样与截图有时差。[桌面 A](../test-results/audit-v3-r4/Dguide0.jpg) · [B](../test-results/audit-v3-r4/Dguide3.jpg) · [指向盘](../test-results/audit-v3-r4/Darrow1.jpg) · [手机 A](../test-results/audit-v3-r4/Mguide0.jpg) · [B](../test-results/audit-v3-r4/Mguide2.jpg) · [手势前](../test-results/audit-v3-r4/Marrow1.jpg) · [后](../test-results/audit-v3-r4/Marrow2.jpg)。
- [桌面跳过](../test-results/audit-v3-r4/Dskip.jpg)、[手机跳过](../test-results/audit-v3-r4/Mskip.jpg)后光圈消失，仍可通关。进 Lv2 再点 ?，四卡图解含匹配、邻接、六件发货、空间/回合、锁盖和倍率。[手机规则](../test-results/audit-v3-r4/Mrules.jpg)。等待至少 700 ms 时两端游戏时间分别停在 0.333 / 0.350 秒，关闭后继续。再点 Replay Tutorial 回到 [桌面](../test-results/audit-v3-r4/Dreplay.jpg) / [手机](../test-results/audit-v3-r4/Mreplay.jpg) 首步并可取满。
- 首见抽查涵盖 [2 滑动](../test-results/audit-v3-r4/Mintro2.jpg)、[3 预告](../test-results/audit-v3-r4/Mintro3.jpg)、[5 混勺](../test-results/audit-v3-r4/Mintro5.jpg)、[6 丝带](../test-results/audit-v3-r4/Mintro6.jpg)、[9 玻璃](../test-results/audit-v3-r4/Mintro9.jpg)、[10 波次](../test-results/audit-v3-r4/Mintro10.jpg)、[11 倍率](../test-results/audit-v3-r4/Mintro11.jpg)、[21 盖子](../test-results/audit-v3-r4/Mintro21.jpg)、[31](../test-results/audit-v3-r4/Mintro31.jpg)、[40](../test-results/audit-v3-r4/Mintro40.jpg)、[41](../test-results/audit-v3-r4/Mintro41.jpg)。Lv16 的 IN 2 在 Lv9 已可见，Lv16 复用文字提示，无独立新光圈。

## R3 P1 同点复现

[脚本](../test-results/audit-v3-r4/cadence.cjs) · [桌面主样本](../test-results/audit-v3-r4/DcadenceB.json) · [手机主样本](../test-results/audit-v3-r4/McadenceB.json) · [统计](../test-results/audit-v3-r4/metrics.txt)。分别用新浏览器预热 8.7 秒，逐段重载 Lv16。首个可点紫铃原点桌面 (170.59,326.84)，手机 (79.50,253.53)。无间隔用 mouse.click 或 touchscreen.tap，定频用 CDP move/down/up 按绝对时刻发出。满勺先点齐 3 铃，再点已占用的左上盘 72 次，准备动作在窗口外。

从首次 pointerdown 到末次 pointerup，fps 用 rAF 间隔均值倒数，p95 用最近秩，长任务用 PerformanceObserver。送达按成对事件，生效按取件或落盘，拒绝含空点。延迟为 up 时间戳至捕获监听 p95，不能推算屏幕实际显示时间。时间单位 ms。

|端与输入|送达|生效 / 拒绝|fps|p95 / 最长|声部替换|长任务|延迟|警告音数|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|桌面无间隔|72|1 / 71|54.70|16.8 / 66.7|0|0|15.8|3|
|桌面 120 ms|32|1 / 31|58.93|16.8 / 66.6|0|1 × 72|14.1|16|
|桌面 50 ms|72|1 / 71|60.00|16.7 / 16.8|0|0|15.4|18|
|桌面 50 ms 仅按抬|72|1 / 71|60.00|16.8 / 16.8|0|0|4.4|18|
|桌面满勺|72|0 / 72|59.99|16.7 / 16.7|0|0|14.8|3|
|手机同点|72|1 / 71|59.59|16.8 / 33.3|0|0|36.1|12|
|手机满勺|72|0 / 72|60.00|16.7 / 16.8|0|0|36.5|13|
|桌面简画布 50 ms|72|72 对事件|60.00|16.8 / 16.8|—|0|0.6|—|

64 逻辑核共享机，桌面主样本段首 load1 43–48、CPU PSI avg10 0.94%–2.80%，手机约 42–44、0.82%–0.90%。[第一次桌面](../test-results/audit-v3-r4/Dcadence.json)前三组也测到 54.71 / 59.73 / 59.72 fps。初次脚本把空订单数组误当满勺，桌面该行作废，修正后双端全套重跑为上表 B 组。每组紫铃只入勺一件，重复点击没有自动摇堆。B 组 blocked 最小间距 181 ms，连续 fail 振动最小间距 483 ms，手机至少 582 ms。

## 首胜、回放与 2 秒爆发

[无截图脚本](../test-results/audit-v3-r4/wins.cjs) · [桌面](../test-results/audit-v3-r4/Dwins.json) · [手机](../test-results/audit-v3-r4/Mwins.json) · [二测桌面](../test-results/audit-v3-r4/Dwins2.json) · [二测手机](../test-results/audit-v3-r4/Mwins2.json)。两次均新启浏览器，等待 8.7 秒才取件，面板出现后记录至少 1.5 秒。下表中心窗口为 win 前后各 1 秒。每行分别为首胜 / 点击 Replay 后再胜。

|样本|整局 fps|中心 fps|中心 p95 ms|中心最长 ms|胜后 1.1 s fps|busPeak 累计|
|---|---|---|---|---|---|---|
|桌面一|55.26 / 57.34|56.47 / 57.99|16.8 / 16.8|66.7 / 33.4|60 / 60|.42439 / .42439|
|手机一|59.09 / 60.00|59.50 / 60.00|16.7 / 16.8|33.3 / 16.8|60 / 60|.42355 / .42630|
|桌面二|58.15 / 58.87|59.50 / 59.50|16.8 / 16.7|33.3 / 33.3|60 / 60|.41758 / .42703|
|手机二|59.63 / 60.00|59.50 / 60.00|16.8 / 16.7|33.4 / 16.8|60 / 60|.41808 / .42722|

第一轮桌面首胜前有 57 ms 长任务，整局 p95 33.3 ms。余下七局无长任务。首测手机 PSI avg10 约 14%，二测桌面 0–0.54%。未按负载剔除掉帧，也无法将具体长帧归因于宿主或游戏某一函数。

每局从第二勺首件操作前的 pre 到 pre+2000 ms，getAudioLog() **均为 15 条、2 次 pack**，含 pick、ready、drop、land、fly、pack。桌面首局取件 457→484→514 Hz，落盘 750→793→843→945→1002→1003 Hz，发盒在 +1092、+1759 ms。手机 750→794→841→945→1002→1002 Hz，+1106、+1773 ms。末级同音有微扰，音高按级递升。窗口实占上限 3–4 声部，跨关观察到 5，池容量 16，未证实同时占满 16。所查增益最高约 .4683，主总线最高约 .4289，低于 .92，未见削波迹象。峰值取 getTelemetry().audio.busPeak，非外部波形仪。

[桌面取样](../test-results/audit-v3-r4/Dburst.json) · [手机取样](../test-results/audit-v3-r4/Mburst.json)。单独连续抓图，桌面 5 帧，手机 23 帧。肉眼可见[入盘闪点](../test-results/audit-v3-r4/Mburst7.jpg)→[白星膨胀](../test-results/audit-v3-r4/Mburst8.jpg)→[礼物弹出](../test-results/audit-v3-r4/Mburst9.jpg)→[第二盘命中](../test-results/audit-v3-r4/Mburst13.jpg)→[纸屑与跳字](../test-results/audit-v3-r4/Mburst14.jpg)→[盒体放大](../test-results/audit-v3-r4/Mburst15.jpg)。盘沿有像素级轻移，微震比白闪弱。截图后采到 shake (-2,+3)、squash +.16 到负值、flash 1、particles 177。桌面[吸附](../test-results/audit-v3-r4/Dburst1.jpg)、[爆盒](../test-results/audit-v3-r4/Dburst2.jpg)、[三连](../test-results/audit-v3-r4/Dburst3.jpg)。截图频率不作性能依据。

## 高段、失败与资源

[局内输入器](../test-results/audit-v3-r4/run.cjs)只按人工选择逐手执行，定位和跳关用 getState、getInteractiveTargets、loadLevel。以下为本轮[中段](../test-results/audit-v3-r4/group.json)及[高段](../test-results/audit-v3-r4/boss.json)操作记录。关卡成绩按最终状态计，回退另记。

|实测关卡|盒数|已用 / 上限|观察|
|---|---|---|---|
|音画 1、6、[12](../test-results/audit-v3-r4/groupend12.jpg)、[18](../test-results/audit-v3-r4/groupend18.jpg)|3、6、6、12|2/不限、5/6、4/4、8/9|由双发到解锁、连拆、两波。Lv18 仍有三盘回报|
|15、16、17|10、13、12|6/7、10/11、8/9|Lv17 错放零发盒，撤销后可改路|
|[19 HARD](../test-results/audit-v3-r4/groupend19.jpg)、[20 Boss](../test-results/audit-v3-r4/groupend20.jpg)|14、17|10/10、12/13|三波前须给混勺留空|
|30、49 HARD|各 6|4/13、4/17|各打完首波进入第二波，未通全关|
|[31](../test-results/audit-v3-r4/bossend31.jpg)、[34 HARD](../test-results/audit-v3-r4/groupend34.jpg)|12、13|9/9、9/9|玻璃与盖子叠加后有明确试错代价|
|[40](../test-results/audit-v3-r4/bossend40.jpg)、[50](../test-results/audit-v3-r4/bossend50.jpg)|19、26|11/12、16/17|分别三波、四波，最终 Boss 8500 分|

[40 末波](../test-results/audit-v3-r4/bosstail40.jpg)只有下中一空盘，发三盒后[开三盖](../test-results/audit-v3-r4/bossopen40.jpg)。[50 末波](../test-results/audit-v3-r4/bosstail.jpg)从 20/26 开始，[左下](../test-results/audit-v3-r4/bossbranch6.jpg)只到 22/26，余一件，出现 Missed a split。撤销后[右中](../test-results/audit-v3-r4/bossbranch5.jpg)到 23/26 且揭开上中盖，随后中心盘到 26/26。未断言左下分支必败。

### 破坏与计时

[桌面记录](../test-results/audit-v3-r4/Dedge.json) · [手机记录](../test-results/audit-v3-r4/Medge.json)。屏蔽 localStorage 并抛 SecurityError，仍能赢 Lv1 和进 Lv2。Lv16 异类点取不污染勺，独立 Shake 计数加一，满勺拖到负坐标回退且保留三件，手机 touchCancel 后仍可正常交货。双端 [Lv31 按抬与 Lv16 撤销](../test-results/audit-v3-r4/Dextra.json) / [触屏](../test-results/audit-v3-r4/Mextra.json) 均观察到按住 200 ms 勺空、抬起入一、三球可取完并拖投。失败弹窗 Undo Drop 和再次 Undo 使回合 2→1→0。验收样本没有页面异常或控制台错误。早期脚本因过滤后的可选目标不再包含错色件而停止，改用取件前的坐标后完整重跑。

[耗尽回合](../test-results/audit-v3-r4/Dedgefail3.jpg)与[无空位](../test-results/audit-v3-r4/Dedgefail16.jpg)有各自原因和具体回合建议。每次从调用点击前到已清面板且经过两次 rAF，包含驱动往返。按 Lv3、16、3 顺序，桌面 180.8 / 134.8 / 290.3 ms，手机 165.4 / 76.2 / 172.8 ms。最慢样本逻辑已重置时为 219.2 ms，load1 约 46，PSI 2.44%。8.7 秒预热无截图重试 Lv3、16 各两轮，[桌面](../test-results/audit-v3-r4/Disolated.json) 173.5 / 95.2 / 180.8 / 89.8 ms，[手机](../test-results/audit-v3-r4/Misolated.json) 75.4 / 52.4 / 84.0 / 63.5 ms。独跑 load1 18–23，PSI 0%。全部 14 次 <300 ms。

### 触觉、后台与资源

- getHapticsLog 与 navigator.vibrate 双记。首胜加回放各端各 31 条调用与记录。tap [10]、charge [12,24,14]、hit [16]、combo [22]、win [25,45,55]、fail [40,30,40]。[桌面失焦](../test-results/audit-v3-r4/Dlife.json) / [触屏](../test-results/audit-v3-r4/Mlife.json)用 blur/focus 事件验证暂停、静音和恢复，关振后点三件无新波形，重开振动后恢复。
- 常规 Playwright 切页和冻结未改变 hidden，故另启完整 Chromium 用[原生 CDP 切标签](../test-results/audit-v3-r4/raw.cjs)，保留相同 SwiftShader 参数。[桌面](../test-results/audit-v3-r4/Dback.json)与[手机](../test-results/audit-v3-r4/Mback.json)在交货中实际 hidden 约 2 秒，paused、muted 均真，音频 / 震动记录从 5 / 4 保持不变，仅调用 vibrate(0) 取消，**后台非零振动 0**。回前台继续到 13 / 6。该次 hasFocus 仍真，失焦事件单测，未模拟物理系统锁屏。
- [桌面资源](../test-results/audit-v3-r4/Dmem.json) / [手机资源](../test-results/audit-v3-r4/Mmem.json)各做 48 次换关、取件、撤销。GC 后 JS 堆第 0/24/48 次分别 2.20/2.70/2.79 和 2.16/2.72/2.78 MB。第 8 次起节点 57、文档 1、监听器 42 稳定。记录器本身保留事件和帧数据，未见节点持续增长，短测不能排除慢泄漏或 GPU 侧泄漏。游戏请求限本地 HTML、脚本、样式与两字体。
- 手机为 Chromium 触控仿真。音效和触觉评分依据级差、时序、调用与峰值，未用实体手机、扬声器或马达验证。未检查源码内限幅算法，未重跑双策略、跨刷新率、双包或存档 SDK 工程验收，未据此声明可合并或发布。

## 六张终版实拍

[首屏](015-desktop.jpg) · [竖屏](015-phone.jpg) · [连发](015-chain.jpg) · [最终盘面](015-hud.jpg) · [规则](015-rules.jpg) · [失败](015-fail.jpg) · [图片指纹](../test-results/audit-v3-r4/photos.sha256)
