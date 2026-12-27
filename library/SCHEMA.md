# 素材库数据结构规范 (`library/SCHEMA.md`)

素材库（`library/`）是 GameSwarm 组合式创新的核心燃料库，分为四层资产：
1. `library/index.json`：机器可读总索引，供 `vault_dedup.py` 判重与 `vault_cli.py` 组合检索。
2. `library/mechanics/Mxxx_<slug>.yaml`：脱离题材的**原子机制卡**（可复用的成瘾内核、约束结构、爽感引擎）。
3. `library/hits/Hxxx_<slug>.md`：完整**爆款游戏拆解档案**（记录信源、核心循环、爽点、卡点、变体列表）。
4. `library/skins/skin_bank.yaml`：**皮囊与题材创意池**（按出海高接受度 / 国内热梗分类，用于快速套皮组合）。

## 唯一指纹与判重字段（`index.json`）

每条 `hits[]` 记录必须包含：
- `id`: `"H001"` 递增编号
- `slug`: kebab-case 唯一标识
- `title`: 主名称
- `aliases`: 常见别名/国内复刻名/海外原型名（用于判重！）
- `platforms`: 出现平台列表（如 `douyin`, `wechat`, `crazygames`, `poki`, `itch`, `appstore`, `googleplay`, `steam`）
- `region_origin`: `overseas` / `domestic` / `global`
- `genre`: 品类（如 `hybrid-casual-puzzle`）
- `mechanics`: 引用的原子机制 ID 数组（如 `["M001"]`）
- `tags`: 标准化玩法标签（用于 Jaccard 判重，如 `["color-match", "limited-slots", "queue-sorting", "spatial-unblock"]`）
- `core_loop_fingerprint`: 一句话抽象骨架（去题材化，如 `"从堵塞阵列中按颜色顺序调出单位进入有限槽位完成配对清空"`）
- `juice_hooks`: 核心爽点标签
- `tension_hooks`: 核心卡点/变现抓手标签
- `h5_feasibility`: `high` / `medium` / `low`
- `variants`: 同骨架微创新变体数组（避免重复立独立 Hit）
- `file`: 对应的 Markdown 档案相对路径
- `added_at`: ISO 日期
