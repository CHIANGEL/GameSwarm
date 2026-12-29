# 萤河灯市 · v3 铁律 #11 第二轮独立终审

**PLAYTEST_CERTIFIED**　·　**28/28** 格 ≥ 8.5　·　均分 **8.82**　·　最低 **8.5**　·　未结 P0 / P1 / P2 **0 / 0 / 0**

2026-12-29 · `game/005-firefly-canals` · 源码 `01f465c50578e5cfbbb6b59f00b437763a57c1dc` · [逐关测量、帧间隔分布与门禁原文](v3_rule11_r2_summary.json)

| 上轮问题 | 结论 | 放行依据 |
| --- | --- | --- |
| FC11-01 · P1 交付路径 | 关闭 | 两份工作区实包的大小及 SHA-256 全部命中。四组都读到四项遥测并实拍到 N1、N6 暗幕。 |
| FC11-02 · P1 引导后卡顿 | 关闭 | HQ 五参数下不刷新拖动 24/24、同页重播三段 12/12 达标。重播实测 3.34997–3.35004 Hz。桌面有孤立长帧，详见下表。 |
| FC11-03 · P2 手套缺口 | 关闭 | 四组 N1 三步与 N6 共 112 张场景抽帧和 192 张手套近景。所见指尖、手掌、蓝色袖口连续，桥牌和算式可读。 |
| FC11-04 · P2 死路标题 | 关闭 | 四组从 A 经 e1、e2、e6 回到 A，尚余三桥。新标题与两行提示均完整，撤销和重试按钮分离。 |

## HQ SwiftShader 计时

Playwright 驱动 Chromium 131.0.6778.33，无头、DPR 1。鼠标为 1280×720 左键，触屏为 390×844 单触点。CG 指 CrazyGames 包。按 `qa/run_playtest.mjs` 传入以下五项，CDP 实读 ANGLE Vulkan SwiftShader Device (Subzero)，Canvas 2D 和 GPU 合成均为 enabled。

```text
--no-sandbox --disable-setuid-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader
```

每组新开一个浏览器和一个页面，全程串行，计时关闭截图及音频探针。A、B 连续执行，四组的 `performance.timeOrigin` 各自在整轮内保持不变。以相邻 rAF 时间戳差计帧间隔，保留到 0.1 ms，无长帧截断。各窗口独立排序，取第 ⌈0.95 × 样本数⌉ 项，门槛为 ≤ 33.4 ms。

**A · 新档 N1 看到聚光灯，点 SKIP 后直接进入 N35–40。** 逐关调用 `loadLevel`，稳定 350 ms，再采集约 950 ms 静置、最优路线整笔拖动及松手后 600 ms。每桥九次移动。24 次实际过桥顺序、最终分数均与最优解一致。

| p95（ms） | N35 | N36 | N37 | N38 | N39 | N40 | 超过 33.4 ms / 全部间隔 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 离线鼠标 | 33.4 | 33.4 | 33.4 | 33.4 | 33.4 | 33.4 | 10 / 2,277 |
| 离线触屏 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 16.8 | 0 / 2,365 |
| CG 鼠标 | 33.4 | 33.4 | 33.4 | 33.4 | 33.4 | 33.4 | 7 / 2,271 |
| CG 触屏 | 16.8 | 16.7 | 16.8 | 16.7 | 16.7 | 16.8 | 0 / 2,375 |

**B · 同页 N40 → 问号 → REPLAY TUTORIAL → N1 → SKIP → N40。** 每段静置 450 ms 后连续测量至少 5.3 秒。N1 每帧读取 `pulsePhase`，用相邻采样线性插值求上穿 0.5 的时刻。每组 18 个上穿点，以 17 个完整周期除以首尾真实时间差。

| 组合 | N40 基线 p95 | N1 重播 p95 | N40 再入 p95 | N1 采样 ms | 实测 Hz |
| --- | ---: | ---: | ---: | ---: | ---: |
| 离线鼠标 | 33.4 | 33.4 | 33.3 | 5,316.4 | 3.35002 |
| 离线触屏 | 16.8 | 16.7 | 16.7 | 5,316.5 | 3.34997 |
| CG 鼠标 | 33.3 | 33.4 | 33.3 | 5,333.2 | 3.35001 |
| CG 触屏 | 16.7 | 16.7 | 16.7 | 5,316.5 | 3.35004 |

