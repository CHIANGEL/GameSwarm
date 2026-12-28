# Juicy Critter Jam · Round 3 独立 H5 认证

**PLAYTEST_CERTIFIED　｜　8.71 / 10　｜　28/28 项 ≥ 8.5　｜　P0 = 0　P1 = 0　P2 = 1**

2026-12-28 UTC · 001-alchemy-cannon-jam · 送审提交 `748f8ae` · [首轮审计](playtest_round1_audit.md) · [第二轮审计](playtest_round2_audit.md)

**15 项历史缺陷均通过实操复核。** 双端沿出口越界 6/6 次均未扣步。新档只过 Lv20 显示 [1/20](round3/p4_jump_finale.png)，按顺序过完 20 关显示 [20/20、60 星](round3/p4_all_finale.png)。Lv18 第 6 步满槽快点时，[草莓留在原格](round3/p2_slot_firing.png)，腾出空槽再点才计第 7 步。[四炮同时开火](round3/p2_four_wait1.png) 的独立对照也通过。

**仍有一项非阻断问题 P2-04。** 已经过 Lv20，最后补齐 Lv19，选关页正确计满 20 关，补关当局只给普通胜利。再过一次 Lv20 才看到全通庆祝。进度和奖励没有丢失。另有一帧 300 ms 的停顿，已计入性能数据。以下结论限于指定 Chromium 构建及测试环境。

|审计轮次|版本|28 项等权均分|低于 8.5|P0 / P1 / P2 未结|结论|
|---|---|---:|---:|---|---|
|Round 1|`b9c2962`|7.14|25|0 / 12 / 2|退回|
|Round 2|`b61fe26`|8.44|10|0 / 2 / 1|退回|
|Round 3|`748f8ae`|**8.71**|**0**|**0 / 0 / 1**|通过，保留补关庆祝建议|

判定依据为 NAS 的 `docs/INTERNAL_PLAYTEST_PROTOCOL.md` 及本项目 `specs/playtest_round3.md`。本轮最低单项 8.5，四类均分均达标。P2-04 与原 P1-09 分列，前者影响补齐时的庆祝时机，后者要求 Lv20 的结算、去向和存档相符。本轮仅向 Sub-Project Lead 回报认证结果。

## 1　四类玩家评分

每项满分 10。评分是基于画面、可信输入和遥测的体验判断。首奖时间用来核对交互延迟，不能直接推算真人理解率。留存按下一关动机、重打收益和进度可信度评价，未测真人次日留存。

|画像|视觉契合|3 秒上手|点击拖拽|动效解压|音效|触觉|留存|R1 → R2 → R3 均分|
|---|---:|---:|---:|---:|---:|---:|---:|---|
|P1 海外新客|8.9|9.1|9.0|8.6|8.6|8.5|8.5|7.89 → 8.70 → **8.74**|
|P2 单手通勤|8.8|8.8|9.0|8.7|8.6|8.8|8.6|7.33 → 8.44 → **8.76**|
|P3 音画老手|8.6|8.6|8.9|8.9|8.8|8.6|8.6|6.99 → 8.47 → **8.71**|
|P4 破坏测试|8.6|8.5|9.0|8.5|8.7|8.6|8.5|6.37 → 8.13 → **8.63**|

|维度|P1 海外新客|P2 单手通勤|P3 音画老手|P4 破坏测试|
|---|---|---|---|---|
|视觉|木框、红蓝果冻、狗头杯糕形成清楚的首屏焦点|上方目标、轨道、操作盘分层，钥匙和箭头可分|鸭翅泡沫、恐龙爪子包住积木，仍能看出独立块面|六列盘冰层与弹数分角，密集标记仍需扫视|
|上手|独立盲玩第一拖命中。满格进度条初看易当血条|横向误拖可回弹，纠正后 0.881 秒首奖|WAIT、100% 和满槽浮字能区分三种状态|1 SLOT! 能预警。Lv15 首个提示仍指向暂时无目标的芒果|
|操作|13 拖全中，斜拖可过，点按捷径靠探索|三向屏外均取消，底部工具边缘实点符合半径|连点不改格，主动拖动仍能腾位|丢失捕获、越界松手不扣步。连撤三次能回初态|
|动效|出汁、发炮、碎裂、揭晓顺序完整，首胜可跳|齐射飘分留在脸侧，手指附近只看局部棋盘|五章逐段拆解，四色炮弹与碎块方向清楚|8 局 p95 达线，首次两批各有一次过百毫秒长帧|
|音效|首手解锁，前十发上行，11 发转音色|四组融冰合音，解锁延后，密集操作不堆同频滑音|58 连击分三段，重音有变化，相邻音高仍有重复|原 20 次挪块仅 5 声，手动与自动静音恢复有序|
|触觉|首拖三请求只发充能，末击由胜利收尾|开关生效，钥匙优先于融冰。物理强度未在硬件验证|高连击主动省略部分撞击，保留收尾|预警与失败异形。冷却会吞掉紧跟命中的轻警告|
|留存|盲玩 Lv3 首次经历等待转连击，星数和分差给出追分目标。前三关易满星|误拖、快点不再浪费有限撤回。选关页能定位缺星|停顿、步数和提示带来分差，后五关仍以同色拆除为主|跳关不再误报，补齐可见。最后补 Lv19 未即时庆祝|

**盲玩与复跑分开。** 未读攻略、源码、关卡路线或调试状态的独立观察者只看 [首屏](round3/blind_start.png)，将双草莓从 (278,271) 拖到 (281,120)。[13 次拖动、两次下一关](round3/blind_session.json) 首次过 Lv1–3，均为三星，分别 3/4/6 步、577/611/707 分。Lv3 主动在蓝色需求仅余 1 时送蓝，看到 [WAIT 与余弹 4](round3/blind_l3_blue.png)，送红后触发 [×8 和 +116](round3/blind_l3_combo.png)。盲玩者对视觉、上手、操作各给 9，反馈 8、挑战性 5、总体印象 8。其疑惑集中在初始 17/17、影响可打颜色的计数及空爪印。本表综合该次观察与计时、重刷、声音等专项。初期挑战浅，留存仅给达线分。

