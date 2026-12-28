# Greenlight Pitch & Sub-Project Brief: `013-voxel-gate-blitz` — Voxel Gate Blitz (汽水突击：体素翻门)

- **Candidate ID**: `C013`（走廊跑酷射击专项次席推荐 · `27/30`）
- **Greenlight Status**: `APPROVED`（2026-12-28 老板明确批准立项）
- **Combinatorial Formula**: **`M019`（射击红门翻蓝 + 动态分界双门 + 抢爆武器滚桶） × `M003`（高密 3D 实心体素墙/Boss 物理碎裂） × `M020`（四阶喷射武器实时变形） + `S018`（太阳汽水厂亮色 3D 玩具风）**
- **Target Portals**: **CrazyGames（主攻降维打击） → Poki（阳光玩具 3D 体素品质冲刺） → YouTube Playables / itch.io**
- **Concept Visual North Stars**（研发与 VLM 审片必须严格对标）：
  - 主视觉：`ideation/pitches/013-voxel-gate-blitz/assets/key_art.jpg`
  - 实机 UI 模拟图：`ideation/pitches/013-voxel-gate-blitz/assets/mockup_gameplay.jpg`
  - 核心素材规格表：`ideation/pitches/013-voxel-gate-blitz/assets/asset_sheet.jpg`
  - 可交互立项评审页：`ideation/pitches/013-voxel-gate-blitz/pitch.html`

---

## 1. 核心玩法与不可违背的机械规格（`src/core/` 纯逻辑解耦）

1. **单指丝滑横移自动扫射（1 秒上手，零遮挡手势）**：
   - 玩具队长与僚机小队沿 3D 空中大桥自动向前推进并持续自动发射明亮泡沫弹幕；
   - 支持桌面鼠标横移/拖移与 `A/D`/`←/→`，手机端支持**下半屏相对横向拖动**（手指在屏幕下方滑动即可精准控制上方角色横移，绝不遮挡角色与前方门值！），在双门中缝处加入轻微迟滞防手抖误撞红门。
2. **射击翻门 + 动态扩缩双门 + 武器滚桶三线火力投资（`M019`）**：
   - **红门翻蓝**：珊瑚红负值门（如 `-8`）每中弹一定次数数字立刻上跳，跨过 `0` 瞬间触发**门框翻转弹跳 + 粒子闪爆变成电光蓝正门（`+1` → `+12`）**！穿门瞬间按正负值增减火力/僚机数！
   - **动态分界双门（Lv 5+）**：左右紧挨的双门（如左蓝 `+4` / 右红 `-8`），猛射蓝门不仅抬高数值还会**把中线向右推宽蓝区、挤窄红区**，大幅提升大队伍穿门容错与爽感！
   - **武器滚桶（Weapon Barrel）**：沿道滚来带清晰图标与血环的金色滚桶（如 `TRIPLE SHOT` / `MINIGUN` / `LASER` / `+3 DRONES`），火力有限的窗口内必须实时决定：**先把红门翻蓝，还是先爆桶换高阶枪？**
3. **四阶喷射武器实时变形进化（`M020`）**：
   - **Tier 1 · Soda Blaster**（高速单发）→ **Tier 2 · Triple Spread**（三叉扇面覆盖）→ **Tier 3 · Rotary Minigun**（高频旋管连射）→ **Tier 4 · Rainbow Laser**（宽幅贯穿高能束），每阶武器在 3D 场景中具有肉眼立辨的外形变化、弹幕颜色与音效质感！
4. **真 3D 高密体素墙与巨型汽水机器人 Boss 物理爆碎（`M003`）**：
   - 沿途障碍墙与关底巨型汽水机器人 Boss 均由 **Three.js `InstancedMesh` 实心彩色 3D 体素块**构建（Lv 1 Boss ~120 块 → Lv 20 巨型终章 Boss ~320 块）！
   - 子弹命中哪块就真实击碎哪块体素，并弹出 **300 枚对象池 3D 翻滚弹跳碎块**，把 Boss 一层层轰成漫天彩色体素雨！
5. **20 关确定性数值校准 + Endless Blitz 无尽模式 + 精确求解器（`scripts/solve_levels.mjs`）**：
   - `src/core/` 零 Three.js/DOM 依赖；编写精确 DPS 与路径求解校验器证明：
     - **20/20 关 100% 确定可通关**（最优抢桶/翻门路径稳定击碎关底体素 Boss 且留有 `≥ 15%` 火力余量）；
     - **20/20 关拒绝“挂机闭眼过”**：原地不动或撞红门路径必然无法击碎关底 Boss，确保每一次走位瞄准都有真实策略回报；500x 蒙特卡洛 10,000 局验证 0 异常卡死！

---

## 2. 技术栈、全局铁律 #9 与强制内部认证门禁

1. **视觉与性能**：Tree-shaken Three.js (`InstancedMesh`) 纯程序化亮色玩具 3D 几何（零外链 CDN，`base: './'`，`dist/` 目标 `< 1.2 MB` 上限 `2 MB`），皇家钴蓝 + 柠黄 + 珊瑚红高饱和视觉彻底避开 Poki 薄荷绿 `#83FFE7`；Web Audio 合成泡泡连射（多音色轮换防长连听觉疲劳）+ 翻门清脆和弦 + 体素爆碎声 + `src/audio/haptics.ts` 分级触觉震动，切后台/失焦 100% 静音零震动。
2. **强制全局铁律 #9（Onboarding & Visual Rules Gate）**：
   - **Lv 1 分步交互式新手引导**：手把手引导陌生新客完成 `1/3 左右拖动把红门射翻蓝` → `2/3 集火打爆金色武器桶进化武器` → `3/3 轰碎前方 3D 体素墙与关底 Boss`（每步 ≤ 10 词、非阻断、支持 `SKIP`）；
   - **HUD 顶栏常驻 `?` 按钮 → 4 卡纯矢量图解规则书弹窗**（打开即精准冻结赛道与弹幕计时，4 卡图解翻门投资、滚桶武器进化、动态双门与 3D 体素破甲，支持 `REPLAY TUTORIAL` 与一键关闭无缝续跑）。
3. **调试桥与强制四人群真机认证（`docs/INTERNAL_PLAYTEST_PROTOCOL.md`）**：
   - 暴露完整 `window.__GAME_DEBUG__`（`getState`、`loadLevel`、`setPlayerX`、`getAudioLog`、`getHapticsLog`、`getTelemetry`、`openRulesModal`、`closeRulesModal`）。
   - 所有 Codex (`gpt-6.3-astra`) 工人仅用 **`--surface chat`**（严禁终端模式！）；交付前必须派发独立非研发 Codex 认证官通过 Playwright（SwiftShader WebGL 2）在 `1280×720` 与 `390×844` 真机实测 4 类人群，直至 **28/28 单项全 `≥ 8.5/10`、`P0=0`、`P1=0`（`PLAYTEST_CERTIFIED`）**，仅留 4–6 张代表截图 + 完整报告/JSON（严禁将上百张临时 PNG 入库 Git）方可向 HQ 汇报 `merge_ready`！