**长帧与复跑。** A 中 17/9,288、B 中 4/3,488 个间隔超过 33.4 ms。离线桌面 N39 出现 116.7 ms，CG 桌面 N36 出现 250 ms。为检查持续性，另开四组串行测试，每页首次显示 N1，之后从规则书重播，每次 SKIP 后交替载入 N36、N39。每桥十次移动，约 12.5 ms 一次，采样包括拖动前 295 ms 和结束后 470 ms。32/32 最优通关且 p95 达标，19/3,460 个间隔超线，最长 50.1 ms。未重现上轮持续降速。两次尖峰的成因未确认，首轮原值保留。

**内存抽查。** 每组另在同页循环 N1、N6、N40 共 60 轮，每十轮强制回收一次。离线与 CG 的 DOM 节点分别稳定在 28、30，监听器均为 20。第 10 至 60 轮回收后堆用量仍增加约 0.40–0.47 MB，因此另开页面做 160 轮，比较 V8 堆快照中各类型的数量与自身大小。快照只在内存中分析。

| 组合 | 第 20 / 80 / 160 轮 object 数 | 同期 array 数 | 同期 code 大小（十进制 MB） |
| --- | --- | --- | --- |
| 离线鼠标 | 5517 / 5517 / 5517 | 746 / 746 / 746 | 1.541 / 1.893 / 2.002 |
| 离线触屏 | 5514 / 5514 / 5514 | 744 / 744 / 744 | 1.565 / 1.910 / 2.028 |
| CG 鼠标 | 5517 / 5517 / 5517 | 746 / 746 / 746 | 1.542 / 1.893 / 2.002 |
| CG 触屏 | 5514 / 5514 / 5514 | 744 / 744 / 744 | 1.565 / 1.910 / 2.028 |

表中的 object、array、code 是 V8 的节点分类。各组 object 和 array 数量保持不变，code 占用上升。native 类型的自身大小从第 20 轮到第 160 轮增加了 18,136–28,896 B。这些观察未显示 JS 对象随关卡数成比例堆积，但无法排除更长会话或 GPU 侧的泄漏。

## 单指战役与引导

四个新档从 N1 一直玩到 N40，只用 NEXT 和第一张可选饰物推进。每夜读取 `getOptimalRoute()`，由桥中点、两端码头坐标还原二次曲线，每桥十次移动。每夜只有一次可信主指针按下和松开，未用调试动作过桥或跳关。每关均验证 `coreActionButtons === 0`、`oneFingerCompleteLoop === true`。该项衡量输入可达性，策略难度见求解器。

| 组合 | 胜 / 桥 / 星 | 跟踪样本 | maxLagT | maxJumpDeltaT | minCommitT | 首奖秒 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 离线鼠标 | 40 / 401 / 120 | 3,785 | 0 | 0.137926 | 0.876623 | 0.492 |
| 离线触屏 | 40 / 401 / 120 | 3,540 | 0 | 0.154792 | 0.860801 | 0.387 |
| CG 鼠标 | 40 / 401 / 120 | 3,785 | 0 | 0.137926 | 0.876623 | 0.458 |
| CG 触屏 | 40 / 401 / 120 | 3,540 | 0 | 0.154792 | 0.860801 | 0.352 |

四组共 160 胜、1,604 座桥、480 星、14,650 个跟踪样本，最大跳变低于 0.22，提交均不早于 0.85。N6 每组同一笔走四桥再原路回拉，四次撤销后归零，滞后均为 0。N1 首桥后点 A 自动连航至 18 分。出界未误过桥，各组 15 次空点、6 轮过桥撤销后仍能通关。N15–20 改为逐桥点按，24/24 三星。

**聚光灯。** 四组分别读取 `onboardingSpotlight`。36 段共 3,415 帧，含采图的观察窗口为 3.3132–3.3507 Hz。金青环交替扩张，桥体缩放约 1.00–1.09，手套沿流动虚线移动。桌面每步看 6 帧、竖屏 8 帧，另各取 12 帧以指尖为中心核对袖口。早期桌面取景框在最左端只拍到部分手掌，额外近景确认该处手套完整。竖屏起点短暂遮住水獭的脸，未遮住桥牌或实时算式。

| 夜 / 步 | 焦点 | dimAlpha | 实测内容 |
| --- | --- | ---: | --- |
| N1 第 1 步 | e1 | 0.56 | 左侧 +3 → 5 和右侧 ×2 → 4 同时可见 |
| N1 第 2 步 | e2、e3、e4 | 0.56 | 余下三桥连续高亮，+2 → 7 可读 |
| N1 第 3 步 | e3、e4 | 0.56 | +2 → 9 之后 ×2，最终 18/14 |
| N2、N3、N6 | e1、e2、e5 | 0.50 | 分叉、雾、漩涡。N6 的 ÷2 与 ÷2 → 1 同屏 |
| N9、N11、N12 | e3、e8、e5 | 0.50 | 单向水流、×3 灯塔、÷3 漩涡 |