## 2　三项重点复核

### P1-12　屏外松手与正常出门

[单指日志](round3/p2_edge.json) 和 [鼠标日志](round3/p4_edge.json) 中的 `notes.cases` 列出端点、事件和断言。坐标为 CSS px，每条从关卡初态出发，分 8 次移动，终点按住至少约 180 ms，松手后立即和约 380 ms 后各复查一次。

|关卡、块及方向|390×844 触屏起点 → 终点|1280×720 鼠标起点 → 终点|两端松手结果|
|---|---|---|---|
|Lv1 草莓 0 上|[(164.5,520.1) → (164.5,−50)](round3/p2_edge_up.png)|[(276.3,266.2) → (276.3,−50)](round3/p4_edge_up.png)|0 步，17/17，0 炮|
|Lv1 蓝莓 1 下|[(256.0,611.6) → (256.0,955)](round3/p2_edge_down.png)|[(407.5,397.4) → (407.5,955)](round3/p4_edge_down.png)|0 步，17/17，0 炮|
|Lv5 芒果 1 左|[(67.9,530.3) → (−70,530.3)](round3/p2_edge_left.png)|[(137.8,280.8) → (−70,280.8)](round3/p4_edge_left.png)|0 步，34/34，0 炮，四格一层冰保留|
|Lv1 草莓 0 门内|[(164.5,420)](round3/p2_edge_gate.png)|[(276.3,121)](round3/p4_edge_gate.png)|各 1 步，首槽为 cannon-0，随后正常射击|

- 两端 [门上按住](round3/p2_edge_return_hold.png) 仍为 0 步。[拖至屏外](round3/p2_edge_up_hold.png) 后门高亮消退，方块回原格。上沿外 1 px、左上角、右下角、门前回拖、[上移 36 px](round3/p2_edge_hold36_hold.png) 后回拖均为 0 步。
- 手机通过 CDP `touchCancel` 收到可信 `pointercancel`。桌面另测主动释放指针捕获、门已预览而无最后一次移动直接在 y=−50 松手。**19 个取消用例各加一次 dragMissteps**，棋盘、弹药、槽位、门锁、工具、分数均同初态，无 slide、sand_pour、ice_melt。另有 2 个正常提交对照。
- [底部工具](round3/p2_edge_tools.png) 中心 y≈799.85，直径 65.40，底边余 11.45。Undo、Melt、Hint 向外偏 34 px 无效，31 px 生效。贴左门芒果外移 8 px 按点按计，16 px 按拖动计，均出门。局部拇指遮挡仍可能发生。

### P1-09　关数、星数与结算去向

各行均从新浏览器上下文开始，通过画面上的选关、下一关和重玩按钮操作。每次胜利核对保存记录、结算标签和画面。

|路线|终关所见|复核|
|---|---|---|
|[空档](round3/p4_jump_before.png) 直接选 Lv20|[LEVEL 20 CLEAR! · 1/20 LEVELS · 3/60 ★](round3/p4_jump_finale.png)|[选关](round3/p4_jump_select.png) 只有 20 有星，15 步 1730 分。[重玩](round3/p4_jump_replayed.png) 仍是 1 关。[记录](round3/p4_jump.json)|
|Lv1 三星，再选 Lv20 使用一次 Hint|[LEVEL 20 CLEAR! · 2/20 LEVELS · 5/60 ★](round3/p4_partial_finale.png)|[选关](round3/p4_partial_select.png) 只有 1、20 有星，Lv20 两星 1580 分。[记录](round3/p4_partial.json)|
|Lv1 → Lv20，连续不跳关|[ALL 20 CLEAR! · 20/20 LEVELS · 60/60 ★](round3/p4_all_finale.png)|204 步，20 个独立记录。LEVEL SELECT 打开 [20 个三星](round3/p4_all_select.png)，再过 20 点 PLAY AGAIN [回到 Lv1](round3/p4_all_again.png)。[记录](round3/p4_all.json)|
|Lv1–18 → 20 → 19 → 20，Lv11、19 用提示|[19/20、56 星](round3/p4_fill_finale.png) 仍为单关胜利。补齐后再过 20 显示 [ALL 20 CLEAR! · 20/20 LEVELS · 58/60 ★](round3/p4_fill_replayed.png)|全通不要求满星。选关页 [仅缺 Lv19](round3/p4_fill_nineteen.png) → [已经补齐](round3/p4_fill_filled.png)。[记录](round3/p4_fill.json)|

**新增 P2-04，补齐最后一个非终关时缺少全通提醒。** 第四条路线的第 20 个不同记录来自 Lv19。[当局弹窗](round3/p4_fill_last19.png) 仅有 SWEET VICTORY!、NEXT LEVEL、REPLAY。此时已经 20/20，玩家点下一关会再次进入已通关的 Lv20。选关与最终结算均准确，未额外扣星，故不影响 Lv20 的 P1-09 验收。只读定位到 `src/render/canvasRenderer.ts` 第 210–212、918–927 行。建议首次从 19 个记录变 20 个时，在普通胜利卡上也展示全通及星数，并提供选关入口。复测可沿用第四条路线。

### P2-03　满槽快点、主动挪块及滑音

Lv18 走 `4570ba`，块 9 位于第 5 行第 2 列，行列从 0 起算。在真实松手事件中读取槽位，区分“四槽有炮”与“四炮此刻均在开火”。标准路线第一次快点时两炮 firing、两炮 waiting。另在充能、开火各点一次，并补做四炮全 firing 对照。

