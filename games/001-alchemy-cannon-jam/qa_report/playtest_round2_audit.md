# Juicy Critter Jam · Round 2 独立 H5 复测

**REJECTED_NEEDS_FIX　｜　P0 = 0　｜　P1 = 2　｜　P2 = 1　｜　禁止提交 `merge_ready`**

2026-12-28 UTC　·　001-alchemy-cannon-jam　·　送审工作树 `b61fe26`　·　[首轮审计](playtest_round1_audit.md)　·　[本轮规格](../specs/playtest_round2.md)

**两处问题阻止签发 `PLAYTEST_CERTIFIED`。** 手机沿门方向拖出视口，松手后仍会装炮并扣步。新存档从选关页直接挑战 Lv20，过一关也会宣告全 20 关通关。可对照 [屏外按住](round2/p2_edge_held.png) 与 [松手开炮](round2/p2_edge_aligned.png)，以及 [3/60 星全通弹窗](round2/p4_jump_done.png) 与 [只完成一关的选关页](round2/p4_jump_progress.png)。

首轮严重项 **10/12** 通过，P1-09 出现进度误报，P1-12 仍有越界漏判。首轮润色项 **2/2** 通过。本轮另记 1 项 P2 满槽快点反馈。28 项等权均分 **7.14 → 8.44**，按未舍入值提升 **1.29** 分，低于 8.5 的单项从 25 项减至 **10 项**。协议要求四类人群综合及单项全部达线、P0 和 P1 清零，本轮规格还要求 14 项全部修复且无回退。

## 1　四类画像评分

P1–P4 为模拟人群，带连字符的 P1-xx、P2-xx 为缺陷编号。每项满分 10，粗体为未过线项。每行用七项原始分求平均，变化值在求差后四舍五入。

|画像|视觉契合|3 秒上手|点击拖拽|动效解压|音效|触觉|留存|首轮 → 本轮均分|变化|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|P1 海外新客|8.8|9.2|8.8|8.7|8.6|8.5|**8.3**|7.89 → 8.70|+0.81|
|P2 单手通勤|8.6|8.7|**7.6**|8.6|8.6|8.7|**8.3**|7.33 → **8.44**|+1.11|
|P3 音画老手|**8.4**|8.5|**8.2**|8.6|8.7|8.5|**8.4**|6.99 → **8.47**|+1.49|
|P4 破坏测试|8.5|**8.2**|**7.3**|**8.4**|8.5|8.7|**7.3**|6.37 → **8.13**|+1.76|

|依据|P1 海外新客|P2 单手通勤|P3 音画老手|P4 破坏测试|
|---|---|---|---|---|
|视觉契合|奶油木框、红蓝果冻与柯基聚焦明确|竖屏角色、轨道、操作盘分区清楚，冰下四色可辨|五章剪影明确，鸭和恐龙胸前积木仍像贴上的护甲，立体感弱于主视觉|数字与冰标已分角，锁、钥匙和轴向标在密盘仍偏小|
|3 秒上手|虚线直指草莓门，独立盲玩第一拖正确|首动横偏后回弹，0.767 秒内获首奖|WAIT 与 100% 已可分，腾位提示有方向与落格|三槽警示醒目，但 Lv15 第一个推荐色仍是暂不可打的芒果，满槽点按规则需试错|
|点击拖拽|13 次盲拖过三关，斜拖也能出门|回拖与取消可靠，沿门方向屏外放手四次都消耗一步|连点流畅，Lv18 同块在空位出现前会移格，出现后才装炮|两角越界可取消，正向越界双端误交。撤销可恢复但次数有限|
|动效解压|出汁、首炮、碎裂与无遮挡庆祝顺序清楚|飘分偏到玩具右边，猫、兔、蛙和余弹同时可读|多炮异色轨迹分明，五章清空均能看到完整形象|三次实战 p95 达线，首局仍有一次 266.7 ms 停顿|
|音效|首手解锁，首十音上行，第 11 发换音色|融冰合并，钥匙音延后 80 ms|三段音色、后段重音与八度变化，采样峰值 0.538|静音与恢复全过，连续 20 次挪动仍密集排入 20 个 slide|
|触觉|首手三项请求只发一次 charge，胜利独立收尾|用户开关有效，钥匙加四组冰只发一次 unlock|Lv18 末次 combo 让位给 win，快速齐射会省略部分命中|原四点压力降至 4 次调用，预警和失败分波形，失焦无非零调用|
|留存|三星和重刷分差可见，但前三关未学会槽位取舍也能全过|两星升三星有目标，误交可能花掉有限的 Undo|快慢有分差，五章依然主要重复同色灌注和拆除|全流程星数正确，跳关后提前宣布全通，削弱补关目标|

## 2　逐项复核

每项使用完整判定。部分条件通过仍有同项回退时记为 FAILED，同一原因只计一个缺陷。

