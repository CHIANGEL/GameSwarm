# Greenlight Pitch & Sub-Project Brief: `012-dead-track-reload` — Dead-Track Reload (三道突围：卡通越野弹雨)

- **Candidate ID**: `C012`（走廊跑酷射击专项头号推荐 · `28/30`）
- **Greenlight Status**: `APPROVED`（2026-12-28 老板明确批准立项）
- **Combinatorial Formula**: **`M021`（三道强制前行 × 有限弹药绕行 × 偏道补给，三站全空白） × `M020`（四阶武器实时升阶） × `M015`（晶柱跨三道弹射回弹） + 阳光卡通越野废土皮囊**
- **Target Portals**: **Poki / CrazyGames / YouTube Playables（三站全 `M021 WHITE_SPACE`！）**
- **Concept Visual North Stars**（研发与 VLM 审片必须严格对标）：
  - 主视觉：`ideation/pitches/012-dead-track-reload/assets/key_art.jpg`
  - 实机 UI 模拟图：`ideation/pitches/012-dead-track-reload/assets/mockup_gameplay.jpg`
  - 核心素材规格表：`ideation/pitches/012-dead-track-reload/assets/asset_sheet.jpg`
  - 可交互立项评审页：`ideation/pitches/012-dead-track-reload/pitch.html`

---

## 1. 核心玩法与不可违背的机械规格（`src/core/` 纯逻辑解耦）

1. **三道强制向前推进（Temple Run 纵深视野）**：
   - 玩家驾驶钴蓝卡通越野车沿左/中/右 3 条清晰车道自动向前高速推进（全程 `deltaTime` 固定步长推进，支持桌面 `A/D`/`←/→` 换道 + `Space`/`点击` 开火，手机单手 `左右短滑` 换道 + `单击屏幕`/`拇指发射钮` 开火，绝不误触冲突！）。
2. **车尾物理可见的有限弹药（100% WYSIWYG！）**：
   - 越野车尾架上**直接物理插着可见的发光金弹**（例如上限 8–12 发，开局 6 发），同时底部同步对应极简金弹槽，让玩家一眼知道手里还剩几发弹药！
   - **真正有代价的选择**：遇到普通方块僵尸群，可以选择**左右滑绕开省弹（0 耗弹）**；但遇到满载奖励的危险偏道（绿烟弹药箱 `+4`、蓝色武器进化门）或三道重兵封锁时，必须精准交弹轰开血路！
3. **四阶武器形态实时进化（`M020`）**：
   - 击碎绿烟武器箱或穿过蓝门，车顶武器肉眼可见地实时 3D 变形升级：
     - **Tier 1 · Pistol（单发精准弹）**：1 发击杀普通僵尸 / 引爆油桶 / 触发晶柱；
     - **Tier 2 · Twin Shotgun（双管散射）**：1 发带扇形穿透，击破重甲僵尸或双排目标；
     - **Tier 3 · Ricochet Saw（锯刃弹射炮）**：命中僵尸自动向邻道额外弹射 1 次；
     - **Tier 4 · Orbital Laser（高能贯穿激光）**：1 发贯穿整条车道所有目标，对关底体素大王造成爆发伤害！
4. **晶柱跨三道弹射回弹（`M015` 招牌高光爽点！）**：
   - 赛道两侧/车道间出现发光**黄金晶柱（Crystal Ricochet Pillar）**：用 **1 发子弹**点射晶柱，电光瞬间以 Z 字折射横扫全部 3 条车道清空挡路僵尸，并**立刻回弹 `+2` 发**（1 换 2 倒赚弹药 + 清屏连击暴爽！）。
   - 另有**红油桶（Explosive Fuel Barrel）**：1 发引爆清空同排及邻道大片僵尸，与绿烟补给箱外形颜色泾渭分明。
5. **关底重甲僵尸大王 & 20 关 + 无尽冲分**：
   - 每关末尾设有卡通重甲僵尸大王与终点拱门，抵达前将剩余弹药与进化武器全力倾泻轰碎大王冲线（1–3 星评级）；内置 **20 个手工/算法编排的确定性关卡 + Endless Reload 无尽模式**。
6. **精确无头求解器（`scripts/solve_levels.mjs`）**：
   - `src/core/` 零 Three.js/DOM 依赖；编写精确动态规划/前向状态搜索校验器证明：**20/20 关 100% 存在无碰撞通关路径**（同时存在“保守绕行过关线”与“冒险抢箱进化 3 星线”），500x 蒙特卡洛 10,000 局验证 0 不可解死局、四档难度曲线平滑！

---

## 2. 技术栈、全局铁律 #9 与强制内部认证门禁

1. **视觉与性能**：Tree-shaken Three.js (`InstancedMesh`) 纯程序化卡通 3D 几何（零外链图片/CDN，`base: './'`，`dist/` 目标 `< 1.2 MB` 上限 `2 MB`），阳光暖赤陶峡谷彻底避开 Poki 薄荷绿 `#83FFE7`；Web Audio 合成 4 阶不同枪声 + 晶柱清脆折射和弦 + 油桶爆震 + 引擎胎鸣；内置 `src/audio/haptics.ts` 分级震动引擎，切后台/失焦 100% 静音零震动。
2. **强制全局铁律 #9（Onboarding & Visual Rules Gate）**：
   - **Lv 1 分步交互式新手引导**：手把手带陌生新客完成 `1/3 滑道绕障省弹` → `2/3 点射红油桶/晶柱折射回弹` → `3/3 切偏道吃武器箱进化双管散弹`（每步 ≤ 10 词、不锁死老手、支持 `SKIP`）；
   - **HUD 顶栏常驻 `?` 按钮 → 4 卡纯矢量图解规则书弹窗**（打开即精准冻结赛道推进与计时，清晰图解换道省弹、晶柱弹射回弹、4 阶武器进化与油桶/补给箱，支持 `REPLAY TUTORIAL` 与一键关闭无缝续跑）。
3. **调试桥与强制四人群真机认证（`docs/INTERNAL_PLAYTEST_PROTOCOL.md`）**：
   - 暴露完整 `window.__GAME_DEBUG__`（`getState`、`loadLevel`、`setLane`、`fire`、`getAudioLog`、`getHapticsLog`、`getTelemetry`、`openRulesModal`、`closeRulesModal`）。
   - 所有 Codex (`gpt-6.3-astra`) 工人仅用 **`--surface chat`**（严禁终端模式！）；交付前必须派发独立非研发 Codex 认证官通过 Playwright（SwiftShader WebGL 2）在 `1280×720` 与 `390×844` 真机实测 4 类人群，直至 **28/28 单项全 `≥ 8.5/10`、`P0=0`、`P1=0`（`PLAYTEST_CERTIFIED`）**，仅留 4–6 张代表截图 + 完整报告/JSON（严禁把上百张临时 PNG 入库 Git）方可向 HQ 汇报 `merge_ready`！
