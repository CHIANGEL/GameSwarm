# HQ 打回整改指令：`005-firefly-canals` — 补齐震动反馈 & 强制四人群 GPT-6.3-Astra 真机内测认证

老板明确指示：**严禁把未经内部严格真机内测的原型直接交付验收！**
请 `005-firefly-canals` 子项目负责人（Gemini Neon）在当前工作区 `game/005-firefly-canals` 内严格执行以下整改闭环（参考 `docs/INTERNAL_PLAYTEST_PROTOCOL.md`）：

## 1. 先补齐震动与遥测埋点（由非终端聊天模式 Codex 工人实现）
1. 新增 `src/audio/haptics.ts`（可参考 `../../templates/h5-game-starter/src/audio/haptics.ts`），接入 `navigator.vibrate(pattern)` 分级震动：
   - 节点选中/拖拽过段：`tap` `[10]`
   - 经过 `+N` 桥：`charge` `[12, 22, 14]`
   - 经过 `×2`/`×3` 桥触发倍率爆涨：`combo` `[18, 20, 28]`
   - 经过 `-N` 迷雾桥或撤回：`hit` `[16]`
   - 过关点亮全村烟花：`win` `[25, 45, 55]`
   - 亮度不足/死路失败：`fail` `[40, 30, 40]`
   - 在顶部/底部增设震动开关或跟随音效设置，不破坏极简卡通 UI。
2. 在 `window.__GAME_DEBUG__` 暴露：
   - `getHapticsLog()`（返回震动波形与时间戳日志）
   - `getAudioLog()`（每次 Web Audio 发声记录 `{ timeMs, sound, freqHz, combo, gain, muted }`）
   - `getTelemetry()`（p50/p95 帧耗时、回退次数、首次正反馈耗时）
3. 重新 `npm run build` 并确保 `check_bundle.py` 0 错误。

## 2. 强制派发独立 GPT-6.3-Astra（非终端聊天模式）模拟 4 类人群真机访问 H5 网页内测
**严禁由同一开发工人走过场自夸！** 必须通过 `orca agent launch --agent codex --worktree current --surface chat --model gpt-6.3-astra --effort ultra`（或 `max`）启动独立内测员，启动本地静态 HTTP 服务，**使用 Playwright 真实打开并点击/拖拽操作编译后的 `dist/` 网页**，分别严格代入 4 类人群深度试玩并挑刺：
- **P1 海外零耐心新客（1280×720 盲玩 Night 1–3）**：3 秒是否一眼看懂？是否真的像 Poki 头部卡通精品？
- **P2 手机单手通勤玩家（390×844 竖屏单指拖拽 Night 1–6）**：拖拽/往回拖撤回手感是否跟手不卡顿？手指会否挡住岔口气泡？审计 `getHapticsLog()` 震动分级节奏是否合理（不缺失、不发麻）。
- **P3 音画与爽感老饕（试玩 Night 1 / 6 / 12 / 18 + 护符三选一）**：逐帧看实机截图、审计 `getAudioLog()` 音阶递进与爆点爽感、水獭表情和烟花反馈是否足够解压上头。
- **P4 刁钻 QA 破坏者（边界与受挫压力测）**：狂点、拖拽出界、反复回退、故意低分失败、高难关 Night 15–20、切后台静音恢复、禁 `localStorage`。

## 3. 铁律打回整改与复测闭环（`PLAYTEST_CERTIFIED`）
- 按 `docs/INTERNAL_PLAYTEST_PROTOCOL.md` 7 项维度打分（1–10 分）并列出 `P0 / P1 / P2` 缺陷。
- **只要存在任何维度 `< 8.5/10` 或任何 `P0 / P1` 缺陷**，必须立刻派研发 Codex（Chat Mode）修复、重建、并执行 **Round 2 真机复测**！
- 直到 4 类人群全部 **≥ 8.5/10 且 `P0 = 0, P1 = 0`**，将完整的 **Round 1 发现的问题 → 实际整改代码提交 → Round 2 复测通过评分 + 音画/震动遥测证据** 写入 `games/005-firefly-canals/qa_report/INTERNAL_PLAYTEST_REPORT.md`（标注 `PLAYTEST_CERTIFIED`），更新 `DELIVERY_REPORT.md`，提交分支 `game/005-firefly-canals`。
- 全部通过后，向 HQ（`orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85`）发送 `merge_ready`。
