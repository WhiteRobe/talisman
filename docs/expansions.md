# 扩展（DLC）设计

> 2026-11-28 起草。逐卡数据见 `research-expansions.md`（调研中）。本文定架构、分期和每个扩展需要的引擎能力。

## 1. 现状：基础版留了哪些扩展接口

| 已有 | 说明 |
|---|---|
| 内容包字段 | 每张卡、每个角色、每个格子都带 `pack`；`GameOptions.packs` 决定开局启用哪些包；牌堆按包过滤组建 |
| 存档带版本 | `GameSetup.v` 记录引擎版本，旧对局可回放 |
| 扫描图 | Talisman Island 的 playmat 扫描里已经有四块角落版图（地下城、城市、高地、林地）和两块小型连接版图，可以直接裁切使用 |
| 插画流水线 | prompts.json + Workers AI 批量生成，新卡只需追加提示词 |

**还不够的地方**（做第一个扩展之前先改）：
1. 卡牌、格子、法术、角色能力的效果目前写在 `effects.ts / encounter.ts / spells.ts` 的 `switch` 里。要改成**注册表**：`registerCard(id, { encounter, onDraw, ... })`、`registerSpace(kind, handler)`、`registerCharacter(id, hooks)`，基础版自己也走注册表，扩展只新增文件。
2. 版图是三个固定环（OUTER / MIDDLE / INNER）。要改成**图结构**：节点 + 边 + 区域，角落版图作为子图，通过“入口格”连到主版图（如地下城从 Ruins 进入）。
3. 牌堆写死了 adventure / spell / purchase / talisman。要改成 `decks: Record<string, Deck>`，扩展可以新增牌堆（Dungeon、Treasure、Warlock Quest、Alternative Ending、Terrain、Reaper……）。
4. 结局写死在 Crown of Command。要做成**结局插件**：开局抽一张替代结局卡，决定王冠格上发生什么、怎么判胜。
5. 状态里给扩展留 `ext: Record<string, unknown>`（死神位置、昼夜、命运光暗面等），view 过滤也要能按扩展扩展。
6. 版图渲染：主图 + 角落图拼接成一张“大桌面”，坐标表按包追加；小屏幕时角落版图折叠成可切换的标签页。

这些改造预计 1–2 天，做完后基础版行为不变（用现有测试和 AI 自对弈回归）。

## 2. 分期

| 期 | 内容 | 新机制 | 版图 | 新插画（约） |
|---|---|---|---|---|
| E0 | 架构改造（上节 1–6） | — | 主图 + 拼接框架 | 0 |
| E1 | **The Reaper**（小盒） | 死神棋子：掷出 1 时移动死神，死神遭遇角色查 Reaper 表；Warlock 任务卡取代掷骰任务；替代结局卡 | 无 | ~40 |
| E2 | **The Dungeon**（大盒，角落版图） | 地下城子图（从 Ruins 进入，逐格向 Treasure Chamber 推进，打 Dungeon Lord）；Dungeon / Treasure 牌堆 | 左下角落图 | ~60 |
| E3 | **The Frostmarch**（小盒） | 冰雪女王结局、新角色、新法术 | 无 | ~35 |
| E4 | **The Highland**（大盒） | 高地子图（从 Crags 进入），Eagle King | 右上角落图 | ~55 |
| E5 | **The City**（大盒） | 城市子图（从 City 进入），商店、悬赏、警长 | 右下角落图 | ~60 |
| E6 | **The Woodland**（大盒） | 林地子图（从 Forest 进入），命运的光明 / 黑暗面，Path 卡 | 左上角落图 | ~60 |
| E7 | The Sacred Pool、The Blood Moon、The Firelands、The Harbinger | 昼夜、地形卡、预兆等，各自小机制 | 无 | 每个 ~35 |
| E8 | The Dragon | 龙之塔替换中心、龙鳞标记、龙王结局 | 替换内域中心（需另找扫描） | ~60 |
| E9 | The Cataclysm、Nether Realm、Deep Realm | 替换整张版图 / 按需印刷的连接版图 | 需另找扫描 | — |

顺序理由：Reaper 不需要新版图，最适合验证注册表和结局插件；Dungeon 是第一个角落版图，验证图结构和拼接渲染；之后按“有现成扫描图”的优先级推进。

## 3. 每个扩展的交付标准
- 全部卡牌、角色、格子的数据和中文文本，张数与官方清单对账。
- 每张卡至少一个单测；AI 能处理新增的全部决策类型；AI 自对弈（开启该扩展）能正常结束。
- 开房 / 单机时可勾选启用；图鉴页按扩展分组显示。
- 插画按每日额度分批生成，未生成的先用白图。

## 4. 开放问题
- 部分扩展（Dragon、Cataclysm、Nether/Deep Realm）的版图扫描不在现有 playmat 里，需要另找素材或自绘。
- 替代结局卡与“先到王冠者胜”等可选规则的组合规则需要定一下（建议：启用替代结局时禁用速战选项）。

## 5. 进度（2026-11-28）