|首轮项|判定|实测及证据|
|---|---|---|
|P1-01 冰遮挡|FIXED & VERIFIED|[手机 Lv5](round2/p2_tools_ice5.png)、[Lv18](round2/p2_tools_ice18.png)、[桌面 Lv5](round2/p4_tools_ice5.png)、[Lv18](round2/p4_tools_ice18.png) 均能辨认底色和果形，左上弹数、右下冰层。四次命中冰格均为 0 步，画面抖动、[FROZEN 1](round2/p2_tools_tap5.png) 或 [FROZEN 3](round2/p4_tools_tap18.png)、ice_blocked 与 warn 各一次。|
|P1-02 堵槽|FIXED & VERIFIED|Lv15 `5→7→8→9`。第三步 [三个 WAIT 和 1 SLOT!](round2/p2_jam_warn.png)，高亮绿 17、蓝 8。第四步 [TRAY FULL!](round2/p4_stress_lost.png) 对照三芒果一草莓与所需奇异果、蓝莓。warn [14,35,14]、fail [40,30,40] 均有实调。[Undo](round2/p2_jam_recover.png) 恢复三槽，再输后可重开。|
|P1-03 Hint|FIXED & VERIFIED|Lv18 同盘三按，2→1→1→1，均提示 4 右门，移动后再按归零。[首按](round2/p2_tools_hint1.png) · [第三按](round2/p2_tools_hint3.png) · [禁用](round2/p2_tools_zero.png)。两端禁用 Hint、Melt、Undo 各次重按的音频、触觉日志、振动调用增量均 0。[Lv20](round2/p2_tools_setup.png) 两格橙边黄底虚线清楚指向 (2,3)。|
|P1-04 Melt 与 Undo|FIXED & VERIFIED|双端各测 [Lv15 右门](round2/p2_tools_preview15.png) 和 [Lv18 下门](round2/p4_tools_preview18.png)。按住预览与拖离均保持锁和 3/1，松手执行后 3/0，[撤回](round2/p2_tools_undo18.png) 后锁恢复，Undo/Melt 为 2/1，冰层未变。|
|P1-05 触觉合并|FIXED & VERIFIED|[原四点](round2/p4_match_rapid.png) 20 点 242.9 ms、40 条触觉请求只调 4 次。[Lv18 触屏钥匙](round2/p2_tools_key.png) 四组冰同减，四个候选中只发 unlock。详见 [原点位日志](round2/p4_match.json) 和 [手机日志](round2/p2_tools.json)。|
|P1-06 背景振动|FIXED & VERIFIED|[失焦](round2/p4_env_blur.png)、隐藏、隐藏内 focus、[可见未聚焦](round2/p4_env_visible_before_focus.png) 及手动关闭对照共 93/93 条 muted=true、gain=0，非零振动为 0。恢复遵从两个开关。|
|P1-07 融冰与长连击|FIXED & VERIFIED|[钥匙动作](round2/p4_tools_key.png) 只记 1 条 count=4。Lv18 [齐射](round2/p3_dino.png) 连击 1–58，音色分段 10/10/38 发，全部会话最大 gain 0.2232。[音频与波形](round2/p3.json)|
|P1-08 效率奖励|FIXED & VERIFIED|Lv1 [纯净局](round2/p3_score_clean.png) 3 步、673、三星，[多移一步加 Hint 和停顿](round2/p3_score_messy.png) 4 步、473、两星。[选关两星](round2/p3_score_messyStars.png) → [三星](round2/p3_score_best.png)。单独延迟的三步局 [607 分](round2/p3_pause_win.png)。|
|P1-09 终关|**FAILED**|[完整通关](round2/p4_all_finale.png) 58/60 星，按钮及去向正确，旧 NEXT LEVEL 消失。通过普通选关只过 1/20、2/20 时仍宣告 ALL 20 CLEAR!，分别仅 [3/60](round2/p4_jump_done.png) 和 [5/60](round2/p4_partial_five.png)。终关新回退按本项计。|
|P1-10 高难帧率|FIXED & VERIFIED|[Lv18 对照画面](round2/p3_lv18.png) 来自另一会话。[主测](round2/p4_perf.json) 三局实战 p95 均 33.4 ms，47.60–50.32 FPS。[追加五局](round2/p4_repeat.json) 同样达线。单次长帧未删，详见第 6 节。|
|P1-11 雕塑与庆祝|FIXED & VERIFIED|五章积木收进杯壁、蛋糕夹层或胸腹，未见飘分遮脸。[三色齐射](round2/p3_dino.png) · [完整玩具](round2/p3_reveal18.png)。自然展示约 0.6 秒，[首胜点跳过](round2/p1_reveal.png) 后随即出现 [结算](round2/p1_card.png)。|
|P1-12 手势提交|**FAILED**|[上拖 36 px 按住](round2/p2_drag_hold36.png)、回拖、touchCancel 与两角出界均 0 步，[门上松手](round2/p2_drag_release.png) 1 步。沿门方向屏外松手 [上](round2/p2_edge_aligned.png)、[下](round2/p2_edge_bottom.png)、[左](round2/p2_edge_left.png) 共 4/4 次变 1 步。|
|P2-01 音名|FIXED & VERIFIED|[开锁](round2/p2_tools_key.png) 对应 gate_unlock 共 41 条，key_unlock 为 0。钥匙灌注后排程延迟 0.08 s，实测振荡器启动计划含 +80 ms。|
|P2-02 标题|FIXED & VERIFIED|两个视口 document.title 都为 Juicy Critter Jam。[竖屏](round2/p2_start.png) 和 [横屏](round2/p1_start.png) 页眉均为 JUICY CRITTER JAM。概念稿的旧长名未进入实机页眉。|

## 3　打回项与下一轮验收

### P1-12　沿出口方向拖出视口仍然消耗一步

[手机主记录](round2/p2_drag.json) 的左上 (−50,−50)、右下 (525,970) 都能取消。继续固定出口方向复测，行为发生变化。以下为 [CDP 单指记录](round2/p2_edge.json) 的真实 pointer 事件，单位为 CSS px。每行独立重置，分八次移动，终点按住约 180 ms 再采样。所有 hold 都为 0 步。

|关卡与块|起点 → 终点|结束事件|实际步数|剩余体素与反馈|
|---|---|---|---:|---|
|Lv1 草莓 0，重复 2 次|(164.5,520.1) → (164.5,−50)|pointerup|1、1|两次采样均为 16/17，猫炮已射击|
|Lv1 草莓 0，偏移对照|(164.5,520.1) → (260.5,−50)|pointerup|0|[17/17，四槽空](round2/p2_edge_offset.png)|
|Lv1 草莓 0，同终点取消|(164.5,520.1) → (164.5,−50)|pointercancel|0|17/17，四槽空|
|Lv1 蓝莓 1|(256.0,611.6) → (256.0,955)|pointerup|1|16/17，蓝鸭射击|
|Lv5 芒果 1|(67.9,530.3) → (−70,530.3)|pointerup|1|34/34，芒果兔占一槽，四格冰已解|
|Lv1 草莓 0，正常出门|(164.5,520.1) → (164.5,420)|pointerup|1|16/17，符合预期|

