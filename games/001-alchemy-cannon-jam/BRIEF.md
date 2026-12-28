# Greenlight 立项书：`001-alchemy-cannon-jam` — Alchemy Cannon Jam（魔药流沙炮台）

- **Candidate ID**: `C001`
- **Greenlight Status**: `APPROVED`（2026-12-28 创始人已批准立项并下发至独立工作区 `game/001-alchemy-cannon-jam`）
- **综合立项分**: **28 / 30**（目标平台空缺 `4` · 3秒易懂 `5` · 爽感上限 `5` · 防抄袭 `5` · H5程序化 `4` · 海外变现 `5`）
- **交互式图文评审版**: [pitch.html](pitch.html)
- **AI 概念视觉资产**: [key_art.jpg](assets/key_art.jpg) · [mockup_gameplay.jpg](assets/mockup_gameplay.jpg) · [asset_sheet.jpg](assets/asset_sheet.jpg)

---

## 1. 目标平台生态空缺论证（White-Space Opportunity）
基于实测核查的 [library/platform_landscape.json](../../../library/platform_landscape.json)：
- **Poki（主冲高阶站）**：`M002` 仅有极早期 187 票的 `Sand Block Fill`，而 `M003`（限槽同色炮剥层）为 **WHITE_SPACE（零同构竞品）**。
- **CrazyGames（核心主战场）**：`M003` 已有 `Pixel Blast` / `Pixel Pop` 等平面轨道炮，但 `M002`（华容道滑块灌沙腾位）为 **WHITE_SPACE**。
- **结构性错位机会**：两大海外主力 H5 站目前都**没有**把 `M002 空间推块灌沙` 与 `M003 炮台连射剥层` 融合成因果闭环的作品；同时避开了已经高度红海的纯落果合成（`M007`）、纯 8×8 摆块（`M008`）、纯拧螺丝（`M004`）以及 CrazyGames 已有直接近邻 `Pixel Jam Bus Puzzle` 的 `C002`。

## 2. 组合式创新与核心循环
- **机制 A（核心空间约束 + 解压）**：`M002` 华容道滑块 + 物理流沙 0%→100% 灌注
- **机制 B（爆发爽感 + 反向依赖）**：`M003` 炼金炮台高频连射 + 体素怪兽外甲逐层剥离
- **原创皮囊**：`S003 + S004` 暗岩炼金工坊 × 晶石体素怪兽（带几何炼金印记，色盲友好）
- **核心循环**：观察上方怪兽当前外露甲色 → 下方华容道挪腾并把对应色块贴合边界玻璃管 → 化作流沙灌满 100% 腾出下方空间 → 上方对应炼金炮连射轰碎外露同色体素 → 暴露新内层颜色改写下一手目标；若误灌无法命中的颜色塞满 4 格炮台槽则失败。

## 3. 工程与求解器验收红线（供批准后移交 Sub-Project Lead）
1. **纯解耦 `src/core/`**：所有滑块移动、管道匹配、炮台暂存槽、体素外露层依赖图全部纯 TS 实现，零 DOM 依赖。
2. **20 关 + 500x 无头求解器**：采用反向剥层校验 + 500 次模拟，保证 20/20 关 100% 有解，且 Lv1–3 95%+、Lv4–10 65–80%、Lv11–15 35–55%、Lv16–20 25–40% 的健康梯度。
3. **双端响应式**：竖屏（390×844）采用上下双区布局；横屏（1280×720）自动切换左右双区布局（左华容道 + 右体素怪兽），10 秒内直入第 1 关。
4. **纯程序化轻量化**：2.5D 等轴测程序化体素 + 定长粒子池流沙 + Web Audio 合成音效，包体目标 `< 2MB`，严格通过 `qa/check_bundle.py` 与 `qa/run_playtest.mjs` 双视口零报错验收。
