# 角色卡面与立牌一致性排查

2026-12-03 逐个比对 69 个角色的卡面插画（`public/art/characters/<id>.webp`，原图 `art-src/characters/`）和全身立牌（`public/art/ui/standees/<id>.webp`）。

**方法**：脚本把每个角色的卡面和立牌左右拼在一起（每张拼图 12 组，存在 `/tmp/artaudit/sheet1..6.png`，不提交），有疑问的再放大单独看（`/tmp/artaudit/zoom*.png`）。比对性别年龄、种族特征、发色胡须、服装主色和标志物、武器道具、整体气质；同时对照角色数据（中文名、英文名、能力）和卡面提示词，看卡面本身有没有画错。

**分级**：一致；轻微差异（姿势、坐骑、局部配色不同，看得出是同一个人，可以接受）；明显不符（要重画立牌）；卡面画错（先重画卡面，再用新卡面做参考重画立牌）。

## 结论

| 等级 | 数量 | 处理 |
|---|---|---|
| 一致 | 51 | — |
| 轻微差异 | 9 | 保留 |
| 明显不符 | 9 | 排进今晚队列，以卡面原图为参考强制重画立牌 |
| 卡面画错 | 0 | 没有发现。带“女”字的角色（女先知、女术士、酒馆女侍、女武神、女吸血鬼、龙之女祭司、蛛后、亚马逊）卡面都是女性；提示词指定性别的（精灵、游牧民、吸血鬼猎人、无赖等）卡面都对得上 |

附带发现：`priest`（Priest）和 `cleric`（Cleric）的中文名都叫“牧师”，卡面分别是中年神父和年长的战锤牧师，图没有用混；名字重复的问题这次没改。

## 逐个结果

