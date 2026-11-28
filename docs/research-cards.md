# Talisman 第四版修订版（Revised 4th Edition，FFG）基础游戏卡牌调研

> 适用范围：仅基础游戏（FFG 2008 起的 Revised 4th Edition 盒装），不含任何扩展。
> 调研日期：2026-11-28。卡面效果以英文原文保留，便于逐字复刻；中文译名为本项目暂定译名，非官方中文版用词。

## 0. 结论速览与组件对账

官方规则书第 2 页的组件表（[规则书 PDF](https://cdn.1j1ju.com/medias/6b/ae/41-talisman-revised-4th-edition-rulebook.pdf)）：

| 组件 | 官方数量 | 本文统计 | 是否对上 |
|---|---|---|---|
| 冒险卡 Adventure Cards | 104 | 81 种 / 104 张 | 是 |
| 法术卡 Spell Cards | 24 | 17 种 / 24 张 | 是 |
| 购买卡 Purchase Cards | 28 | 8 种 / 28 张 | 是 |
| 护符卡 Talisman Cards | 4 | 1 种 / 4 张 | 是 |
| 角色卡 Character Cards | 14 | 14 | 是（本文只列名字） |
| 蟾蜍卡 Toad Cards | 4 | 1 种 / 4 张 | 是 |
| 阵营卡 Alignment Cards | 4 | 4 张双面（Good / Evil） | 是 |
| 其他 | 力量/技巧/生命锥形计数器各 40（8 大 + 32 小），命运标记 36，金币 30，六面骰 6，角色塑料小人 14，蟾蜍小人 4，棋盘 1 | — | — |

**基础版没有 Warlock 任务卡**。术士洞穴（Warlock's Cave）的任务在基础版里是掷骰决定，文字印在棋盘格上。Warlock Quest Cards 是扩展 The Reaper 才加入的。**Crown of Command / Command Spell 也没有卡牌**，规则写在规则书第 20 页和棋盘上（见第 4 节）。

### 数据来源与交叉核对方式
1. **卡面文字、遭遇编号、力量/技巧值**：Talisman Wiki（talismanwiki.com，原站已无法访问，用 Wayback Machine 存档取到）。GitHub 仓库 [lordjancso/talisman-server](https://github.com/lordjancso/talisman-server) 的 `app/Resources/card/*.json` 是 2015 年从该 Wiki 爬下来的结构化数据（含 Wiki 卡图 URL），本文表格以它为底稿，再抽样对照 Wiki 存档页（Ape、Gnome、Helmet、Shield、Sword、Armour、Axe、Raft、Water Bottle、Mule、Cursed by a Hag、Poltergeist、Temporal Warp、Toad、Good、Evil、Talisman 等），没有发现文字差异。
2. **各牌堆张数拆分**：Wiki 把同名卡在冒险牌堆和购买牌堆里的张数合在一起算（例如 Helmet 写 5 张 = 冒险 1 + 购买 4）。拆分依据 [Talisman Expansion Database（edwebb）基础版页](http://talisman.edwebb.net/expansions/expansion-344.html)，它按牌堆（Adventure / Purchase / Spell / Talisman）分别列了张数。
3. **怪物数值**：与 [FFG 官方组件清单](https://pdfcoffee.com/ffg-talisman-revised-4th-edition-contents-pdf-free.html)（另见 [Scribd 版](https://www.scribd.com/doc/135803824/FFG-Talisman-Revised-4th-Edition-Contents)）核对：Ape 3、Bear 3、Lion 3、Serpent 4、Wild Boar 1×2、Wolf 2、Dragon 7×3、Bandit 4×2、Giant 6、Goblin 2×2、Hobgoblin 3×2、Ogre 5×2、Demon C10、Ghost C4×2、Lemure C1×2、Shadow C2×2、Spectre C3、Wraith C5×2，全部一致。
4. **遭遇顺序规则**：规则书第 7–8 页，“按卡牌右下角的遭遇编号从小到大结算，同号按抽到的顺序”；会把自己移到别的格子的卡（如 Ghost、Hermit）最先处理；没有遭遇编号的卡（如 Hex 法术）在遭遇其他任何东西之前结算。

### 遭遇编号规律（Wiki 数据归纳）
| 编号 | 卡牌类型 |
|---|---|
| 1 | 事件 Event；以及两张强制追随者 Cursed by a Hag、Poltergeist（像事件一样立即生效） |
| 2 | 敌人：动物 Animal / 怪物 Monster / 龙 Dragon（用力量 Strength 战斗） |
| 3 | 敌人：灵体 Spirit（用技巧 Craft 进行心灵战斗 psychic combat） |
| 4 | 陌生人 Stranger |
| 5 | 物品 Object、魔法物品 Magic Object、追随者 Follower |
| 6 | 地点 Place |

### 需要人工复核的条目（⚠）
- ⚠ **遭遇编号**全部来自 Wiki，未见实体卡扫描逐张核对。上面的规律与规则书示例一致（Imp 事件先于 Bear 敌人先于 Bag of Gold 物品），可信度较高。
- ⚠ **Holy Lance**：Wiki 页面在正文前混有一句 “Draconic Lord: Varthrax (Dragon Expansion only)”，这是扩展的注释，不是基础卡面，本文已删去。
- ⚠ **Magic Stream**：edwebb 数据库误拼为 “Magic Steam”，以 Wiki 和 FFG 清单的 Magic Stream 为准。
- ⚠ **法术系（Darkness / Destruction / Light / Nature）**：只有 edwebb 数据库有这个标注，规则书和 Wiki 都没提。基础版卡面大概率没有印法术系，复刻时可以不用。
- ⚠ **Village 铁匠铺价格**：Wiki 的 Village（基础版棋盘）页面在存档里取不到，价格是从各物品页的 “Purchasable” 段落拼出来的（Helmet 2G、Sword 2G、Axe 3G、Shield 3G、Armour 4G）。建议对照棋盘扫描图再确认一次。
- ⚠ **印次差异**：FFG 不同印次（以及 Talisman Digital Edition）对个别卡做过文字微调（Talisman Island 的 “Digital Redux Cards” 收录了数字版改动）。本文是 Wiki 记录的实体 Revised 4th 文字。
- 卡面文字里个别句子在原数据中缺空格（如 “...for each.He cannot...”），本文已补空格，没有改动措辞。

---

## 1. 冒险牌堆 Adventure Deck（104 张）

说明：“力量/技巧”一栏中 S = Strength（力量，肉搏战），C = Craft（技巧，心灵战）。张数是**冒险牌堆内**的张数（购买牌堆的同名卡另计，见第 3 节）。
Armour、Axe、Helmet、Mule、Raft、Shield、Water Bottle 在冒险牌堆各 1 张，Sword 2 张，Talisman 2 张；Wiki 把它们和购买/护符牌堆合计，本文已拆开。

| # | 英文名 | 中文名 | 遭遇编号 | 类型 | 子类型 | 张数 | 力量/技巧 | 卡面效果原文 (English) |
|---|---|---|---|---|---|---|---|---|
| 1 | Angel | 天使 | 1 | 事件 Event | — | 1 | — | If you are of good alignment, you gain one life. If you are evil, you lose one life. There is no effect if you are neutral. The Angel then departs to the discard pile. |
| 2 | Blizzard | 暴风雪 | 1 | 事件 Event | — | 1 | — | Winter has come with a vengeance and a Blizzard envelops the land. For two rounds, all characters, no matter what Region they are in, may only move one space per turn. The Blizzard then abates to the discard pile. |
| 3 | Book of Spells | 法术之书 | 1 | 事件 Event | — | 1 | — | You have found the fabled Book of Spells. You gain your full complement of Spells, according to your current Craft. The Book then vanishes to the discard pile. |
| 4 | Devil | 魔鬼 | 1 | 事件 Event | — | 1 | — | You are visited by a Devil. If you are of evil alignment, you gain one life. If you are good, you lose one life. There is no effect if you are neutral. The Devil then departs to the discard pile. |
| 5 | Evil Darkness | 邪恶黑暗 | 1 | 事件 Event | — | 1 | — | An Evil Darkness from the nether worlds sweeps the land. All characters except those of evil alignment must miss one turn. The Darkness then vanishes to the discard pile. |
| 6 | Imp | 小恶魔 | 1 | 事件 Event | — | 1 | — | You meet a mischievous Imp. Roll 1 die to determine where he teleports you: (1) Crags (2) Forest (3) Tavern (4) Ruins (5) Hidden Valley (6) Cursed Glade The Imp then teleports himself off to the discard pile. |
| 7 | Magical Vortex | 魔法漩涡 | 1 | 事件 Event | — | 1 | — | A Magical Vortex absorbs all Spells from every character. Each character's Spells and the Magical Vortex must be placed immediately on their discard piles. |
| 8 | Market Day | 集市日 | 1 | 事件 Event | — | 1 | — | It's Market Day across the land. Clockwise starting with yourself, all characters may immediately buy available Objects at these prices: Sword 1G, Helmet 1G, Mule 2G, Shield 2G, Water Bottle 1G, Raft 3G Market Day then packs off to the discard pile. |
| 9 | Mephistopheles | 梅菲斯托 | 1 | 事件 Event | — | 1 | — | You have been encountered by Mephistopheles on a mission to this land. If you are evil, gain 1 Craft. If you are good or neutral, he converts you to evil. He then returns to his own dark kingdom - place him on the discard pile. |
| 10 | Pestilence | 瘟疫 | 1 | 事件 Event | — | 1 | — | Pestilence has befouled this Region. All characters in this Region must lose 1 life. The Pestilence then vanishes to the discard pile. |
| 11 | Raiders | 劫掠者 | 1 | 事件 Event | — | 1 | — | A band of Raiders attacks you and steals all your gold. They immediately stash the gold at the Oasis (place the gold there) and retreat to their hide-out. Place the Raiders on the discard pile. |
| 12 | Siren | 海妖塞壬 | 1 | 事件 Event | — | 1 | — | A Siren's song can be heard throughout the Region. All characters in this Region must miss their next turn. The Siren's song then fades to the discard pile. |
| 13 | Storm | 风暴 | 1 | 事件 Event | — | 1 | — | A Storm sweeps through this Region. All the characters in this Region must miss 1 turn. The Storm then abates to the discard pile. |
| 14 | Ape | 猿猴 | 2 | 敌人 Enemy | Animal | 1 | S 3 | A savage Ape is terrorising this area. It will remain here until it is killed. |
| 15 | Bear | 熊 | 2 | 敌人 Enemy | Animal | 1 | S 3 | A ferocious Bear is running amok in this area. It will remain here until it is killed. |
| 16 | Lion | 狮子 | 2 | 敌人 Enemy | Animal | 1 | S 3 | A Lion is preying on everything in this area. It will remain here until it is killed. |
| 17 | Serpent | 巨蛇 | 2 | 敌人 Enemy | Animal | 1 | S 4 | A Serpent has made its home in this area. It will remain here until it is killed. |
| 18 | Wild Boar | 野猪 | 2 | 敌人 Enemy | Animal | 2 | S 1 | There is a Wild Boar roaming this area. It will remain here until it is killed. |
| 19 | Wolf | 狼 | 2 | 敌人 Enemy | Animal | 1 | S 2 | A vicious Wolf now dwells in this area. It will remain here until it is killed. |
| 20 | Dragon | 龙 | 2 | 敌人 Enemy | Dragon | 3 | S 7 | A fearsome Dragon is terrorising this area. It will remain here until it is killed. |
| 21 | Bandit | 强盗 | 2 | 敌人 Enemy | Monster | 2 | S 4 | A Bandit is marauding in this area. He will not attack if you pay 1 gold. He will remain here until he is killed. |
| 22 | Giant | 巨人 | 2 | 敌人 Enemy | Monster | 1 | S 6 | An immense Giant has set up residence in this area. He will remain here until he is killed. |
| 23 | Goblin | 哥布林 | 2 | 敌人 Enemy | Monster | 2 | S 2 | A Goblin is laying waste to this area. It will remain here until it is killed. |
| 24 | Hobgoblin | 大地精 | 2 | 敌人 Enemy | Monster | 2 | S 3 | A brutal Hobgoblin is stalking this area. It will remain here until it is killed. |
| 25 | Ogre | 食人魔 | 2 | 敌人 Enemy | Monster | 2 | S 5 | An Ogre has decided this area is easy pickings. It will remain here until it is killed. |
| 26 | Demon | 恶魔 | 3 | 敌人 Enemy | Spirit | 1 | C 10 | A Demon has appeared from the underworld to cause chaos in this area. It will remain here until it is killed. |
| 27 | Ghost | 幽灵 | 3 | 敌人 Enemy | Spirit | 2 | C 4 | A Ghost materialises in (roll 1 die): (1) City (2) Village (3) Graveyard (4) Chapel (5) Castle (6) Temple It now haunts this area and will remain until it is killed. |
| 28 | Lemure | 劣魔(Lemure) | 3 | 敌人 Enemy | Spirit | 2 | C 1 | This lowly creature from the Underworld pounces at you from the shadows. It will remain here until it is killed. |
| 29 | Shadow | 暗影 | 3 | 敌人 Enemy | Spirit | 2 | C 2 | A Shadow is lurking in the dark corners of this area. It will remain here until it is killed. |
| 30 | Spectre | 怨灵 | 3 | 敌人 Enemy | Spirit | 1 | C 3 | A Spectre has appeared in this area. It will remain here until it is killed. |
| 31 | Wraith | 亡灵 | 3 | 敌人 Enemy | Spirit | 2 | C 5 | A Wraith is wreaking havoc in this area. It will remain until it is killed. |
| 32 | Enchanter | 附魔师 | 4 | 陌生人 Stranger | — | 1 | — | An Enchanter seeks an able adventurer. To the first character landing here with a Craft of 4 or more he will grant one of the following wishes of his choice, then vanish to the discard pile: Gain one Spell, gold, Strength, Craft, life, or fate; or teleport to any space in this Region. |
| 33 | Fairy | 仙女 | 4 | 陌生人 Stranger | — | 1 | — | A Fairy seeks a champion. To the first good character landing here she will grant one of the following wishes of his choice, then vanish to the discard pile: Gain one Spell, gold, Strength, Craft, life, or fate; or teleport to any space in this Region. |
| 34 | Healer | 治疗师 | 4 | 陌生人 Stranger | — | 1 | — | A Healer has made his home here for the rest of the game. He will heal up to 2 lives per visit for any character landing here, free of charge. |
| 35 | Hermit | 隐士 | 4 | 陌生人 Stranger | — | 1 | — | Roll 1 die and place the Hermit on the indicated space: (1) Crypt (2) Plain of Peril (3) Cursed Glade (4) Oasis (5) Crags (6) Forest He will give the first character to visit him there a Talisman, if available, and then vanish to the discard pile. |
| 36 | Mage | 法师 | 4 | 陌生人 Stranger | — | 1 | — | A kindly Mage has made his home here for the rest of the game. He will give one Spell per visit to each good character landing here, if their Craft allows. |
| 37 | Phantom | 幻影 | 4 | 陌生人 Stranger | — | 1 | — | A Phantom will haunt this space until it has granted the first evil character to visit it one of the following wishes of his choice whereupon it will vanish to the discard pile: Gain one Spell, gold, Strength, Craft, life, or fate; or teleport to any space in this Region. |
| 38 | Sorcerer | 术士 | 4 | 陌生人 Stranger | — | 1 | — | A Sorcerer has set up shop here and will remain for the rest of the game. He sells Spells at the price of 1 gold per Spell - but only to those whose Craft allows. You may only buy one Spell per visit. |
| 39 | Witch | 女巫 | 4 | 陌生人 Stranger | — | 1 | — | A Witch lurks in this space for the rest of the game. If you land here roll 1 die: (1) Become a Toad for 3 turns (2) Lose 1 life (3) Gain 1 Strength (4) Gain 1 Craft (5) Gain 1 Spell (6) Replenish fate up to your fate value |
| 40 | Armour | 盔甲 | 5 | 物品 Object | Armour | 1 | — | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 4, 5, or 6, the Armour protected you and you did not lose that life, though you still lost the battle. |
| 41 | Axe | 斧 | 5 | 物品 Object | Weapon | 1 | — | Add 1 to your Strength during battle. You may build a Raft when you are in the Woods or the Forest. |
| 42 | Bag of Gold | 一袋金币 | 5 | 物品 Object | — | 8 | — | Exchange immediately for 1 gold and then place this card on the discard pile. |
| 43 | Helmet | 头盔 | 5 | 物品 Object | Armour | 1 | — | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 6, the Helmet protected you and you did not lose that life, though you still lost the battle. |
| 44 | Raft | 木筏 | 5 | 物品 Object | — | 1 | — | On your next turn, instead of your normal move, you may choose to cross the River to a space directly opposite the one you are in. Whether you cross or not, place the Raft on the discard pile, as it cannot be carried with you. |
| 45 | Shield | 盾牌 | 5 | 物品 Object | Armour | 1 | — | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 5 or 6, the Shield protected you and you did not lose that life, though you still lost the battle. |
| 46 | Sword | 剑 | 5 | 物品 Object | Weapon | 2 | — | Add 1 to your Strength during battle. |
| 47 | Two Bags of Gold | 两袋金币 | 5 | 物品 Object | — | 3 | — | Exchange immediately for 2 gold and then place this card on the discard pile. |
| 48 | Water Bottle | 水壶 | 5 | 物品 Object | — | 1 | — | You do not lose a life in the Desert. |
| 49 | Amulet | 护身符 | 5 | 魔法物品 Magic Object | — | 1 | — | You cannot cast Spells, including the Command Spell. No Spells will affect you, other than the Command Spell. |
| 50 | Cross | 十字架 | 5 | 魔法物品 Magic Object | — | 1 | — | If you are evil, you do not lose a life in the Chapel. If you are good, you do not lose a life in the Graveyard. You may choose to automatically destroy any Spirits without resorting to psychic combat. Spirits destroyed in this manner cannot be kept as trophies. |
| 51 | Holy Grail | 圣杯 | 5 | 魔法物品 Magic Object | — | 1 | — | No evil character may have the Holy Grail. Add 1 to your Craft. You do not lose a life in the Desert. |
| 52 | Holy Lance | 圣枪 | 5 | 魔法物品 Magic Object | Weapon | 1 | — | No evil character may have the Holy Lance. Add 1 to your Strength during battle. Add 3 to your Strength during battle against Dragons. |
| 53 | Magic Belt | 魔法腰带 | 5 | 魔法物品 Magic Object | — | 1 | — | Add 1 to your Strength. |
| 54 | Orb of Knowledge | 知识宝珠 | 5 | 魔法物品 Magic Object | — | 1 | — | Whenever you draw Adventure Cards, you may discard one card of your choice that you do not wish to encounter and draw one more card to replace it, which you must encounter. |
| 55 | Potion of Strength | 力量药水 | 5 | 魔法物品 Magic Object | — | 1 | — | When you drink the potion it will increase your Strength by 2 until the end of the turn. Once you have drunk it, place it on the discard pile. |
| 56 | Ring | 戒指 | 5 | 魔法物品 Magic Object | — | 1 | — | Add 1 to your Strength and 1 to your Craft. |
| 57 | Runesword | 符文剑 | 5 | 魔法物品 Magic Object | Weapon | 1 | — | No good character may have the Runesword. Add 1 to your Strength during battle. When you use the Runesword in battle to defeat an Enemy or another character and then cause him to lose a life, you gain 1 life. |
| 58 | Solomon's Crown | 所罗门王冠 | 5 | 魔法物品 Magic Object | — | 1 | — | Add 2 to your Craft. |
| 59 | Talisman | 护符(Talisman) | 5 | 魔法物品 Magic Object | — | 2 | — | You may only enter the Valley of Fire if you have one of the fabled Talismans. |
| 60 | Wand | 魔杖 | 5 | 魔法物品 Magic Object | — | 1 | — | You may always have at least 1 Spell if your Craft allows (gain a Spell each time you cast your last Spell). |
| 61 | Alchemist | 炼金术士 | 5 | 追随者 Follower | — | 1 | — | The Alchemist can convert any number of Objects you have into gold. Discard the chosen Objects and gain 1 gold for each. He cannot reverse the procedure. |
| 62 | Cursed by a Hag | 女巫诅咒(老妖婆) | 1 | 追随者 Follower | — | 1 | — | You must take her as a Follower. All other Followers immediately leave you - discard them. You may have no other Followers until you rid yourself of the Hag by visiting the Village Mystic (even if he ignores you). You may then discard her. |
| 63 | Gnome | 侏儒 | 5 | 追随者 Follower | — | 1 | — | You need only roll 1 die when opening the Portal of Power by Craft and 2 dice in the Mines. You need not roll the die in the Crags unless you wish to. If you choose to roll, you must accept the result. You may evade creatures and characters in the Hills. |
| 64 | Guide | 向导 | 5 | 追随者 Follower | — | 2 | — | You need not roll the die in the Chasm, Crags, or Forest unless you wish to. If you choose to roll, you must accept the result. |
| 65 | Maiden | 少女 | 5 | 追随者 Follower | — | 1 | — | Add 2 to your Craft. |
| 66 | Mercenary | 雇佣兵 | 5 | 追随者 Follower | — | 1 | — | If you want the Mercenary as your Follower, pay 1 gold. If not, he waits here for a character willing to pay him. While he is your Follower he will add 3 to your Strength in battle until the end of the turn provided you pay 1 gold. You may only pay 1 gold once per turn. |
| 67 | Mule | 骡子 | 5 | 追随者 Follower | — | 1 | — | The Mule can carry an extra four Objects for you. If you lose the Mule, leave any surplus Objects of your choice in the space you are in. |
| 68 | Pixie | 小精灵 | 5 | 追随者 Follower | — | 1 | — | You need not roll the die in the Forest unless you wish to. If you choose to roll, you must accept the result. You may evade creatures and characters in the Woods. |
| 69 | Poltergeist | 捣蛋鬼(骚灵) | 1 | 追随者 Follower | — | 1 | — | A Poltergeist has attached itself to you. You must take it as a Follower. Its only effect is to slow your movement to 1 space per turn. You can only rid yourself of it by crossing the River, either by bridge, raft, or ferry. You must then discard it. |
| 70 | Prince | 王子 | 5 | 追随者 Follower | — | 1 | — | You may have up to 2 lives per visit healed at the Castle for free. You may exchange the Prince for 3 gold at the Castle. If you do this, you must place him on the discard pile. |
| 71 | Princess | 公主 | 5 | 追随者 Follower | — | 1 | — | You may have up to 2 lives per visit healed at the Castle for free. You may exchange the Princess for 3 gold at the Castle. If you do this, you must place her on the discard pile. |
| 72 | Unicorn | 独角兽 | 5 | 追随者 Follower | — | 1 | — | Add 1 to your Strength and 1 to your Craft. |
| 73 | Cave | 洞穴 | 6 | 地点 Place | — | 1 | — | The Cave will remain here for the rest of the game. See what you discover inside by rolling 1 die: (1) Attacked by a Dragon with Strength 7 (2) Attacked by a Goblin with Strength 2 (3) Lost for 1 turn (4) Gain 2 gold (5) Gain 2 gold (6) Gain 3 gold |
| 74 | Fountain of Wisdom | 智慧之泉 | 6 | 地点 Place | — | 1 | — | Place a total of four Craft here when revealed. You may drink from the Fountain once per visit and take one Craft from the Fountain to add to your own Craft. When all four have been taken, the Fountain vanishes to the discard pile. |
| 75 | Magic Portal | 魔法传送门 | 6 | 地点 Place | — | 1 | — | The Magic Portal will remain here for the rest of the game. You may pass through if you wish. Roll 1 die to determine where you are teleported to: (1) Crags (2) Village (3) City (4) Warlock's Cave (5) Temple (6) Plain of Peril |
| 76 | Magic Stream | 魔法溪流 | 6 | 地点 Place | — | 1 | — | Place a total of four Strength here when revealed. You may drink at the Stream once per visit and increase your Strength by taking one Strength from the Stream. When all 4 have been taken, the Stream vanishes to the discard pile. |
| 77 | Market | 集市 | 6 | 地点 Place | — | 1 | — | A Market has set up here for the rest of the game. On each visit you may buy available Objects at these prices: Sword 1G, Helmet 1G, Water Bottle 1G, Shield 2G, Mule 2G, Raft 3G |
| 78 | Marsh | 沼泽 | 6 | 地点 Place | — | 1 | — | The Marsh will remain here for the rest of the game. Whenever you land here, if your Strength is less than 5 you must miss one turn. |
| 79 | Maze | 迷宫 | 6 | 地点 Place | — | 1 | — | The Maze will remain here for the rest of the game. Whenever you land here, if your Craft is less than 5, you must miss one turn. |
| 80 | Pool of Life | 生命之池 | 6 | 地点 Place | — | 1 | — | Place a total of four lives here when revealed. You may bathe in the Pool once per visit and take one life from the Pool to add to your own lives. When all four have been taken away, the Pool of Life drains away to the discard pile. |
| 81 | Shrine | 神龛 | 6 | 地点 Place | — | 1 | — | The Shrine will remain here for the rest of the game. Roll 1 die to pray with the following results: (1) Ignored (2) Gain 1 fate (3) Gain 1 gold (4) Gain 1 Spell (5) Gain 1 life (6) Teleport to any space in the same Region. |

**合计：81 种 / 104 张**（官方组件数 104）。

按类型统计：Enemy-Animal 7，Enemy-Dragon 3，Enemy-Monster 9，Enemy-Spirit 10，Event 13，Follower 13，Magic Object 13，Object 19，Place 9，Stranger 8

---

## 2. 法术牌堆 Spell Deck（24 张）

规则要点（规则书）：角色按技巧值持有法术（起始数量印在角色卡上）；法术用完弃掉；牌堆耗尽后把弃牌洗回。法术施放时机印在每张卡的第一句。

| 英文名 | 中文名 | 张数 | 施放时机 | 效果原文 (English) | edwebb 标注法术系 ⚠ |
|---|---|---|---|---|---|
| Acquisition | 夺取 | 1 | Cast at the start of your turn, before you move. | Cast at the start of your turn, before you move. Take one Object of your choice or one gold from any character. | Darkness |
| Alchemy | 炼金术 | 1 | Cast at the start of your turn, before you move. | Cast at the start of your turn, before you move. Convert any number of Objects you have into gold. Discard the chosen Objects and gain 1 gold for each. | Darkness |
| Counterspell | 反制法术 | 2 | Cast as required. | Cast as required. Negate the effects of any Spell just cast, including the Command Spell. | Destruction |
| Destroy Magic | 毁灭魔法 | 1 | Cast at the start or end of your turn. | Cast at the start or end of your turn. No character, including yourself, may cast a Spell or use any Magic Object until the start of your next turn. | Destruction |
| Destruction | 毁灭 | 2 | Cast at the start of your turn, or when you have just completed your move. | Cast at the start of your turn, or when you have just completed your move. Remove any faceup Adventure Card from the board and place it on the discard pile. | Destruction |
| Divination | 占卜 | 1 | Cast at the start of your turn, before you move. | Cast at the start of your turn, before you move. Take one secret look at the top five cards on the Adventure Deck. | Darkness |
| Healing | 治疗 | 2 | Cast as required. | Cast as required. By casting it on yourself or any other character the recipient is healed up to his life value. | Nature |
| Hex | 诅咒印记 | 1 | Cast at the start of your turn, before you move. | Cast at the start of your turn, before you move. Place this card on any space in the Outer or Middle Region not already occupied by a character. It remains for 3 complete rounds, after which it is placed on the discard pile. Any character landing on the Hex loses a life. | Darkness |
| Immobility | 定身 | 2 | Cast at the start of a character's turn, before he moves. | Cast at the start of a character's turn, before he moves. If cast on a character, he is immobilised (may do nothing apart from negating this Spell with Counterspell) for the duration of that turn. If cast on a creature, it cannot be attacked but may be evaded until the end of the turn. | Darkness |
| Invisibility | 隐身 | 1 | Cast as required. | Cast as required. You may evade any creature or character until the end of this turn. | Darkness |
| Mesmerism | 催眠 | 1 | Cast at the start of your turn, before you move. | Cast at the start of your turn, before you move. Take one Follower of your choice from any character. | Darkness |
| Nullify | 无效化 | 1 | Cast at any time on any character. | Cast at any time on any character. That character must discard all of his Spells. | Destruction |
| Preservation | 守护 | 1 | Cast as required, on any character, Follower, or Enemy. | Cast as required, on any character, Follower, or Enemy. It prevents a character from losing a life or a Follower from being killed. When cast on an Enemy, it prevents it from being killed, and the attack is considered a stand-off. | Light |
| Psionic Blast | 心灵冲击 | 2 | Cast on yourself when you are about to engage in battle. | Cast on yourself when you are about to engage in battle. Add your Craft value to your Strength until the end of the battle. | Light |
| Random | 随机 | 2 | Cast on any character at any time. | Cast on any character at any time. He rolls 1 die to determine the effect on him: (1) Become a Toad for 3 turns (2) Lose Strength* (3) Lose Craft* (4) Lose all gold (5) Gain 1 Strength (6) Gain 1 life * All but Strength and Craft values and those gained from Followers and Objects. | Destruction |
| Teleport | 传送 | 2 | Cast on yourself instead of rolling the die for movement. | Cast on yourself instead of rolling the die for movement. Teleport to any other space in the same Region. This Spell cannot be cast in the Inner Region. | Destruction |
| Temporal Warp | 时间扭曲 | 1 | Cast at the start of your turn, before you move. | Cast at the start of your turn, before you move. You may take three successive turns instead of one before play passes to the next player. | Nature |

**合计：17 种 / 24 张**（官方组件数 24）。

---

## 3. 购买牌堆 Purchase Deck（28 张）

购买卡在游戏开始时**正面朝上**放在棋盘旁（规则书 Setup 第 4 步）。角色通过购买、角色起始装备或其他效果拿到这些物品时，从购买牌堆拿；丢弃时放回购买牌堆而不是冒险弃牌堆。购买牌堆用完后就买不到了。卡面本身**不印价格**，价格印在棋盘格（Village 铁匠铺）和冒险卡（Market、Market Day）上。

| 英文名 | 中文名 | 类型 | 子类型 | 购买牌堆张数 | 冒险牌堆另有 | 遭遇编号 | Village 铁匠铺 Blacksmith ⚠ | Market / Market Day | 效果原文 (English) |
|---|---|---|---|---|---|---|---|---|---|
| Armour | 盔甲 | Object | Armour | 4 | 1 | 5 | 4G | 不卖 | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 4, 5, or 6, the Armour protected you and you did not lose that life, though you still lost the battle. |
| Axe | 斧 | Object | Weapon | 4 | 1 | 5 | 3G | 不卖 | Add 1 to your Strength during battle. You may build a Raft when you are in the Woods or the Forest. |
| Helmet | 头盔 | Object | Armour | 4 | 1 | 5 | 2G | 1G | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 6, the Helmet protected you and you did not lose that life, though you still lost the battle. |
| Shield | 盾牌 | Object | Armour | 4 | 1 | 5 | 3G | 2G | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 5 or 6, the Shield protected you and you did not lose that life, though you still lost the battle. |
| Sword | 剑 | Object | Weapon | 3 | 2 | 5 | 2G | 1G | Add 1 to your Strength during battle. |
| Water Bottle | 水壶 | Object | — | 4 | 1 | 5 | 不卖 | 1G | You do not lose a life in the Desert. |
| Mule | 骡子 | Follower | — | 4 | 1 | 5 | 不卖 | 2G | The Mule can carry an extra four Objects for you. If you lose the Mule, leave any surplus Objects of your choice in the space you are in. |
| Raft | 木筏 | Object | — | 1 | 1 | 5 | 不卖（持斧在 Woods/Forest 可自造） | 3G | On your next turn, instead of your normal move, you may choose to cross the River to a space directly opposite the one you are in. Whether you cross or not, place the Raft on the discard pile, as it cannot be carried with you. |

**合计：8 种 / 28 张**（4+4+4+4+3+4+4+1 = 28，与官方一致）。

补充：
- 规则书第 12 页：角色最多持有 4 件 Object（Mule 额外 +4）；超出时须立即选择丢弃。
- 盔甲类（Armour / Shield / Helmet）：规则书第 12 页 “A character may only use one Armour during an attack.”，即一次只能用一件盔甲判定。
- 武器类（Sword / Axe / Holy Lance / Runesword）：规则书第 12 页，一次只能使用一件 Weapon。

---

## 4. 其他卡牌与规则文字

### 4.1 护符卡 Talisman Cards（4 张，独立牌堆）
| 英文名 | 类型 | 张数 | 遭遇编号 | 效果原文 |
|---|---|---|---|---|
| Talisman | Magic Object | 4（护符牌堆）+ 2（冒险牌堆，见第 1 节） | 5 | You may only enter the Valley of Fire if you have one of the fabled Talismans. |

获取途径：冒险牌堆中的 2 张 Talisman；Hermit（隐士）陌生人卡；完成 Warlock 任务；部分棋盘格结果（⚠ 待对照棋盘文字确认）。“if available”指护符牌堆还有剩余。

### 4.2 蟾蜍卡 Toad Cards（4 张）+ 蟾蜍小人 4 个
卡面（Wiki 存档原文）：

> You are now a slimy Toad for 3 turns.
> Leave all your Objects, Followers, and gold on the space where you were turned into a Toad.
> While you are a Toad, you have: Strength: 1 / Craft: 1 / Move: One space per turn (no die roll) / Life: Retain your character's lives / Fate: Retain your character's fate.
> You cannot add the additional Strength and Craft points of your character.
> You cannot cast or gain Spells, though you may keep the ones you had.
> When you return to normal, your character will be as before, minus Objects, Followers, gold, fate, and lives lost while a Toad.

触发来源：Witch 陌生人掷 1、Random 法术掷 1，另有部分棋盘格结果表会把角色变成蟾蜍（⚠ 具体格子待对照棋盘文字确认）。

### 4.3 阵营卡 Alignment Cards（4 张，双面）
一面 Good、一面 Evil。用途：角色阵营与角色卡上印的不同时，放在角色卡上标示当前阵营（规则书第 4 页）。

| 面 | 原文 |
|---|---|
| Good | This card shows that a character has changed to Good alignment. |
| Evil | This card shows that a character has changed to Evil alignment. |

改变阵营的来源（基础版）：Mephistopheles 事件（转邪恶）；部分棋盘格结果也会改变阵营（⚠ 待对照棋盘文字确认）。中立（Neutral）没有对应卡面，去掉阵营卡即回到角色卡印的阵营。

### 4.4 王冠与命令法术 Crown of Command / Command Spell（无卡牌，规则书第 20 页）
> The last space on the board is the Crown of Command. It can only be reached from the Valley of Fire space, which can only be entered by characters that have a Talisman. If a character does not have a Talisman, then he must turn back. When a character is on the Crown of Command space, a character does not move but remains there instead. Characters on the Crown of Command cannot turn back. If there is already another character on the Crown of Command space when a character lands on it, the character there must be encountered. Once two (or more) characters are on the Crown, those characters' turns consist only of encountering one of the other characters. A character who is alone on the Crown of Command space on his turn must cast one Command Spell at all other characters. To do so, the caster rolls one die. If a "1," "2," or "3" is rolled, the Spell has no effect. On a "4," "5," or "6," all of the other characters lose one life. If a character is killed by the Command Spell, that player loses the game and may not start another character.

相关卡牌交互：Amulet（持有者不能施放法术，包括 Command Spell；除 Command Spell 外法术对其无效）；Counterspell 可抵消 Command Spell；规则书第 13–14 页 “Casting Spells”：自己回合可施放的法术数不超过回合开始时持有数，别人回合只能施放 1 个，但这些限制不适用于 Command Spell。

### 4.5 术士洞穴任务 Warlock's Cave（基础版无任务卡，掷骰）
棋盘格原文：“You May Roll 1 Die to Accept A Quest”

| 骰点 | 任务原文 |
|---|---|
| 1 | Take 1 life from another character. |
| 2 | Kill 1 Enemy. |
| 3 | Deliver (discard) 1 Follower. |
| 4 | Deliver (discard) 1 Magic Object. |
| 5 | Deliver (discard) 3 gold. |
| 6 | Deliver (discard) 2 gold. |

> When you complete the quest, the Warlock immediately teleports you back here and gives you a Talisman, if available, as your reward.

规则书补充：同一时间只能接一个任务；能完成时必须立即完成；接了任务但没完成的角色，Warlock 会阻止他打开 Portal of Power。⚠ 骰点与任务的对应顺序取自 Wiki 列表顺序，建议对照棋盘扫描图确认。

### 4.6 角色卡 Character Cards（14 张）
Assassin 刺客、Druid 德鲁伊、Dwarf 矮人、Elf 精灵、Ghoul 食尸鬼、Minstrel 吟游诗人、Monk 僧侣、Priest 牧师、Prophetess 女先知、Sorceress 女巫师、Thief 盗贼、Troll 巨魔、Warrior 战士、Wizard 巫师。
（角色数值与能力不在本文范围；Wiki 存档有每个角色的独立页面，如 `talismanwiki.com/Assassin_(Character)`。）

### 4.7 基础版里不存在的卡牌类型（避免误做）
Warlock Quest Cards（The Reaper）、Alternative Ending Cards（The Reaper 起）、Terrain Cards、Stores/Shop Cards（The City）、Dungeon/Highland/Woodland Cards、Toad 以外的变形卡（如 Statue，属于同人卡）、Runestones、Legendary Deck（数字版/同人）均不属于基础版。

---

## 5. 素材与数据来源（含授权）

### 5.1 卡牌文字 / 数据
| 来源 | 地址 | 内容 | 授权 / 备注 |
|---|---|---|---|
| Talisman Wiki（talismanwiki.com） | 原站 http://www.talismanwiki.com/Category:Revised_4th_Edition （已下线）；存档 https://web.archive.org/web/2020/http://www.talismanwiki.com/Category:Revised_4th_Edition | 每张卡的标题、类型、子类型、数值、遭遇编号、张数、原文，以及棋盘格文字 | 页脚声明 “Content is available under Attribution-Noncommercial 3.0 Unported”（CC BY-NC 3.0）。卡面文字本身版权属 FFG/Games Workshop |
| Talisman Fandom Wiki | https://talisman.fandom.com/ | 同类内容 | 本次抓取被 Cloudflare/402 拦截；Fandom 文字一般为 CC BY-SA |
| Talisman Expansion Database（Ed Webb） | http://talisman.edwebb.net/expansions/expansion-344.html | 基础版 107 种卡按牌堆拆分的张数（含 Spell/Purchase/Talisman） | 无明确授权；只取了张数信息 |
| FFG 规则书 PDF | https://cdn.1j1ju.com/medias/6b/ae/41-talisman-revised-4th-edition-rulebook.pdf | 组件表、遭遇顺序、Crown of Command、Warlock 规则 | FFG 版权 |
| FFG 组件清单 | https://pdfcoffee.com/ffg-talisman-revised-4th-edition-contents-pdf-free.html ；https://www.scribd.com/doc/135803824/FFG-Talisman-Revised-4th-Edition-Contents | 每张卡张数与敌人数值 | FFG 版权 |
| BGG 文件区 | https://boardgamegeek.com/files/thing/27627 | “Card list.xlsx”（tombrun，含基础版和全部扩展的卡表）；PSiEK311 的组件核对清单 PDF（在 https://boardgamegeek.com/files/thing/121786 ） | 需 BGG 登录下载，本次未下载；用户上传内容 |
| Talisman Island | https://www.talismanisland.com/resources/expansions/revised-4th-edition/ | 同人卡、Strange Eons 制卡插件与卡牌模板、数字版改动卡（redux-cards-lite.zip）、基础版 Legendary 牌堆（legendary-base.zip）、促销卡 Instructor/Doppelganger（promo-complete.zip） | 非官方粉丝站，无统一授权，见 https://www.talismanisland.com/legal/ |

### 5.2 GitHub 仓库
| 仓库 | 内容 | 许可证 | 可用性 |
|---|---|---|---|
| [lordjancso/talisman-server](https://github.com/lordjancso/talisman-server)（PHP/Symfony，2015） | `app/Resources/card/adventure.json`（81 种）、`spell.json`（17 种）、`purchase.json`（8 种）、`miscellaneous.json`（Talisman）。字段：title、content(HTML)、image、type、sub_type、strength、craft、encounter_number、copies | 无 LICENSE 文件，composer.json 写 `"license": "proprietary"` | **不能直接拷贝进项目**。只作对照参考；JSON 里有个别非法转义（`\'`），解析前需修正；adventure.json 的 copies 是 Wiki 合计值（含购买牌堆） |
| [paulhopkins/TalismanCLI](https://github.com/paulhopkins/TalismanCLI)（Java） | 命令行版的棋盘/玩家逻辑，没有卡牌数据 | GPL-2.0 | 可参考棋盘状态建模；GPL 有传染性 |
| [tomasvalettini/Talisman](https://github.com/tomasvalettini/Talisman)（C++/Qt） | `data/map.xml` 外圈/中圈/内圈格子顺序，`img/` 有自绘格子底图和骰子图 | 无 LICENSE | 只作参考 |
| [Maromarius/TalismanGame](https://github.com/Maromarius/TalismanGame)（C++） | 每张卡一个类（如 Mephistopheles.cpp、WildBoar.cpp） | 无 LICENSE | 只作参考 |
| [BarKar96/TalismanOnline](https://github.com/BarKar96/TalismanOnline)（Unity） | 波兰语自编卡组 `deck_cards.txt`，不是官方卡 | 无 LICENSE | 不适用 |
| [tylorlilley/talisman-randomizer-3](https://github.com/tylorlilley/talisman-randomizer-3)（Android） | Revised 4th 角色/扩展随机器 | 无 LICENSE | 不含卡牌文字 |

GitHub 上没有找到许可证宽松、同时包含完整 Revised 4th 卡面文字的数据集。本文表格即可作为项目自己的数据底稿（建议转成 JSON 放入 `talisman/data/`）。

### 5.3 美术 / 图片素材
| 来源 | 地址 | 说明 | 授权 |
|---|---|---|---|
| Talisman Wiki 卡图（存档） | 形如 `http://web.archive.org/web/2020id_/http://www.talismanwiki.com/wiki/images/4/45/Ape.png`；每张卡的图片路径都在 lordjancso JSON 的 `image` 字段里 | 实测 Ape.png 为 138×116 的卡面插画裁切图（不是整张卡），可做缩略图 | 插画版权属 FFG/Games Workshop，Wiki 为合理使用 |
| edwebb 牌背图 | http://talisman.edwebb.net/decks/deck-1b.png 等 | 各牌堆小牌背图标 | 同上 |
| Talisman Island 棋盘扫描 | 如 tde-realm-of-souls-board.zip（150dpi Talisman 棋盘扫描，带数字版 Realm of Souls 改动） | 可参考棋盘布局 | 粉丝站，版权属原权利人 |
| Strange Eons Talisman 插件与模板 | Talisman Island 资源页 | 可生成 Revised 4th 风格卡框 | 插件本身免费，卡框美术属 FFG 风格 |
| tomasvalettini/Talisman `img/` | GitHub | 自绘的简单格子底图、骰子图 | 无 LICENSE |

**授权提醒**：Talisman 的名称、规则文字和美术版权属 Games Workshop（授权给 FFG，后转 Pegasus/Avalon Hill 等）。网页复刻如果只给自己或小范围用，可以引用文字；公开发布时建议：卡牌文字改写成自有表述或只保留机制数据，美术用自绘或 CC0 素材替代，不要直接打包 Wiki 图片或扫描图。