<img src="v3_rule11_spotlight_lv1.png" alt="离线触屏 N1，完整手套避开 +3 桥牌及其算式" width="300">

![CG 桌面 N6，漩涡、算式与暗幕](v3_rule11_spotlight_lv6.png)

四组 N6 点 SKIP 后引导消失，刷新回 N6 及再进 N1 仍关闭。规则页的拖动、门槛、四则和码头饰物四幅图解均可读。打开至少 660 ms，四组 `elapsedSec` 增量均为 0，关闭后恢复。N4 实玩取得三星和皇冠，刷新后重播回 N1 第一步，四组保留 N4 三星、皇冠和 N5 解锁。

## 声音、冲击与震动

`getAudioLog()` 只计 combo > 0 的过桥音。每段按住时间和首末过桥音跨度都小于 2 秒，每座桥均发音且频率严格递增，逐音 Hz 见 JSON。八段 `impactJuice.audioCompressorEnabled` 均为真，峰值和实测同时活动声部均为 16。

| 组合 | 夜 | 按住 / 音跨度 ms | 首末 Hz | PCM 峰 | 粒子 / 波环峰值 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 离线鼠标 | 6 | 897.1 / 756 | 587 → 1484 | 0.596990 | 239 / 7 |
| 离线鼠标 | 40 | 1348.6 / 1169 | 697 → 3130 | 0.690902 | 240 / 9 |
| 离线触屏 | 6 | 963.7 / 769 | 588 → 1484 | 0.573412 | 240 / 7 |
| 离线触屏 | 40 | 1395.4 / 1180 | 699 → 3131 | 0.711502 | 240 / 9 |
| CG 鼠标 | 6 | 919.5 / 767 | 589 → 1485 | 0.607350 | 239 / 7 |
| CG 鼠标 | 40 | 1335.6 / 1180 | 698 → 3139 | 0.693503 | 240 / 9 |
| CG 触屏 | 6 | 962.5 / 767 | 588 → 1475 | 0.592423 | 237 / 7 |
| CG 触屏 | 40 | 1416.3 / 1186 | 698 → 3135 | 0.709368 | 240 / 9 |

AudioWorklet 并接在送往 destination 的最终 GainNode，逐声道检查绝对值 ≥ 1 和非有限样本。八段爆发共 1,582,080 个样本，峰值 0.711502。战役在 N2 静音观察结束后另采 22,924,672 个样本，峰值 0.779005。两批均低于 0.92，削波及非有限样本均为 0。

另采八组连续 Canvas 实帧，每组 12 帧。N6 可见桥体闪白回弹、水滴飞散及灯笼弹起。N40 连续乘桥的光圈在前一次余辉上扩张，随后消散。量测爆发中闪白峰值 1，桥体缩放 0.88–1.379，HUD 最高 1.167 倍，粒子 ≤ 240。微震与拖动跟踪同时发生 252 帧，八笔最大 lagT 均为 0。

**震动。** 记录并透传原生 `navigator.vibrate`。取战役、爆发含失焦、回归至戴冠刷新前的 12 个独立页面窗口，滚动日志按页去重。按顺序、波形、返回值和时间戳比对，2,285/2,285 匹配且返回成功，最大时钟差 0.6 ms，含 140 次解锁。双方各 2,273 个页内间隔，日志最短 55 ms，原生最短 55.1 ms，均无 <50 ms。漩涡、解锁、失败及戴冠分别为 `[14,18,12]`、`[16,18,28]`、`[40,30,40]` 和 `[25,40,55,40,75]`。

**V3-02。** 新上下文以 CDP `userGesture:false` 读取初态。两包触屏首笔按下时尚未激活，松开已激活，收到 win、原生 `[25,45,55]` 和非零 PCM，峰值各为 0.441886。四组进入 N2 仅新增 click，进入后 230 ms 起再测 430 ms，PCM 峰值均为 0。模拟 blur、hidden 和 visibilitychange，8/8 次后台再过一桥均挂起音频，无新增音效或震动，恢复后再次过桥都有非零 PCM。

## 零退化检查