| # | id | 中文名 | 英文名 | 结论 | 说明 |
|---|---|---|---|---|---|
| 1 | `assassin` | 刺客 | Assassin | 轻微差异 | 立牌衣服偏藏青色，卡面是黑褐皮衣；脸、兜帽、红衬里斗篷、弯匕首都一样 |
| 2 | `druid` | 德鲁伊 | Druid | 一致 | — |
| 3 | `dwarf` | 矮人 | Dwarf | 一致 | — |
| 4 | `elf` | 精灵 | Elf | 一致 | — |
| 5 | `ghoul` | 食尸鬼 | Ghoul | 轻微差异 | 立牌肤色偏灰白，卡面偏灰褐；体型、獠牙、利爪、裹尸布一致 |
| 6 | `minstrel` | 吟游诗人 | Minstrel | 一致 | — |
| 7 | `monk` | 武僧 | Monk | 一致 | — |
| 8 | `priest` | 牧师 | Priest | 一致 | — |
| 9 | `prophetess` | 女先知 | Prophetess | 一致 | — |
| 10 | `sorceress` | 女术士 | Sorceress | 一致 | — |
| 11 | `thief` | 盗贼 | Thief | 一致 | — |
| 12 | `troll` | 巨魔 | Troll | 一致 | — |
| 13 | `warrior` | 战士 | Warrior | 一致 | — |
| 14 | `wizard` | 巫师 | Wizard | 一致 | — |
| 15 | `dark_cultist` | 黑暗教徒 | Dark Cultist | 一致 | — |
| 16 | `knight` | 骑士 | Knight | 明显不符 | 纹章不符：卡面白罩袍上是金色“太阳升起于城堡”、没有盾；立牌换成金色狮鹫纹并多了狮鹫盾 |
| 17 | `merchant` | 商人 | Merchant | 一致 | — |
| 18 | `sage` | 贤者 | Sage | 一致 | — |
| 19 | `amazon` | 亚马逊 | Amazon | 一致 | — |
| 20 | `gladiator` | 角斗士 | Gladiator | 一致 | — |
| 21 | `gypsy` | 吉普赛人 | Gypsy | 一致 | — |
| 22 | `philosopher` | 哲学家 | Philosopher | 一致 | — |
| 23 | `swashbuckler` | 剑客 | Swashbuckler | 一致 | — |
| 24 | `leprechaun` | 矮妖 | Leprechaun | 一致 | — |
| 25 | `necromancer` | 死灵法师 | Necromancer | 一致 | — |
| 26 | `ogre_chieftain` | 食人魔酋长 | Ogre Chieftain | 一致 | — |
| 27 | `warlock` | 术士 | Warlock | 一致 | — |
| 28 | `bounty_hunter` | 赏金猎人 | Bounty Hunter | 一致 | — |
| 29 | `cat_burglar` | 飞贼 | Cat Burglar | 一致 | — |
| 30 | `elementalist` | 元素使 | Elementalist | 一致 | — |
| 31 | `spy` | 间谍 | Spy | 一致 | — |
| 32 | `tavern_maid` | 酒馆女侍 | Tavern Maid | 一致 | — |
| 33 | `tinkerer` | 工匠 | Tinkerer | 轻微差异 | 卡面手边是黄铜机械鸟，立牌换成机械猫和小飞行器；人物（秃顶白发、圆眼镜、皮围裙）一致 |
| 34 | `alchemist_char` | 炼金师 | Alchemist | 一致 | — |
| 35 | `highlander` | 高地人 | Highlander | 一致 | — |
| 36 | `rogue` | 无赖 | Rogue | 一致 | — |
| 37 | `sprite` | 小仙子 | Sprite | 明显不符 | 服装主色不符：卡面是红橙秋叶裙、手上直接放光；立牌是绿叶裙，还多了一根法杖 |
| 38 | `valkyrie` | 女武神 | Valkyrie | 一致 | — |
| 39 | `vampiress` | 女吸血鬼 | Vampiress | 一致 | — |
| 40 | `ancient_oak` | 古橡 | Ancient Oak | 一致 | — |
| 41 | `leywalker` | 地脉行者 | Leywalker | 明显不符 | 服装不符：卡面戴兜帽、红褐斗篷配绿色凯尔特纹披带；立牌是不戴兜帽的蓝紫长袍 |
| 42 | `scout` | 斥候 | Scout | 明显不符 | 性别不符：卡面是金发胡茬的男性，立牌画成了女性 |
| 43 | `spider_queen` | 蛛后 | Spider Queen | 明显不符 | 发色不符：卡面是银白长发，立牌是黑发 |
| 44 | `totem_warrior` | 图腾战士 | Totem Warrior | 一致 | — |
| 45 | `chivalric_knight` | 侠义骑士 | Chivalric Knight | 轻微差异 | 卡面骑白马，立牌步行（立牌不画坐骑）；蓝底金狮罩袍、骑枪一致 |
| 46 | `cleric` | 牧师 | Cleric | 明显不符 | 性别、年龄不符：卡面是留灰棕胡子的年长男性，立牌画成了年轻女性 |
| 47 | `dread_knight` | 恐怖骑士 | Dread Knight | 轻微差异 | 卡面骑黑马，立牌步行；黑色尖刺铠甲、红斗篷、紫焰长剑一致 |
| 48 | `magus` | 魔导师 | Magus | 一致 | — |
| 49 | `doomsayer` | 末日预言者 | Doomsayer | 轻微差异 | 卡面破袍偏灰褐，立牌偏灰；人物、卷轴、指天手势一致 |
| 50 | `grave_robber` | 盗墓贼 | Grave Robber | 一致 | — |
| 51 | `vampire_hunter` | 吸血鬼猎人 | Vampire Hunter | 一致 | — |
| 52 | `warlord` | 军阀 | Warlord | 一致 | — |
| 53 | `dervish` | 苦行僧 | Dervish | 一致 | — |
| 54 | `jin_blooded` | 镇尼血裔 | Jin Blooded | 轻微差异 | 卡面戴红头巾，立牌露出发髻；红紫丝袍、蓝色纹身、掌心火焰一致 |
| 55 | `nomad` | 游牧民 | Nomad | 一致 | — |
| 56 | `ascendant_divine` | 飞升神祇 | Ascendant Divine | 一致 | — |
| 57 | `celestial` | 天界使者 | Celestial | 一致 | — |
| 58 | `possessed` | 附身者 | Possessed | 一致 | — |
| 59 | `dragon_hunter` | 猎龙人 | Dragon Hunter | 一致 | — |
| 60 | `fire_wizard` | 火焰巫师 | Fire Wizard | 一致 | — |
| 61 | `dragon_rider` | 驭龙者 | Dragon Rider | 一致 | — |
| 62 | `conjurer` | 戏法师 | Conjurer | 明显不符 | 年龄、发色不符：卡面是黑发、八字胡山羊胡的中年人；立牌是灰白长发老者，袍子也偏紫 |
| 63 | `dragon_priestess` | 龙之女祭司 | Dragon Priestess | 一致 | — |
| 64 | `minotaur` | 牛头人 | Minotaur | 一致 | — |
| 65 | `arcane_scion` | 奥术后裔 | Arcane Scion | 轻微差异 | 立牌红袍里加了蓝色内衬；人物和符文手势一致 |
| 66 | `barbarian` | 野蛮人 | Barbarian | 轻微差异 | 卡面发辫偏棕，立牌偏金棕；战纹、毛皮斗篷、巨剑一致 |
| 67 | `black_knight` | 黑骑士 | Black Knight | 一致 | — |
| 68 | `mutant` | 变异者 | Mutant | 明显不符 | 外貌不符：卡面是长乱发、全身褐色毛发、头上有角；立牌是秃头、粉色皮肤、紫色鳞片腿 |
| 69 | `scavenger` | 拾荒者 | Scavenger | 明显不符 | 性别、发色不符：卡面是深色乱发的男性，立牌画成了红发女性 |