|情景|单指触屏|桌面鼠标|结果|
|---|---|---|---|
|标准路线快点 9|[WAIT SLOT!](round3/p2_slot_firing.png) → 955.1 ms 后 [再点](round3/p2_slot_drain.png)|[WAIT SLOT!](round3/p4_slot_firing.png) → 926.8 ms 后 [再点](round3/p4_slot_drain.png)|初点 6 步、(5,2) 不变。空槽后提示消失，再点为 7 步、4 发装入 cannon-9。两端都能接着以 13 步 1900 分三星通关|
|充能与开火连点|[两次保护](round3/p2_slot_double.png) · [事件](round3/p2_slot.json)|[两次保护](round3/p4_slot_double.png) · [事件](round3/p4_slot.json)|均保持 6 步，无 slide、sand_pour。自首次快点起 998.5 / 948.0 ms 再点，均正常计第 7 步|
|额外 `4b7a` 快速入槽后点 9|[四炮同射](round3/p2_four_wait1.png) · [松手记录](round3/p2_four.json)|[四炮同射](round3/p4_four_wait1.png) · [松手记录](round3/p4_four.json)|两端四槽均 firing，余弹 2/3/2/3，保留 4 步和 (5,2)。947.5 / 928.7 ms 后再点计第 5 步|
|满槽时主动右拖 9|[触屏](round3/p2_slot_drag.png)|[鼠标](round3/p4_slot_drag.png)|只有显式右拖移至 (5,3)，消耗 1 步，保留腾位能力|

- 标准路线与双点合计 6 次保护均请求 warn，4 次实调，2 次因冷却抑制。额外四炮对照的两次 warn 也被冷却抑制。可见提示在两种输入下都出现。短暂提示图取自原画布渲染帧，`releases` 或 `events` 记录实际松手，截图不用于倒推松手时刻。
- [Lv10 复现](round3/p4_ten.json) 走 `6830254791`，2、5、4、7、9 各有一次在四槽满时点早。五次均未移格、未扣步，观察到 WAIT SLOT!，腾空再点各计 1 步。[最终 10 步 1390 分三星](round3/p4_ten_win.png)。部分整页截图拍摄时槽位已腾空，以同一步的标签与盘面为准。
- [Lv15 原点位](round3/p4_match.json) 循环点击 (211,280)、(357,353)、(138,208)、(430,427) 五轮。238.5 ms 内触发 20 次移格，57/57 未变，slide 音从上轮 20 条降至 5 条，间隔 **56.0、67.4、55.8、57.3 ms**，满足 55 ms 下限。40 条触觉请求仅 4 次非零调用，间隔 70.2、87.8、77.3 ms。

## 3　Round 1 / 2 全量复核

下表逐项对照原始缺陷和整改后的可观察行为。状态为本轮独立判定。P1、P2 后带连字符时表示缺陷优先级。

|编号与原问题|结论|整改效果与实机证据|
|---|---|---|
|P1-01 冰层盖住果形|通过|[手机 Lv5](round3/p2_tools_ice5.png)、[Lv18](round3/p2_tools_ice18.png)、[桌面 Lv5](round3/p4_tools_ice5.png)、[Lv18](round3/p4_tools_ice18.png) 的果形与颜色均可辨。四次点冰均 0 步，各有一次 ice_blocked、warn 和抖动，[FROZEN 1](round3/p2_tools_tap5.png) / [FROZEN 3](round3/p4_tools_tap18.png) 与层数吻合。|
|P1-02 堵槽无预警|通过|Lv15 走 5789。第三步 [三个 WAIT、1 SLOT!](round3/p2_jam_warn.png)，第四步 [TRAY FULL!](round3/p4_stress_lost.png) 列出三芒果一草莓及所需绿、蓝。预警与失败波形分开，[撤回](round3/p2_jam_recover.png) 可回三槽。|
|P1-03 Hint 重扣、禁用误反馈|通过|Lv18 同盘三按 [首按](round3/p2_tools_hint1.png) → [第三按](round3/p2_tools_hint3.png)，2→1→1→1，均指 4 出右门。走一步再提示 [归零](round3/p2_tools_zero.png)。双端禁用 Hint、Melt、Undo 共 10 次重按，音频、触觉日志与 API 均无增量。[Lv20](round3/p2_tools_setup.png) 提示 4 左移至 (2,3)。|
|P1-04 Melt 撤回双扣|通过|双端 [Lv15 右门](round3/p2_tools_preview15.png)、[Lv18 下门](round3/p4_tools_preview18.png) 按住与移开保留锁和 3/1。松手执行为 3/0，[撤回](round3/p2_tools_undo18.png) 后为 2/1，门锁复原，冰层未变。|
|P1-05 同批多震|通过|[开锁](round3/p2_tools_key.png) 的 charge、ice_melt、unlock、tap 只实调 unlock。20 次挪块仅 4 震。[单指日志](round3/p2_tools.json) · [压力日志](round3/p4_match.json)|
|P1-06 失焦仍震|通过|[焦点交叠](round3/env_focus.json)、[被动射击](round3/env_overlap.json)、[真实页面隐藏](round3/env_lifecycle.json) 及手动设置，保护区间 95/95 条增益为零，非零振动 0。|
|P1-07 融冰叠音、长连击重复|通过|[单次解四组冰](round3/p4_tools_key.png) 仅一条 count=4。Lv18 的 58 发分 10/10/38 三段。[音频与振动](round3/p3.json)|
|P1-08 低效操作同奖|通过|Lv1 多移一步、用 Hint 并停顿后 [4 步 473 分两星](round3/p3_score_messy.png)，同档重玩 [3 步 673 分三星](round3/p3_score_clean.png)，奖励 150→350。[两星](round3/p3_score_messyStars.png) → [三星](round3/p3_score_best.png)。只停顿的三步局第 6、7 发隔 4.73 秒，连击 6→1，得 [607 分](round3/p3_pause_win.png)。|
|P1-09 终关误报|通过|Lv20 单关与全通分流，1/2/19/20 个不同记录均与存档一致。终关无 NEXT LEVEL，两个按钮去向正确。详见第 2 节。|
|P1-10 高难帧时间|通过|[无截图主测](round3/p4_perf.json) 实战 p95 为 33.4、33.3、33.4 ms，[另五局](round3/p4_repeat.json) 全部达线。保留最长帧。|
|P1-11 体素贴片、遮挡庆祝|通过|[鸭翅与气泡](round3/p2_slot_toy13.png)、[恐龙腹部与爪](round3/p2_slot_dino.png) 压住方块边缘。飘分在脸外，[无遮挡揭晓](round3/p3_reveal18.png) 后才结算。[主动跳过](round3/p1_reveal.png) 能进入 [结算](round3/p1_card.png)。|
|P1-12 误拖扣步|通过|六个正向出口越界、两端两角、回拖、系统取消和丢失捕获均未交步，合法门内松手才装炮。见第 2 节。|
|P2-01 音名不一致|通过|本轮 gate_unlock 60 条，key_unlock 0 条。开锁与灌注同批时延后 80 ms。[振荡器与事件日志](round3/p4_tools.json)|
|P2-02 标题不一|通过|有标题采样的 28 个会话均为 Juicy Critter Jam。[横屏](round3/p1_start.png) 与 [竖屏](round3/p2_start.png) 画布均为 JUICY CRITTER JAM。|
|P2-03 四槽快点误挪块|通过|两端 Lv18 的标准路线、四炮同射、允许主动挪块三组均通过，Lv10 旧复现点也已覆盖。见第 2 节。|

