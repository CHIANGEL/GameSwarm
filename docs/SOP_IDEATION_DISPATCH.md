# 任务 (b) SOP：机会导向的组合式创新、完备立项评审（Greenlight）与项目分发

本 SOP 规范 HQ（Gemini Neon）与执行下手 Codex 如何基于**目标平台空缺机会**完成组合式创新，产出**图文与概念素材完备的立项评审包（Greenlight Pitch Deck）**，并在获得人类老板正式批准后分发给独立子项目工作区。

> **核心铁律：无空缺不立项、无概念图与拆账不立项、未经老板 Greenlight 批准绝不下发开发！**

---

## 1. 机会优先的组合公式（White-Space First）

禁止盲目在红海品类卷同质化！组合构思前必须先读 `library/platform_landscape.json`：

$$\text{高胜率立项} = \underbrace{\text{目标平台空缺机会}}_{\text{CrazyGames / Poki 空白或弱供给}} \times \left(\text{原子机制 A} + \text{跨界机制 B} + \text{高辨识度原创皮囊}\right)$$

筛选与评分（满分 30 分，新增**平台空缺机会分**，≥ 23 分进入候选）：
1. **目标平台空缺度（1~5，一票权重）**：CrazyGames / Poki / YouTube Playables 上是否缺少此类高质量玩法？若目标站已被同类霸榜且无显著结构颠覆，直接淘汰。
2. **3 秒易懂度（1~5）**：零文字教程，打开 3 秒内看懂怎么玩。
3. **解压爽感上限（1~5）**：是否具备“捏泡泡纸 / 连锁清屏 / 数值暴涨 / 物理爆裂”级爽感。
4. **防抄袭安全距离（1~5）**：是否真正改变了策略决策空间，而非换皮。
5. **H5 程序化实现友好度（1~5）**：纯 Canvas 2D / PixiJS / Three.js + Web Audio 合成器能否保证 < 5MB 且高质感统一。
6. **海外变现与留存适配度（1~5）**：单局时长、卡点节奏与激励视频植入是否自然。

---

## 2. 完备立项评审包标准（Greenlight Pitch Package）

向老板申请立项前，必须在 `ideation/pitches/<slug>/` 内完整产出以下 6 大件（参考成熟休闲游戏工作室前置评审流）：

```text
ideation/pitches/<slug>/
├── pitch.json            # 结构化立项元数据（含 greenlight_status: "PENDING_REVIEW" | "APPROVED" | "REVISE" | "KILLED"）
├── PITCH.md              # 完备游戏设计 & 商业拆账文档（GDD + Economics）
├── pitch.html            # 面向老板审阅的图文并茂交互式立项书（嵌入概念图、实机模拟图、拆账表与可交互机制示意）
└── assets/               # AI 生图产出的视觉概念资产包
    ├── key_art.png       # 16:9 平台封面主视觉（测试 CrazyGames/Poki 缩略图点击欲望）
    ├── mockup_gameplay.png # 核心对局实机画面概念图（含棋盘、HUD、核心爽感爆点瞬间）
    └── asset_sheet.png   # 核心元素/方块/角色/道具与色板规范表（确保程序化美术风格统一）
```

### `PITCH.md` / `pitch.html` 必须说清的 6 个核心板块：
1. **市场空缺论证（Why Now & Where）**：引用 `library/platform_landscape.json` 具体证据，指出哪些平台已验证成瘾、目标 H5 站为何空缺、我们打什么时间差/品类差。
2. **机制组合与结构拆解（How It Combines）**：明确 `Mech A` 如何作为输入/约束驱动 `Mech B` 的爽感输出；给出状态流转图与至少 2 处防抄袭结构差异。
3. **前 30 秒体验分镜（0s → 3s → 10s → 30s）**：逐秒说明首屏视觉引导、第一手正反馈、第一次卡点张力与关卡递进。
4. **关卡节奏与商业/成本拆账（Progression, Monetization & ROI Split）**：
   - **关卡梯度表**：Lv 1–3（无障碍爽感）→ Lv 4–10（引入新变数）→ Lv 11–20（高张力卡点与重玩诱因）。
   - **平台收益拆账**：CrazyGames Basic Launch（自然量留存门槛）→ Full Launch（激励视频点位：悔步/加槽/提示/翻倍；插屏节奏：每 2–3 关自然间隙，绝不强弹劝退）及 Playhop / itch.io 辅渠道预期。
   - **研发投入拆账**：拆解为 Core 逻辑 & 500x 求解器、视觉/Juice/合成音效、QA 自动化三块工期/Token 预算与最大技术风险及兜底方案。
5. **视觉概念图与素材定调（Visual Direction）**：内嵌生图产出的封面主视觉、实机画面概念图与核心道具素材表，明确色板与程序化 Canvas/Three.js 还原策略。
6. **老板裁决闸门（Greenlight Decision）**：明确列出待老板确认的 3 个关键问题，等待 `APPROVED` / `REVISE` / `KILL`。

---

## 3. 批准后的项目分发流程

只有在老板明确批准并将 `ideation/pitches/<slug>/pitch.json` 的 `greenlight_status` 更新为 `"APPROVED"` 后，HQ 才可执行分发：

```bash
python3 scripts/dispatch_project.py \
  --slug <slug> \
  --title "<Title>" \
  --pitch-dir ideation/pitches/<slug> \
  --launch-orca
```

脚本会自动校验：
- `ideation/pitches/<slug>/pitch.json` 存在且 `greenlight_status == "APPROVED"`
- `pitch.html` 与 `assets/` 概念图齐全
- 从 `templates/h5-game-starter/` 创建 `games/<slug>/`，将 `PITCH.md` 与 `assets/` 参考图一并注入子项目，创建独立 Git worktree 分支 `game/<slug>` 并以 `--surface chat` 启动 Gemini Neon 子项目负责人。

---

## 4. 回收与公开仓发布

子项目完成研发并通过三层自动化评测后，合并入 `GameSwarm` 的 `main` 分支，再由 HQ 执行：
```bash
python3 scripts/publish_to_games_repo.py --slug <slug> --push
```
将纯静态 `dist/` 自动发布到公开仓 `CHIANGEL/games`（上线至 `https://linjianghao.com/games/<slug>/`），零污染学术主页 `chiangel.github.io`。