## 以后怎么保证一致

- **立牌**（`scripts/artgen/ui-assets.json` 的 `standees` 类，`ui-gen.ts` 生成）：类别配了 `ref` 模板，生成时自动附上同一角色的卡面原图（优先 `art-src/characters/<id>.trim.png`，找不到依次退到 `.png`、`.jpg`、`public/art/characters/<id>.webp`），`refNote` 要求“画同一个人物：性别、年龄、种族、脸、发色发型、胡须、服装款式和配色、盔甲、纹章、武器道具都和参考图一样，只改成全身站姿、纯白底”。每个条目加了 `traits`（从卡面和角色数据提炼的关键特征，明显不符的几个特别写明“不是女性”“不是狮鹫纹”之类），拼在提示词后面。带参考图的批次每批 3 张。
- **卡面重画后**：立牌的参考图就是卡面原图，先重画卡面、再强制重画立牌，立牌自动跟新卡面走。
- **替换立绘**（`prompts.json` 里 `<id>_<变体>`）：条目带 `ref`（原角色卡面）和 `refNote`（保持脸、性别、年龄、种族、发色胡须和招牌武器，只换场景和装扮），提示词里补了人物身份描述。
- **人偶立牌**（`fig_reaper` / `fig_werewolf` / `fig_harbinger`）：条目 `ref` 指向版图上用的那张卡牌插画（`Standee.tsx` 的 `FIGURE_LOOK.art`：死亡骑士、狼人、先驱者），提示词按卡面改了配色（死神黑褐破袍、灰毛狼人、灰褐斗篷挂血红布条的先驱者）。
- **强制重画可续跑**：`--force --force-before <时间>` 只重画原图早于这个时间的条目，额度中断后重跑不会把已经重画好的再画一遍（`codex-artgen.mjs` 和 `ui-gen.ts` 都支持）。
- **对局里**：选角翻卡、左侧玩家卡头像、立牌棋子、对局总结、图鉴都按角色 id 取图（`charArt` / `seatCharArt` / `myCharArt` / `uiArt('standees', id)`），没有错用别的角色。立牌在换了替换立绘时，如果那个变体也有立牌（`standees/<id>_<变体>`）会用变体的，现在还没画这类立牌，所以仍然显示默认立牌。
- 测试：`test/art-consistency.test.ts`。

## 今晚队列

`scripts/artgen/queue-tonight.txt`，用 `npx tsx scripts/artgen/run-queue.ts` 按顺序执行（`--dry-run` 看批次，`--status` 看进度，`--reset` 清进度；进度记在 `art-src/queue-progress.json`）。遇到额度用尽（退出码 3）就停，打印重置时间，下次从没完成的那条继续。