## 4　四条试玩记录与视觉复核

- **P1 桌面**　[计时复跑](round3/p1.json) 按 012 / 0321 / 031254，首块上拖，其余点按。连续三关 673、760、970 分。导航起算 DOMContentLoaded 108.1 ms、FCP 175.2 ms、首拖按下 665.8 ms、松手 984.6 ms、灌注 988.5 ms、首炮 1300.3 ms、首碎 1300.7 ms。桥上首奖从游戏初始化算起 0.950 s。首屏截图在 147.3–579.4 ms 采集，截图完成时间含编码和写盘。首胜后约 387 ms 点跳过，下一次采样已出现下一关、重玩按钮。
- **P2 手机**　[真实单指事件](round3/p2.json) 连玩 Lv1–6，先横移 16 px 回弹，再上拖 98 px。共 5 次拖动，4 次成功、1 次预设误步。前三关顺序同 P1，后三关为 13752046 / 123875604 / 102836754。3、4、6、8、9、9 步均三星。[Lv5 冰盘](round3/p2_lv5.png) · [Lv6 竖屏](round3/p2_lv6.png) · [末关结果](round3/p2_won6.png)。首奖 0.881 s。
- **P3 五章**　[连玩记录](round3/p3.json) 依次为 [狗头杯糕](round3/p3_lv1.png)、[圣代](round3/p3_lv6.png)、[夹层蛋糕](round3/p3_lv12.png)、[小鸭](round3/p3_lv13.png)、[恐龙](round3/p3_lv18.png)。Lv1、6、12、13、18 各达 17、37、46、48、58 连击，均三星。[猫](round3/p3_cat.png)、[蓝鸭](round3/p3_duck.png)、[兔](round3/p3_bunny.png)、[蛙](round3/p3_frog.png) 有独立造型和同色喷流。比对新版主视觉和模拟图，实机保留浅木盘与通透果冻，角色轮廓更平面。对照 [上轮 Lv18](round2/p2_tools_ice18.png) 和 [本轮同视口](round3/p2_tools_ice18.png)，金钥匙、下门挂锁和轴向箭头更醒目，弹数与冰层数字仍可读。五次从检测胜利到采样结算为 552–671 ms，含截图时间。
- **P4 连续全通**　[从 1 到 20](round3/p4_all.json) 用 NEXT LEVEL 串联，无 Hint、Melt、Undo。下表为首次过关，另测重玩。X 表示手动腾位。Lv11 的 5 到 (4,0)，Lv14 的 7 到 (5,1)，Lv19 的 7 和 Lv20 的 4 各到 (2,3)。[Lv19 提示](round3/p4_fill_hint19.png) · [Lv20 提示](round3/p4_partial_hint20.png)。

|关卡|依次输入的块 ID|步数|分数|
|---|---|---|---|
|1–5|012 / 0312 / 012453 / 13752046 / 123875604|3 / 4 / 6 / 8 / 9|673 / 760 / 970 / 1240 / 1180|
|6–10|102836754 / 251463087 / 9687541302 / 0392684715 / 6830254791|9 / 9 / 10 / 10 / 10|1270 / 1300 / 1300 / 1360 / 1390|
|11–15|09X463752a18 / 239845a0716 / 26319a57408 / 5Xa316702489b / 57014b9268a3|12 / 11 / 11 / 13 / 12|1610 / 1540 / 1600 / 1700 / 1870|
|16–20|4361857b9a20 / 04a7938b652c1 / 4570ba936182c / 508X4169a2cb73 / 5X7d3648ba10c92|12 / 13 / 13 / 14 / 15|1780 / 1900 / 1900 / 1910 / 1730|

## 5　音频、触觉与前后台

### Web Audio

`getAudioLog()` 合计 **9,720 条、12 类**，含 3,502 次开火与 3,502 次碎裂。最大单事件 gain **0.2232**，超过 0.85 的记录为 0。P1、P2、P3 首手前后 audioUnlocked 由 false 变为 true。仅 [P3 五章会话](round3/p3.json) 在动态压缩器后旁接分析器，原输出保留。44.1 kHz、8192 点的 1,811 个窗口中 1,763 个非零，最大绝对样值 0.5338，未采到满幅。此法不能排除采样间隙或硬件失真。

|音名|次数|静音|标称频率 Hz|最大 gain|
|---|---:|---:|---:|---:|
|cannon_ready|781|3|659.26–659.26|0.1944|
|cannon_shot|3502|38|523.25–1760.00|0.1728|
|gate_unlock|60|0|783.99–783.99|0.1728|
|ice_blocked|4|0|1174.66–1174.66|0.1224|
|ice_melt|195|0|1318.51–1318.51|0.1296|
|lose|6|0|523.25–523.25|0.1512|
|sand_pour|834|8|523.25–523.25|0.1584|
|slide|653|8|330.00–330.00|0.1872|
|slot_warn|51|0|392.00–392.00|0.1080|
|tool_use|49|0|587.33–587.33|0.1800|
|voxel_shatter|3502|38|1046.50–2093.00|0.0900|
|win|83|0|523.25–523.25|0.2232|