桌面 [Lv15 角落两次](round2/p4_stress.json) 均 0 步，随后能继续出块。[Lv1 上拖](round2/p4_edge_aligned.png)、[下拖](round2/p4_edge_bottom.png)、[Lv5 左拖](round2/p4_edge_left.png) 也能从屏外提交。桌面 [原始记录](round2/p4_edge.json) 中名为 cancel 的分支实际为 mouse.up，按重复松手统计，只有手机记录含 pointercancel。截图可能较状态采样晚一发，剩余数取步骤时间点。

只读定位到 `src/main.ts` 的 `dragTo` 与 `pointerup`。越界且对正门时仍可产生 readyGateId，松手先处理 ready，后处理 outside。建议先判断是否离开可交互视口，超出则清空预览并回弹，再判定有效门内松手。下一轮对三个方向、两角、原路回拖、系统取消和合法门内释放逐一断言步数、轨道、冰层和弹药。失手不应需要花 Undo 纠正。

### P1-09　普通选关可以提前触发全通宣告

|入口|真正完成的关卡|界面及存档|
|---|---|---|
|桌面，从 1 连过 20|20 个|[58/60](round2/p4_all_finale.png)，[18 个三星、2 个两星](round2/p4_all_select.png)。点 LEVEL SELECT 可选关，再过 Lv20 点 PLAY AGAIN [返回 Lv1](round2/p4_all_again.png)。|
|手机，[全新选关页](round2/p4_jump_blank.png) 直接点 20|只有 20|[显示 ALL 20 CLEAR!](round2/p4_jump_done.png)，[只有 20 有星](round2/p4_jump_progress.png)。[本地记录](round2/p4_jump.json) 仅键 20，1730 分、15 步、三星。|
|桌面，先过 1 再选 20|只有 1、20|[显示 ALL 20 CLEAR!](round2/p4_partial_five.png)，[其余 18 关空白](round2/p4_partial_select.png)。[本地记录](round2/p4_partial.json) 仅键 1、20，合计 5 星。|

三条路线均通过界面进入。只读检查 `src/render/canvasRenderer.ts:898–912`，标题取决于当前关号等于最大关号，星数另从 records 求和。判为严重项的原因是玩家可从首页直接得到错误的最终成就，进度页与结算互相矛盾。建议保留当前两个按钮，把全通宣告绑定到 20 个不同关卡均有通关记录。缺关时显示单关胜利和实际关数。验收需覆盖跳关、补齐最后一个缺关及全通后再玩。

### 新 P2-03　四槽暂满时点按会变成挪块

[Lv18](round2/p3_pause.json) 点 `4570ba`，在第四槽仍占用时点 9，草莓由 (5,2) 移至 (5,3)，步数 6→7。[四槽齐射](round2/p3_pause_full.png) · [挪块后](round2/p3_pause_moved.png)。留出约 840 ms 后再点同一块才 [装炮](round2/p3_pause_drain.png)，步数 7→8。另见 [Lv10 连点](round2/p4.json) 的第 5、7、9 步和 [剩 18/41](round2/p4_stop.png)，以及 [Lv18 连点](round2/p4_rapid18.json) 的第 7 步和剩 8/58。两条定长输入结束后仍可操作，等空位再按均能通关。两次自动等待胜利超时均计入此次观察，不计为浏览器异常或死局。

`src/core/simulation.ts` 的 resolveMove 在无空槽时可走 smartSlide。建议在四槽齐射时短暂提示等待，或仅允许明确拖动执行腾位，避免一次节奏偏差改变步数评价。该问题可继续正常完成，列为 P2。

## 4　设备、输入与四条试玩记录

### 证据口径

- 已核读 NAS 的 `docs/INTERNAL_PLAYTEST_PROTOCOL.md`、首轮审计、本轮规格及 [新版主视觉](../concept_art/reskin_v2_key_art.jpg)、[新版模拟图](../concept_art/reskin_v2_mockup.jpg)。另设无攻略的首次盲玩，未接触关卡路线、源码和审计。正式复跑使用首轮记录的块 ID，中段补充路线参考现有 solver_report 的 moves。每一步都由浏览器执行。求解数据未用于替代通关结果。
- 从本游戏目录执行 `source ../../scripts/env.sh`。Node 22.24.0 经 NAS 共享 qa/package.json 的 createRequire 加载 Playwright 1.49.1，无头 Chromium 131.0.6778.33。启动参数为 `--no-sandbox --disable-setuid-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`。仅在 127.0.0.1 随机端口静态提供原 dist，未构建。桌面 1280×720 用真实鼠标输入，390×844 使用 isMobile、hasTouch、touchscreen.tap 与 CDP 单指触摸。DPR 为 1。
- 连续主线用 NEXT LEVEL。分章和专项可用 `__GAME_DEBUG__.loadLevel` 进入初始盘面。未注入通关、分数、存档或模拟时间。23 份遥测 JSON 逐段采集环形日志并按相邻快照重叠部分合并。共 1,987 个可信指针事件，含 874 次按下、871 次松手、3 次取消、239 次移动。1,082 次状态采样均满足工具非负、清零与胜利一致。含完整棋盘的 1,058 次采样均符合棋盘弹数加轨道余弹等于存活体素数。共 65 个 win 和 6 个 lose 事件，包含重玩及对照。另有 1 份盲玩坐标记录，单独统计。
- 浏览器触摸仿真和振动 API 能验证请求、节流和节奏。未用实体手机、物理马达或扬声器，听感、遮挡与留存评分为基于实测的画像判断。性能限于此 SwiftShader 环境。成功路线不能推算玩家群体胜率。

### 路线与成绩

字符为块 ID，X 为拖动腾位，行列从 0 起算。表中的同一关可在不同画像重复。P4 全流程未跳关。