1. 卡面画错：无。
2. 9 张明显不符的立牌强制重画。
3. 原定：林地风景候选 3 张 + 名牌 1 张、替换立绘 8 张、称号徽章 13 张、纹理 8 张、人偶立牌 3 张。

一共 6 条命令，预计 45 张。

## 2026-12-04 全量自查

范围：69 个角色的卡面立绘、8 张替换立绘、72 张立牌（69 个角色 + 3 个人偶），以及 `public/art/cards` 的全部 1450 张卡牌插画；另外核对了 CARD（1663 张）里哪些卡显示不出插画。

**方法**：
- 角色：每个角色把卡面、替换立绘、立牌并排拼成一行（每张约 240 高），立牌分别垫在深蓝底和洋红底上，方便看出白边和白色空洞；每张拼图 8 个角色，共 9 张。有疑问的放大到原图像素看局部。另外用脚本统计每张立牌边缘一圈和内部的近白像素比例，按比例排序复查。
- 卡牌：缩成 160×120 的网格，下方黑条标英文 id，每张大图 56 张，共 26 张，逐张过目；可疑的按 480×360 或原图放大复看。再用平均哈希两两比对，找同一张图被不同卡复用的情况。
- 缺图：按 `src/client/art.ts` 的 `artId` 规则把 CARD 的每个 id 对到 `public/art/cards`，对不上的再按英文名找同名卡。

### 结论

| 类别 | 检查数 | 不合格 | 处理 |
|---|---|---|---|
| 角色卡面立绘 | 69 | 0 | 画风统一，没有画错的 |
| 替换立绘 | 8 | 0 | 都是同一个人，只换了场景装扮 |
| 立牌：要重画 | 72 | 2 | `gladiator`、`cleric`，进 `queue-redo.txt` |
| 立牌：小块抠图残留 | 72 | 3 | `bounty_hunter`、`fig_reaper`、`fig_harbinger`，个别像素级白点，游戏里看不出，暂不处理 |
| 卡牌：画风不像 Codex（写实照片、低清、平涂或 3D） | 1450 | 0 | 全部是同一种油画水粉风格，provenance 也都登记为 codex |
| 卡牌：有文字、水印、边框 | 1450 | 0 | 通缉令、卷轴、书页都只有图案，没有字 |
| 卡牌：多肢、扭曲脸等畸形 | 1450 | 0 | — |
| 卡牌：暴露，发布不行 | 1450 | 2 | `swamp_siren`、`naiad`，必须重画 |
| 卡牌：尺度偏大（可选） | 1450 | 3 | `undine`、`breeze_sylph`、`leanan`，薄纱透视但没露点 |
| 卡牌：和别的卡构图雷同 | 1450 | 1 | `stormwing` 和 `stormcrow` |
| 卡牌：画面和卡名不符 | 1450 | 0 | — |
| 卡牌：同一张图被不同卡复用 | 1450 | 0 | 哈希比对没有近似重复 |
| CARD 显示不出插画 | 1663 | 198 | 137 张只差映射，61 张真缺图，见下 |

### 不合格清单

