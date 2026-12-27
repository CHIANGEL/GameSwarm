# GameSwarm 仓库与 `chiangel.github.io` 隔离发布架构

## 1. 开发与运维独立仓库（`CHIANGEL/GameSwarm`）
- 本地主工作区 `/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm` 关联独立远程仓库：
  `git@github.com:CHIANGEL/GameSwarm.git`
- 存放大本营全部资产：宪章与 SOP、爆款素材库（`library/`）、创意池（`ideation/`）、通用工程模板（`templates/`）、QA 自动化工具（`qa/`）、所有游戏子项目源码（`games/<slug>/`）与运维台账（`ops/`）。

## 2. 面向 `chiangel.github.io`（自定义域名 `linjianghao.com`）的零污染发布方案

经检查，`CHIANGEL/chiangel.github.io` 的 `CNAME` 已绑定为 **`linjianghao.com`**，当前由其 `main` 分支部署你的个人学术主页。

> **GitHub Pages 关键机制说明**：单个 User Site 仓库（`chiangel.github.io`）同时只能从**一个分支**构建发布（当前为 `main`）；因此仅在 `chiangel.github.io` 下新建一个独立分支（例如 `games`），GitHub Pages **不会**自动将该分支映射成可访问链接。

为了做到**绝对最小污染甚至零污染你的学术主页**，提供以下两种落地路径（等你确认后在首款游戏构建完成时启用）：

### 方案 A（强烈推荐 · 0 文件改动、0 分支污染 `chiangel.github.io`）
- **原理**：GitHub Pages 天然支持把同账号下任意公开项目仓库自动挂载为自定义域名的子路径。
- **做法**：
  - 若 `CHIANGEL/GameSwarm` 为公开仓库：直接启用其 GitHub Pages（由内置的 `.github/workflows/deploy-pages.yml` 构建），自动上线至 **`https://linjianghao.com/GameSwarm/`** 与 **`https://linjianghao.com/GameSwarm/<slug>/`**。
  - 若希望 `CHIANGEL/GameSwarm` 保持 **私有（Private）** 以隐藏源码与调研库：额外建一个极简公开仓库 `CHIANGEL/games`（只放编译后的静态产物 `dist/`），启用 GitHub Pages 后自动上线至 **`https://linjianghao.com/games/<slug>/`**。
- **优势**：`CHIANGEL/chiangel.github.io` 仓库做到 **0 提交、0 分支、0 文件污染**，学术主页与游戏实验田物理彻底隔离。

### 方案 B（如果你希望发布分支仍托管在 `chiangel.github.io` 仓库内）
- **做法**：在 `CHIANGEL/chiangel.github.io` 开设隔离发布分支（例如 `games-staging`），所有游戏构建产物仅写入该分支下的单一隔离目录 `games/`（类似现有的 `curio/` 目录，绝不修改 `index.html`、`publications.html`、`sitemap.xml` 等任何学术主页文件）；由你审阅确认后再快进合入 `main` 对外生效至 `https://linjianghao.com/games/<slug>/`。