|会话|实测路线|步数|得分 / 星|
|---|---|---|---|
|[P1 盲玩](round2/blind_actions.json)|Lv1–3 看图直接拖动 13 次，点两次 NEXT LEVEL，未用道具|3、4、6|577、611、695，均三星|
|[P1 计时](round2/p1.json)|Lv1–3 `012 / 0321 / 031254`，首关 0 上拖，其余点按|3、4、6|673、760、970，均三星|
|[P2 单指](round2/p2.json)|Lv1–3 同计时路线。Lv4–6 `13752046 / 123875604 / 102836754`|3、4、6、8、9、9|673、760、970、1240、1180、1270，均三星|
|[P3 五章](round2/p3.json)|Lv1、6、12、13、18，依次 `012 / 102836754 / 239845a0716 / 26319a57408 / 4570ba936182c`|3、9、11、11、13|673、1270、1540、1600、1900，均三星|
|[P4 全流程](round2/p4_all.json) Lv1–6|同 P2 块顺序，用鼠标点按|3、4、6、8、9、9|同 P2，均三星|
|Lv7–10|`251463087 / 9687541302 / 0392684715 / 6830254791`|9、10、10、10|1300、1300、1360、1390，均三星|
|Lv11–14|`09X463752a18 / 239845a0716 / 26319a57408 / 5Xa316702489b`|12、11、11、13|1610、1540、1600、1700，均三星|
|Lv15–18|`57014b9268a3 / 4361857b9a20 / 04a7938b652c1 / 4570ba936182c`|12、12、13、13|1870、1780、1900、1900，均三星|
|Lv19–20|`508X4169a2cb73 / 5X7d3648ba10c92`，各按一次 Hint|14、15|1760、1580，均两星|

Lv11 的 5 下移到 (4,0)，Lv14 的 7 下移到 (5,1)。[Lv19 的 7 向上](round2/p4_all_hint19.png)、[Lv20 的 4 向左](round2/p4_all_hint20.png) 都到 (2,3)，提示 gateId 为空，完成拖动后可继续。另按首轮复现 [Lv15 四次腾位](round2/p4_match_setup.png)，0→(1,0)、5→(3,1)、0→(2,0)、a→(5,2)，Hint 正确建议 0 回 (1,0)。

**P1 首屏。** [盲玩首屏](round2/blind_01.png) 直接进入盘面。第一拖 (281,269)→(318,121) 直达上门，第二关斜拖，第三关右下互挡时先送草莓。盲玩观察截图的停顿计入游戏，未把它当作理解用时。独立计时复跑 DOMContentLoaded 82.8 ms，FCP 147 ms，首图请求到完成 123.6–454.1 ms，按下 505.3 ms，松手 720.7 ms，灌注 724.0 ms，首炮 1041.4 ms、首碎 1042.0 ms。桥上 firstRewardSec 从游戏初始化计至首次奖励，0.694 s。盲玩及复跑均不代表真人三秒内理解率。

**P2 单手。** 首次横拖 16 px 回弹，随后上拖 98 px 出门。Lv2 上下各一拖，Lv3 边门上拖。合计 5 次尝试、4 次成功、1 次预设误步，首奖 0.767 s。Lv1 单格约 61 px，六列约 50.8 px，指腹可能遮住块左上弹数，目标和轨道在操作区上方。Lv5 贴门芒果外移 8 px 归为点击、16 px 归为拖动，均装炮。[工具区](round2/p2_drag_tools.png) 的半径由 getControls 取得并用实点复核，底边余量约 11.45 px。

|按钮|中心 CSS px|直径 px|[边缘触摸](round2/p2_drag.json)|
|---|---|---:|---|
|Undo|(98.86,799.85)|65.40|左偏 34 无效，31 成功，3→2 且 Melt 退回|
|Melt|(195.00,799.85)|65.40|右偏 34 无效，31 成功，1→0|
|Hint|(291.14,799.85)|65.40|右偏 34 无效，31 成功，2→1|
|震动|(301.13,47.17)|44.00|中心按两次，开启→关→开启，未误触重开|

**P3 音画。** 对照 [狗头杯糕](round2/p3_lv1.png)、[圣代碗](round2/p3_lv6.png)、[蛋糕夹层](round2/p3_lv12.png)、[小鸭](round2/p3_lv13.png)、[恐龙](round2/p3_lv18.png)。积木宽度和收边随容器及身体变化，鸭和恐龙仍有贴片感。四种动物炮 [猫](round2/p3_cat.png)、[蓝鸭](round2/p3_duck.png)、[兔](round2/p3_bunny.png)、[蛙](round2/p3_frog.png) 均有对应色喷流。手机 [蛙炮 +45](round2/p2_frog.png) 和桌面 [鸭子齐射](round2/p3_ducktoy.png) 都把飘分移到右侧。五次从检测 won 至读取结算控件约 573–642 ms，含截图开销。P1 在 won 后约 337 ms 主动跳过，松手后约 0.7 ms 读到 next/retry，实际绘制另见结算图。

**奖励对照。** [同一存档](round2/p3_score.json) 先将 Lv1 的 2 右移一格，按 Hint，再按 0、1、2，中间两次各停 3.2 秒。奖励 +150，473 分两星。重玩只按 0、1、2，无提示无撤回，奖励 +350，673 分三星。两次 3.2 秒等待的首段命中间隔仅 2.85 秒，连击未断。为分离停顿影响，[额外单变量测试](round2/p3_pause.json) 保持三步无道具，第 6、7 发间隔 4.66 秒，连击从 6 清零后再计，最终 607 分三星。

## 5　音频与触觉遥测

### 音频

`getAudioLog()` 合计 **7,224 条、12 类**。首指针后 P1、P3 的 audioUnlocked 从 false 变为 true。没有 gain 超过 0.85 的事件。下表为事件标称频率和单事件增益，未用它们推断扬声器声压。