Lv18 前 10 发 marimba 从 523.25 Hz 上行至 1760 Hz，11–20 发为 bell，21–58 发为 chime。第 20 和 21 发都在 587.33 Hz，此处靠更换音色区分，末发 1046.5 Hz 配 2093 Hz 重音。[手机钥匙](round3/p2_tools.json) 7279.1 ms 记灌注，7280.0 ms 记合并融冰，7280.2 ms 记开门，delaySec 为 0.08。振荡器排程含 +80、+165、+260 ms。日志时间表示排程时刻。

### 触觉

`getHapticsLog()` 计 **6,474 条**，抑制 4,149 条，其中同批 2,364、命中间隔 904、冷却 807、后台暂停 47、手动禁用 27。放行 2,325 条，15 条在无接口环境。拦截记录后转发原生 API，**2,310 次非零调用**的参数逐会话匹配全部支持且放行的波形，均返回 true。另有 6 次取消。charge、combo 为本作实测节奏，沿用前轮数值，与协议示例不完全相同。

|事件|波形 ms|请求|抑制|非零调用|
|---|---|---:|---:|---:|
|charge|[12, 22, 14]|834|241|590|
|combo|[18, 20, 26]|3209|1962|1240|
|fail|[40, 30, 40]|6|0|6|
|hit|[16]|293|139|152|
|ice_melt|[14, 18, 12]|195|194|1|
|slide|[10]|683|657|26|
|tap|[10]|1043|924|117|
|unlock|[16, 20, 24]|60|7|53|
|warn|[14, 35, 14]|68|25|43|
|win|[25, 45, 55]|83|0|82|

- 手机主线手动关闭振动后，蓝莓操作至静置，触觉条数从 7 到 18，实调保持 3。开启后到胜利增至 7。缺失 `navigator.vibrate` 时 [29 条 supported=false](round3/env_unsupported.json)，0 次 API 调用，正常过关。
- [堵槽对照](round3/p2_jam.json) 在 1703.9 ms 预警、2435.0 ms 失败，分别实调 warn、fail。撤回触发的重复 warn 受冷却抑制，再输时仍有 fail。胜利与末击同时到达时优先 win。

### 自动静音与恢复

|区间|音频|muted=true 且 gain=0|非零振动|
|---|---:|---:|---:|
|[模拟失焦仍操作](round3/env_blur.png)|23|23|0|
|隐藏、仍隐藏时收到 focus、先失焦后隐藏|2 + 2 + 2|6|0|
|可见但尚未聚焦，有输入|27|27|0|
|[可见未聚焦，只有被动射击](round3/env_passive.png)|8|8|0|
|CDP 冻结再恢复，页面仍隐藏|2|2|0|
|[手动双关](round3/env_manual_off.png) 后隐藏与恢复|2 + 27|29|0|
|保护区间合计|**95**|**95**|**0**|

[模拟焦点与设置](round3/env_focus.json) 及 [被动对照](round3/env_overlap.json) 通过派发环境事件和覆盖可见性、焦点读数构造交叠。按事件时间切片，自动保护单独覆盖 66 条，手动对照另 29 条。恢复焦点后被动对照有 29 条有声、8 次非零振动。手动双关在恢复可见后仍关闭，重新开启才有声。

[真实生命周期](round3/env_lifecycle.json) 用 CDP 控制冻结与恢复，visibilitychange、freeze、resume 均为可信事件。按 eventIntervals 的 923.8–1697.1 ms 隐藏窗口核计，AudioContext 为 suspended，恢复可见后 running、33 条有声、8 次非零振动。步骤快照横跨切换，切换前发出的两声一震不属于隐藏窗口。真实隐藏时一次 vibrate(0) 返回 false，不能据此确认实体马达停止。

## 6　压力、性能与稳定性

**重开。** [桌面三次](round3/p4_stress.json) 从重试输入前至检测到 Lv15 playing、0 步、57/57 用 134.6、101.0、75.8 ms，[手机一次](round3/p2_jam.json) 用 99.7 ms，均小于 500 ms。自 pointerup 至第二次 rAF 分别为 36.4、24.3、26.1、14.7 ms，作为绘制进度参考。重开后可继续出块。

**破坏操作。** Lv15 另四块连点 20 次产生 16 步、1 震。Hint、Melt、Undo、Hint 循环 20 点后 [工具均为 0](round3/p4_stress_tools.png)，无负数。空格 20 点和失败弹窗四角 20 点均无动作穿透。Lv18 在 54/58、50 分时 [第一次撤回](round3/p4_stress_undo0.png)，再在充能、射击中撤回，各次恢复 58/58、0 分、下门锁定。第 4 次 [耗尽后重按](round3/p4_stress_undo3.png) 不撤回，射击继续。Lv15 四次主动挪块后 [Hint](round3/p4_match_setup.png) 指向 0 回到 (1,0)。

**帧时间。** 1280×720、SwiftShader、无截图、无波形分析器，关卡预热后按相同路线逐次操作，满槽时等空位。取每局 start 至 end 之间连续 rAF 的间隔，在线性插值分位数上判定，长帧全保留。桥上的 p95 是最后 120 帧的滚动值。每局均为 13 步、58 连击、1900 分。[主测三局](round3/p4_perf.json) 与 [独立追加五局](round3/p4_repeat.json) 分两次启动。

|局次|间隔数|p50 / p95 ms|平均 FPS|最长 ms|>50 ms 帧数|桥上 p95 ms|局后 GC 堆字节|
|---|---:|---:|---:|---:|---:|---:|---:|
|主测 1|352|16.7 / 33.4|50.29|300.0|1|33.3|3,064,244|
|主测 2|377|16.7 / 33.3|53.99|66.6|2|33.3|3,266,080|
|主测 3|390|16.7 / 33.4|54.04|50.0|0|33.3|3,356,184|
|复核 1|366|16.7 / 33.3|52.66|116.7|2|16.8|3,065,216|
|复核 2|383|16.7 / 33.3|55.78|33.5|0|17.6|3,269,208|
|复核 3|385|16.7 / 33.3|54.74|50.0|0|17.6|3,404,044|
|复核 4|384|16.7 / 33.3|54.34|33.4|0|33.3|3,476,476|
|复核 5|378|16.7 / 33.4|52.99|50.0|0|33.3|3,549,628|

