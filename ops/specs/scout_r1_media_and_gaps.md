# Task (a) Upgrade: 目标平台空缺矩阵（White-Space Audit）+ 爆款媒体库补全 + 图文 HTML 报告生成

你是 GameSwarm HQ 的执行侦察兵（Codex `gpt-6.3-astra`，思考强度 `ultra`，普通速度模式，非终端聊天模式）。
老板刚提出了两项极其关键的新要求：
1. **调研结果必须图文并茂**：后台结构化存好来源、真实图片、文字、试玩链接和演示视频链接；前台自动渲染成老板可直接浏览、看图、看演示视频、点原站试玩的 HTML 报告。
2. **组合创新前必须先看“目标发布平台的空缺机会”**：不能盲目追红海热点，要系统核查 **CrazyGames、Poki、itch.io、YouTube Playables、TikTok Mini Games** 这 5 个目标发布平台上，我们现有 11 个原子机制（`M001`–`M011`）哪些已经**红海饱和（`SATURATED`）**、哪些**刚冒头（`EMERGING`）**、哪些是**明显空缺（`WHITE_SPACE`）**！

## 必须完成的 4 项交付物

### 1. 目标平台生态空缺矩阵：`library/platform_landscape.json`
请实际联网调研 **CrazyGames、Poki、itch.io、YouTube Playables、TikTok Mini Games**，对 `M001`–`M011` 全部 11 个原子机制逐一评估并写入 `library/platform_landscape.json`（严格按以下 schema，方便 `scripts/build_scout_html.py` 直接渲染）：
```json
{
  "schema_version": "1.0",
  "updated_at": "2026-12-27",
  "target_platforms": ["crazygames", "poki", "itch", "youtube_playables", "tiktok_mini_games"],
  "mechanic_matrix": {
    "M001": {
      "crazygames": { "saturation": "EMERGING", "top_existing_examples": ["..."], "evidence_note": "..." },
      "poki": { "saturation": "WHITE_SPACE", "top_existing_examples": [], "evidence_note": "..." },
      "itch": { ... },
      "youtube_playables": { ... },
      "tiktok_mini_games": { ... }
    }
  },
  "top_whitespace_opportunities": [
    {
      "rank": 1,
      "title": "<结构性空缺机会名称>",
      "mechanics": ["M00x", "M00y"],
      "target_platforms": ["crazygames", "poki"],
      "thesis": "<为什么移动端/小游戏/Steam已验证超强成瘾，但目标 H5 站明显供给不足或品质薄弱>",
      "avoid_trap": "<需要避开的红海同类陷阱>"
    }
  ]
}
```
- 至少产出 **3~4 个**高含金量、有真实检索依据的 `top_whitespace_opportunities`。

### 2. 结构化媒体库补全：`library/media/H001`..`H011` + `library/index.json`
为 `library/index.json` 中的全部 11 款爆款（`H001`–`H011`）补全结构化 `media` 字段：
```json
"media": {
  "cover_image": "library/media/H001/cover.jpg",
  "screenshots": ["library/media/H001/screen_1.jpg", "library/media/H001/screen_2.jpg"],
  "playable_url": "https://...",
  "demo_video_url": "https://www.youtube.com/watch?v=...",
  "sources": [{ "label": "App Store / Poki / Steam", "url": "https://..." }]
}
```
- 请从官方商店页面/网页游戏站（App Store、Google Play、Steam、Poki、CrazyGames、itch.io、游戏媒体报道等公开可访问 URL）实际下载真实封面图与 1~2 张实机截图保存到 `library/media/Hxxx/`（检查文件有效且非空、非 HTML 报错页；单图尽量控制在 300KB 以内以保持 Git 仓库轻量）。
- 若某款纯微信/抖音小游戏无法直接抓取截图，尽量从其官方报道/App Store 国际版或同源原型抓取实机图，并在 `sources` 诚实标注。
- 为每款尽量附上可点击的 `playable_url`（H5 站直接试玩页或商店页）与 `demo_video_url`（实机演示视频链接，YouTube 优先便于 HTML 内嵌播放）。

### 3. 基于平台空缺重排 `ideation/backlog.json`
- 为 `ideation/backlog.json` 中所有候选（C001–C005，以及如因空缺分析发现更强组合可新增 C006）补充第 6 项核心评分 **`platform_whitespace`（1–5 分）** 并重算 `total`（满分 30 分），在 `anti_clone_notes` 中明确写清目标平台空缺依据。
- 明确标出你结合“平台空缺 + 爽感 + H5 实现度”最推荐进入**首个完备立项评审（Greenlight Pitch + AI 生图）**的 **Top 1 候选**。
- **严禁启动任何 `games/` 开发子项目**（必须先过老板立项审批）。

### 4. 生成图文 HTML 报告、校验并提交
- 运行 `python3 scripts/build_scout_html.py --out library/reports/2026-12-27_scout_round1.html`
- 用 Playwright (`source scripts/env.sh`) 或 Python 校验生成的 HTML 中所有本地图片路径存在且可正常加载（无 404/破图）。
- 运行 `python3 scripts/vault_cli.py validate` 确认零报错。
- 提交 Git：`git commit -m "[scout] add target platform white-space matrix, structured media vault, and interactive HTML scout report"`（**不要**推 `CHIANGEL/games`，只提交 `GameSwarm` 本地 `main` 或推 `origin`）。
- 完成后立刻通过以下命令通知 HQ：
  ```bash
  /home/chiangel/.orca/cli/bin/orca orchestration send \
    --to orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85 \
    --type status \
    --subject '[scout-media-gaps] Platform White-Space Matrix & Visual HTML Report Ready' \
    --body '<汇总：媒体图补全数、最大平台空缺发现、重排后 Top 1 推荐进入立项评审的候选 slug 与原因、HTML 报告路径>' \
    --json
  ```

Placement: this machine (local), the user requested it.
