# GameSwarm — AI 休闲游戏研发大本营

> **核心理念**：AI 承担 90% 的调研、组合创新、研发、自测与发布脏活；人类只花每天 5 分钟在手机上点开测试链接，做最后 10% 的“爽感与上头度裁决”。

---

## 组织架构（HQ ↔ 子项目双层协同）

```text
[主管区域 HQ: /NAS2020/Workspaces/DMGroup/chiangel/GameSwarm]
  ├── 主管 / 统筹规划：Gemini Neon (antigravity)
  └── 执行下手：Codex (gpt-6.3-astra / Ultra)
        ├── 任务 (a) 定时调研：国内外爆款扫描 → 拆解爽点/爆点/原子机制 → 严格判重入库
        └── 任务 (b) 组合创新与分发：Mech A + Mech B + 新皮囊 → 生成立项书 → 开设子目录与独立工作区
                    │
                    ▼  (dispatch_project.py / Orca Workspace)
[子游戏项目工作区: games/<slug>/]
  ├── 子项目负责人：Gemini Neon (antigravity)
  └── 研发执行小队：Codex (gpt-6.3-astra) workers
        └── 架构实现 → 500x 无头求解器防死局 → Playwright + SwiftShader 自动化试玩 → VLM 审片 → 推送上线
```

---

## 目录导航

| 路径 | 作用 |
| :--- | :--- |
| [AGENTS.md](AGENTS.md) | 大本营总宪章：角色分工、铁律、Orca 调度规范 |
| [docs/STRATEGY.md](docs/STRATEGY.md) | 总体战略（海外零审批 H5 漏斗、组合式创新公式、人机 90/10 分工） |
| [docs/SOP_SCOUT.md](docs/SOP_SCOUT.md) | 任务 (a) 标准流程：定时调研、拆解模板、判重红线 |
| [docs/SOP_IDEATION_DISPATCH.md](docs/SOP_IDEATION_DISPATCH.md) | 任务 (b) 标准流程：组合式创新、防抄袭审查、立项与工作区分发 |
| [docs/SOP_SUBPROJECT_LEAD.md](docs/SOP_SUBPROJECT_LEAD.md) | 子项目负责人（Gemini Neon）工作手册与 Codex 下发模板 |
| [docs/CRAZYGAMES_QA_CHECKLIST.md](docs/CRAZYGAMES_QA_CHECKLIST.md) | 海外 H5 平台（CrazyGames / Poki / itch.io）防拒审铁律 |
| [library/](library/) | 爆款游戏与原子机制素材库（含 `index.json`、`hits/`、`mechanics/`、`skins/`、`reports/`） |
| [ideation/](ideation/) | 组合创意池（`backlog.json`）与已批准的游戏立项书（`briefs/`） |
| [templates/h5-game-starter/](templates/h5-game-starter/) | 标准化 H5 游戏底座（TS + Vite `base: './'` + WebAudio 合成器 + 解耦规则层 + `window.__GAME_DEBUG__`） |
| [qa/](qa/) | 三层自动化评测工具（静态预检 + Playwright SwiftShader 试玩截图 + VLM 审片指引） |
| [scripts/](scripts/) | HQ 运维与自动化脚本（判重、素材库查询、项目分发、试玩门户页生成） |
| [games/](games/) | 已分发的游戏子项目目录（每个子目录对应一款独立游戏） |
| [ops/](ops/) | 定时任务 Prompt、运行台账（`ledger.json`） |

---

## 常用指令速查

```bash
# 1. 查看素材库状态与可用原子机制
python3 scripts/vault_cli.py summary

# 2. 对新发现的爆款进行判重检查（防止重复入库）
python3 scripts/vault_dedup.py --title "Example Jam" --mechanics M001,M002 --tags "color-sort,parking" --summary "滑块排堵消除"

# 3. 从素材库生成组合式创新候选提示
python3 scripts/vault_cli.py suggest-combos --count 5

# 4. 分发一个新游戏子项目（生成目录 + 模板 + Brief + 可选创建 Orca 工作区）
python3 scripts/dispatch_project.py --slug 001-sky-cannon-jam --title "Sky Cannon Jam" --brief ideation/briefs/001-sky-cannon-jam.md

# 5. 对已构建的游戏产物做上架前静态预检
python3 qa/check_bundle.py games/<slug>
```