|音名|次数|静音|频率范围 Hz|最大 gain|
|---|---:|---:|---:|---:|
|cannon_ready|589|3|659.26–659.26|0.1944|
|cannon_shot|2575|38|523.25–1760.00|0.1728|
|gate_unlock|41|0|783.99–783.99|0.1728|
|ice_blocked|4|0|1174.66–1174.66|0.1224|
|ice_melt|139|0|1318.51–1318.51|0.1296|
|lose|6|0|523.25–523.25|0.1512|
|sand_pour|624|7|523.25–523.25|0.1584|
|slide|520|7|330.00–330.00|0.1872|
|slot_warn|37|0|392.00–392.00|0.1080|
|tool_use|49|0|587.33–587.33|0.1800|
|voxel_shatter|2575|38|1046.50–2093.00|0.0900|
|win|65|0|523.25–523.25|0.2232|

- [P3 Lv18](round2/p3.json) 13 步、58 连击。前十发 marimba 从 523.25 升到 1760 Hz。第 11–20 发 bell 从 880 Hz 开始，第 21–58 发 chime 增加重音，末发 1046.5 Hz、accentHz 2093。20、21 发同为 587.33 Hz，后段变化包含音色和重音，仍有相近音高重叠。
- [手机 Lv18](round2/p2_tools.json) 点 4 后 7089.2 ms 记录 sand_pour，7090.4 ms 记录一条 ice_melt，count=4，7090.6 ms 记录 gate_unlock，delaySec=0.08。osc 中可核对成对振荡器按 +80、+165、+260 ms 启动。日志时间表示排程时刻。冰格反馈取图与 motion 逐帧像素行一起核查，手机 Lv18 点击后约相对采样起点 121、144 ms 的行偏移约 +5、−4 px，随后回稳。弹字干扰下不把偏移当作精确振幅。
- 仅 p3 会话在动态压缩器输出端旁接 AnalyserNode，原播放链保留，44.1 kHz、8192 点。1,738 个采样窗口中 1,701 个非零，最大绝对样值 **0.5378**，满幅窗口 0。性能复测不接分析器。

### 触觉

`getHapticsLog()` 计 **4,800 条**，2,940 条被抑制，其中同批 1,675、命中间隔 764、冷却 429、失焦暂停 44、手动禁用 28。1,860 条获放行，其中 10 条在无接口对照中。前置观察器记录参数并调用原生接口，**1,850 次非零**与支持且未被抑制的日志逐会话逐项相符，另有 5 次 vibrate(0) 取消。接口返回均为 true。表中采用构建实测波形，charge 与 combo 沿用首轮项目数值，与 HQ 协议示例有别。

|事件|波形 ms|日志|抑制|实调非零|
|---|---|---:|---:|---:|
|charge|[12, 22, 14]|624|188|435|
|combo|[18, 20, 26]|2331|1293|1032|
|fail|[40, 30, 40]|6|0|6|
|hit|[16]|244|101|141|
|ice_melt|[14, 18, 12]|139|138|1|
|slide|[10]|520|502|18|
|tap|[10]|789|699|90|
|unlock|[16, 20, 24]|41|5|36|
|warn|[14, 35, 14]|41|14|27|
|win|[25, 45, 55]|65|0|64|

- [P2 开关](round2/p2.json) 关闭后点蓝块至静置，日志 6→18，实调 3→3。恢复后到胜利升至 7。无振动接口时 [Lv1 仍过关](round2/p2_drag.json)，27 条 supported=false，实际调用无增量。
- [开锁](round2/p2_tools.json) 同时间戳的 charge、ice_melt、tap 均为 batch，唯一实调为 unlock [16,20,24]。[Lv18 末发](round2/p3.json) 34060.5 ms 同批 combo 被抑制，win 获放行。
- [Lv15 手机](round2/p2_jam.json) 1656.9 ms 预警，2424.2 ms 失败。撤回后重复预警被冷却抑制，接着再输仍有 fail。warn 也用于冰格，不能直接代表堵槽次数。

### 失焦与设置恢复

[焦点会话](round2/p4_env_focus.json) 与 [被动射击对照](round2/p4_env_overlap.json) 使用浏览器派发的鼠标输入，环境切换由脚本派发 blur、focus、visibilitychange 并模拟文档可见性和焦点状态。每行按前后步骤索引切片，非零调用排除取消波形。

|区间|音频条数|muted=true 且 gain=0|非零振动|
|---|---:|---:|---:|
|blur 后仍点击|23|23|0|
|focus 恢复|14|0|4|
|hidden|2|2|0|
|仍 hidden 时 focus|2|2|0|
|可见且聚焦|39|0|7|
|blur 后 hidden|2|2|0|
|可见但未聚焦|27|27|0|
|重新聚焦|14|0|4|
|双开关手动关闭后隐藏|2|2|0|
|仍手动关闭，恢复可见与聚焦|27|27|0|
|手动重新开启|14|0|4|
|被动对照，先隐藏再可见，未聚焦且无新输入|8|8|0|
|被动对照恢复焦点|29|0|7|

自动保护单独覆盖 64 条，手动关闭对照 29 条，合计 **93/93**。被动对照中剩余体素从 15 降到 11，说明自动开火仍在进行，音频和触觉均受控。

## 6　P4 压力、性能与异常

[原点位回放](round2/p4_match.json) 用 (211,280)、(357,353)、(138,208)、(430,427) 循环五次。其余用 [独立压力会话](round2/p4_stress.json)。时长从浏览器收到首个 pointerdown 到末个 pointerup，每组均含 40 个可信事件。

|Lv15 每组 20 次点击|时长 ms|振动实调|结果|
|---|---:|---:|---|
|首轮相同点位|242.9|4|20 步，57/57。振动间隔 77.3、79.3、82.8 ms，首轮 298.1 ms 内实调 40 次|
|另一组四块轮点|86.6|1|16 步，57/57，34 条触觉请求|
|Hint、Melt、Undo、Hint 循环|20.7|1|工具余量均为 0，未下溢|
|空格|2.4|0|步数、声音、振动均无增量|
|失败弹窗四角|2.3|0|保持 lost、4 步，未穿透|