主测第 1 局在 rAF 时间戳 3726.3–4026.3 ms 出现 300 ms 间隔，复核第 1 局也出现 116.7 ms 间隔。未定位成因，建议实体设备优先复核首次高难射击。桌面连续通关检查中 Lv15–20 的 GC 后观测值约 399–432 万字节，含重玩与记录器开销，文档 1、节点 34、监听器 32 不变。短测不足以排除长期泄漏。

**存储与错误。** [禁存储](round3/env_storage.json) 让 getItem 与 setItem 分别抛一次 SecurityError，仍获 [Lv1 三星](round3/env_storage_win.png)，进入 Lv2 再开 [同页选关](round3/env_storage_levels.png) 显示 1/20、3/60 星。未要求禁存储后跨刷新保存。28 个完整遥测会话共 56 个本地 200 响应，另计独立盲玩 2 个本地 200。归档会话的 console error、page error、请求失败、HTTP ≥400、崩溃及外站请求均为 0。

## 7　环境、统计范围与证据索引

- 先核读 NAS 协议、Round 2 审计、Round 3 规格及 `concept_art/reskin_v2_key_art.jpg`、`reskin_v2_mockup.jpg`。从游戏目录加载 `source ../../scripts/env.sh`，按 NAS 共享 `qa/package.json` 的 createRequire 加载 Playwright 1.49.1。Node 22.24.0、无头 Chromium 131.0.6778.33，参数为 `--no-sandbox --disable-setuid-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`。
- 在 `127.0.0.1:38763` 仅提供既有 dist 静态文件。桌面 1280×720 鼠标，移动端 390×844、DPR 1、isMobile、hasTouch、touchscreen.tap 及 CDP 单指触摸。移动端为浏览器仿真，未接实体手机、马达或扬声器。
- 为保证跨轮可比，部分输入与记录器复用上轮临时脚本并调整，所有本轮结果均来自新开页面。连续通关和跳关验收均走 UI。分章或专项使用 `loadLevel` 定位初态。除盲玩外，用既有报告和求解路线规划输入，额外四炮路线用只读逻辑在内存中筛选后实机执行。未向页面写入存档、胜负、分数或时钟。
- 28 个会话逐段读取音频、触觉环形日志，按相邻快照重叠段合并。共 2,642 个可信指针事件，含 1,153 次按下、1,152 次松手、1 次取消及 336 次移动。1,447 份状态均满足工具非负、清零与胜利一致、棋盘弹药加轨道余弹等于存活体素数。共 83 次 win、6 次 lose，含对照和重玩。盲玩单列。
- 统计排除四次没有输入的坐标探测，冻结或不可选的块不在可点列表，改用已记录的同盘触点。另一次补关预跑在 Lv15 后外部进程以 143 退出，未取得完整日志，已新开空档跑完。追加五局的外层命令也返回 143，五次胜利与 finish 均已写入，确认记录完整后单列复核。三局主测正常结束。零错误结论限于可审计的完整记录。
- `dist/` 受 Git 忽略，按送审提交 [整改记录](fix_r2/README.md) 比对实际 JS，107,007 字节首包通过 `qa/check_bundle.py`，0 错误、0 警告。入口 SHA-256 为 `ac937349aa874c661c0e3b0844d40bc8ee3f86907512d06a3b76cb37e163297e`，`assets/index-BsXlC_Lj.js` 为 `f41de5db9f3d4606843d367ed4f54bb5de11188a533be6355cd43b8547d7dd32`。复测前后按路径排序的 src、游戏根 index.html、dist 逐文件 SHA-256 清单摘要同为 `d088bc5d8373909c7fc6da5facd8881b9190a35c18f657014c8532df6f4b22ff`。未修改或重新生成游戏文件。

### 逐会话遥测

音频列为条数 / 类数，触觉列为请求 / 抑制，API 为非零 + 取消，首奖单位秒，含专项等待，横线表示未触发。帧时间和 FPS 为末次桥接滚动值，拖动列为尝试 / 成功 / 误步。