**失败反馈与重试。** 每组从 N3 的 A 经 e1、e2、e6 回到 A，10/32 分、只过了 3/6 桥，画面显示 `STUCK! NO WAY OUT HERE`。下方 `TIP: DEAD END! UNDO TO A FORK TO CROSS ALL BRIDGES!` 在 FORK 后换行。四组的标题、两行提示、UNDO 和 RETRY 均无裁字。另看 N3 从 E 出发 30/32、N1 先乘 11/14、N3 先入雾 28/32、N6 晚除 38/44 及 N4 门槛失败，提示可读。24 次失败重试从按下至第二次 rAF 状态回读为 15.8–28.5 ms。另用 HQ 五参数单测 N3，四组第二帧分别为 22.3、20.4、22.3、21.5 ms，均已可玩且步数归零。

**门槛。** N4 顺走 e1–e7 得 32/37，四组均没有 NEXT，点选 N5 留在锁定页。重试走最优路线得 50 分并解锁 N5，改从 B 码头挑战得 56 分戴冠。四章新档点击锁关 156/156 次被拒，预设最高解锁为 40 后 160/160 次跳转正确。

**V3-01 与 V3-04。** 每组以同一 localStorage 配合分开的模拟 SDK 槽位，分别验证旧 N6 待选迁移、保留旧键时重置、账号 A 实玩至 N8 后切到空 B。12/12 空槽均回到默认 N1，闲置 680 ms 内无云写入，本地热备字节不变，切回后存档逐字段一致。local 与拒绝 localStorage 后的 memory 路径共 8/8 完成九方法调用。覆盖 `get`、`getState`、`meta`、`isDirty`、`getLastSavedAt`、`patch`、`flush`、`reset`、`jumpToLevel`，验证跳至 N17、修改偏好、落盘状态和重置。

**独立求解。** 仅在临时目录复制 `scripts/`、`src/`，引用现有依赖，执行 `node scripts/solve_levels.mjs`。40/40 Exact DFS，截断 0，30/60/120 Hz 一致。20,000 次随机行走，11,627 个死路样本全部可恢复。零饰物共 40,000 次双策略试验，四档均通过。战役及首卡各 40,000 次，弱策略超过 75% 的关卡均为 0/34。临时求解报告与归档逐字节相同。

| 夜段 | 零饰物弱 / 强胜率 | 战役饰物弱 / 强 | 首卡饰物弱 / 强 |
| --- | ---: | ---: | ---: |
| N1–2 | 76.00% / 100.00% | 76.00% / 100.00% | 76.00% / 100.00% |
| N3–10 | 36.50% / 93.10% | 45.82% / 95.38% | 50.72% / 95.33% |
| N11–30 | 21.94% / 87.10% | 50.89% / 96.14% | 53.13% / 94.52% |
| N31–40 | 12.80% / 80.66% | 31.66% / 91.62% | 20.52% / 88.12% |

## 四人群七维评分

每格满分 10。评分来自四种模拟玩法，留存项评估重玩动机，未测量真实用户次日留存。门槛要求无 P0、P1 且每格 ≥ 8.5。

| 人群 | 视觉契合 | 3 秒上手 | 操控 | 动效 | 声音 | 震动 | 留存 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| P1 双端新手 | 9.0 | 8.9 | 8.9 | 8.8 | 8.8 | 8.6 | 8.6 |
| P2 单手通勤 | 8.8 | 8.8 | 9.1 | 8.9 | 8.6 | 8.8 | 8.7 |
| P3 音画解谜 | 9.1 | 8.7 | 9.0 | 9.1 | 9.2 | 8.8 | 9.0 |
| P4 边界测试 | 8.7 | 8.5 | 8.8 | 8.5 | 8.9 | 8.8 | 8.6 |

- **双端新手**　N1 首步有明确方向，两个出口提前展示结果。N3 的焦点是要留到倍乘后再过的雾桥，仍需读提示判断顺序。
- **单手通勤**　首触松手有反馈，回拉四桥不用换手，跳过偏好能保留。竖屏 N6 起点周围四个算式较密。
- **音画解谜**　音高阶梯、桥体弹起和亮圈能对应过桥顺序。N4 的另一个码头给出可复验的追冠目标。
- **边界测试**　低分锁关、撤销、空账号隔离都可靠。桌面重播达标，个别长帧仍会影响连续反馈，动效取 8.5。

## 构建、方法与证据边界

直接通过本机 HTTP 提供工作区 `dist/`（186,768 B）和 `dist-crazygames/`（186,845 B）。每包只有下列两项。测试前后 SHA-256 一致，命中任务清单。未重编游戏。封面 1280×720，封面和归档求解报告的哈希均未改变。