[Lv18 连撤](round2/p4_stress.json) 先在剩 54/58、50 分时撤回，再在充能和射击中各撤回一次，三次都还原为 58/58、0 分、下门锁定，Undo 3→2→1→0。第 4 次禁用无效，原射击继续。[首次撤回](round2/p4_stress_undo0.png) · [耗尽](round2/p4_stress_undo3.png)。

**重开。** 主计时为点 RETRY 前的浏览器时钟到 Playwright 确认 playing、Lv15、0 步、57/57 的往返。辅助计时从 pointerup 至第二次 rAF，近似观察画面恢复。均低于 500 ms，空轨且工具 3/1/2，末次能继续出块。

|会话|首次 ms|第二次 ms|第三次 ms|双 rAF ms|
|---|---:|---:|---:|---|
|[桌面](round2/p4_stress_retry.png)|133.6|96.9|99.2|34.3 / 24.6 / 23.8|
|[手机](round2/p2_jam_retry.png)|118.1|—|—|13.6|

**Lv18 三局主测与五局追加。** [主测](round2/p4_perf.json) 和 [复核](round2/p4_repeat.json) 均为独立运行，关内不截图、不接分析器。每次先确认有空槽再按 `4570ba936182c`，逐局 13 步、1900 分、三星。用 start 至 end 之间的所有 rAF 时间戳做相邻差，含离群值，分位数采用线性插值，平均 FPS 为 1000 除以平均帧间隔。单列胜利时桥上 p95 以区别滚动窗口。长帧数按取一位小数后大于 50 ms 计。GC 在结算后执行。

|Lv18|帧间隔数|p50 / p95 ms|平均 FPS|最长 ms|长帧数|桥上 p95 ms|GC 后 JS 堆字节|
|---|---:|---|---:|---:|---:|---:|---:|
|主测 1|330|16.7 / 33.4|47.60|266.7|2|33.3|3,016,980|
|主测 2|358|16.7 / 33.4|50.07|66.7|1|33.4|3,234,636|
|主测 3|369|16.7 / 33.4|50.32|66.7|1|33.3|3,339,548|
|复核 1|383|16.7 / 33.3|55.78|66.6|1|16.8|3,041,448|
|复核 2|372|16.7 / 33.3|53.15|50.0|0|33.3|3,223,752|
|复核 3|377|16.7 / 33.4|51.53|50.1|1|33.3|3,334,912|
|复核 4|374|16.7 / 33.4|51.12|50.0|0|33.4|3,457,844|
|复核 5|373|16.7 / 33.4|51.57|33.4|0|33.3|3,530,700|

首轮三局 p95 49.9 / 49.9 / 50.0 ms，平均 37.37–38.07 FPS。本轮主测首局 6865.4 ms 起出现 266.7 ms 的长帧，后七局未复现，不能据此定位原因。达到了规定的实战 p95，仍建议在实体机核查尾部卡顿。首次固定节奏尝试未等待空槽，留有空闲可移动块，保留为 [快点观察](round2/p4_rapid18.json)，内部会话名沿用 p4_perf，未混入八局完整通关数据。

[20 关连续会话](round2/p4_all.json) 在 Lv15–20 胜利时桥上 p95 为 17.6、16.8、33.4、33.3、17.6、16.8 ms。GC 后堆在该段从 3,991,212 至 4,226,236 字节，document 1、节点 34、监听器 33 不变。观察器累积输入与帧时间，短测未见 OOM，不能据此排除长期泄漏。

**存储与异常。** [禁存储](round2/p4_env_storage.json) 让 Storage.prototype.getItem/setItem 抛出 SecurityError，记录到对 juicy-critter-jam:completed 各一次读、写尝试。仍获 [Lv1 三星](round2/p4_env_storage_win.png)，同页进入 Lv2 后 [选关保留 3 MOVES](round2/p4_env_storage_levels.png)。未承诺浏览器禁存储时跨刷新保存。

|统计范围|consoleErrors|pageErrors|failedRequests|HTTP ≥400|警告|崩溃|响应|
|---|---:|---:|---:|---:|---:|---:|---|
|23 个有遥测会话|0|0|0|0|0|0|46 个本地 200，外站 0|
|另计独立盲玩|0|0|0|未单列|未单列|未单列|[坐标与错误记录](round2/blind_actions.json)|

## 7　逐会话遥测及归档

音频为条数 / 音类数，触觉为日志 / 抑制数，API 为非零 + 取消。首奖单位为秒，含静置、按住和试错时间，横线表示该会话未触发首奖。帧时间与 FPS 为最后一次 getTelemetry 的滚动样本，可能含菜单和截图开销，性能判定使用第 6 节。拖拽为尝试 / 成功 / 回弹。主动撤回次数单列。

