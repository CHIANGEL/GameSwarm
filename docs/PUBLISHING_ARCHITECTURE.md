# GameSwarm 仓库与 `linjianghao.com/games/` 隔离发布架构

## 1. 双仓库物理隔离设计（已定案）

| 仓库 | 可见性 | 职责 | 线上访问 |
| :--- | :--- | :--- | :--- |
| **`CHIANGEL/GameSwarm`** | **Private（私有）** | 大本营全部核心资产：SOP、爆款素材库与媒体库（`library/`）、平台空缺矩阵、概念图与立项评审包（`ideation/pitches/`）、模板、QA 脚本、全部游戏源码（`games/<slug>/`） | 仅内部维护，不对外暴露 |
| **`CHIANGEL/games`** | **Public（公开）** | **纯静态编译产物发布仓**：仅存放通过 QA 预检的编译产物 `dist/` 与手机友好的试玩门户 `index.html` | 开启 GitHub Pages 后自动挂载至 **`https://linjianghao.com/games/`** 与 **`https://linjianghao.com/games/<slug>/`** |
| **`CHIANGEL/chiangel.github.io`** | Public（原有学术主页） | 个人学术主页（`CNAME: linjianghao.com`） | **0 文件改动、0 分支污染、完全物理隔离** |

## 2. 发布操作流

1. 游戏子项目完成研发并通过 `qa/check_bundle.py` + `qa/run_playtest.mjs` + VLM 视觉审片，合并回 `GameSwarm` 的 `main` 分支。
2. 在 HQ 一键发布纯静态产物至公开仓：
   ```bash
   python3 scripts/publish_to_games_repo.py --slug <game-slug> --push
   ```
3. `CHIANGEL/games` 内的 GitHub Actions 自动部署至 `https://linjianghao.com/games/<game-slug>/`，创始人打开手机即可试玩并做 10% 爽感裁决。