| 文件 | 字节 | SHA-256 |
| --- | ---: | --- |
| `dist/assets/index-Dx-BVhCX.js` | 184,991 | `8625767e54995b655a02741a025bca9cadc55b62ae4dd6e952cfa24613a00ba9` |
| `dist/index.html` | 1,777 | `e7219fda2a4c2e936ed7037c2cf8f0e77dd7f64d45c9a0445b44cf00aa713a2c` |
| `dist-crazygames/assets/index-Dx-BVhCX.js` | 184,991 | `8625767e54995b655a02741a025bca9cadc55b62ae4dd6e952cfa24613a00ba9` |
| `dist-crazygames/index.html` | 1,854 | `1c30a84bfd3ae081ed5abad823a9c8c8144a1df65f1a80ef68fd8351cd9954cc` |

- 性能 A/B、补测、内存、聚光灯和规则页复核使用 HQ 五参数。单指战役、音频、连帧冲击、存档和边界功能沿用上一轮 SwiftShader WebGL 与软件 Canvas 2D 组合，设置 `--use-angle=swiftshader-webgl --disable-accelerated-2d-canvas`。两类结果分开统计。
- CG 外部 SDK 请求在测试端拦截，按用例提供空脚本或本地模拟 SDK。未连接生产账号。手机为 Chromium 触控模拟，原生 API 成功不能证明实体马达力度。冷启时 AudioWorklet 动态接入，最初少量采样块可能未记录。
- 全部完成的自建页面矩阵共 230 次响应，HTTP 404、其他 HTTP 错误、请求失败、console error 和 page error 均为 0。冲击截帧初次运行因测试脚本缺少指针记录器中止，修正临时采集脚本后四组从头跑完。只计完整轮次。
- 两张 PNG 是本轮原始 Canvas 帧，替换原文件。N1 取离线竖屏，N6 取 CG 桌面。其余临时图验完即删，`qa_report/v3*.png` 共 6 张。

## HQ 门禁原样输出

从游戏目录加载 `source ../../scripts/env.sh`。下列四项及临时求解器均退出 0，stderr 为空。[JSON 的 verbatim 字段](v3_rule11_r2_summary.json)保留五条命令、工作目录及完整 stdout，包含求解器 40 行逐夜结果。另在仓库根目录只读执行素材库判重和 `vault_cli.py validate`，校验通过。

`python3 ../../qa/check_bundle.py .`

```text
=== GameSwarm Preflight Check: . (offline) ===
RESULT: PASSED (0 errors, 0 warning(s))
```

`python3 ../../qa/check_bundle.py . --platform crazygames`

```text
=== GameSwarm Preflight Check: . (crazygames) ===
RESULT: PASSED (0 errors, 0 warning(s))
```

`NODE_PATH=/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules node ../../qa/test_persistence.mjs --dir dist`

```text
PASS 1. Local level and preferences survive reload
PASS 2. Same-origin isolation and reset
PASS 3. Malformed JSON recovery
PASS 4. Sandboxed iframe uses memory on SecurityError
PASS 5. Delayed CrazyGames hydration and cloud write
PASS 6. dataModuleDisabled falls back to local
PASS 6/6 /home/chiangel/orca/workspaces/GameSwarm/005-firefly-canals/games/005-firefly-canals/dist
```

`NODE_PATH=/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules node ../../qa/test_persistence.mjs --dir dist-crazygames`

```text
PASS 1. Local level and preferences survive reload
PASS 2. Same-origin isolation and reset
PASS 3. Malformed JSON recovery
PASS 4. Sandboxed iframe uses memory on SecurityError
PASS 5. Delayed CrazyGames hydration and cloud write
PASS 6. dataModuleDisabled falls back to local
PASS 6/6 /home/chiangel/orca/workspaces/GameSwarm/005-firefly-canals/games/005-firefly-canals/dist-crazygames
```

临时副本求解器末五行

```text
40/40 PASS, zero charms, 0 truncated, 30/60/120 Hz identical. 2316 default / 11186 all-dock trails.
PASS: 40000 bot trials + 20000 walks, 11627 sampled dead ends recovered, 0 unrecoverable.
PASS: campaignCharms, 40000 trials, 0/34 over 75% weak, N38 → N39 weak 16.40% → 12.40%, N40 weak / smart 16.20% / 96.00%.
PASS: firstCardCharms, 40000 trials, 0/34 over 75% weak, N38 → N39 weak 16.80% → 12.40%, N40 weak / smart 8.40% / 91.00%.
PASS: 57 charm sets, 416 guided recoveries, 34 OTHER DOCK offers, campaign, selection, checkpoint reloads and Replay crowns.
```
