# Task (a) Round 1: 全网爆款游戏深度调研、本质拆解与素材库扩充

你是 GameSwarm HQ 派发的执行侦察兵（Codex `gpt-6.3-astra`，思考强度 `ultra`，普通速度模式，非终端聊天模式）。
请先阅读 `AGENTS.md`、`docs/SOP_SCOUT.md`、`library/SCHEMA.md` 以及 `ops/automation_prompts/scout_weekly.md`，并严格执行首轮爆款调研与素材库扩充任务：

## 目标与要求
1. 运行 `python3 scripts/vault_cli.py summary` 查看现有种子爆款（`H001`–`H003`）与原子机制（`M001`–`M003`）。
2. 使用网络调研能力扫描国内外近期（2025–2026）与常青爆款游戏，必须覆盖：
   - **国内小游戏**：微信小游戏畅玩榜/人气榜、抖音小游戏热玩榜/买量爆款（螺丝消除、整理收纳、割草塔防、合成大西瓜变体、方块/连线/卡牌等新变种）。
   - **海外 H5 与独立站**：CrazyGames、Poki、itch.io、TikTok Mini Games、YouTube Playables 热门休闲/益智爆款。
   - **跨端降维源**：App Store / Google Play 混合休闲榜、Steam 适合 H5 化的病毒式微体量独立爆款。
   - 至少筛选分析 **10 款以上候选爆款**，确保最终产出至少 **6~8 个真正不同机制骨架的新爆款（`ACCEPT_NEW`）**，同时如实记录被拦截的重复/换皮项（`REJECT`）与微创新变体（`MERGE_VARIANT`）。
3. **严格判重（不可跳过）**：
   - 每款拟入库候选必须先运行：
     `python3 scripts/vault_dedup.py --title "..." --mechanics "..." --tags "..." --summary "..."`
   - 严禁把同骨架换皮游戏重复建成新 `Hxxx`；只在确认新骨架/新原子机制时新建 `library/hits/Hxxx_<slug>.md`、`library/mechanics/Mxxx_<slug>.yaml` 并更新 `library/index.json`。
   - 同步把调研中发现的高吸量、易程序化实现的视觉皮囊（出海优先 + 可选国内热梗）补充进 `library/skins/skin_bank.yaml`。
4. **组合式创新火花（仅入候选池，严禁启动开发）**：
   - 写出本轮完整调研报告 `library/reports/2026-12-27_scout_round1.md`（含信源清单、新入库/变体合并/判重拦截明细、以及 3~5 个按 `机制 A + 机制 B + 新皮囊` 公式设计的组合式创新提案）。
   - 将最强的 3 个新组合候选追加到 `ideation/backlog.json`（状态为 `candidate`）。
   - **严禁**调用 `dispatch_project.py` 或创建任何 `games/<slug>/` 子项目（老板指示：先等本轮调研完成再定开发项目）。
5. **验收与提交**：
   - 运行 `python3 scripts/vault_cli.py validate` 确认 `VALIDATION OK`。
   - 更新 `ops/ledger.json` 的 `scout_runs` 数组。
   - 使用 `git add` + `git commit -m "[scout] round 1 viral game research, deduped vault expansion, and combo seeds"` 提交你的改动（不要执行 `git push`）。
   - 向 HQ 汇报：覆盖信源、新增 `Hxxx`/`Mxxx`/`Sxxx` 列表、拦截重复项列表、`vault_cli.py validate` 结果，以及 Top 3 组合式创新推荐。
   - **回执通知 HQ（必须执行）**：任务全部完成并提交 Git 后，运行以下命令通知 HQ Gemini Neon：
     ```bash
     /home/chiangel/.orca/cli/bin/orca orchestration send \
       --to orca_session_id:8b96f149-f050-4444-bd4f-050e53495b85 \
       --type status \
       --subject '[scout-r1] Viral Game Scout Complete' \
       --body '<简要汇总：新增Hxxx/Mxxx/Sxxx数量、拦截重复数、vault校验结果、调研报告路径与Top3组合建议>' \
       --json
     ```

Placement: this machine (local), the user requested it.
