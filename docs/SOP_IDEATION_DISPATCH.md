# 任务 (b) SOP：组合式创新与游戏项目分发

本 SOP 规范 HQ（Gemini Neon）与执行下手 Codex 如何从 `library/` 素材库中提炼组合式创新方案，完成反抄袭审查，并正式分发给独立的子项目工作区与子项目负责人（Gemini Neon）。

---

## 1. 组合式创新公式

所有立项创意必须严格遵循：

> **`核心成瘾机制 A` + `跨界变数/爽感机制 B` + `高辨识度主题皮囊 Skin` = `可验证的新游戏原型`**

执行步骤：
1. 运行 `python3 scripts/vault_cli.py suggest-combos --count 5` 获取素材库自动生成的跨机制 × 跨皮囊碰撞清单。
2. 人工/AI 筛选并打分（满分 25 分，≥ 19 分方可进入 `ideation/backlog.json` 候选池）：
   - **3 秒易懂度（1~5）**：无文字教程能否一眼看懂怎么玩？
   - **解压爽感上限（1~5）**：是否具备“捏泡泡纸 / 强迫症清空 / 连锁轰炸”级的瞬间爽感？
   - **防抄袭安全距离（1~5）**：是否真正改变了策略空间，而非简单换皮？
   - **H5 程序化实现友好度（1~5）**：用 Canvas/PixiJS/Three.js + Web Audio 合成器能否在一个周末内做到美术统一、包体 < 5MB？
   - **CrazyGames / 海外适配度（1~5）**：无文化壁垒、横竖屏友好、前 20 关难度曲线可控。

---

## 2. 防抄袭与立项闸门（Dispatch Gate）

在正式分发项目前，HQ 必须完成以下 4 项闸门检查：
1. **非克隆声明**：明确写出本游戏与来源爆款 A、B 在“决策维度”和“视觉循环”上的至少 2 处结构性差异。
2. **关卡可解性设计**：在 Brief 中明确核心规则如何与渲染层解耦（`src/core/`），以及 500x 蒙特卡洛求解器如何验证每一关“有解且死局可控”。
3. **测试范围克制（MVP 优先）**：首轮原型聚焦 **核心玩法极度丝滑 + 10~20 关渐进难度曲线 + 满配程序化粒子/音效 Juice**，不盲目堆砌复杂外围系统（如登录、商城、大地图）。
4. **皮囊定位清晰**：注明面向市场（默认 `Global / CrazyGames` 优先；如需国内热梗皮肤，注明作为可切换 Theme 配置）。

---

## 3. 项目立项书与分发流程

1. 基于 `ideation/briefs/BRIEF_TEMPLATE.md` 撰写正式立项书：`ideation/briefs/<slug>.md`（命名规范：`001-kebab-case-name`，如 `001-voxel-cannon-jam`）。
2. 运行分发脚本一键脚手架化并创建独立工作区：
   ```bash
   # 先 dry-run 预览即将创建的目录、分支与 Orca 指令
   python3 scripts/dispatch_project.py \
     --slug 001-voxel-cannon-jam \
     --title "Voxel Cannon Jam" \
     --brief ideation/briefs/001-voxel-cannon-jam.md \
     --dry-run

   # 确认无误后正式执行：复制模板 → 注入 BRIEF.md → 提交脚手架 → 创建独立 Orca 工作区并移交子项目 Gemini Neon
   python3 scripts/dispatch_project.py \
     --slug 001-voxel-cannon-jam \
     --title "Voxel Cannon Jam" \
     --brief ideation/briefs/001-voxel-cannon-jam.md \
     --launch-orca
   ```
3. **工作区隔离策略（两种模式）**：
   - **推荐默认（Git Worktree 模式）**：`orca worktree create --name <slug> --branch game/<slug> --agent antigravity --prompt ...`。子项目负责人（Gemini Neon）获得完全独立的 Git worktree（零文件冲突），只在 `games/<slug>/` 内开发；达到可试玩里程碑后合并回 `main`，自动触发 GitHub Pages 部署。
   - **轻量备选（子目录 Folder Workspace 模式）**：若当前仓库尚未切换为 Orca Git 托管模式，脚本会自动回退为在 `main` 创建 `games/<slug>/` 后通过 `orca repo add --path .../games/<slug> --kind folder` 注册独立子工作区，再通过 `orca agent launch --agent antigravity` 启动子项目负责人。

---

## 4. HQ 回收与老板裁决闭环

子项目负责人完成后会向 HQ 发回 `merge_ready` / `status` 报告（包含：500x 求解器通过率、Playwright 零报错证明、多视口截图与 VLM 审片得分、静态预检报告）。
HQ 复核通过后：
1. 将该游戏合并进 `main` 并推送 GitHub，触发 `.github/workflows/deploy-pages.yml` 自动部署。
2. 更新 `ops/ledger.json` 记录在线试玩 URL。
3. 向创始人推送极简试玩卡片，等待 `KILL / ITERATE / SHIP` 裁决。
