# GameSwarm 仓库与 `linjianghao.com/games/` 隔离发布架构

## 1. 双仓库物理隔离设计（已定案）

| 仓库 | 可见性 | 职责 | 线上访问 |
| :--- | :--- | :--- | :--- |
| **`CHIANGEL/GameSwarm`** | **Private（私有）** | 大本营全部核心资产：SOP、爆款素材库与媒体库（`library/`）、平台空缺矩阵、概念图与立项评审包（`ideation/pitches/`）、模板、QA 脚本、全部游戏源码（`games/<slug>/`） | 仅内部维护，不对外暴露 |
| **`CHIANGEL/games`** | **Public（公开）** | 通过 QA 预检的 `dist/` 内容、大厅 `index.html`、各游戏的封面和公开元数据 `GAME_META.json` | 开启 GitHub Pages 后自动挂载至 **`https://linjianghao.com/games/`** 与 **`https://linjianghao.com/games/<slug>/`** |
| **`CHIANGEL/chiangel.github.io`** | Public（原有学术主页） | 个人学术主页（`CNAME: linjianghao.com`） | **0 文件改动、0 分支污染、完全物理隔离** |

## 2. 发布操作流

1. 游戏子项目完成研发并通过 `qa/check_bundle.py` + `qa/run_playtest.mjs` + VLM 视觉审片，合并回 `GameSwarm` 的 `main` 分支。
2. 在 HQ 一键发布纯静态产物至公开仓：
   ```bash
   python3 scripts/publish_to_games_repo.py --slug <game-slug> --push
   ```
3. `CHIANGEL/games` 内的 GitHub Actions 自动部署至 `https://linjianghao.com/games/<game-slug>/`，创始人打开手机即可试玩并做 10% 爽感裁决。

## 3. 只更新大厅

HQ 在已同步的主分支执行以下命令即可刷新所有已发布游戏，无需重新构建。只识别发布目录中已有 `<slug>/index.html` 的游戏，保留原有游戏入口和运行资源。

```bash
python3 scripts/publish_to_games_repo.py --refresh-portal --push
```

普通 `--slug` 发布也会自动刷新大厅。封面与 `GAME_META.json` 直接复制到发布目录的 `<slug>/`，不写入源码中的 `dist/` 或 `dist-crazygames/`。元数据文件会公开，请勿写入私密信息。

- 查找顺序为游戏根目录的 `cover`、`concept_art/key_art`、`concept_art/mockup_gameplay`、`qa_report/` 下按文件名排序的第一张横图。支持 JPG、JPEG、PNG、WebP。优先交付 16:9 横图，其他比例完整居中显示。无可用图时大厅显示渐变图标。
- 新派发项目从立项包复制主视觉为 `cover.jpg`。PNG 或 WebP 由共享 Chromium 离线转码。项目组可在 `GAME_META.json` 中更新 `title`、`cn_title`、`tagline`、`genre` 和 `level_count`。评分取自 `playtest_score` 或 `internal_playtest_score`。已有项目缺失的文案和关卡数由 `scripts/portal_catalog.json` 补齐，团队提交的新值优先。

仅做本地预览时，指定包含至少三份游戏入口的临时目录。下例复制已发布的游戏到临时目录，刷新时不会连接 Git 或推送。

```bash
source scripts/env.sh && export npm_config_cache="/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/npm-cache-hq"
tmp=$(mktemp -d)
mkdir "$tmp/site"
cp -R "$GAMESWARM_TOOLCHAIN"/games-publish-repo/[0-9]* "$tmp/site/"
python3 -B -m unittest scripts.test_portal scripts.test_dispatch_project
python3 scripts/publish_to_games_repo.py --refresh-portal --stage-dir "$tmp/site"
node qa/test_portal.mjs --site-dir "$tmp/site" --out "$tmp/screenshots"
```

无系统中文字体的无头主机可将 `QA_FONTS_DIR` 设为本地中文字体目录。截图保存在 `--out`，不入 Git。
