# Wave 2 Execution Spec: Pure Single-Core Decompression + Full Dual-Gate Certification (`021`–`026`)

> **老板亲自拍板 · 今晚目标上线**：这 6 款新作（`021-boba-express` ～ `026-hexa-cascade`）代表 GameSwarm 的全新路线——**彻底告别“A+B 硬揉叠加态”和“奥数式高难做题”，100% 回归“0.5 秒看懂、不用动脑、单指点/拖极致解压”**！同时，**内部测试（`PLAYTEST_CERTIFIED`）+ 模拟公测与病毒营销（`OPEN_BETA_CERTIFIED`）两大独立盲测门禁一个都不能少**！

---

## 1. 你的角色与唯一边界
- 你是本子项目工作区的 **唯一 Lead + 核心研发（Single Codex `gpt-6.3-astra`, `--surface chat`, `ultra`）**，全权负责端到端研发、求解器验证、双构建与双证盲测组织。
- **文件边界铁律**：只能修改你所属的 `games/<slug>/` 目录内文件，绝不改动仓库其他目录。
- **环境加载**：运行 Node/npm/Playwright 前先 `source scripts/env.sh`。内置 FFmpeg 路径：`/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux`。

## 2. 产品第一性原理（严格执行，违者公测一票否决）
1. **100% 纯单核，严禁缝合第二套玩法**：严格按 `games/<slug>/BRIEF.md` 打造单一纯正爆款循环；绝不私自增加多余战斗键、复杂道具栏、倒计时红字焦虑或跨品类叠加规则。
2. **极速上手 & 黄金前 10 秒首爽**：
   - 打开网页即进明亮高质感实机画面（无漫长加载页/无死黑压暗遮罩），**`< 3.5s`（硬线 `<= 10,000 ms`）给出第一口极度解压的正反馈**（连珠装杯封口 / 萌宠登机起飞 / 高频扫碎像素画 / 玻璃板重力砸落 / 积木融成流沙抽干 / 六角筹码多米诺连翻）。
   - 全程单指点/拖闭环 100% 操作；配合常驻 `1× / 2×` 顺滑倍速（如适用）与高完成度病毒晒图级胜利卡（含真实连击/耗时/一键本地保存或挑战文案）。
3. **ASMR 视听解压与分级震动**：
   - 明亮、干净、高饱和触感美学（对标 `games/<slug>/concept_art/key_art.jpg` 的清新布局并做到更高精致度）；
   - **16 路防削波 Web Audio 程序化 ASMR 音效池**（音阶爬升、清脆封口/掉落/沙沙/翻牌声，失焦/切后台 100% 静音）；
   - 分级触觉震动引擎 `src/audio/haptics.ts`（`navigator.vibrate` + `getHapticsLog()` + 失焦零震动 + HUD 开关）。
4. **30 关正式版解压心流 + 零死局求解器**：
   - 3 章 × 10 关 = **30 关**（每关 15–45 秒短平快爽局）：Lv 1–10 纯放空爽玩、Lv 11–20 温和丰富色彩与构图、Lv 21–30 大场面强连锁清理满足感；
   - 解耦 `src/core/` 纯逻辑层，无头求解脚本 `scripts/solve_levels.mjs` 必须验证 **30/30 关 100% 确定可解、0 不可恢复死局、30/60/120 Hz 一致、500 局/关蒙特卡洛 0 崩溃/0 死局**，产出 `qa_report/solver_report.json`；失败/重开 `< 300ms`。
5. **新手引导与常驻 `?` 图解规则书（铁律 #9 & #11）**：
   - 第 1 关明亮聚光脉冲环 + 流畅手势动画（不压黑发闷，非阻断，带一键 `SKIP`）；
   - 顶栏常驻 `?` 按钮，点开即暂停并显示 2–3 张极简纯矢量图解卡（操作 + 胜负 + 重看教程），关闭无缝续玩。
