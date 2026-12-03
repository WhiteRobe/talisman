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