|日志|音频|静音|最大 gain|触觉|API|首奖|p50 / p95 ms|FPS|拖动|撤回|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[env_focus](round3/env_focus.json)|173 / 6|85|0.2232|113 / 88|25 + 4|0.415|16.7 / 33.3|54.55|0 / 0 / 0|0|
|[env_lifecycle](round3/env_lifecycle.json)|44 / 6|2|0.2232|27 / 16|11 + 1|0.411|16.7 / 33.4|48.00|0 / 0 / 0|0|
|[env_overlap](round3/env_overlap.json)|44 / 6|8|0.2232|27 / 16|11 + 1|0.367|16.7 / 33.3|55.82|0 / 0 / 0|0|
|[env_storage](round3/env_storage.json)|44 / 6|0|0.2232|29 / 15|14 + 0|0.399|16.7 / 33.3|50.71|0 / 0 / 0|0|
|[env_unsupported](round3/env_unsupported.json)|44 / 6|0|0.2232|29 / 14|0 + 0|0.430|16.7 / 33.4|48.00|0 / 0 / 0|0|
|[p1](round3/p1.json)|168 / 6|0|0.2232|107 / 63|44 + 0|0.950|16.7 / 33.3|50.71|1 / 1 / 0|0|
|[p2](round3/p2.json)|458 / 7|0|0.2232|292 / 177|115 + 0|0.881|16.7 / 16.7|60.00|5 / 4 / 1|0|
|[p2_edge](round3/p2_edge.json)|17 / 7|0|0.1944|16 / 8|8 + 0|12.994|16.7 / 16.8|60.00|11 / 2 / 9|1|
|[p2_four](round3/p2_four.json)|52 / 7|0|0.1944|37 / 31|6 + 0|0.610|16.7 / 16.8|57.15|0 / 0 / 0|0|
|[p2_jam](round3/p2_jam.json)|22 / 7|0|0.1944|26 / 15|11 + 0|0.251|16.7 / 16.7|59.51|0 / 0 / 0|1|
|[p2_slot](round3/p2_slot.json)|329 / 9|0|0.2232|219 / 138|81 + 0|0.566|16.7 / 16.8|59.02|1 / 1 / 0|0|
|[p2_tools](round3/p2_tools.json)|30 / 8|0|0.1944|25 / 9|16 + 0|7.242|16.7 / 16.8|59.51|0 / 0 / 0|2|
|[p3](round3/p3.json)|557 / 9|0|0.2232|353 / 207|146 + 0|0.706|16.7 / 33.3|54.55|0 / 0 / 0|0|
|[p3_pause](round3/p3_pause.json)|44 / 6|0|0.2232|27 / 15|12 + 0|0.385|16.7 / 33.3|56.69|0 / 0 / 0|0|
|[p3_score](round3/p3_score.json)|90 / 7|0|0.2232|62 / 32|30 + 0|1.185|16.7 / 33.3|55.39|1 / 1 / 0|0|
|[p4_all](round3/p4_all.json)|2519 / 9|0|0.2232|1631 / 1018|613 + 0|0.385|16.7 / 16.8|56.69|5 / 5 / 0|0|
|[p4_edge](round3/p4_edge.json)|15 / 5|0|0.1944|9 / 5|4 + 0|16.719|16.7 / 33.3|53.34|11 / 1 / 10|0|
|[p4_fill](round3/p4_fill.json)|2522 / 10|0|0.2232|1656 / 1133|523 + 0|0.377|16.7 / 16.8|60.00|5 / 5 / 0|0|
|[p4_four](round3/p4_four.json)|57 / 7|0|0.1944|39 / 32|7 + 0|0.692|16.7 / 33.4|50.35|0 / 0 / 0|0|
|[p4_jump](round3/p4_jump.json)|310 / 8|0|0.2232|210 / 130|80 + 0|1.040|16.7 / 16.7|60.00|2 / 2 / 0|0|
|[p4_match](round3/p4_match.json)|12 / 2|0|0.1872|52 / 41|11 + 0|—|16.7 / 16.8|58.54|4 / 4 / 0|0|
|[p4_partial](round3/p4_partial.json)|356 / 9|0|0.2232|239 / 138|101 + 0|0.374|16.7 / 33.3|52.56|2 / 2 / 0|0|
|[p4_perf](round3/p4_perf.json)|471 / 9|0|0.2232|300 / 195|105 + 0|2.871|16.7 / 16.8|57.60|0 / 0 / 0|0|
|[p4_repeat](round3/p4_repeat.json)|785 / 9|0|0.2232|500 / 329|171 + 0|2.862|16.7 / 16.7|58.54|0 / 0 / 0|0|
|[p4_slot](round3/p4_slot.json)|292 / 9|0|0.2232|194 / 119|75 + 0|0.403|16.7 / 33.4|43.12|1 / 1 / 0|0|
|[p4_stress](round3/p4_stress.json)|119 / 10|0|0.1944|149 / 107|42 + 0|0.413|16.7 / 33.4|48.65|2 / 0 / 2|7|
|[p4_ten](round3/p4_ten.json)|116 / 8|0|0.2232|81 / 49|32 + 0|0.400|16.7 / 33.4|54.13|0 / 0 / 0|0|
|[p4_tools](round3/p4_tools.json)|30 / 8|0|0.1944|25 / 9|16 + 0|9.918|16.7 / 33.3|54.96|0 / 0 / 0|2|

### 关键截图索引

共 174 张实机 PNG，已通过原图及分组缩略图目检。索引按会话列出，链接指向原图。