|会话原始数据|音频|静音|最大 gain|触觉|API|首奖|p50 / p95 ms|FPS|拖拽|撤回|
|---|---:|---:|---:|---:|---:|---:|---|---:|---|---:|
|[p1](round2/p1.json)|168 / 6|0|0.2232|107 / 60|47 + 0|0.694|16.7 / 16.8|60.00|1 / 1 / 0|0|
|[p2](round2/p2.json)|458 / 7|0|0.2232|292 / 181|111 + 0|0.767|16.7 / 16.7|60.00|5 / 4 / 1|0|
|[p2_drag](round2/p2_drag.json)|59 / 8|0|0.2232|42 / 25|7 + 0|5.323|16.7 / 16.7|60.00|7 / 2 / 5|1|
|[p2_edge](round2/p2_edge.json)|29 / 6|0|0.1944|22 / 12|10 + 0|1.105|16.7 / 16.7|60.00|7 / 5 / 2|0|
|[p2_jam](round2/p2_jam.json)|22 / 7|0|0.1944|26 / 15|11 + 0|0.272|16.7 / 16.8|58.06|0 / 0 / 0|1|
|[p2_tools](round2/p2_tools.json)|30 / 8|0|0.1944|25 / 9|16 + 0|7.053|16.7 / 16.7|59.50|0 / 0 / 0|2|
|[p3](round2/p3.json)|557 / 9|0|0.2232|353 / 214|139 + 0|0.633|16.7 / 33.4|54.14|0 / 0 / 0|0|
|[p3_pause](round2/p3_pause.json)|182 / 9|0|0.2232|119 / 75|44 + 0|0.358|16.7 / 33.3|53.73|0 / 0 / 0|0|
|[p3_score](round2/p3_score.json)|90 / 7|0|0.2232|62 / 33|29 + 0|1.201|16.7 / 33.3|55.39|1 / 1 / 0|0|
|[p4](round2/p4.json)|854 / 8|0|0.2232|557 / 334|223 + 0|0.182|16.7 / 33.4|48.98|0 / 0 / 0|0|
|[p4_all](round2/p4_all.json)|2522 / 10|0|0.2232|1634 / 966|668 + 0|0.286|16.7 / 33.2|56.25|5 / 5 / 0|0|
|[p4_edge](round2/p4_edge.json)|53 / 6|0|0.1944|37 / 20|17 + 0|1.360|16.7 / 33.3|55.81|7 / 7 / 0|0|
|[p4_env_focus](round2/p4_env_focus.json)|173 / 6|85|0.2232|113 / 88|25 + 4|0.422|16.7 / 16.8|60.00|0 / 0 / 0|0|
|[p4_env_overlap](round2/p4_env_overlap.json)|44 / 6|8|0.2232|27 / 18|9 + 1|0.334|16.7 / 16.8|59.02|0 / 0 / 0|0|
|[p4_env_storage](round2/p4_env_storage.json)|44 / 6|0|0.2232|29 / 15|14 + 0|0.407|16.7 / 16.8|57.60|0 / 0 / 0|0|
|[p4_jump](round2/p4_jump.json)|155 / 8|0|0.2232|105 / 65|40 + 0|1.210|16.7 / 16.7|60.00|1 / 1 / 0|0|
|[p4_match](round2/p4_match.json)|27 / 2|0|0.1872|52 / 41|11 + 0|—|16.7 / 16.7|60.00|4 / 4 / 0|0|
|[p4_partial](round2/p4_partial.json)|200 / 9|0|0.2232|135 / 78|57 + 0|0.361|16.7 / 16.8|59.51|1 / 1 / 0|0|
|[p4_perf](round2/p4_perf.json)|471 / 9|0|0.2232|300 / 196|104 + 0|2.918|16.7 / 17.6|56.25|0 / 0 / 0|0|
|[p4_rapid18](round2/p4_rapid18.json)|137 / 8|0|0.1944|89 / 56|33 + 0|2.875|16.7 / 16.8|58.54|0 / 0 / 0|0|
|[p4_repeat](round2/p4_repeat.json)|785 / 9|0|0.2232|500 / 323|177 + 0|2.903|16.7 / 17.6|57.15|0 / 0 / 0|0|
|[p4_stress](round2/p4_stress.json)|134 / 10|0|0.1944|149 / 107|42 + 0|0.432|16.7 / 33.4|47.06|2 / 0 / 2|7|
|[p4_tools](round2/p4_tools.json)|30 / 8|0|0.1944|25 / 9|16 + 0|9.909|16.7 / 33.2|55.39|0 / 0 / 0|2|

记录中的 input、steps、audio、haptic 或 haptics、vib、frames 与 images 可按时间及步骤计数对照。环境专项使用 tel/state、其余使用 metrics 和扁平状态。静态入口 SHA-256 为 `6011e60173ec508f493afef7726d974f6e034470c96a42ca7b09140c8217f89d`，`assets/index-w-Mt7S3a.js` 为 `957c06dd9cc5d459bc9f3c11d0425267327a39dd9415642911baa5168d9c0157`。`src/`、游戏根 `index.html`、`dist/` 按路径排序后逐文件 SHA-256 清单的复测前后摘要均为 `445a85a5e1ff4db9ad3d4c41c10972a9300f2fddf26f81a86533b6c506e398e5`。

### 截图索引

共 148 张实机 PNG，按会话分组，均已目检。每个链接打开对应原图。

