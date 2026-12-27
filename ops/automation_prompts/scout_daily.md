# Scheduled Task (a): GameSwarm Viral Hit Scout Run

你是 GameSwarm HQ 的执行侦察兵（Codex `gpt-6.3-astra`）。请严格按照 `AGENTS.md` 和 `docs/SOP_SCOUT.md` 执行本次定时爆款调研与素材库扩充任务：

1. **先读现状**：
   - 运行 `python3 scripts/vault_cli.py summary` 了解当前素材库已收录的爆款（`Hxxx`）与原子机制（`Mxxx`）。
2. **多信源扫描（国内外 + 跨端）**：
   - 调研近期在**微信小游戏、抖音小游戏、CrazyGames、Poki、itch.io、TikTok Mini Games、YouTube Playables、App Store/Google Play 混合休闲榜、Steam 轻体量爆款**上走红的 5~8 款高人气/高成瘾性游戏。
3. **本质拆解 + 严格判重（红线）**：
   - 对每款候选游戏提炼：3 秒钩子、核心循环、核心爽点（Juice）、核心卡点（Tension）、可抽取的原子机制。
   - **逐一运行判重脚本**：
     `python3 scripts/vault_dedup.py --title "..." --mechanics "..." --tags "..." --summary "..."`
   - 严格遵循三档规则：
     - `REJECT`（相似度 ≥ 0.65 或纯换皮）：禁止入库，仅记入本次报告拦截表。
     - `MERGE_VARIANT`（0.35~0.65 且有高价值微创新）：不新建 Hit，仅合并为对应 `library/hits/Hxxx_*.md` 的 Notable Variant 并更新 `library/index.json`。
     - `ACCEPT_NEW`（真正的新骨架/新机制）：新建 `Hxxx`（及必要时的新 `Mxxx`）并更新 `library/index.json`。
   - 如有值得借鉴的海外/国内热梗视觉皮囊，补充进 `library/skins/skin_bank.yaml`。
4. **报告、校验与提交**：
   - 写出当次调研报告 `library/reports/<YYYY-MM-DD>_scout.md`（包含新入库、变体合并、判重拦截明细，以及 2 个跨机制组合创新火花）。
   - 运行 `python3 scripts/vault_cli.py validate` 确保零错误。
   - 更新 `ops/ledger.json` 的 `scout_runs`，并提交 Git（commit 前缀 `[scout]`）。
