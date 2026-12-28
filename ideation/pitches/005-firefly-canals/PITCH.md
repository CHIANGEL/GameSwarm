# Greenlight 立项书：`005-firefly-canals` — Firefly Canals（萤河灯船 · 欧美卡通版）

- **Candidate ID**: `C005`
- **Greenlight Status**: `APPROVED`（2026-12-28 创始人已批准立项，保留每 3 夜三选一木牌护符构筑，已下发至独立工作区 `game/005-firefly-canals`）
- **综合立项分**: **27 / 30**（目标平台空缺 `5/5` 满分！· 防抄袭 `5` · H5程序化 `5` · 3秒易懂 `4` · 爽感上限 `4` · 海外变现 `4`）
- **交互式图文评审版**: [pitch.html](pitch.html)
- **AI 欧美卡通概念资产**: [key_art.jpg](assets/key_art.jpg) · [mockup_gameplay.jpg](assets/mockup_gameplay.jpg) · [asset_sheet.jpg](assets/asset_sheet.jpg)

---

## 1. 目标平台生态空缺与海外卡通审美基准
1. **三平台 100% 机制空缺**：实测 [library/platform_landscape.json](../../../library/platform_landscape.json) 显示，`M010`（Balatro 式按序加乘过线）在 **CrazyGames、Poki、YouTube Playables** 三大站均为 **`WHITE_SPACE`**；而 `M011`（一笔画）已有 8.75 万票 / 990 万次启动验证。
2. **海外审美差异化对标（Poki / CrazyGames 官方与头部规范）**：
   - **规避 Poki 底色撞色**：Poki 界面主色调为浅薄荷绿 `#83FFE7`，本作主画布采用高对比**皇家暮色蓝运河 `#1D317A` + 暖金灯火 `#FFD166` + 珊瑚红 `#FF5964` + 浆果紫 `#A855F7`**，在 Poki 浅色页与 CrazyGames 深色页都能瞬间跳脱。
   - **单焦点强表情卡通吉祥物**：引入黄帽红围巾的**呆萌水獭船长**，配备 4 种喜剧微表情（准备/冲刺/懵逼/欢呼），对标 *Cut the Rope* / *Happy Glass* / *Save Dogogo* 的欧美合家欢点击率密码。
   - **粗描边双色赛璐璐 + 零文字封面**：统一 `#141B38` 圆润粗轮廓与超大胶囊数字牌（`+3` / `×2`），彻底杜绝国内常见的高密度浮窗、渐变金边与杂乱红点。

## 2. 核心循环与工程验收红线
- **核心循环**：单指拖动水獭灯船一笔画完所有运河水道（支持往回拖无缝撤回一段）→ 过桥按序触发 `+N` / `×N` 结算并点亮两岸小屋 → 亮度达标全村放烟花 → 每 3 夜三选一纯图标木牌护符放大数值爽感。
- **精确图论求解器验收**：`src/core/` 纯 TS 编写精确欧拉路径 DFS 枚举器，强制检验 20/20 关均满足：① 存在多条可走通路径；② 最优排序分 ≥ 目标分 × 1.15；③ 非最优顺序会差一点分（制造“原来先加后乘就能过！”的顿悟爽感）。
- **轻量包体**：纯 2D 矢量程序化 Canvas + Web Audio 马林巴/风铃合成音效，目标包体 `< 1.2MB`，完整暴露 `window.__GAME_DEBUG__` 并通过双视口 Playwright QA 与 VLM 视觉审片。