- **首次盲玩 1**　[first shot](round3/blind_first_shot.png) · [l1 win](round3/blind_l1_win.png) · [l2 after two](round3/blind_l2_after_two.png) · [l2 shot](round3/blind_l2_shot.png) · [l2 start](round3/blind_l2_start.png) · [l2 win](round3/blind_l2_win.png) · [l3 after green](round3/blind_l3_after_green.png) · [l3 blue](round3/blind_l3_blue.png)
- **首次盲玩 2**　[l3 combo](round3/blind_l3_combo.png) · [l3 start](round3/blind_l3_start.png) · [l3 win](round3/blind_l3_win.png) · [start](round3/blind_start.png)
- **环境与存储**　[blur](round3/env_blur.png) · [manual off](round3/env_manual_off.png) · [passive](round3/env_passive.png) · [storage levels](round3/env_storage_levels.png) · [storage win](round3/env_storage_win.png)
- **新客计时**　[card](round3/p1_card.png) · [cat](round3/p1_cat.png) · [reveal](round3/p1_reveal.png) · [start](round3/p1_start.png) · [volley](round3/p1_volley.png) · [won2](round3/p1_won2.png) · [won3](round3/p1_won3.png)
- **单指主线**　[cat](round3/p2_cat.png) · [frog](round3/p2_frog.png) · [lv5](round3/p2_lv5.png) · [lv6](round3/p2_lv6.png) · [start](round3/p2_start.png) · [won6](round3/p2_won6.png)
- **触屏边界 1**　[down](round3/p2_edge_down.png) · [gate](round3/p2_edge_gate.png) · [hold36 hold](round3/p2_edge_hold36_hold.png) · [left](round3/p2_edge_left.png) · [return](round3/p2_edge_return.png) · [return hold](round3/p2_edge_return_hold.png) · [tools](round3/p2_edge_tools.png) · [up](round3/p2_edge_up.png)
- **触屏边界 2**　[up hold](round3/p2_edge_up_hold.png)
- **触屏四炮**　[after](round3/p2_four_after.png) · [wait1](round3/p2_four_wait1.png)
- **触屏堵槽**　[lost](round3/p2_jam_lost.png) · [recover](round3/p2_jam_recover.png) · [retry](round3/p2_jam_retry.png) · [warn](round3/p2_jam_warn.png)
- **触屏满槽与玩具**　[dino](round3/p2_slot_dino.png) · [double](round3/p2_slot_double.png) · [drag](round3/p2_slot_drag.png) · [drain](round3/p2_slot_drain.png) · [duck](round3/p2_slot_duck.png) · [firing](round3/p2_slot_firing.png) · [toy13](round3/p2_slot_toy13.png) · [won](round3/p2_slot_won.png)
- **触屏工具 1**　[hint1](round3/p2_tools_hint1.png) · [hint3](round3/p2_tools_hint3.png) · [ice18](round3/p2_tools_ice18.png) · [ice5](round3/p2_tools_ice5.png) · [key](round3/p2_tools_key.png) · [melt15](round3/p2_tools_melt15.png) · [melt18](round3/p2_tools_melt18.png) · [preview15](round3/p2_tools_preview15.png)
- **触屏工具 2**　[preview18](round3/p2_tools_preview18.png) · [setup](round3/p2_tools_setup.png) · [tap18](round3/p2_tools_tap18.png) · [tap5](round3/p2_tools_tap5.png) · [undo15](round3/p2_tools_undo15.png) · [undo18](round3/p2_tools_undo18.png) · [zero](round3/p2_tools_zero.png)
- **五章音画 1**　[bunny](round3/p3_bunny.png) · [cake](round3/p3_cake.png) · [cake2](round3/p3_cake2.png) · [cat](round3/p3_cat.png) · [dino](round3/p3_dino.png) · [dino2](round3/p3_dino2.png) · [dino3](round3/p3_dino3.png) · [duck](round3/p3_duck.png)
- **五章音画 2**　[ducktoy](round3/p3_ducktoy.png) · [ducktoy2](round3/p3_ducktoy2.png) · [frog](round3/p3_frog.png) · [key](round3/p3_key.png) · [lv1](round3/p3_lv1.png) · [lv12](round3/p3_lv12.png) · [lv13](round3/p3_lv13.png) · [lv18](round3/p3_lv18.png)
- **五章音画 3**　[lv6](round3/p3_lv6.png) · [pour](round3/p3_pour.png) · [reveal1](round3/p3_reveal1.png) · [reveal12](round3/p3_reveal12.png) · [reveal13](round3/p3_reveal13.png) · [reveal18](round3/p3_reveal18.png) · [reveal6](round3/p3_reveal6.png) · [win18](round3/p3_win18.png)
- **停顿**　[broken](round3/p3_pause_broken.png) · [win](round3/p3_pause_win.png)
- **效率与星级**　[best](round3/p3_score_best.png) · [clean](round3/p3_score_clean.png) · [messy](round3/p3_score_messy.png) · [messyStars](round3/p3_score_messyStars.png) · [slide](round3/p3_score_slide.png)
- **连续全通**　[again](round3/p4_all_again.png) · [finale](round3/p4_all_finale.png) · [level15](round3/p4_all_level15.png) · [level18](round3/p4_all_level18.png) · [level19](round3/p4_all_level19.png) · [level20](round3/p4_all_level20.png) · [replayed](round3/p4_all_replayed.png) · [select](round3/p4_all_select.png)
- **鼠标边界**　[down](round3/p4_edge_down.png) · [gate](round3/p4_edge_gate.png) · [hold36 hold](round3/p4_edge_hold36_hold.png) · [left](round3/p4_edge_left.png) · [return](round3/p4_edge_return.png) · [return hold](round3/p4_edge_return_hold.png) · [up](round3/p4_edge_up.png) · [up hold](round3/p4_edge_up_hold.png)
- **最后补关**　[filled](round3/p4_fill_filled.png) · [finale](round3/p4_fill_finale.png) · [hint11](round3/p4_fill_hint11.png) · [hint19](round3/p4_fill_hint19.png) · [last19](round3/p4_fill_last19.png) · [missing](round3/p4_fill_missing.png) · [nineteen](round3/p4_fill_nineteen.png) · [replayed](round3/p4_fill_replayed.png)
- **桌面四炮**　[after](round3/p4_four_after.png) · [wait1](round3/p4_four_wait1.png)
- **直跳终关**　[again](round3/p4_jump_again.png) · [before](round3/p4_jump_before.png) · [finale](round3/p4_jump_finale.png) · [persist](round3/p4_jump_persist.png) · [replayed](round3/p4_jump_replayed.png) · [select](round3/p4_jump_select.png)
- **原点位压力**　[hint](round3/p4_match_hint.png) · [rapid](round3/p4_match_rapid.png) · [setup](round3/p4_match_setup.png)
- **只过两关**　[again](round3/p4_partial_again.png) · [before](round3/p4_partial_before.png) · [finale](round3/p4_partial_finale.png) · [hint20](round3/p4_partial_hint20.png) · [replayed](round3/p4_partial_replayed.png) · [select](round3/p4_partial_select.png)
- **鼠标满槽**　[double](round3/p4_slot_double.png) · [drag](round3/p4_slot_drag.png) · [drain](round3/p4_slot_drain.png) · [firing](round3/p4_slot_firing.png) · [won](round3/p4_slot_won.png)
- **破坏与撤回**　[blocks](round3/p4_stress_blocks.png) · [lost](round3/p4_stress_lost.png) · [recover](round3/p4_stress_recover.png) · [retry](round3/p4_stress_retry.png) · [tools](round3/p4_stress_tools.png) · [undo0](round3/p4_stress_undo0.png) · [undo3](round3/p4_stress_undo3.png) · [warn](round3/p4_stress_warn.png)
- **第十关**　[wait2](round3/p4_ten_wait2.png) · [wait4](round3/p4_ten_wait4.png) · [wait5](round3/p4_ten_wait5.png) · [wait7](round3/p4_ten_wait7.png) · [wait9](round3/p4_ten_wait9.png) · [win](round3/p4_ten_win.png)
- **桌面工具 1**　[hint1](round3/p4_tools_hint1.png) · [hint3](round3/p4_tools_hint3.png) · [ice18](round3/p4_tools_ice18.png) · [ice5](round3/p4_tools_ice5.png) · [key](round3/p4_tools_key.png) · [melt15](round3/p4_tools_melt15.png) · [melt18](round3/p4_tools_melt18.png) · [preview15](round3/p4_tools_preview15.png)
- **桌面工具 2**　[preview18](round3/p4_tools_preview18.png) · [setup](round3/p4_tools_setup.png) · [tap18](round3/p4_tools_tap18.png) · [tap5](round3/p4_tools_tap5.png) · [undo15](round3/p4_tools_undo15.png) · [undo18](round3/p4_tools_undo18.png) · [zero](round3/p4_tools_zero.png)