6. **跨平台存档与双包零告警**：
   - 保留 `shared/save-sdk` 接入（`gameId: '<slug>'`），暴露 `window.__GAME_DEBUG__`（含 `save`、`getAudioLog`、`getHapticsLog`、`getTelemetry`）；
   - 双目标构建 `npm run build`（`dist/`）与 `npm run build:crazygames`（`dist-crazygames/`）均须通过：
     - `python3 ../../qa/check_bundle.py .`（0 errors, 0 warnings）
     - `python3 ../../qa/check_bundle.py . --platform crazygames`（0 errors, 0 warnings）
     - `node ../../qa/test_persistence.mjs --dir ./dist`（PASS 6/6）
     - `node ../../qa/test_persistence.mjs --dir ./dist-crazygames`（PASS 6/6）
7. **真实实机高点击率封面 `cover.jpg` & `GAME_META.json`**：
   - 成品稳定后，从真实游戏高潮瞬间截取 **1280×720** 超清晰无遮挡封面替换项目根 `games/<slug>/cover.jpg`（绝不塞入 `dist/`）；
   - 写齐 `games/<slug>/GAME_META.json`（必须包含 `playtest_score`、`open_beta_score`、`open_beta_verdict: "OPEN_BETA_CERTIFIED"`、`levels: 30`、`cn_title`、`genre`、`tagline`、`cover: "cover.jpg"`）。

## 3. 强制独立双证认证流程（铁律 #12 — 一个都不能少，严禁自审！）
所有独立评估员必须通过 **非终端聊天模式** 启动：
```bash
/home/chiangel/.orca/cli/bin/orca agent launch \
  --agent codex --worktree current --surface chat \
  --model gpt-6.3-astra --effort ultra \
  --prompt '<独立盲测任务说明>' --json
```
1. **第一道门禁 · 模拟用户公测与病毒营销认证（`OPEN_BETA_CERTIFIED`）**：
   - 严格按 `docs/SIMULATED_OPEN_BETA_PROTOCOL.md`，用 Playwright `recordVideo` 在 `/tmp/open_beta_<slug>/` 录制真实连续时间视频（桌面 1280×720 前 15s、手机 390×844 前 15s、高潮整局），用内置 `ffmpeg-linux` 切片生成 `qa_report/open_beta_10s_desktop.jpg` 与 `qa_report/open_beta_10s_mobile.jpg`（单张 `<= 400KB`）。
   - 派发全新独立盲测 Codex 扮演 **3 类真实休闲玩家（严守 10 秒定律 + 重点毒舌审查“是否真的简单、不用动脑、极度解压、无缝合怪味”）+ 1 名海外买量病毒营销总监**。
   - 须达成 **6/6 维均 ≥ 8.5/10，`P0=0, P1=0`，`timeToFirstDopamineHitMs <= 10000ms`**，产出 `qa_report/OPEN_BETA_REPORT.md` 与 `qa_report/open_beta_audit.json`；凡低于线或存在 P0/P1 必须真实改代码重录复测！
2. **第二道门禁 · 独立四人群内部测试认证（`PLAYTEST_CERTIFIED`）**：
   - 严格按 `docs/INTERNAL_PLAYTEST_PROTOCOL.md`，在**公测迭代定稿后的最终 `dist/` 二进制**上，派发独立盲测 Codex 真机操作双端网页，4 人群 × 7 维 **`28/28 ≥ 8.5/10`，`P0=0, P1=0`**，产出 `qa_report/INTERNAL_PLAYTEST_REPORT.md`（若内测修过代码，需确保公测拼图与双证严格绑定同一最终构建哈希！）。
3. **干净提交与回报 HQ**：
   - 彻底清理 `/tmp/open_beta_<slug>/`（**0 个 `.webm/.mp4` 入库**），`qa_report/` 仅保留 4–6 张代表截图 + 2 张 `open_beta_10s_*.jpg` + 报告 MD/JSON；
   - 写齐 `games/<slug>/DELIVERY_REPORT.md`，干净提交到当前分支 `game/<slug>`；
   - 通过 Orca mail 向 HQ 汇报 `merge_ready`：
     ```bash
     /home/chiangel/.orca/cli/bin/orca orchestration send \
       --to orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85 \
       --type merge_ready \
       --subject '[<slug>] PLAYTEST_CERTIFIED + OPEN_BETA_CERTIFIED · Ready to Merge' \
       --body '<分支、HEAD、终包JS哈希、内测均分、公测均分、双端timeToFirstDopamineHitMs、包体、双构建/存档/求解器摘要及报告路径>' \
       --json
     ```