| id | 类别 | 问题 | 建议 |
|---|---|---|---|
| `gladiator` | 立牌 | 网兜孔洞里留着十几块白底。被人物围住的白块面积低于 `ui-gen.ts` 的抠洞阈值（`W*H*0.0006`），没被抠掉 | 重画；或者把被围住的纯白块（≥250）阈值放小后用 `--post-only --force --ids gladiator` 重新后处理，不用重画 |
| `cleric` | 立牌 | 举起的圣徽光芒是近白色，被抠底泛洪吃掉一半，而且光芒贴着原图顶边，抠完顶部是一条平切 | 重画（traits 可补一句 “holy symbol fully inside the frame, with warm golden glow rather than white”） |
| `bounty_hunter` | 立牌 | 腰带附近和举着的通缉令右下有几颗白点 | 暂不处理 |
| `fig_reaper` | 立牌 | 破袍碎片之间、脚边有几颗白点；镰刀尖贴着顶边 | 暂不处理 |
| `fig_harbinger` | 立牌 | 红布条上有几颗白点 | 暂不处理 |
| `swamp_siren` | 卡牌 | 塞壬上身裸露、露点 | 重画。提示词改为：`Beautiful pale siren in a modest tattered grey-green gown covered in swamp weed, long weed-tangled hair, singing on a mossy log in a misty swamp, luring a traveller into the murky water, fully clothed.` |
| `naiad` | 卡牌 | 湿透的薄纱贴身，露点 | 重画。提示词改为：`Alluring naiad in a flowing modest gown of dark green and silver, sitting by still dark waters at the forest edge, beckoning mortals with a pale hand, fully clothed, mysterious rather than sensual.` |
| `stormwing` | 卡牌 | 和 `stormcrow`（同在高地牌堆的敌人）几乎一样：雷云组成的黑色巨鸟、闪电、山谷城堡 | 重画。提示词改为不同的生物和构图，例如：`Fearsome stormwing, a huge blue-grey griffin-like beast with lightning crackling along its feathered wings, diving down from a mountain peak at a terrified traveller on a narrow ledge.` |
| `undine` | 卡牌（可选） | 水做的身体呈半透明，看上去像裸体 | 可选重画，提示词加 `wearing a flowing gown of foam and river weed, fully clothed` |
| `breeze_sylph` | 卡牌（可选） | 透明薄纱裙 | 可选重画，提示词把 `translucent` 换成 `ethereal`，加 `in a flowing opaque silver gown` |
| `leanan` | 卡牌（可选） | 妖精肩背裸露贴着诗人 | 可选重画，提示词加 `in an elegant pale gown` |

下面这些看过、判定为没问题，不处理：
- 先前记为轻微差异的角色（`assassin`、`ghoul`、`tinkerer`、`chivalric_knight`、`dread_knight`、`doomsayer`、`jin_blooded`、`arcane_scion`、`barbarian`）维持原判。`barbarian` 卡面有短须、立牌没胡子，`arcane_scion` 立牌袍子偏蓝，都还看得出是同一个人。
- `ancient_oak` 立牌没有卡面那种满树金叶，但红蓝晶叶、树脸、身形都一致。
- 卡牌里画面偏暗或主体偏虚的（`nightmare`、`cloak_of_shadows`、`shadow_dragon`、`mist_giant`、`abomination_wraith`、`lurking_horror`），放大看主体都在，暗是题材本身的要求。
- 同一牌堆里的红龙（`exalted_dragon`、`red_dragon`、`two_headed_dragon`、`dragon_matriarch`、`dragon_whelp` 等）配色接近，但姿势构图各不相同，不算复用。
- 5 张插画比例不是 4:3（`evil_darkness`、`blizzard` 是 480×271，`imp`、`devil`、`book_of_spells` 是 480×320）。原图是 Codex 出的宽幅，界面用 cover 裁切，看不出问题。

### CARD 里没有插画的卡（198 张）

按现在的 `artId`，CARD 1663 张里有 198 张找不到插画，对局里显示类型占位符：