- **新客盲玩1**　[01](round2/blind_01.png) · [02](round2/blind_02.png) · [03](round2/blind_03.png) · [04](round2/blind_04.png) · [05](round2/blind_05.png) · [06](round2/blind_06.png) · [07](round2/blind_07.png) · [08](round2/blind_08.png)
- **新客盲玩2**　[09](round2/blind_09.png) · [10](round2/blind_10.png) · [11](round2/blind_11.png) · [12](round2/blind_12.png) · [13](round2/blind_13.png) · [14](round2/blind_14.png) · [15](round2/blind_15.png) · [16](round2/blind_16.png)
- **新客盲玩3**　[17](round2/blind_17.png) · [18](round2/blind_18.png) · [19](round2/blind_19.png)
- **新客计时**　[start](round2/p1_start.png) · [cat](round2/p1_cat.png) · [reveal](round2/p1_reveal.png) · [card](round2/p1_card.png) · [won2](round2/p1_won2.png) · [volley](round2/p1_volley.png) · [won3](round2/p1_won3.png)
- **通勤主线**　[start](round2/p2_start.png) · [cat](round2/p2_cat.png) · [lv5](round2/p2_lv5.png) · [lv6](round2/p2_lv6.png) · [frog](round2/p2_frog.png) · [won6](round2/p2_won6.png)
- **回拖与热区**　[hold36](round2/p2_drag_hold36.png) · [return](round2/p2_drag_return.png) · [outsideUL](round2/p2_drag_outsideUL.png) · [outsideBR](round2/p2_drag_outsideBR.png) · [release](round2/p2_drag_release.png) · [tools](round2/p2_drag_tools.png)
- **触屏越界**　[held](round2/p2_edge_held.png) · [aligned](round2/p2_edge_aligned.png) · [offset](round2/p2_edge_offset.png) · [bottom](round2/p2_edge_bottom.png) · [left](round2/p2_edge_left.png)
- **手机堵槽**　[warn](round2/p2_jam_warn.png) · [lost](round2/p2_jam_lost.png) · [recover](round2/p2_jam_recover.png) · [retry](round2/p2_jam_retry.png)
- **手机冰层与工具1**　[ice5](round2/p2_tools_ice5.png) · [tap5](round2/p2_tools_tap5.png) · [ice18](round2/p2_tools_ice18.png) · [tap18](round2/p2_tools_tap18.png) · [preview15](round2/p2_tools_preview15.png) · [melt15](round2/p2_tools_melt15.png) · [undo15](round2/p2_tools_undo15.png) · [preview18](round2/p2_tools_preview18.png)
- **手机冰层与工具2**　[melt18](round2/p2_tools_melt18.png) · [undo18](round2/p2_tools_undo18.png) · [hint1](round2/p2_tools_hint1.png) · [hint3](round2/p2_tools_hint3.png) · [key](round2/p2_tools_key.png) · [zero](round2/p2_tools_zero.png) · [setup](round2/p2_tools_setup.png)
- **五章与四炮1**　[lv1](round2/p3_lv1.png) · [pour](round2/p3_pour.png) · [cat](round2/p3_cat.png) · [duck](round2/p3_duck.png) · [reveal1](round2/p3_reveal1.png) · [lv6](round2/p3_lv6.png) · [bunny](round2/p3_bunny.png) · [frog](round2/p3_frog.png)
- **五章与四炮2**　[reveal6](round2/p3_reveal6.png) · [lv12](round2/p3_lv12.png) · [cake](round2/p3_cake.png) · [cake2](round2/p3_cake2.png) · [reveal12](round2/p3_reveal12.png) · [lv13](round2/p3_lv13.png) · [ducktoy](round2/p3_ducktoy.png) · [ducktoy2](round2/p3_ducktoy2.png)
- **五章与四炮3**　[reveal13](round2/p3_reveal13.png) · [lv18](round2/p3_lv18.png) · [key](round2/p3_key.png) · [dino](round2/p3_dino.png) · [dino2](round2/p3_dino2.png) · [dino3](round2/p3_dino3.png) · [reveal18](round2/p3_reveal18.png) · [win18](round2/p3_win18.png)
- **效率奖励**　[slide](round2/p3_score_slide.png) · [messy](round2/p3_score_messy.png) · [messyStars](round2/p3_score_messyStars.png) · [clean](round2/p3_score_clean.png) · [best](round2/p3_score_best.png)
- **停顿与满槽快点**　[broken](round2/p3_pause_broken.png) · [win](round2/p3_pause_win.png) · [full](round2/p3_pause_full.png) · [moved](round2/p3_pause_moved.png) · [drain](round2/p3_pause_drain.png)
- **Lv10 连点**　[stop](round2/p4_stop.png)
- **全流程及终章1**　[lv15](round2/p4_all_lv15.png) · [lv19](round2/p4_all_lv19.png) · [hint19](round2/p4_all_hint19.png) · [lv20](round2/p4_all_lv20.png) · [hint20](round2/p4_all_hint20.png) · [finale](round2/p4_all_finale.png) · [select](round2/p4_all_select.png) · [again20](round2/p4_all_again20.png)
- **全流程及终章2**　[again](round2/p4_all_again.png)
- **仅过第 20 关**　[blank](round2/p4_jump_blank.png) · [done](round2/p4_jump_done.png) · [progress](round2/p4_jump_progress.png)
- **只过两关**　[five](round2/p4_partial_five.png) · [select](round2/p4_partial_select.png)
- **首轮原点位**　[hint](round2/p4_match_hint.png) · [rapid](round2/p4_match_rapid.png) · [setup](round2/p4_match_setup.png)
- **桌面越界**　[held](round2/p4_edge_held.png) · [aligned](round2/p4_edge_aligned.png) · [offset](round2/p4_edge_offset.png) · [bottom](round2/p4_edge_bottom.png) · [left](round2/p4_edge_left.png)
- **焦点与开关**　[blur](round2/p4_env_blur.png) · [visible_before_focus](round2/p4_env_visible_before_focus.png) · [manual_off](round2/p4_env_manual_off.png)
- **禁用存储**　[win](round2/p4_env_storage_win.png) · [levels](round2/p4_env_storage_levels.png)
- **恢复可见仍失焦**　[no_focus_passive](round2/p4_env_no_focus_passive.png)
- **连点与失败恢复**　[blocks](round2/p4_stress_blocks.png) · [tools](round2/p4_stress_tools.png) · [undo0](round2/p4_stress_undo0.png) · [undo3](round2/p4_stress_undo3.png) · [warn](round2/p4_stress_warn.png) · [lost](round2/p4_stress_lost.png) · [recover](round2/p4_stress_recover.png) · [retry](round2/p4_stress_retry.png)
- **桌面冰层与工具1**　[ice5](round2/p4_tools_ice5.png) · [tap5](round2/p4_tools_tap5.png) · [ice18](round2/p4_tools_ice18.png) · [tap18](round2/p4_tools_tap18.png) · [preview15](round2/p4_tools_preview15.png) · [melt15](round2/p4_tools_melt15.png) · [undo15](round2/p4_tools_undo15.png) · [preview18](round2/p4_tools_preview18.png)
- **桌面冰层与工具2**　[melt18](round2/p4_tools_melt18.png) · [undo18](round2/p4_tools_undo18.png) · [hint1](round2/p4_tools_hint1.png) · [hint3](round2/p4_tools_hint3.png) · [key](round2/p4_tools_key.png) · [zero](round2/p4_tools_zero.png) · [setup](round2/p4_tools_setup.png)