- **E0（部分完成）**：内容包注册表（`src/engine/registry.ts`，事件 / 陌生人 / 地点 / 敌人规则 / 法术 / 任务 / 角色钩子）、物品加成数据化（`CardDef.mods`）、通用任务系统、可选规则 `variants`、开局按包组牌。版图图结构、替代结局插件推迟到 E2（地下城）时一起做——收割者用不到。
- **E1 收割者：已完成**。`src/data/reaper.ts`（数据）+ `src/engine/packs/reaper.ts`（效果）。死神棋子、术士任务卡为可选规则。简化处见 `rulings.md` 的 R1–R8。插画随每日额度陆续生成。
- **E2 地下城：已完成**。`src/data/dungeon-board.ts`（29 格，按扫描读出）、`src/data/dungeon.ts`（168 张牌、5 名角色）、`src/engine/packs/dungeon.ts`。版图切换为“主版图 / 地下城”两个视图，移动图支持从废墟进出地下城。原文缺失的卡见 `rulings.md` D2。
- **替代结局框架：已完成**。`REG.ending`（crownTurn / crownArrive / turnStart / noHealing / setup / check），开房可选标准、随机明置、随机暗置或指定结局。地下城的“赢家通吃”作为第一个结局。
- **E3 冰霜之地：已完成**。`src/data/frostmarch.ts`、`src/engine/packs/frostmarch.ts`；三张结局（王冠与权杖、冰雪女王、术士任务）、24 张任务卡、4 名角色。
- **E5 城市：已完成**。`src/data/city.ts`、`src/data/city-board.ts`（30 格）、`src/engine/packs/city.ts`。单向街道和商店支路的移动图在 `turn.ts`；城市牌堆和 6 个商店牌堆存在 `state.decks`，商店牌弃置后回到牌堆底；监狱、通缉令、三张结局、6 名角色和全部卡牌效果。版图新增“城市”标签页。裁定见 `rulings.md` C1–C14。
- 引擎新增的通用钩子（`registry.ts`）：开局 / 角色登场 / 阵亡、失去回合、战斗前菜单、攻击加成、战斗结果改写、领奖前、遭遇角色的额外选项、获得物品前、抽牌张数、抽牌之后、战斗前单个敌人、每回合只走 1 格；结局可设 `crownReady`（条件未满足可走下王冠）和 `crownShared`。
- 待做：E4 高地、E6 林地（扫描里有版图，但缺卡牌数据）；小盒扩展（圣池、血月、火焰之地、先驱者）；龙；整版替换类扩展。
- **E4 高地：已完成**（2026-11-30）。数据来源是已下线的 talismanwiki.com（经 Wayback Machine 找回），波兰语 wiki 交叉核对。`src/data/highland.ts`、`src/data/highland-board.ts`（29 格单线路径）、`src/engine/packs/highland.ts`。移动与地下城共用 `turn.ts` 的 PATH_BOARDS；鹰王之巢、圣物、三张结局、6 名角色和全部卡牌效果。重印牌（`_h`、`_adv`）由 `packs/index.ts` 自动沿用原牌效果。裁定见 `rulings.md` H1–H9。
- **地下城 28 张推断牌已按波兰语 wiki（Galakta 官方译本）更正**，见 `rulings.md` D2。
- 资料：林地、圣池、血月、火焰之地、先驱者、龙的卡面原文已找回（英文为主，先驱者缺 13 张英文、有波兰语），原始数据在本机 `/tmp/talisman-research/`（未入库）。
- **E6 林地：已完成**（2026-12-01）。`src/data/woodland.ts`、`src/data/woodland-board.ts`（29 格单线路径，接森林 o22）、`src/engine/packs/woodland.ts`。光明 / 黑暗命运与命运之缚、路途（3 张明牌）、天命牌、5 名角色的标记物、3 张结局（漫游癖、四季之战、命运审判）。裁定见 `rulings.md` W1–W9。
- **圣池：已完成**（2026-12-01）。`src/data/sacred_pool.ts`、`src/engine/packs/sacred_pool.ts`。任务奖励为可选规则 `rewards`；3 张结局（恶魔领主、审判日、圣池）。裁定见 `rulings.md` S1–S6。
- **血月：已完成**（2026-12-01）。`src/data/blood_moon.ts`、`src/engine/packs/blood_moon.ts`。白天 / 夜晚与 16 张月相事件、狼人人偶与狼化者、3 张结局（血月狼人、恐怖黑洞、持光者）。裁定见 `rulings.md` B1–B7。
- **火焰之地：已完成**（2026-12-01）。`src/data/firelands.ts`、`src/engine/packs/firelands.ts`。焚毁 / 防火、火域标记、地形牌、伊夫利特、3 张结局。裁定见 `rulings.md` L1–L5。
- **先驱者：已完成**。`src/data/harbinger.ts`、`src/engine/packs/harbinger.ts`。先驱者人偶与先驱者表、4 套预兆、先驱者牌堆、受诅咒关键字、地形牌（与火焰之地共用）、3 名角色、2 张结局（末日王冠、末日）。裁定见 `rulings.md` K1–K11。
- **龙：已完成**。`src/data/dragon.ts`、`src/engine/packs/dragon.ts`。龙标记池与龙鳞、三位龙主争夺龙王、龙牌堆、沉睡与喷吐、龙之国度 / 龙之塔覆盖板与龙王对决、3 张结局、6 名角色。裁定见 `rulings.md` G1–G10。
- **冥界、深渊国度、促销卡：已完成**。`src/data/{nether_realm,deep_realms,promo}.ts`、`src/engine/packs/{nether_realm,deep_realms}.ts`（促销卡的效果在 nether_realm 包里）。裁定见 `rulings.md` N1–N5、D1–D4、P1。
- **大灾变：已完成**。`src/data/cataclysm.ts`、`src/engine/packs/cataclysm.ts`。大灾变版图（同 id 换格子）、居民、遗物、护符牌堆、命运标记任务、地形牌、4 张结局、5 名角色。裁定见 `rulings.md` X1–X7。至此所有实体扩展都已收录（传奇故事 Legendary Tales 是独立合作游戏，不收）。