1. **本来就该复用基础卡的插画：134 张**。都是扩展里重复收录的同一张牌，英文名和效果都和基础卡一样，后缀表示收录的牌堆：`_r`（收割者）、`_d`（地牢）、`_f`（霜冻边境）、`_c`（城市）、`_h`（高地）、`_w`（林地）、`_s`（圣池）、`_b`（血月）、`_x`（火焰之地）、`_v`（先驱者）、`_g`（龙）、`_n`（冥界）、`_e` / `_u`（深渊国度的桥 / 隧道）、`_k`（大灾变）、`_adv`（并入冒险牌堆），例如 `cave_troll_d`、`healing_potion_h`、`riding_horse_s`、`rune_gate_h_adv`。另外 `goblin_marauders_7`、`goblin_marauders_9` 应该用 `goblin_marauders_5` 的图。**不需要重画，在 `artId` 里加映射就行。**
2. **有图但 `artId` 映射错了：3 张**。`p_spiked_shield`、`p_healers_kit`、`p_haversack` 是大灾变的新购买牌，插画就叫 `p_spiked_shield.webp` 这些名字，但 `artId` 把 `p_` 前缀一律去掉，去找不存在的 `spiked_shield`。这是 bug。
3. **真缺图：61 张**，`prompts.json` 里也没有这些条目：
   - 术士任务牌 36 张：收割者 `q_life` `q_enemy` `q_follower` `q_gold3` `q_gold2` `q_magic` `q_spell` `q_fate` `q_trophy_str` `q_trophy_craft` `q_city` `q_glade`，霜冻边境 `q_fm_*` 24 张。牌面只有一句任务要求，建议画 1–2 张通用的“术士下达任务”插画（比如 `warlock_quest`），在 `artId` 里把 `q_` / `q_fm_` 开头的都映射过去，不必逐张画。大灾变的 `q_cx_*` 已经有各自的图，不受影响。
   - 结局牌 23 张：`end_crown_and_sceptre` `end_ice_queen` `end_warlock_quests` `end_assassins_guild` `end_merchants_guild` `end_thieves_guild` `end_eagle_king` `end_battle_royale` `end_hand_of_doom` `end_wanderlust` `end_war_of_seasons` `end_judged_by_fate` `end_demon_lord` `end_judgement_day` `end_sacred_pool` `end_blood_moon_werewolf` `end_horrible_black_void` `end_lightbearers` `end_spreading_flames` `end_a_hero_rises` `end_crown_of_flame` `end_armageddon_crown` `end_of_days`。龙、深渊国度、大灾变的结局已经有图，这 23 张要先在 `prompts.json` 补条目再画。
   - 中立阵营牌 2 张：`neutral_alignment`（城市）、`neutral_alignment_s`（圣池）。画 `neutral_alignment` 一张，`_s` 映射过去。

**`artId` 映射建议**（`src/client/art.ts`）：

```ts
export function artId(id: string) {
  if (ART_CARDS.has(id)) return id;                       // 自己有图优先（修 p_spiked_shield 等 3 张）
  if (id.startsWith('p_')) return id.slice(2);
  if (id === 'talisman_card') return 'talisman';
  if (id.startsWith('goblin_marauders_')) return 'goblin_marauders_5';
  if (id === 'neutral_alignment_s') return 'neutral_alignment';
  if (/^q_(fm_)?/.test(id) && !id.startsWith('q_cx_')) return 'warlock_quest'; // 画好通用任务图后再加
  // 扩展里重复收录的牌：逐段去掉 _r/_d/_h/_adv/_7 这类收录后缀，直到对上有图的基础卡
  for (let j = id, m; (m = j.match(/^(.+)_(?:[a-z]|adv|\d+)$/)); ) {
    j = m[1];
    if (ART_CARDS.has(j)) return j;
  }
  return id;
}
```

用脚本验证过：这条去后缀规则能对上 132 张，加上 `goblin_marauders_*` 两张和 `p_` 三张，正好是上面第 1、2 类的 137 张，对上的基础卡英文名都和原卡一致，没有误配。已经有自己插画的 id（比如 `assassin_c`、`philosopher_c`、`rune_gate_c`）因为第一行直接返回，不会被错误地去掉后缀。`neutral_alignment_s` 那行要等 `neutral_alignment` 画好才生效。

### 重画队列

`scripts/artgen/queue-redo.txt`，用 `npx tsx scripts/artgen/run-queue.ts scripts/artgen/queue-redo.txt` 执行：

1. 立牌 2 张：`gladiator`、`cleric`（`--manifest ui-assets.json --only standees --force --force-before 2026-12-03T17:45:00Z`）。
2. 替换立绘：无。
3. 卡牌 3 张：`swamp_siren`、`naiad`、`stormwing`（`--only cards --force --force-before …`）。**跑之前先按上表改 `prompts.json` 里这 3 条的提示词**，否则原样重画大概率还是一样。
4. 可选卡牌 3 张：`undine`、`breeze_sylph`、`leanan`，队列里是注释掉的。
5. 真缺图的 61 张要先补 `prompts.json` 条目，不在队列里。

一共 2 条有效命令，预计 5 张。
