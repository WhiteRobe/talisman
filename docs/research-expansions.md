# Talisman Revised 4th Edition（FFG）扩展调研

> 调研日期：2026-11-28。格式沿用 `docs/research-cards.md`：英文名、卡面原文保留英文，中文名是本项目暂定译名。
> Part A 概览全部 R4 扩展；Part B（The Reaper）和 Part C（The Dungeon）是下一步要实现的内容，所以写到逐卡。

## 0. 数据来源、可信度标记与已知缺口

**网络状况**：talismanwiki.com 已无法访问，web.archive.org、BGG 在本机也被封锁，所以这次拿不到基础版那样的 Wiki 逐页存档。实际用到的来源：

| 标记 | 来源 | 说明 |
|---|---|---|
| [RB] | 官方规则书 PDF：[Reaper](https://cdn.1j1ju.com/medias/c8/40/47-talisman-the-reaper-rulebook.pdf)、[Dungeon](https://cdn.1j1ju.com/medias/5b/5a/11-talisman-the-dungeon-rulebook.pdf) 等（Part A 列出全部） | 最权威，覆盖组件、规则、示例图 |
| [TW] | talismanwiki.com 页面，通过搜索引擎摘要间接读取 | 是 R4 原文，但中间经过一次摘要，个别措辞可能被改写 |
| [5e] | [Talisman Island Wiki](https://www.talismanisland.com/wiki/talisman-the-reaper-classic/) 的 “Reaper Classic / Dungeon Classic” 页面 | Nomad 2024–2026 年把 R4 扩展移植到 Digital 5th Edition 的版本。**数值和效果与 R4 基本一致，措辞按 5 版改过**：用 defeat 替代 kill，用 skip 替代 miss，并加上 “Upon defeat, collect this card as a trophy.”（R4 的战利品是默认规则，本文抄录时已删去这一句）。逐页抓取，结构化程度最高 |
| [BGG] | BGG “Talispedia attempt” 帖（R4 卡面的玩家转录），经搜索摘要读取 | 可信度中高 |
| [ST] | Steam 上 Talisman Digital Edition 的攻略和讨论帖 | 数字版文字，接近 R4 |
| [ed] | [edwebb Talisman Expansion Database](http://talisman.edwebb.net/expansions/expansion-346.html) | 只有卡名、类型、张数，没有卡面文字 |
| [PL] | [Galakta 论坛的波兰版逐张清单](http://www.forum.galakta.pl/viewtopic.php?t=1830) | 波兰文。Reaper 90 张和 Dungeon 128 张逐张编号，用来核对**张数** |
| [PLW] | 波兰版 Talisman Wiki（[magiaimiecz.eu](https://magiaimiecz.eu)）整站导出 | Galakta 官方波兰语译本的 R4 卡面逐页转录（含张数、遭遇编号、数值）。2026-11-30 用它补齐了 Dungeon 牌堆原先缺原文的 28 张卡；表中标 [PLW] 的原文是从波兰文回译的英文，措辞不是官方英文，效果可信 |
| [FFG] | [FFG 论坛存档](https://ffg-forum-archive.entropicdreams.com/topic/2908-reaper-card-list/page/2/)（Reaper Card List 等帖） | 卡名、力量/技巧值 |

**可信度约定**：文字列末尾不标注的就是 [TW] 原文。标 [5e] 的是 5 版措辞，效果可以照用，逐字复刻前要再核对。**⚠ = 没有找到原文或数值，是转述或推断，实现前必须复核。**

**主要缺口（⚠ 汇总）**
1. ~~Dungeon 牌堆约 20 张冷门卡缺原文~~ **已解决（2026-11-30）**：Battle Hulk、Black Elf、Blight Haunt、Bloodroot、Bronze Dragon、Colossal Ogre、Crawling Slime、Gate Keeper、Giant Beetle、Giant Worm、Gnoll、Goblin Tunneler、Phantom Hound、Rune Dancer、Servant of Darkness、Soulbinder、Tinker Imp、Vampire Bats、Vampire Prince、Nightmare（Dungeon 版），以及 Blood Stone、Book of Diablerie、Chest、Crystal of Power、Gauntlet of Might、Oaths of Vengeance（原写作 Oath of Vengeance）、Shield of Faith、Spell Ring、Torch，全部按 [PLW] 补齐，见 C.3。
2. **Dungeon 版图格子顺序**只能部分还原（见 C.2）。Guard Room、Cell、Kitchen、Torture Chamber、Corridor、Cavern、Tunnel、Dungeon Entrance 的格子原文只有转述。
3. Reaper 的 12 张 Warlock Quest 卡：只拿到 5 版的风味文字。任务要求就是卡名本身，奖励由规则决定（见 B.3），不影响实现。
4. 本会话的 WebSearch 额度（200 次）已经用完。等额度恢复后，用 `talismanwiki "卡名"` 逐张补搜。最好的办法是拿到卡牌扫描图或 Digital Edition 游戏内文字。

---

# Part A — 全部 R4 扩展概览

| # | 扩展 | 年份 | 类型 | 新角色 | 新牌堆 / 组件（官方数量） | 新版图及连接方式 | 替代结局 | 关键新机制 |
|---|---|---|---|---|---|---|---|---|
| 1 | **The Reaper** | 2008 | 小盒（卡牌加 1 个死神人偶） | 4：Dark Cultist、Knight、Merchant、Sage | 90 Adventure、26 Spell、12 Warlock Quest、4 Character、1 Grim Reaper 卡及人偶 | 无 | **无**。5 版 Reaper Classic 新增了 “Danse Macabre”，那是数字版独有 | Grim Reaper（掷出 1 点移动时移动死神）；Warlock Quest 卡（自选任务） |
| 2 | **The Dungeon** | 2009 | 大盒，角落版图 | 5：Amazon、Gladiator、Gypsy（5 版改名 Fortune Teller）、Philosopher、Swashbuckler | 128 Dungeon、20 Spell、10 Adventure、10 Treasure、5 Character | Dungeon 板，接在主版图 **Ruins** 格（外区）。从 Ruins 直接走进 Dungeon Entrance | 无结局卡。规则书的替代规则里有 “Winner Takes All”（5 版做成了结局卡） | 单线路径加箭头；Lord of Darkness（S12/C12）；Treasure 卡；可从 Treasure Chamber 直达 Crown |
| 3 | **The Frostmarch** | 2009 | 小盒 | 4：Leprechaun、Necromancer、Ogre Chieftain、Warlock | 84 Adventure、20 Spell、24 Warlock Quest、3 Alternative Ending、4 Character | 无 | 3 张：Ice Queen、Crown and Sceptre、Warlock Quests（已核实，见 Part D） | **首个带替代结局的扩展**，分 Revealed（明置）/Hidden（暗置）两种用法；Warlock Quest 改为抽顶牌（可混入 Reaper 的任务） |
| 4 | **The Highland** | 2010 | 大盒，角落版图 | 6：Alchemist、Highlander、Rogue、Sprite、Valkyrie、Vampiress | 142 Highland、10 Spell、12 Adventure、4 Relic、3 Alternative Ending、6 Character | Highland 板，接在 **Crags** 格。终点是 Eyrie | Battle Royale、Eagle King、Hand of Doom | 单线路径；在 Eyrie 击败 Eagle King（S8/C8）可得 Relic |
| 5 | **The Sacred Pool** | 2010 | 小盒 | 4：Chivalric Knight、Cleric、Dread Knight、Magus | 72 Adventure、16 Spell、24 Quest Reward、12 Stables、3 Alternative Ending、4 Neutral Alignment、4 Character | 无 | Demon Lord、Judgement Day、The Sacred Pool | Quest Reward：完成任务后代替拿 Talisman；Stables 坐骑牌堆；中立阵营卡 |
| 6 | **The Dragon** | 2011 | 大盒，**内区覆盖板** | 6：Conjurer、Dragon Hunter、Dragon Priestess、Dragon Rider、Fire Wizard、Minotaur | 双面覆盖板（Dragon Realm / Dragon Tower）、168 Dragon（三条龙王各 56）、3 Draconic Lord、140 Dragon Token、19 Sleep Token、1 Crown Token、3 Alternative Ending、6 Character；**没有法术卡** | 覆盖板**盖住主版图的 Inner Region** | Domain of Dragons、Dragon King、Dragon Slayers | 每回合抽龙标记，攒满鳞片成为 Dragon King；有鳞格改抽 Dragon 卡；默认胜利条件改为在 Crown 击败 Dragon King |
| 7 | **The Blood Moon** | 2012 | 小盒加狼人人偶 | 3：Doomsayer、Grave Robber、Vampire Hunter | 111 Adventure、10 Spell、1 Time Card、6 Lycanthrope、3 Alternative Ending、3 Character、1 Werewolf 卡及人偶 | 无 | Horrible Black Void、Lightbearers、狼人结局 ⚠（edwebb 写作 “Blood Moon Werewolf”） | 昼夜（抽到 Event 就翻面，白天生物 −1，夜晚 +1）；Werewolf 人偶（开局放在 Forest，掷出 1 点时移动） |
| 8 | **The City** | 2013 | 大盒，角落版图 | 6：Bounty Hunter、Cat Burglar、Elementalist、Spy、Tavern Maid、Tinkerer | 82 City、12 Armoury、12 Pet、16 Magic Emporium、16 Potion、8 Stables、18 Wanted Poster、4 Neutral Alignment、3 Alternative Ending、6 Character | City 板，接在主版图 **City** 格 | Assassins' Guild、Merchants' Guild、Thieves' Guild | 商店格；Wanted Poster 赏金；Jail；单向街道 |
| 9 | **The Nether Realm** | 2013/14 | 卡牌包（Fantasy Flight Supply 品牌） | 无 | 36 Nether、3 Alternative Ending | 无 | The Hunt、The Gauntlet、Pandora's Box | 一整套全新的高难度 Nether 牌库，只配合这三张结局使用 |
| 10 | **The Firelands** | 2014 | 小盒 | 4：Dervish、Jin Blooded、Nomad、Warlord | 81 Adventure、19 Spell、19 Terrain、3 Alternative Ending、4 Character、34 Fireland Token | 无 | Spreading Flames、A Hero Rises、Crown of Flame | 火焰标记（停在着火格失 1 命）；Burn / Fireproof；Terrain 卡改地形；Strength/Craft 双值敌人；Trinket |
| 11 | **The Woodland** | 2014 | 大盒，角落版图 | 5：Ancient Oak、Leywalker、Scout、Spider Queen、Totem Warrior | 103 Woodland、10 Adventure、20 Path、14 Destiny、5 Spell、3 Alternative Ending、5 Character，另有各类 token | Woodland 板，接在 **Forest** 格。终点是 Meeting with Destiny | Wanderlust（需要四块角落版图）、War of Seasons、Judged by Fate | 命运标记分 Light/Dark 两面，Fatebound；Path 卡；Destiny 卡 |
| 12 | **The Deep Realm(s)** | 2015 | FFG 实体按需印刷（POD）小扩展。2018 年并入 Nomad 数字版；Pegasus 把它和 Nether Realm 合并重印为 The Lost Realms | 无 | 2 Realm Card（Wraith Lord's Domain、Rat Queen's Lair）、20 Bridge、20 Tunnel | 两张 Realm 卡放在 **Dungeon 板与 City 板之间**，必须同时使用这两个扩展 | 无 | Rat Run、Skull Passage 等格子 ⚠（组件表取自 Lost Realms 规则书） |
| 13 | **The Harbinger** | 2015 | 小盒加人偶 | 3：Ascendant Divine、Celestial、Possessed | 75 Harbinger、10 Spell、32 Omen、10 Terrain、2 Alternative Ending、3 Character、Harbinger 人偶及卡 | 无 | End of Days、Armageddon Crown | Omen 预兆倒计时（弃完则全员失败）；Harbinger 人偶（抽到 Event 时移动，同区域抽牌改抽 Harbinger 卡）；Cursed 物品 |
| 14 | **The Cataclysm** | 2016 | **整块替换主版图** | 5：Arcane Scion、Barbarian、Black Knight、Mutant、Scavenger | Cataclysm 主版图、47 Adventure、40 Denizen、25 Remnant、24 Purchase、6 Talisman、6 Warlock Quest、10 Terrain、10 Spell、4 Alternative Ending、5 Character | 新主版图，兼容四块角落版图 | The Eternal Crown（默认结局，开局必放）、Cult of the Damned（合作）、Lands of Wonder、The One Talisman | Denizen（城镇格改抽 NPC 卡）；Remnant 遗物；内区换成冰原主题 |

规则书 PDF：[Frostmarch](https://www.talismanisland.com/tm05_rules.pdf)、[Highland](https://www.talismanisland.com/rules_4re_highland_en.zip)、[Sacred Pool](https://cdn.1j1ju.com/medias/78/fe/04-talisman-revised-4th-edition-the-sacred-pool-rulebook.pdf)、[Dragon](https://www.talismanisland.com/rules_4re_dragon_en.zip)、[Blood Moon](https://cdn.1j1ju.com/medias/67/98/f0-talisman-revised-4th-edition-the-blood-moon-rulebook.pdf)、[City](https://cdn.1j1ju.com/medias/f0/bc/72-talisman-the-city-rulebook.pdf)、[Nether Realm](https://cdn.1j1ju.com/medias/de/26/34-talisman-revised-4th-edition-the-nether-realm-rulebook.pdf)、[Firelands](https://cdn.1j1ju.com/medias/81/08/d9-talisman-the-firelands-rulebook.pdf)、[Woodland](https://cdn.1j1ju.com/medias/90/db/fc-talisman-revised-4th-edition-the-woodland-rulebook.pdf)、[Harbinger](https://cdn.1j1ju.com/medias/ee/a3/67-talisman-revised-4th-edition-the-harbinger-rulebook.pdf)、[Cataclysm](https://cdn.1j1ju.com/medias/4d/29/9e-talisman-revised-4th-edition-the-cataclysm-rulebook.pdf)、[Lost Realms（含 Deep Realms）](https://cdn.1j1ju.com/medias/4c/b4/2f-talisman-the-lost-realms-rulebook.pdf)。

**要点**
- 角落版图（Dungeon/Highland/City/Woodland）的模式相同：从主版图某个外区格进入，走一条带箭头的单线路径，终点是 Boss 加奖励。所以 Dungeon 实现好以后，可以抽象出 “corner region” 框架复用。
- “替代结局卡”机制从 Frostmarch 才开始。Reaper 和 Dungeon 都**没有结局卡**。
- ⚠ Part A 里小盒扩展的角色名、结局名主要来自 edwebb 和检索摘要，组件数量来自规则书。

---

# Part B — The Reaper（2008，小盒）

## B.1 组件 [RB]
90 Adventure、26 Spell、12 Warlock Quest、4 Character 卡及 4 个人偶、1 Grim Reaper 卡及人偶、规则单。所有卡牌都有骷髅扩展标记。

**准备**：新角色卡、冒险卡、法术卡分别洗进对应牌堆。下面两条可选规则可以单独启用，开局时大家商定：
- Warlock Quest：把 12 张任务卡面朝下放在版图旁。
- Grim Reaper：死神卡放在版图旁，死神人偶放在 **Portal of Power** 格。

⚠ **张数核对**：edwebb 的 Reaper 列表混入了两张预购赠卡 **Doppelganger、Instructor**，又漏了 6 张陌生人，不能直接用。本文的 90 张以波兰版逐张清单 [PL] 为准：不含 Doppelganger、Instructor，含 Psychic Crystal、Runeskull Wand。5 版 Reaper Classic 的 92 张，就是这 90 张加上那两张赠卡。

## B.2 Grim Reaper 规则 [RB]
- 死神**不是角色**，不能被任何法术、冒险卡或特殊能力影响。
- **移动时机**：有玩家**为移动掷出 1 点**时，他先照常完成自己的回合，然后再掷 1 骰，按普通角色的移动规则移动死神，方向由他选。有两点例外：
  - 死神可以在 Sentinel 处，或在 Temple 与 Tavern 之间（双向）渡过 Storm River，只花 1 点移动力。
  - 死神**不穿过 Portal of Power**，不进入内区。
- 如果忘了移动死神，而下一位玩家已经开始回合，这次机会作废，不能回头补。
- **到访**：死神移动结束时停在有角色的格子，由移动死神的玩家从这一格的角色中选一名，指着他说 “You!”。被选中的玩家掷 1 骰查死神表。
- 角色自己走到死神所在的格子，**不会**遭遇死神。
- FAQ [TW 转述]：结果 5 可以把死神传送到其他区域，但不能进入内区。

**Grim Reaper 卡（R4 原文，[TW]，与 [5e] 一致）** “When the Grim Reaper lands on your character, you must roll 1 die:”

| 骰 | 原文 |
|---|---|
| 1 | ‘It is time.’ Lose all lives, you are killed. |
| 2 | ‘I'm here for that one.’ One of your Followers, determined at random, must be discarded. If you have no Followers, you lose 1 life instead. |
| 3 | ‘Dice with me!’ Roll 2 dice for yourself and 2 dice for the Grim Reaper. If the Grim Reaper's result is higher, you lose 1 life. Otherwise, there is no effect. |
| 4 | ‘A game of chess?’ Miss your next turn. |
| 5 | ‘There has been a mistake!’ The Grim Reaper teleports to the character of your choice, who must immediately roll 1 die on this chart. |
| 6 | ‘I have plans for you.’ You may choose to gain either 1 Strength, Craft, life, gold, Spell, or fate, or teleport to any other space in this Region as your next move. |

## B.3 Warlock Quest 卡（12 张）
**规则 [RB]**：
- 角色停在 Warlock's Cave 时，**不再掷骰**，而是从剩余的任务卡里**自由挑选**一张，正面朝上放在自己面前。
- 同一时间只能有一个任务，能完成时必须立即完成。其余基础规则不变：完成后被传送回 Warlock's Cave，拿一张 Talisman（如果还有），任务未完成前不能开 Portal of Power（见 research-rules.md）。
- 完成的任务卡**移出游戏**，所以每张卡每局只能完成一次。
- 持有任务卡的角色死亡时，把卡放回任务牌堆。
- 12 张里有 6 张是基础版 Warlock's Cave 掷骰表上的原有任务，另外 6 张是新任务。

| R4 卡名（任务要求） | 5 版卡名 | 是否原有任务 | 实现判定 | 风味文字 [5e] 节选 |
|---|---|---|---|---|
| Take One Life From Another Character | 同 | 原有 | 在攻击中击败另一名角色并使其失去 1 生命 | “Seek the one with the mark of the Talisman…” |
| Kill One Enemy | Defeat One Enemy | 原有 | 接任务后杀死 1 个 Enemy | “…You claim to be a hero. Prove it.” |
| Deliver (Discard) One Follower | Discard One Follower | 原有 | 弃 1 个 Follower | “…a price must be paid in blood.” |
| Deliver (Discard) Three Gold | Discard Three Gold | 原有 | 弃 3 金 | “…You must give me precious gold.” |
| Deliver (Discard) Two Gold | Discard Two Gold | 原有 | 弃 2 金 | “…a trifling of gold…” |
| Deliver (Discard) One Magic Object | Discard One Magic Object | 原有 | 弃 1 件 Magic Object | “…materials that you must provide for me.” |
| Deliver (Discard) One Spell | Discard One Spell | 新 | 弃 1 张法术 | “…Share your knowledge with me…” |
| Deliver (Discard) One Fate | Discard One Fate | 新 | 弃 1 点命运 | “…You must give me a piece of your spirit…” |
| Deliver (Discard) Five Points of Strength Trophies | 同（Discard…） | 新 | 弃掉合计力量 ≥5 的战利品 | “…bathe yourself in blood…” |
| Deliver (Discard) Five Points of Craft Trophies | 同（Discard…） | 新 | 弃掉合计技巧 ≥5 的战利品 | “…search the land for the mysterious…” |
| Travel to the City | 同 | 新 | 停在 City 即完成（FFG 答复：不用遭遇该格） | “Take this box…” |
| Travel to the Cursed Glade | 同 | 新 | 停在 Cursed Glade 即完成 | “Take this wax…” |

- ⚠ 5 版这几张卡的标注是 “1 in Digital Base Game / Reaper Classic”，可见原有的 6 张在 5 版里归入了基础牌组。
- ⚠ R4 实体卡的卡名用的是 “Deliver (Discard)…” 句式（FFG 论坛），卡面上有没有风味文字没有核实。
- ⚠ “5 点力量战利品” 是否允许超出（例如交一张 7 力量的）：按字面应当允许，复刻时建议合计 ≥5 即可。

## B.4 角色（4）
起始金币：R4 基础规则是每人 1 金（Merchant 卡面写明从 5 金起手）。

| 角色 | 起点 | 阵营 | 力量 | 技巧 | 生命 | 命运 | 能力原文 |
|---|---|---|---|---|---|---|---|
| Dark Cultist 黑暗教徒 | Graveyard | Evil | 3 | 3 | 4 | 1 | ① When you attack another character, you may choose to make the attack psychic combat. You may not do this when you are attacked by another character. ② Whenever you kill an Enemy or defeat another character and force them to lose a life, roll 1 die to receive a gift from the Forces of Darkness (if you defeat a good character, you may add 1 to the score): 1) Gain 1 fate 2) Gain 1 gold 3) Gain 1 life 4) Gain 1 Strength 5) Gain 1 Craft 6+) Gain 1 Spell ③ You are always evil; ignore any effect that changes your alignment. |
| Knight 骑士 | Chapel | Good | 4 | 3 | 4 | 1 | ① You begin the game with a Sword and Armour from the Purchase deck. ② After rolling the die when praying, you may add up to 2 to the score. ③ You are always good; ignore any effect that changes your alignment. ④ You may not attack other good characters when you encounter them, except on the Crown of Command, where you must attack them as normal. |
| Merchant 商人 | City | Neutral | 2 | 4 | 4 | 4 | ① You begin the game with 5 gold. ② You may evade Enemy Dragons and Monsters by paying 1 gold (discard). ③ You may trade with a character that you land on by exchanging any one Object of yours for one of theirs (including Magic Objects). ⚠ [5e] 另有两条：“When you visit the Village, Market or Market Day you may also discard one of your own Objects to take any one Object from the Purchase deck. You may also sell any of your Objects for 1 gold each and Magic Objects for 3 gold each.” TW 摘要里没有这两条，一篇 R4 评测提到过 “卖物品”。**R4 卡面是否有这两条待核实。** |
| Sage 贤者 | Village | Neutral | 2 | 4 | 4 | 3 | ① You begin the game with 1 Spell. ② If you do not have any Spells at the start of your turn, you may gain 1 Spell. ③ You always know what the top card is on the Adventure and Spell decks. You may look at them whenever you wish. ④ When you roll the die for your move, you may ignore the result of your first die roll and roll again. You must accept the result of this second die roll. （[5e] 把 ④ 限定为 “Once per turn”） |

## B.5 冒险卡（90 张）
遭遇编号规律同基础版：Event 1、Animal/Monster/Dragon 2、Spirit/Cultist 3、Stranger 4、Object/Follower 5、Place 6。例外：Cerberus、Lord of the Pit 是 **1**（TW 和 5e 都这样写，因为它们要先于其他卡结算，Cerberus 还要立即被放到 Portal of Power）；Jester 是 **1**（强制追随者，和基础版 Cursed by a Hag 一样）。

### B.5.1 事件 Event（12）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Astral Conjunction | 星象合 | 1 | 1 | The stars are aligned and magic flows strongly through the land. Each character, starting with you, may gain 1 Spell if their Craft allows. The Astral Conjunction then passes to the discard pile. [5e] |
| The Boatman | 船夫 | 1 | 1 | The Boatman offers to ferry you across the Storm River on your next turn if you pay 1 gold. This works exactly like a raft. The Boatman then drifts off to the discard pile. |
| Closed Shop | 歇业 | 1 | 1 | Business is bad. All faceup Places on the board close up shop and pack off to the discard pile. [BGG] |
| Curfew | 宵禁 | 1 | 1 | The military imposes a Curfew across the land. All faceup Strangers on the board move on to the discard pile. [5e] |
| Earthquake | 地震 | 1 | 1 | An Earthquake shocks the land. Roll 1 die for each faceup Adventure Card in this Region. On a roll of 1, 2, or 3, the Adventure Card tumbles down to the discard pile. The Earthquake then dissipates to the discard pile. [BGG] |
| Fool's Gold | 愚人金 | 1 | 1 | All of your gold is fool's gold and is completely worthless. Discard all of your gold immediately, along with this card. [5e] |
| The Gathering | 聚灵 | 1 | 1 | All faceup Spirits in this Region are moved to this space. The Gathering then fades away to the discard pile. [BGG] |
| Horse Thief | 偷马贼 | 1 | 1 | A Horse Thief is roaming the land. If you have a Horse and Cart, Mule, Riding Horse, or Warhorse, they must be discarded, along with this card. You must leave any surplus Objects of your choice in the space you are in. [5e] |
| Patrol | 巡逻队 | 1 | 1 | A Patrol of soldiers is trying to maintain law and order in this area. They immediately move you back to your starting space and then march off to the discard pile. [BGG] |
| Prophesy | 预言 | 1 | 1 | For 2 rounds (including this one), whenever any character encounters a space with instructions to draw 1 or more Adventure Cards, they must draw 1 more card than required. After 2 rounds, the Prophesy is fulfilled and transcends to the discard pile. [5e] |
| Werewolf | 狼人 | 1 | 1 | One of your Followers is a Werewolf. Roll 1 die for each Follower; the one with the highest roll is the beast (reroll any ties). It immediately attacks you with a Strength of 3. Whether or not you defeat the Werewolf, your Follower is then discarded along with this card. [5e]（⚠ 没有 Follower 时的处理卡面没写，推断为无效果） |
| Whirlwind | 旋风 | 1 | 1 | A Whirlwind whips up in this space. Roll 1 die for each Object you are carrying: 1-3) The Object blows to a space one die roll clockwise around the board. 4-6) You hold on to the Object. The Whirlwind whisks off to the discard pile. [5e] |

### B.5.2 敌人 Enemy（28）
| 英文名 | 中文名 | enc | 子类型 | 张数 | 力量/技巧 | 原文 |
|---|---|---|---|---|---|---|
| Giant Spider | 巨型蜘蛛 | 2 | Animal | 1 | S 5 | A horrific arachnid is terrorising the area. It will remain here until it is killed. |
| Mammoth | 猛犸 | 2 | Animal | 1 | S 5 | A giant Mammoth is defending its territory. It will remain here until it is killed. [5e] |
| Pack of Wolves | 狼群 | 2 | Animal | 1 | S 2 | Roll 1 extra die for the Wolves' attack roll and use the highest result. They will remain here until they are killed. [BGG] |
| Raging Bull | 狂牛 | 2 | Animal | 1 | S 3 | A mad Bull is loose in this area. It will remain here until it is killed. [5e] |
| Sabertooth Tiger | 剑齿虎 | 2 | Animal | 1 | S 4 | A mighty feline hunts in this area. It will remain here until it is killed. [BGG] |
| Miser Dragon | 守财龙 | 2 | Dragon | 1 | S 8 | You venture inside the den of a Miser Dragon and awaken the beast! If you kill the Dragon, you loot its hoard; roll 1 die and gain that much gold. The Dragon will remain here until it is killed. |
| Cave Troll | 洞穴巨魔 | 2 | Monster | 1 | S 6 | A horrible Cave Troll is rampaging through this area. If you defeat the Cave Troll, roll 1 die. If you roll a 1 or 2, the foul thing regenerates and the attack counts as a stand-off. It will remain here until it is killed. |
| Cerberus | 刻耳柏洛斯 | **1** | Monster | 1 | **S 7 且 C 7** | Place Cerberus on the Portal of Power. Players may not cross to the Plain of Peril while Cerberus is on the Portal of Power. Cerberus cannot be evaded. You must choose whether to attack Cerberus using Strength or Craft. |
| Chimera | 奇美拉 | 2 | Monster | 1 | S 3 | A terrible Chimera is marauding around this area. It will remain here until it is killed. [BGG] |
| Ekor | 埃科尔 | 2 | Monster | 1 | S 2 | This cowardly creature will flee from anyone stronger than him. If your Strength is higher than 2, the Ekor will flee 1 space clockwise instead of fighting you. Otherwise it will remain here until killed. |
| Gargoyle | 石像鬼 | 2 | Monster | 1 | S 5 | A Gargoyle is preying on everyone in this area. It will remain here until it is killed. [BGG] |
| Goblin Trapsmith | 哥布林陷阱匠 | 2 | Monster | 1 | S 1 | A Goblin Trapsmith uses his net to entangle his victims. You must roll 1 extra die for your attack roll and use the lowest result. It will remain here until it is killed. |
| Hippogriff | 骏鹰 | 2 | Monster | 1 | S 2 | A hungry Hippogriff is hunting in this area. It will remain here until it is killed. [BGG] |
| Hydra | 九头蛇 | 2 | Monster | 1 | S 4 | A voracious Hydra is devouring everything in this area. If you defeat the Hydra, roll 1 die. If you roll a 1 or 2, it regenerates and the attack counts as a stand-off. It will remain here until it is killed. [BGG] |
| Lord of the Pit | 深渊领主 | **1** | Monster | 1 | **S 8 且 C 8** | The ruler of the Pit Fiends has emerged from the Inner Region and claimed this area. If you kill the Lord of the Pit, you may teleport to the Plain of Peril. You must choose whether to attack the Lord of the Pit using Strength or Craft. |
| Stone Golem | 石魔像 | 2 | Monster（[5e] 改成 Construct） | 1 | S 6 | You may not use any Weapon during battle unless it is a Magic Object. It will remain here until it is killed. [BGG]（⚠ 可能缺一句开头的风味文字） |
| Trapper | 捕猎者 | 2 | Monster | 1 | S 2 | Roll 2 dice. If the result is equal to or less than your Craft, you may evade the Trapper. If it is higher, you must fight him, but you may not roll a die for your attack roll. He will remain here until he is killed. [5e] |
| Storm Caller | 唤雷者 | 3 | **Cultist** | 1 | C 2 | If you have any Armour you lose 1 life before fighting the Storm Caller. He will remain here until he is killed. [BGG] |
| Banshee | 报丧女妖 | 3 | Spirit | 1 | C 3 | A Banshee is stalking this area. It will remain here until it is killed. [5e] |
| Black Unicorn | 黑独角兽 | 3 | Spirit | 1 | C 7 | If you defeat the Black Unicorn in psychic combat, you may keep it as a Follower instead of a trophy. While the Black Unicorn is your Follower, add 1 to your Strength and 1 to your Craft. It will remain here until it is killed. [BGG] |
| Crone | 老巫婆 | 3 | Spirit | 1 | C 1 | A wicked Crone bewitches this area. If you are defeated in psychic combat, you do not lose 1 life. Instead, you are turned into a slimy little Toad for 1 turn. She will remain here until she is killed. [5e] |
| Crypt Keeper | 守墓人 | 3 | Spirit | 1 | C 5 | If you kill the Crypt Keeper you may search his tomb for treasure. Draw the top 5 Adventure Cards and take 1 Object of your choice. Discard the remaining cards. It will remain here until it is killed. |
| Haunt | 缠魂 | 3 | Spirit | 1 | C 2 | If you do not defeat the Haunt, you must take it as a Follower. While the Haunt is your Follower, your attack rolls are reduced by 1 (to a minimum of 1). Discard the Haunt if you visit the Chapel or the Graveyard. [5e] |
| Lesser Demon | 次级恶魔 | 3 | Spirit | 1 | C 7 | A minion of evil has been sent to prowl in this area. It will remain here until it is killed. [BGG] |
| Mummy | 木乃伊 | 3 | Spirit | 1 | C 2 | A rotting Mummy roams this area in search of his tomb. If you are defeated and lose 1 life, your wounds become infected and you must lose 1 additional life. It will remain here until it is killed. |
| Nightmare | 梦魇 | 3 | Spirit | 1 | **C ?** | The Nightmare always has the same total Craft as its opponent, including any bonuses. If you kill it, gain 1 Craft, but you must discard it instead of taking it as a trophy. It will remain here until it is killed. [BGG/5e] |
| Succubus | 魅魔 | 3 | Spirit | 1 | C 3 | If the Succubus defeats you in psychic combat, in addition to losing 1 life, you must also lose 1 Craft (if able). Then place 1 Craft counter on this card. Add 1 to the Succubus's Craft for each counter on this card. It will remain here until it is killed. |
| Wight | 尸妖 | 3 | Spirit | 1 | C 4 | You enter an ancient barrow and disturb this creature's eternal rest. It will remain here until it is killed. [5e] |

### B.5.3 陌生人 Stranger（6）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Demigod | 半神 | 4 | 1 | A Demigod grants you the Spell of your choice, if your Craft allows. Look through the Spell deck and take one of your choice. Then mix together the Spell deck and Spell discard pile and shuffle them. The Demigod then vanishes to the discard pile. |
| Dryad | 树精 | 4 | 1 | A Dryad attempts to lure you through a magic portal. Roll 2 dice. If the total is equal to or less than your Craft, discard the Dryad and gain 1 Craft. If it is higher, you are teleported to the Forest. |
| Leper | 麻风病人 | 4 | 1 | Characters that land on the Leper or are on a space to which the Leper is moved must roll 1 die. On a roll of 1 or 2 they must lose either a Follower or 1 life. The Leper then shambles on. Roll 1 die and move him that many spaces clockwise. [5e] |
| Magician | 魔术师 | 4 | 1 | You may change any or all Strength points you have (except those derived from Objects or Followers) into Craft points, or vice versa. Whether or not you use his power, the Magician then vanishes to the discard pile in a puff of smoke. [5e] |
| Outlaw | 侠盗 | 4 | 1 | This Outlaw steals from the rich and gives to the poor. If you have any gold, he takes 1 gold. If you have no gold, he gives you 1 gold. He then escapes to the discard pile. [5e] |
| Pathfinder | 探路者 | 4 | 1 | The Pathfinder will remain here for the rest of the game. On your next turn, instead of your normal move, you may teleport to any other space in this Region. [5e] |

### B.5.4 物品 Object（10 张，8 种）
| 英文名 | 中文名 | enc | 子类型 | 张数 | 原文 |
|---|---|---|---|---|---|
| Armour | 盔甲 | 5 | Armour | 1 | 同基础版（research-cards.md）。这张属于冒险牌堆，不是购买牌堆。 |
| Axe | 斧 | 5 | Weapon | 1 | 同基础版。 |
| Casket | 宝匣 | 5 | — | 1 | You may roll 1 die to see what the Casket contains: 1-2) Poisoned needle; lose 1 life. 3) Gas trap; miss your next turn. 4) Gain 2 gold. 5) Gain 1 Spell. 6) Gain a Talisman. The Casket then crumbles to the discard pile. |
| Concealed Pouch | 暗袋 | 5 | — | 1 | You may place 1 Object on this card. Neither the Pouch nor the Object on this card counts towards your Object limit. If you lose an attack, the victor may not take either the Pouch or the Object stored inside. Similarly, neither may be taken by any character's special ability or Spell. [5e] |
| Golden Statue | 金像 | 5 | — | 1 | You have uncovered a valuable relic! The Golden Statue may be discarded at the City for 2 gold or at the Castle for 4 gold. If you lose an attack against another character, they must take the Golden Statue instead of their normal reward. [5e] |
| Map | 地图 | 5 | — | 1 | After rolling the dice in the Mines, subtract 2 from the total. [5e] |
| Shovel | 铲子 | 5 | — | 1 | After rolling the dice in the Crypt, subtract 2 from the total. [5e] |
| Two Bags of Gold | 两袋金币 | 5 | — | 3 | 同基础版：Exchange immediately for 2 gold and then place this card on the discard pile. |

### B.5.5 魔法物品 Magic Object（15）
| 英文名 | 中文名 | enc | 子类型 | 张数 | 原文 |
|---|---|---|---|---|---|
| Bane Sword | 灭灵剑 | 5 | Weapon | 1 | Add 2 to your Craft during psychic combat against Spirits. [5e]（⚠ R4 是否还有 “+1 Strength in battle” 未核实） |
| Druid Staff | 德鲁伊法杖 | 5 | — | 1 | You may change your alignment at will. However, you may only have one alignment at any given time. [5e] |
| Elixir of Destiny | 命运药剂 | 5 | — | 1 | You may drink the Elixir of Destiny at any time. When you do, roll 1 die: 1) Poison; lose 1 life. 2-5) Gain 1 fate. 6) Gain 2 fate. The empty vessel is then placed on the discard pile. [5e] |
| Elixir of Might | 力量药剂 | 5 | — | 1 | 同上，结果改为 2-5) Gain 1 Strength. 6) Gain 2 Strength. [5e] |
| Elixir of Wisdom | 智慧药剂 | 5 | — | 1 | 同上，结果改为 2-5) Gain 1 Craft. 6) Gain 2 Craft. [5e] |
| Fate Stealer | 窃命刃 | 5 | Weapon | 1 | Add 1 to your Strength during battle. When you use the Fate Stealer in battle to kill an Enemy or defeat another character and then cause him to lose a life, you gain 1 fate. [5e] |
| Flying Carpet | 飞毯 | 5 | — | 1 | If you roll a 6 for your move, you may teleport to any other space in this Region instead of moving normally. [5e] |
| Hearth Rune | 归乡符文 | 5 | — | 1 | Instead of your normal move, you may teleport to your starting space. You must then ditch the Hearth Rune on the space that you moved from. [5e] |
| Orb of Destiny | 命运宝珠 | 5 | — | 1 | When you pay a fate to reroll a die, you may roll 2 dice and choose which result to use. If you roll doubles, discard all of your fate immediately along with this card. [5e] |
| Psychic Crystal | 灵能水晶 | 5 | — | 1 | Add 1 to your Craft during psychic combat. [5e]（5 版改为 3 张，R4 是 1 张 [PL]） |
| Rod of Ruin | 毁灭之杖 | 5 | — | 1 | This powerful artefact causes any character of your choice to lose 2 points of Strength or Craft, or 1 of each (neither may be reduced below their Strength or Craft values). The Rod is then discarded. [5e] |
| Runeskull Wand | 符骨魔杖 | 5 | Weapon | 1 | No good character may have the Runeskull Wand. Add 1 to your Strength in battle and 2 to your Craft in psychic combat. [5e，5 版卡名为 “Skull Wand”] |
| Staff of Mastery | 支配之杖 | 5 | — | 1 | No good character may have the Staff of Mastery. You may enslave one Enemy you encounter instead of attacking it. The Enemy adds its Strength to yours for one battle (you choose when), and then the Staff of Mastery and the Enemy disintegrate to the discard pile. |
| Sword of Light | 光明之剑 | 5 | Weapon | 1 | No evil character may have the Sword of Light. Add 2 to your Strength in battle and 1 to your Craft in psychic combat. [5e] |
| Talisman | 护符 | 5 | — | 1 | 同基础版：You may only enter the Valley of Fire if you have one of the fabled Talismans. |

### B.5.6 追随者 Follower（12 张，10 种）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Colossus | 巨像 | 5 | 1 | Add 2 to your Strength during battle. At the start of your turn, you may crush any Place cards in your space into the discard pile. [5e] |
| Familiar | 魔宠 | 5 | 1 | The Familiar will become your Follower if you lose 1 life. Add 2 to your Craft. Whenever you draw a Spell that you do not wish to keep, you may discard it and draw another one to replace it, which you must keep. |
| Fiend Slayer | 屠魔者 | 5 | 1 | If you encounter a space with instructions to draw one or more Adventure Cards, you must draw one more card than required. The Fiend Slayer departs to the discard pile if you lose a battle or psychic combat. [5e] |
| Genie | 灯神 | 5 | 1 | The Genie has 3 Spells (take them from the Spell deck, look at them, and place on this card). The Genie will cast the Spells whenever you wish (treat the Spells as though you had cast them). The Genie spirits off to the discard pile when the last Spell is cast. |
| Homunculus | 人造侏儒 | 5 | 1 | No good character may have the Homunculus. Add 1 to your Strength and 1 to your Craft. [5e] |
| Horse and Cart | 马车 | 5 | 2 | The Horse and Cart can carry an extra 8 Objects for you. If you lose the Horse and Cart, you must leave any surplus Objects of your choice in the space you are in. [5e] |
| Jester | 弄臣 | **1** | 1 | You must take the Jester as a Follower. Your attack rolls are reduced by 1 (to a minimum of 1). You may discard the Jester if you visit the Castle or Tavern. If you win an attack against another character, you may force him to take the Jester instead of your normal reward. |
| Riding Horse | 坐骑 | 5 | 2 | You may roll 2 dice and add them together to determine how far you can move. [5e] |
| St. Josephine | 圣约瑟芬 | 5 | 1 | You may heal up to your life value at any time. St. Josephine then transcends to the discard pile. [5e] |
| Warhorse | 战马 | 5 | 1 | Add your Craft value to your Strength during battle. If you lose a life during any battle or psychic combat, you must discard the Warhorse. [5e] |

### B.5.7 地点 Place（7）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Academy | 学院 | 6 | 1 | The Academy will remain here for the rest of the game. You may buy training from expert weapon masters or philosophers. For every 3 gold you pay, you must miss 1 turn, but gain 1 point of Strength or Craft. [5e] |
| Arena | 竞技场 | 6 | 1 | You may summon 1 character in this Region to fight. Place the character on this space and attack him as if you had encountered him (by battle, or by psychic combat if you are permitted). Once the Arena has been used, it crumbles to the discard pile. [5e] |
| Carnival | 嘉年华 | 6 | 1 | Roll 1 die and use the same results as at the Tavern, except that the Boatman result allows you to cross the Storm River as if you were using a raft. Then the Carnival travels on. Roll a die and move the Carnival that many spaces clockwise around the board. [5e] |
| Idol | 神像 | 6 | 1 | The Idol will remain here for the rest of the game. Roll 2 dice and pray here with the same results as at the Temple. [5e] |
| Pool of Fortune | 幸运之池 | 6 | 1 | Place a total of 4 fate here when revealed. You may bathe in the Pool once per visit and take 1 fate from the Pool. When all 4 have been taken, the Pool of Fortune drains away to the discard pile. [5e] |
| Tomb | 古墓 | 6 | 1 | The Tomb will remain here for the rest of the game. Roll 1 die: 1) Attacked by a Demon – Craft 10. 2) Attacked by a Wight – Craft 4. 3) Attacked by a Shadow – Craft 2. 4) The Tomb is empty. 5) Gain 3 gold. 6) Gain a Talisman. [5e] |
| Wheel of Fate | 命运之轮 | 6 | 1 | The Wheel of Fate will remain here for the rest of the game. Roll 1 die to spin the Wheel of Fate: 1) Lose all of your fate. 2-3) Lose 1 fate. 4-5) Gain 1 fate. 6) Replenish fate up to your fate value. [5e] |

**合计**：Event 12 + Enemy 28 + Stranger 6 + Object 10 + Magic Object 15 + Follower 12 + Place 7 = **90**，与官方组件数一致。

**预购赠卡（不在 90 张内，可作可选内容）**：
- Doppelganger | enc 2 | Monster | S ? | “The Doppelganger always has the same total Strength as its opponent, including any bonuses. If you kill it, gain 1 Strength, but you must discard it instead of taking it as a trophy. It will remain here until it is killed.” [5e]
- Instructor | enc 4 | Stranger | “The Instructor will remain here for the rest of the game. He is happy to teach you for a price. For every 3 gold you pay, you must miss 1 turn and gain either 1 point of Strength or Craft.” [5e]

## B.6 法术卡（26 张，25 种；全部 [5e] 措辞）
| 英文名 | 中文名 | 张数 | 原文 |
|---|---|---|---|
| Alteration | 改易 | 1 | Cast when you have just drawn one or more Adventure Cards. Discard any one Adventure Card that you have just drawn and draw a replacement, which you must encounter. |
| Barrier | 屏障 | 1 | Cast at the start of your turn or when you have just completed your move. Place this card on any space in your Region not occupied by another character (not in the Inner Region). No character may move onto or through that space until the start of your next turn. |
| Bladesharp | 利刃术 | 1 | Cast on one of your Weapons when you are about to engage in battle. That Weapon adds an additional 2 to your Strength until the end of the battle. |
| Blessed | 祝福 | 1 | Cast on yourself at any time. Replenish your fate up to your fate value. |
| Cloak of Shadows | 暗影斗篷 | 1 | Cast as required. You may evade any creature or character until the start of your next turn. |
| Displacement | 挪移 | 2 | Cast at the start of your turn or when you have just completed your move. Remove any faceup Adventure Card from the board and move it to any space in the same Region that is not already occupied by a character. |
| Dominate | 支配 | 1 | Cast when you are about to engage an Enemy in battle. You may enslave one Enemy you are about to encounter instead of attacking it. The enslaved Enemy becomes your Follower and adds its Strength to yours in your next battle, after which it retreats to the discard pile. |
| Enchant Blade | 附魔兵刃 | 1 | Cast at the start of your turn. Place this card on one of your Weapons. The Weapon is now considered a Magic Object and adds an additional 1 to your Strength during battle. |
| Enrich | 致富 | 1 | Cast on yourself at any time. Roll 1 die and gain that much gold. |
| Fireball | 火球 | 1 | Cast when you are about to engage in battle. Roll 1 die and add your Craft. If the total is higher than an opposing creature's Strength, it is killed. If the total is higher than an opposing character's Strength, he must lose 1 life. Otherwise the Fireball has no effect. |
| Gust of Wind | 狂风 | 1 | Cast on any character at the start of his turn. That character must roll 1 die for each of his Objects. On a 1 or 2 the Object is blown 6 spaces clockwise. |
| Misdirection | 误导 | 1 | Cast on another character at the start of his turn. The character takes his move as normal, except that you decide which direction he moves in. |
| Reflection | 反射 | 1 | Cast as required. Any Spell that has just been cast is turned back onto the character who cast it (the chosen target is unaffected by the Spell; the caster suffers its effects instead). |
| Resurrection | 复生 | 1 | Cast after a character kills an Enemy during an attack. The attack is considered a stand-off and the Enemy remains on the space. |
| Shatter | 粉碎 | 1 | Cast on any character at the start of his turn. Choose one of the character's Objects and discard it. |
| Sleep | 沉睡 | 1 | Cast on any character at the start of his turn. That character must immediately end his turn. |
| Slow Motion | 迟缓 | 1 | Cast on any character at the start of his turn. His movement is reduced to 1 space per turn for his next 2 turns, including the turn in which this Spell was cast. |
| Speed | 疾速 | 1 | Cast on yourself after you have rolled a die for your move. Roll 1 additional die and add the results together to make your movement roll. |
| Summon Bear | 召唤熊 | 1 | Cast when you are about to engage in battle. The Bear fights in your place with a Strength of 3. If the Bear wins the battle, the creature is killed or the opposing character must lose 1 life. If the Bear loses, your turn immediately ends. Enemies killed may be taken as trophies. |
| Summon Phoenix | 召唤凤凰 | 1 | 同 Summon Bear，Strength 5。 |
| Summon Serpent | 召唤巨蛇 | 1 | 同 Summon Bear，Strength 4。 |
| Summon Stormcrow | 召唤风暴鸦 | 1 | Cast when you are about to engage in psychic combat. The Stormcrow fights in your place with a Craft of 3（其余同 Summon Bear）。 |
| Transference | 换位 | 1 | Cast on yourself instead of your normal move. Switch spaces with any other character in your Region. |
| Transmute | 化木 | 1 | Cast on any character at the start of his turn. All of the character's Weapons and Armour (except Magic Objects) are transmuted into wood and must be discarded. |
| Water Walking | 水上行走 | 1 | Cast on yourself at the start of your turn, before you move. You may cross the Storm River as if you were using a raft. |

edwebb 给的法术系（Light/Darkness/Nature/Destruction）见其页面，复刻时可以不用。

## B.7 Reaper 实现要点
- 新敌人子类型 **Cultist**（用技巧战斗，enc 3）。
- **双值敌人**（Cerberus、Lord of the Pit）：由玩家选择用力量或技巧战斗。
- **动态数值敌人**（Nightmare，赠卡 Doppelganger）：数值等于对手当时的总值，所以只有掷骰决定胜负。
- Construct 类型从 5 版才有，R4 的 Stone Golem 是 Monster。
- Grim Reaper 是全局 NPC 棋子，要记录位置；触发点是任何角色的移动骰为 1。
- Warlock Quest 牌堆要和基础版的掷骰任务并存，做成可选规则。
- 新增 “ditch” 动作（Hearth Rune 留在格子上）、“Stables” 类追随者（坐骑）、负重 +8（Horse and Cart）。

---

# Part C — The Dungeon（2009，大盒角落版图）

## C.1 组件与核心规则 [RB]
**组件**：1 Dungeon 板、128 Dungeon 卡、20 Spell、10 Adventure、10 Treasure、5 Character 卡及人偶。扩展卡有扩展标记，部分冒险卡标题旁还有 **Dungeon 图标**：不使用 Dungeon 板时，抽到带图标的卡要弃掉重抽，也可以开局前把它们挑出去。

**准备**：新角色卡、冒险卡、法术卡洗入对应牌堆；Dungeon 板放在主版图旁（**L 形，贴着主版图外区的 Tavern–Fields–Ruins–Plains 一侧**）；Dungeon 牌堆洗好放在旁边；Treasure 卡留在盒内，用到时再拿。

**进入**：
- Dungeon 连接在主版图的 **Ruins** 格（外区，research-rules.md 记为 O20）。从 Ruins 直接移到 Dungeon Entrance，算作移动 1 格，只要骰数够就能继续走。进不进去自由。
- 规则书示例：Gypsy 在 Tavern 掷 5，Tavern→Fields→Ruins→Dungeon Entrance→Corridor→Tunnel，停在 Tunnel。
- 也可以通过冒险卡进入：Dungeon Door（下回合可以改为移到 Dungeon Entrance）、Trap Door（直接移到 Dungeon Entrance 或任意明置的 Dungeon Door）、Burrow Worm / Goblin Ambusher（被击败时落到 Dungeon Entrance）、Dark Denizens（两轮内抽牌改抽 Dungeon 卡）。

**地牢内抽牌**：在 Dungeon Region 内被要求抽牌时，**一律抽 Dungeon 卡**，即使卡牌或能力写的是 “Adventure Cards”。同理，涉及 Adventure 卡的特殊能力（如 Prophetess）在地牢里作用于 Dungeon 牌堆。

**移动**：
- 正常掷 1 骰。每格都有箭头指向 Treasure Chamber。
- 可以顺箭头走，也可以逆箭头走（逆行就离入口越来越近）。只能沿线性路径走，**不能横穿相邻的文字框**（例如 Library 和 Hall of Darkness 位置相邻，但路径上不相连）。
- “move forward / back N spaces” 指顺 / 逆箭头；“clockwise / counterclockwise” 在地牢里也指顺 / 逆箭头。

**离开**：
- 只有三种方式：特定遭遇、到达 Treasure Chamber、或从 Dungeon Entrance 逆行回到 Ruins。
- 回到 Ruins 后如果还有剩余步数，自己选择在外区顺时针或逆时针继续走。规则书示例：从 Tunnel 掷 4 逆行，Corridor→Entrance→Ruins→Fields；也可以改走 Plains。

**被击败后被要求落到某格**：移到该格后立即结束回合，不遭遇该格，也不遭遇格上的角色。

## C.2 Dungeon 版图格子

**格子构成**：共 **29 格**（FFG 论坛评测）。分类数见下表，合计 4+6+6+3+10 = 29，与 29 格相符。

| 格子 | 数量 | 格子原文（R4） | 来源 |
|---|---|---|---|
| Dungeon Entrance 地牢入口 | 1 | “Draw 1 Card”（下面应有标准小字：Do not draw a card if there is already one in this space.） | 规则书图（可辨认 “Draw 1 Card”） |
| Corridor 走廊 | 6 | “Draw 1 Card”（同上） | 规则书图 |
| Tunnel 隧道 | 6 | “Draw 1 Card”（同上） | 规则书图 |
| Cavern 洞窟 | 4 | “Draw 2 Cards” ⚠ 转述 | 粉丝改编 |
| Vault 宝库 | 3 | “Draw 3 Cards. If there are already any cards in this space, draw only enough to take the total to three cards.” | TW |
| Guard Room 守卫室 | 1 | ⚠ 转述：Bribe the guard 2 gold or fight him (Strength 5)。输掉的后果未知。 | 粉丝改编 / 检索 |
| Cell 牢房 | 1 | ⚠ 转述：Leave a Follower here and take a Follower from here。FAQ：后来才变成追随者的卡（如 Black Unicorn）要弃掉，不能留在这里。 | FAQ / 检索 |
| Torture Chamber 刑讯室 | 1 | ⚠ 转述：Pay 1 gold or lose 1 Strength or 1 Craft。 | 粉丝改编 |
| Kitchen 厨房 | 1 | ⚠ 原文缺。FFG 的介绍说这里可以疗伤，但有中毒失去 1 生命的风险，推测是掷骰表。 | FFG 新闻 |
| Library 图书馆 | 1 | “Open a Tome. Roll 1 die to see what knowledge the ancient book contains: 1-2) Have a good read. 3-4) Discover a secret passage; immediately take an extra turn. 5-6) Gain 1 Spell.” | TW |
| Monster Pit 怪物坑 | 1 | “Draw Cards. Roll 1 die to see how many cards to draw: 1) 1; 2) 2; 3) 2; 4) 3; 5) 3; 6) draw 1, 2 or 3 cards (your choice). If there are already any cards in this space, draw only enough to take the total to the number of cards instructed by your die roll.” | TW |
| Hall of Darkness 黑暗大厅 | 1 | “Enter the Darkness. On your next turn, instead of moving normally, roll 1 die: 1) Move back 3 spaces 2) Move back 2 spaces 3) Move back 1 space 4) Move forward 1 space 5) Move forward 2 spaces 6) Move forward 3 spaces.” FAQ：这次掷骰不能用 Torch。 | TW、RB 示例 |
| Summoning Circle 召唤法阵 | 1 | “Summon Enemy. Move the closest Enemy in the Dungeon to this space. If two or more Enemies are an equal distance away, you choose which Enemy is moved here. If there are no Enemies in the Dungeon, draw 1 card instead.” | TW |
| Treasure Chamber 宝藏室 | 1 | 见下 | TW + RB |

**Treasure Chamber（终点）** [RB]：
- 到达时**必须停下**，即使还有剩余步数。
- 必须与 **Lord of Darkness（Strength 12、Craft 12）** 战斗，**自选肉搏或心灵战**。他**不能被回避**，只能由角色本人战斗，Follower、Spell、Object 都不能代打。
- 战败照常失去 1 生命（护甲等仍可抵挡）。
- **击杀**：从 Treasure 牌堆**自选**一张（替代规则 Random Treasures 改为随机抽）；牌堆空了就没有奖励。平局或战败没有奖励。
- “Darkness Never Dies”：他被击杀后会复活，之后每次遭遇都是满值。同一角色离开后再回来击杀，可以再拿一张。
- **离开**：无论胜负或平局，都要离开 Treasure Chamber。用 角色攻击分 − 领主攻击分 查表，立即移到对应格并遭遇它。

| 差值 | 出现地点 |
|---|---|
| 0（含战败；以及不经攻击就杀死领主的情况，例如 Finger of Death） | Crags |
| 1 | Forest |
| 2 | Chasm（规则书示例：16−14=2 → Chasm） |
| 3 | Cursed Glade |
| 4 | Warlock's Cave |
| 5 | Temple |
| 6 | Portal of Power |
| 7 | Plain of Peril |
| 8+ | **Crown of Command**（不需要 Talisman） |

⚠ 1–7 对应的地点来自 TW 摘要，规则书只确认了 0、2、8+。

**格子顺序（部分还原，⚠ 实现前务必用版图图片核对）**
版图是 L 形，路径蛇形往返（规则书第 4 页的路径示意图）。下面的位置编号以 Dungeon Entrance 为 1、Treasure Chamber 为 29：

| 位置 | 格子 | 依据 |
|---|---|---|
| 1 | Dungeon Entrance | RB 第 5 页图 |
| 2 | Corridor | RB 第 5 页图 |
| 3 | Tunnel | RB 第 5 页图（Gypsy 停在这里） |
| 4 | Library（L 形拐角） | RB 第 5、6 页图 |
| 5、6 | 未知（图中可见一格画着蓝色瓶罐，⚠ 疑似 Kitchen 或 Cell） | RB 第 6 页图 |
| 7 | Guard Room | RB 第 6 页：从 Tunnel 掷 4 落在 Guard Room |
| ≈12 | Tunnel（位于 Cell 与 Vault 之间，距 Treasure Chamber 17 格） | FFG 论坛帖 ⚠ |
| x−1, x, x+1 | Vault → Hall of Darkness → Tunnel（连续三格） | RB 第 9 页示例 |
| 27 | Summoning Circle | RB 第 8 页：离 Treasure Chamber 2 格 |
| 29 | Treasure Chamber | — |

- Hall of Darkness 与 Library 在版图上相邻但路径不相连，说明 Hall of Darkness 在内侧那条往返的路上。
- Secret Passage 卡的结果顺序是 Entrance、Guard Room、Library、Cell、Kitchen、Treasure Chamber，**不是**版图顺序（Library 在 Guard Room 之前）。
- 建议：在 `SpaceDef` 里给地牢格一个 `dungeon` 区域加 `d0..d28` 编号，顺序先用占位，拿到版图扫描后再填。

## C.3 Dungeon 牌堆（128 张）

数量核对：edwebb 与波兰版逐张清单完全一致——Event 7 + Enemy 80 + Stranger 5 + Follower 6 + Object/Magic Object 25 + Place 5 = **128**。2026-11-30 又用 [PLW] 逐张核对了全部 91 种牌的类型、子类型、数值、遭遇编号和张数：除下表已更正的几处（Colossal Ogre S 8、Soulbinder C 2、Blight Haunt C 5、Rune Dancer C 6、Vampire Bats C 2、Spirit of Vengeance C 3、Black Elf 遭遇编号 3、Shield of Faith 是 Armour）外全部一致，没有多出或缺少的牌。波兰版译名对照：Umbra Spider = Umbrowy pająk，Grinder = Golem górniczy，Gate Smasher = Magiczny taran，Kobold Brute = Koboldzki bydlak，Dark Acolyte = Mroczny akolita，Shadow Stalker = Widmowa pantera，Death Knight = Rycerz śmierci，Vassal of Darkness = Wasal ciemności，Nightmare = Ognisty rumak，Crawling Slime = Zielony śluz，Weighted Dice = Zwichrowane kości，Dungeon Keeper = Łowca niewolników，Wise Man = Eremita。

### C.3.1 事件 Event（7）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Cave-In | 塌方 | 1 | 1 | All characters in the Dungeon must roll 1 die to determine what happens to them: 1-2) Lose 1 life. 3-4) Miss your next turn. 5-6) Nothing happens. The Cave-In then rumbles to the discard pile. [5e] |
| Fire | 火灾 | 1 | 1 | A fire rages, destroying all cards of a certain type in this Region. Roll 1 die: 1-2) Place cards. 3-4) Stranger cards. 5-6) Enemy cards. The Fire then burns out to the discard pile. [5e] |
| Green Mist | 绿雾 | 1 | 1 | A strange vapour corrodes all of your equipment. Discard all of your Armour and Weapons. The Green Mist then dissipates to the discard pile. [5e]（⚠ 是否包括魔法物品类的武器/护甲，卡面没说） |
| Lone Dwarf | 独行矮人 | 1 | 1 | Roll 1 die to determine how he reacts to you: 1) Attacks you with Strength 4. 2) Move back 2 spaces. 3) Lose 1 gold. 4) Gain 1 gold. 5) Move forward 2 spaces. 6) Joins you as a Follower; add 2 to your result at the Treasure Chamber. [5e] |
| Magic Mirror | 魔镜 | 1 | 1 | Gain 1 Spell, if your Craft allows. The Magic Mirror then shatters to the discard pile. [5e] |
| Sliding Walls | 移墙 | 1 | 1 | The ceiling and walls start to close in on you. Roll 2 dice. If the score is equal to or less than your Strength, you hold the walls apart and are safe. If it is higher, you lose 1 life. [5e] |
| Trap Door | 活板门 | 1 | 1 | Move your character to the Dungeon Entrance or any faceup Dungeon Door. The Trap Door is then discarded. [5e]（冒险牌堆另有 2 张） |

### C.3.2 敌人 Enemy（80 张）
子类型 **Construct**（构装体）是 Dungeon 新增的：Battle Hulk、Gate Smasher、Grinder、Living Statue。ed 只标了 “Enemy”，TW 有 Category:Construct。

| 英文名 | 中文名 | enc | 子类型 | 张数 | 力量/技巧 | 原文 |
|---|---|---|---|---|---|---|
| Giant Beetle | 巨甲虫 | 2 | Animal | 2 | S 6 | A giant beetle dwells in this area. It will remain here until it is killed. If you are defeated, in addition to losing 1 life you must discard 1 Follower chosen at random. If you have no Followers, you lose 1 additional life instead. [PLW] |
| Giant Rat | 巨鼠 | 2 | Animal | 3 | S 3 | A Giant Rat lurks in this area. It will remain here until it is killed. |
| Giant Worm | 巨虫 | 2 | Animal | 2 | S 5 | A Giant Worm lurks in this area. It will remain here until it is killed. [PLW] |
| Umbra Spider | 暗影蛛 | 2 | Animal | 2 | S 4 | An Umbra Spider is infesting this area. It will remain here until it is killed. |
| Bronze Dragon | 青铜龙 | 2 | Dragon | 1 | S 8 | A mighty Bronze Dragon has made its lair in this area. It will remain here until it is killed.（talismanwiki 存档原文，与 [PLW] 一致） |
| Miser Dragon | 守财龙 | 2 | Dragon | 1 | S 8 | 同 Reaper 版（B.5.2） |
| Battle Hulk | 战争巨像 | 2 | Construct | 2 | S 10 | The Hulk will remain here until it is killed. You may evade the Hulk instead of fighting it. [PLW] |
| Gate Smasher | 破门者 | 2 | Construct | 1 | S 6 | If you do not kill the Gate Smasher, roll 1 die for each faceup Adventure Card in this Region. On a roll of 1 or 2 the Adventure Card is crushed to the discard pile. It will remain here until it is killed. |
| Grinder | 碾磨者 | 2 | Construct | 2 | S 4 | A mindless Grinder is running amok in this area. It will remain here until it is killed. |
| Living Statue | 活雕像 | 2 | Construct | 2 | S 5 | A Living Statue thunders into this area. If you defeat the Living Statue, the attack counts as a stand-off unless you defeat it with a Weapon that is a Magic Object. It will remain here until it is killed. |
| Black Elf | 黑暗精灵 | 3 | Monster | 2 | C 3 | A cruel Black Elf roams this area. He will remain here until he is killed. [PLW]（用技巧作战的 Monster，遭遇编号 3） |
| Bloodroot | 血根 | 2 | Monster | 1 | S 4 | The Bloodroot will remain here until it is killed. If you kill it, you may replenish up to 2 lives. [PLW] |
| Cave Goblin | 洞穴哥布林 | 2 | Monster | 3 | S 2 | A foul Cave Goblin is rummaging through this area. It will remain here until it is killed. |
| Cave Troll | 洞穴巨魔 | 2 | Monster | 2 | S 6 | 同 Reaper 版 |
| Colossal Ogre | 巨型食人魔 | 2 | Monster | 1 | S 8 | A crazed Ogre torments everyone in this area. He will remain here until he is killed. [PLW] |
| Crawling Slime | 爬行软泥 | 2 | Monster | 2 | S 6 | This area is covered by a Crawling Slime. It will remain here until it is killed. Any Weapon used against it melts in the acidic ooze and must be discarded after the battle. [PLW]（波兰版名为“绿色软泥”） |
| Gargoyle | 石像鬼 | 2 | Monster | 1 | S 5 | 同 Reaper 版 |
| Gnoll | 豺狼人 | 2 | Monster | 3 | S 3 | A snarling Gnoll is rampaging through this area. It will remain here until it is killed. [PLW] |
| Goblin Ambusher | 哥布林伏兵 | 2 | Monster | 1 | S 2 | A sinister Goblin Ambusher is preparing traps throughout this area. If you are defeated, in addition to losing 1 life, you fall into a pit trap and land on the Dungeon Entrance. It will remain here until it is killed. |
| Goblin King | 哥布林王 | 2 | Monster | 1 | S 5 | An unruly Goblin King has established his throne in this area. Add 1 to the Goblin King's Strength during battle for all other faceup Enemy cards that have the word "Goblin" or "Hobgoblin" in their title, in all Regions. It will remain here until it is killed. |
| Goblin Marauders | 哥布林掠夺队 | 2 | Monster | 3（S 5、S 7、S 9 各 1） | S 5/7/9 | Goblin Marauders are overwhelming this area. They will remain here until they are killed. |
| Goblin Sniper | 哥布林狙击手 | 2 | Monster | 2 | S 2 | A Goblin Sniper is lurking in the darkness. Roll 1 die. If the result is higher than your Craft, you cannot roll a die for your attack roll. It will remain here until it is killed. |
| Goblin Trapsmith | 哥布林陷阱匠 | 2 | Monster | 1 | S 1 | 同 Reaper 版 |
| Goblin Tunneler | 哥布林掘洞者 | 2 | Monster | 2 | S 4 | A Goblin Tunneler is doing what it does best in this area: digging tunnels. It will remain here until it is killed. If you kill it, on your next turn, instead of your normal move, you may move to any Tunnel in the Dungeon. [PLW] |
| Hobgoblin | 大地精 | 2 | Monster | 1 | S 3 | 同基础版（推断地牢版是重印） |
| Kobold Brute | 狗头人蛮兵 | 2 | Monster | 2 | S 4 | A hostile Kobold Brute is patrolling this area. It will remain here until it is killed. |
| Mimic | 拟形怪 | 2 | Monster | 1 | **S ?** | The Mimic always has the same total Strength as its opponent, including any bonuses. If you kill it, gain 1 Strength, but you must discard it instead of taking it as a trophy. It will remain here until it is killed. |
| Dark Acolyte | 黑暗侍僧 | 3 | Cultist | 2 | C 2 | A Dark Acolyte is performing an evil ritual in this area. He will remain here until he is killed. |
| Servant of Darkness | 黑暗仆从 | 3 | Cultist | 2 | C 3 | A Servant of the Lord of Darkness has seized this area in his master's name. He will remain here until he is killed. [PLW] |
| Soulbinder | 缚魂者 | 3 | Cultist | 2 | C 2 | The Soulbinder will remain here until it is killed. While fighting the Soulbinder you may not spend fate to reroll dice. [PLW] |
| Vassal of Darkness | 黑暗附庸 | 3 | Cultist | 2 | **C 3/6/9** | The Vassal of Darkness has a Craft of 3 if you are evil, a Craft of 6 if you are neutral, or a Craft of 9 if you are good. If you kill it, gain 1 Craft, but you must discard it instead of taking it as a trophy. It will remain here until it is killed. |
| Blight Haunt | 疫病怨灵 | 3 | Spirit | 2 | C 5 | The Blight Haunt appears in a space (roll 1 die): 1) This space. 2) Ruins. 3) Dungeon Entrance. 4) Cell. 5) Monster Pit. 6) Cursed Glade. It will remain there until it is killed. [PLW] |
| Crypt Keeper | 守墓人 | 3 | Spirit | 1 | C 5 | If you kill the Crypt Keeper you may search his tomb for treasure. Draw the top 5 **Dungeon** Cards and take 1 Object of your choice. Discard the remaining cards. It will remain here until it is killed. |
| Death Knight | 死亡骑士 | 3 | Spirit | 2 | C 8 | A baneful Death Knight is challenging everyone in this area. It will remain here until it is killed. |
| Gate Keeper | 守门者 | 3 | Spirit | 1 | C 10 | The Gate Keeper will remain here until she is killed. If you kill her, you may immediately move to one of the following spaces: Oasis, Temple, Village, Warlock's Cave, City, Ruins. [PLW] |
| Lesser Demon | 次级恶魔 | 3 | Spirit | 1 | C 7 | 同 Reaper 版 |
| Nightmare（Dungeon 版） | 梦魇 | 3 | Spirit | 2 | C 6 | A fiery steed haunts this area. It will remain here until it is killed. [PLW]（和 Reaper 的 “C ?” 版不是同一张，波兰版译名 “Ognisty rumak”） |
| Phantom Hound | 幽灵猎犬 | 3 | Spirit | 2 | C 4 | A Phantom Hound is hunting in this area. It will remain here until it is killed. [PLW] |
| Rune Dancer | 符文舞者 | 3 | Spirit | 2 | C 6 | A Rune Dancer is weaving her charms in this area. She will remain here until she is killed. If you kill her, you may gain as many Spells as your Craft allows. [PLW] |
| Shadow | 暗影 | 3 | Spirit | 1 | C 2 | 同基础版（重印） |
| Shadow Stalker | 暗影潜猎者 | 3 | Spirit | 2 | C 5 | A Shadow Stalker is silently hunting for prey in this area. It will remain here until it is killed. |
| Spirit of Vengeance | 复仇之魂 | 3 | Spirit | 1 | C 3 | If you are defeated, in addition to losing 1 life, you must take the Spirit of Vengeance as a Follower. While it is your Follower, whenever you land on a character, you must attack him. If you win, you may force him to take the Spirit of Vengeance instead of your normal reward. [ST]（数值按 [PLW]） |
| Tinker Imp | 捣蛋小鬼 | 3 | Spirit | 2 | C 4 | The Tinker Imp will remain here until it is killed. Before you engage it in psychic combat, the Imp teleports one of your Objects (chosen at random) to the space one die roll away in a clockwise direction. [PLW] |
| Tomb Warden | 墓穴守卫 | 3 | Spirit | 2 | C 7 | A dire Tomb Warden is guarding the resting place of his lord. If you kill it, gain a Talisman **and** 3 gold, but you must discard it instead of taking it as a trophy. It will remain here until it is killed.（[PLW] 写的是 “Talizman i 3 sztuki złota”，即护符**和** 3 金币；早先摘要里的 “or” 有误） |
| Vampire Bats | 吸血蝠群 | 3 | Spirit | 3 | C 2 | A swarm of Vampire Bats descends upon you. They will remain here until they are killed. If you defeat them, the attack counts as a stand-off unless your attack score is at least 2 higher than the Bats' attack score. [PLW]（和 Blood Moon 版不同） |
| Vampire Prince | 吸血鬼亲王 | 3 | Spirit | 1 | C 9 | A despotic Vampire Prince dominates this area. He will remain here until he is killed. If you are defeated, in addition to losing 1 life you must discard 1 Follower chosen at random. If you have no Followers, you lose 1 additional life instead. [PLW] |

张数核对：Animal 9 + Dragon 2 + Construct 7 + Monster 29 + Cultist 8 + Spirit 25 = 80。

遭遇编号已按 [PLW] 核实：用力量作战的敌人记 2，用技巧作战的（Spirit、Cultist 和 Black Elf）记 3。

### C.3.3 陌生人 Stranger（5）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Armoursmith | 甲匠 | 4 | 1 | The Armoursmith will grant the first character who visits him one Armour of his choice from the Purchase deck for free. The Armoursmith will then withdraw to the discard pile. [5e] |
| Dungeon Keeper | 地牢看守 | 4 | 1 | The Dungeon Keeper captures all of your Followers (place them on this card). You may purchase any Followers on this card for 1 gold each. The Dungeon Keeper moves on to the discard pile when there are no Followers on his card. [5e] |
| Oracle | 神谕者 | 4 | 1 | The Oracle will remain here for the rest of the game. Draw the top 5 cards from the Dungeon deck and place them on top of the Dungeon deck in any order you wish. [5e] |
| Sister of Fate | 命运姐妹 | 4 | 1 | The Sister of Fate will remain here for the rest of the game. She will replenish up to 2 fate per visit, free of charge. [5e] |
| Weaponsmith | 武器匠 | 4 | 1 | The Weaponsmith will grant the first character who visits him one Weapon of his choice from the Purchase deck for free. The Weaponsmith will then depart to the discard pile. [5e] |

### C.3.4 追随者 Follower（6）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Faithful Hound | 忠犬 | 5 | 1 | The Hound may fight in your place with a Strength of 3. If the Hound wins, the creature is killed or the opposing character must lose 1 life. If the Hound ties, your turn immediately ends; if it loses, it is also killed. Enemies killed may be taken as trophies.（按 [PLW] 更正平局 / 落败的写法） |
| Holy Avenger | 圣复仇者 | 5 | 1 | No evil character may have the Holy Avenger. Whenever you land on an evil character you must attack him and add 3 to your attack roll. If you win, gain 1 Strength and 1 Craft in addition to your normal reward. The Holy Avenger then ascends to the discard pile. [ST] |
| Hunchback | 驼背人 | 5 | 1 | During movement, you may move any number of spaces up to your die roll, instead of moving the full distance as indicated by the die roll. You must discard the Hunchback when you exit the Dungeon. [ST] |
| Miner | 矿工 | 5 | 1 | The Miner can carry an extra four Objects for you if you pay him 1 gold. If you do not pay him, he wanders off to the discard pile. If you lose the Miner, leave any surplus Objects of your choice in the space you are in.（⚠ 只在拿到他时付一次，还是之后要反复付，卡面没说清） |
| Tunnel Fighter | 隧道斗士 | 5 | 1 | Add 1 to your Strength during battle. Add 3 to your Strength instead of 1 during battles in the Dungeon. |
| Wise Man | 智者 | 5 | 1 | Add 1 to your Craft. The Wise Man will join another character if he encounters you, unless you evade the character. [ST] |

### C.3.5 物品 / 魔法物品（25 张）
| 英文名 | 中文名 | enc | 类型 | 张数 | 原文 |
|---|---|---|---|---|---|
| Casket | 宝匣 | 5 | Object | 1 | 同 Reaper 版 |
| Chest | 箱子 | 5 | Object | 1 | If you wish to open the Chest, roll 1 die. If the result is equal to or less than your Craft, gain 3 gold. If it is higher than your Craft, you are pricked by a poisoned needle and lose 1 life. The Chest then falls apart to the discard pile. [PLW] |
| Oaths of Vengeance | 复仇誓约 | 5 | Object | 1 | The Oaths of Vengeance add 2 to your Strength during battle in the Dungeon. The Oaths of Vengeance add 2 to your Craft during psychic combat in the Dungeon. [PLW]（英文名是复数 Oaths，talismanwiki 页面名 Oaths_of_Vengeance） |
| Three Bags of Gold | 三袋金币 | 5 | Object | 1 | Exchange immediately for 3 gold and then place this card on the discard pile. |
| Torch | 火把 | 5 | Object | 2 | In the Dungeon you may roll 2 dice for your move and choose which result to use. [PLW]（FAQ：Hall of Darkness 的掷骰不能用） |
| Two Bags of Gold | 两袋金币 | 5 | Object | 3 | 同基础版 |
| Weighted Dice | 灌铅骰 | 5 | Object | 1 | You may use the Weighted Dice before you roll the die for your move or attack roll. You choose which result on the die to use instead of rolling it. The Weighted Dice then roll off to the discard pile. |
| Amulet of Speed | 迅捷护符 | 5 | Magic Object | 1 | Whenever you roll a 1 for your move, you may reroll the die. If you roll a 6 for your move, you may discard the Amulet of Speed and teleport to any other space in the same Region. |
| Anointed Robe | 圣油长袍 | 5 | Magic Object | 1 | No evil character may have the Anointed Robe. Whenever you use Armour and roll a die to prevent the loss of life, you may add 1 to the score. After rolling the die when praying, you may add 1 to the score. |
| Blood Stone | 血石 | 5 | Magic Object | 1 | If you have 2 or more lives, during your turn you may lose 1 life to roll 1 die: 1) The Blood Stone crumbles to the discard pile. 2) Lose 1 life. 3) Replenish 1 life. 4) Gain 1 fate. 5-6) Gain 1 Spell. You may only use the Stone once per turn. [PLW] |
| Book of Diablerie | 魔道之书 | 5 | Magic Object | 1 | No good character may have the Book of Diablerie. The Book adds 2 to your Craft. During your turn you may discard 1 Follower to gain 1 Spell (if your Craft allows). You may only do this once per turn. [PLW] |
| Crystal of Power | 力量水晶 | 5 | Magic Object | 1 | During psychic combat the Crystal of Power adds 2 to your Craft. [PLW] |
| Elixir of Rage | 狂怒药剂 | 5 | Magic Object | 1 | You may drink the Elixir of Rage at any time. When you do, roll 1 die: 1-2) Poison, lose 1 life. 3-6) Add 3 to your Strength until the end of the turn. The empty vessel is then placed on the discard pile. [5e] |
| Elixir of Wrath | 盛怒药剂 | 5 | Magic Object | 1 | 同上，3-6) Add 3 to your Craft until the end of the turn. [5e] |
| Gauntlet of Might | 力量护手 | 5 | Magic Object | 1 | During battle the Gauntlet of Might adds 2 to your Strength. [PLW]（波兰版名为“魔法手套”） |
| Goblin Slayer | 屠哥布林者 | 5 | Magic Object (Weapon) | 1 | Add 1 to your Strength during battle. Add 3 to your Strength instead of 1 in battle against Enemy cards that have the word "Goblin" or "Hobgoblin" in their title. |
| Gold Seeker | 寻金器 | 5 | Magic Object | 1 | Whenever you exchange any Bag of Gold card, you gain 2 additional gold. You may discard the Gold Seeker at the Ruins to gain 3 gold. |
| Scroll of Exile | 放逐卷轴 | 5 | Magic Object | 1 | The Scroll may be used against any Enemy you are about to encounter. Instead of encountering the Enemy, it is exiled to the discard pile, along with this card. [ST] |
| Shield of Faith | 信仰之盾 | 5 | Magic Object (Armour) | 1 | No evil character may have the Shield of Faith. If you are to lose lives as a result of losing a battle or psychic combat, you may roll 1 die. On a 5 or 6 the Shield of Faith protects you; although you lost the attack, you do not lose any lives. [PLW] |
| Soul Drinker | 饮魂剑 | 5 | Magic Object (Weapon) | 1 | No good character may have the Soul Drinker. You may roll 2 dice in battle and choose which result to use for your attack roll. If you roll doubles, the Soul Drinker will kill one of your Followers at random and melt to the discard pile. |
| Spell Ring | 法术指环 | 5 | Magic Object | 1 | The Ring holds 1 Spell (draw it from the Spell deck, look at it and place it on this card). The Ring may cast its Spell whenever you wish (treat it as if you cast it yourself). Once the Ring has used its Spell, it vanishes to the discard pile. [PLW] |
| Talisman | 护符 | 5 | Magic Object | 1 | 同基础版 |

数量：Object 1+1+1+1+2+3+1 = 10；Magic Object 15。合计 25。

### C.3.6 地点 Place（5）
| 英文名 | 中文名 | enc | 张数 | 原文 |
|---|---|---|---|---|
| Passageway | 通道 | 6 | 1 | The Passageway will remain here for the rest of the game. You may pass through it if you wish. Roll 1 die to determine where you emerge: 1) Any Tunnel space. 2) Crags. 3) Forest. 4) Ruins. 5) Castle. 6) Warlock's Cave. [5e] |
| Rune Gate | 符文门 | 6 | 1 | On your next turn, instead of your normal move, you may teleport to any other faceup Rune Gate or any Runes space. Once the Rune Gate has been used, it vanishes to the discard pile. [5e]（冒险牌堆另有 3 张） |
| Secret Passage | 密道 | 6 | 1 | The Secret Passage will remain here for the rest of the game. You may pass through if you wish. Roll 1 die to determine where you emerge: 1) Dungeon Entrance. 2) Guard Room. 3) Library. 4) Cell. 5) Kitchen. 6) Treasure Chamber. [5e] |
| Snake Pit | 蛇坑 | 6 | 1 | The Snake Pit will remain here for the rest of the game. Roll 1 die. If the result is higher than your Strength, you fall into the Snake Pit and must either discard 1 Follower or lose 1 life. If the result is equal to or less than your Strength, you cross the Snake Pit unscathed. [5e] |
| Tinker Forge | 匠人熔炉 | 6 | 1 | The Tinker Forge will remain here for the rest of the game. Gain 3 gold but you must miss your next turn if your Craft is less than 5. [5e] |

## C.4 Dungeon 冒险卡（10 张，进主冒险牌堆，都带 Dungeon 图标）
| 英文名 | 中文名 | enc | 类型 | 张数 | 原文 |
|---|---|---|---|---|---|
| Burrow Worm | 掘地虫 | 2 | Enemy – Animal | 1 | A gruesome Burrow Worm erupts in this area. If you are defeated, in addition to losing 1 life, you fall into its burrow and land on the Dungeon Entrance. It will remain here until it is killed. |
| Dark Denizens | 黑暗住民 | 1 | Event | 2 | For 2 rounds following this turn, whenever a character is instructed to draw Adventure Cards, they must draw Dungeon Cards instead. The Dark Denizens then retreat to the discard pile. [5e] |
| Dungeon Door | 地牢之门 | 6 | Place | 2 | The Dungeon Door will remain here for the rest of the game. On your next turn, instead of your normal move, you may move to the Dungeon Entrance. [5e] |
| Rune Gate | 符文门 | 6 | Place | 3 | 同 C.3.6 |
| Trap Door | 活板门 | 1 | Event | 2 | 同 C.3.1 |

## C.5 Treasure 牌堆（10 张，都是 Magic Object，enc 5，全部 [5e] 措辞）
**规则 [RB]**：
- 只有击杀 Lord of Darkness 才能获得。
- 到手后按普通冒险卡处理，可以被 ditch、弃置、偷取、出售。
- 但**弃置时移出游戏**，不回 Treasure 牌堆。

| 英文名 | 中文名 | 子类型 | 原文 |
|---|---|---|---|
| Aegis | 神盾 | Armour | You may use the Aegis if your attack score is less than your opponent's. To do so, roll 1 die: 1-3) You lose the attack as normal. 4-6) You do not lose the attack; it is considered a stand-off instead. |
| Bag of Holding | 次元袋 | — | The Bag can carry an extra 8 Objects for you. If you lose an attack, the victor may not take either the Bag or any Object stored inside. Similarly, neither may be taken by any character's special ability or Spell. If you lose the Bag, you also lose any Object stored inside. |
| Book of Lore | 学识之书 | — | Add 1 to your Craft. At the start of your turn, you may gain 1 Spell, if your Craft allows. |
| Cloak of Feathers | 羽衣 | — | Whenever you pay a fate to reroll the die for your move, you may replenish 1 fate. Instead of moving normally, you may discard the Cloak of Feathers to teleport to any space in the same Region. |
| Clockwork Owl | 发条猫头鹰 | — | During movement, you may move any number of spaces up to your die roll, instead of moving the full distance as indicated by the die roll. |
| Elixir of Life | 生命药剂 | — | You may drink from the Elixir of Life whenever you lose a life. To do so, roll 1 die: 1) The Elixir drains to the discard pile. 2) Lose 1 life. 3) Nothing happens. 4-5) Heal 1 life. 6) Heal 2 lives. |
| Orb of Prophecy | 预言宝珠 | — | Whenever you draw Adventure Cards, you may draw one more card than required. You must then discard one card that you do not wish to encounter. |
| Talisman | 护符 | — | 同基础版 |
| Totem Staff | 图腾杖 | — | You may hold 1 more Spell than your Craft allows. During your turn, you may discard 1 trophy to heal up to 2 lives. You may only do this once per turn. |
| Wand of Dragonfire | 龙焰魔杖 | — | You may use the Wand when you are about to engage in battle with a character or creature. Roll 1 die and add your Craft. If the score is higher than the character's Strength, he must lose 1 life. If the score is higher than the creature's Strength, it is killed. Enemies killed cannot be taken as trophies. |

## C.6 法术卡（20 张，12 种，全部 [5e] 措辞）
| 英文名 | 中文名 | 张数 | 原文 |
|---|---|---|---|
| Craft | 技巧 | 2 | Cast on yourself at the start of your turn. Gain 1 Craft. |
| Strength | 力量 | 2 | Cast on yourself at the start of your turn. Gain 1 Strength. |
| Divine Intervention | 神助 | 2 | Cast when you are defeated in battle or psychic combat. The attack is considered a stand-off instead. |
| Finger of Death | 死亡之指 | 1 | Cast on any character or creature who you are about to engage in battle. If cast on a character, he loses 2 lives. If cast on a creature, it is killed. Enemies killed may be taken as trophies.（用它击杀 Lord of Darkness 时，出口按 0 查表） |
| Magic Portal | 魔法传送门 | 2 | Cast at the start of your turn, before you move. Roll 1 die to determine where the Magic Portal leads to: 1) Crags. 2) Village. 3) City. 4) Castle. 5) Temple. 6) Warlock's Cave. You may move to this space instead of taking your normal move. |
| Magic Shell | 魔法护壳 | 1 | Cast on yourself at the start or end of your turn. No Spells or Magic Objects will affect you until the start of your next turn. However, you cannot cast any Spells or use any Magic Objects until the start of your next turn. |
| Restoration | 复原 | 2 | Cast as required, on any character or Follower, to prevent a character from losing a life or a Follower from being killed. |
| Spell Call | 夺咒 | 2 | Cast immediately after any character casts a Spell. Instead of placing the Spell on the discard pile, you may take it. |
| Summon Storm | 召唤风暴 | 1 | Cast at any time during your turn on any space in your Region. Discard all Enemy Animals and Monsters on the space. |
| Temporal Vortex | 时间漩涡 | 1 | Cast at the start of your turn, before you move. You may take 2 successive turns before play passes to the next player. If you are instructed to miss your turn you may cast this Spell to cancel the loss, instead of the Spell's normal effect. |
| Twist of Fate | 命运逆转 | 2 | Cast after you pay a fate but before you reroll the die. You choose which die result you will use instead of rerolling it. |
| Weakness | 虚弱 | 2 | Cast at any time on a character or creature. The target's Strength is lowered by 3 until the end of the turn. A character's Strength may not be lowered below his Strength value. |

## C.7 角色（5）
| 角色 | 起点 | 阵营 | 力量 | 技巧 | 生命 | 命运 | 能力原文 [TW] |
|---|---|---|---|---|---|---|---|
| Amazon 亚马逊 | Village | Neutral | 3 | 3 | 4 | 3 | ① You may roll two dice for your movement and choose one of the results to use for your move. ② If you are defeated or have a stand-off in battle, you may ignore the result and immediately fight that battle again. Any effects, special abilities, Objects, or Spells used or cast in the first battle remain in effect for the second battle. You must accept the result of the second battle.（[5e] 加了 “You cannot do this if the battle was against another Amazon.”） |
| Gladiator 角斗士 | Tavern | Evil | 4 | 2 | 5 | 1 | ① You begin the game with a Helmet from the Purchase deck. ② Whenever you use Armour and roll a die to prevent the loss of life, you may add 1 to the score. ③ Whenever you acquire a Follower, they become trained to fight with you during battle. You may use all, none, or some of your Followers to fight with you in any battle of your choice. Each Follower used in this way adds 1 to your Strength during battle. ④ If a character defeats you in battle, he may kill one of your Followers that fought with you, in addition to his normal reward. |
| Gypsy 吉普赛人（5 版改名 Fortune Teller） | Forest | Good | 2 | 4 | 4 | 4 | ① You begin the game with one Spell. ② Whenever an Event is drawn, you may use your power of foretelling and choose to be unaffected by the Event, although all other characters are affected as normal. ③ Whenever another character places a Spell on the discard pile, you may take it and add it to your own Spells, if your Craft allows.（FAQ：Genie 和 Spell Ring 施放的法术也可以拿） |
| Philosopher 哲学家 | City | Neutral | 2 | 4 | 4 | 2 | ① You begin the game with one Spell. ② Whenever you land on faceup Adventure Cards, you may discard one card of your choice that you do not wish to encounter and draw another card to replace it, which you must encounter. ③ Whenever you draw a Spell you do not wish to keep, you may discard it and draw another one to replace it, which you must keep.（[5e] 给 ② 加了 “not in the Inner Region”） |
| Swashbuckler 剑客 | Tavern | Good | 3 | 3 | 4 | 2 | ① When you win a battle during your turn, you may take an extra turn. You may only do this once per turn（**FAQ 勘误为 once per round**；Cave Troll 再生算平局，不触发）。② Whenever you land on the Fields, you may draw two Adventure Cards, instead of one, but you must encounter both cards. If there is a card already on the Fields when you land there, you may draw a second card, but you must encounter both cards. ③ After rolling the die when you visit the Tavern, you may add 1 to the score. |

## C.8 替代结局 / 胜利条件
- R4 Dungeon **没有结局卡**。默认胜利条件不变（到 Crown 用 Command Spell 淘汰所有人），只是多了一条到 Crown 的路：Treasure Chamber 差值 ≥8 直接出现在 Crown，不需要 Talisman。
- 规则书第 11 页的替代规则：
  - **Winner Takes All**：替换胜利条件，第一个击杀 Lord of Darkness 的玩家获胜。5 版把它做成了结局卡。
  - **Short Dungeon Game**：不用主版图和冒险卡，所有人从 Dungeon Entrance 出发，角色在入口格互不遭遇；先击杀 Lord of Darkness 者获胜。没赢的照常受罚，留在 Treasure Chamber 继续挑战，直到成功或死亡。
  - **Fight or Flight**：只能顺箭头走，除非卡牌/格子要求，或者宣布 “Fleeing”。逃跑在回合开始时宣布，宣布后必须一路逆行出地牢，不能反悔。
  - **Random Treasures**：Treasure 改为随机抽取。
- ⚠ edwebb 和随机器 app 把 “Lord of Darkness” 列为 Nether Realm 的一张结局，与 Dungeon 规则书无关，Part A 没有展开。

## C.9 购买牌堆 / Talisman 相关变化
- 购买牌堆**没有新增卡**。但更多效果会从购买牌堆拿牌：Armoursmith/Weaponsmith 免费给一件，Gladiator 起手拿 Helmet；Reaper 的 Knight 起手拿 Sword、Armour。购买牌堆耗尽的情况会更常见。
- Talisman 来源增加：Dungeon 牌堆 1 张、Treasure 牌堆 1 张、Reaper 冒险卡 1 张，另有 Tomb Warden（击杀得 Talisman 或 3 金）、Casket 6、Tomb 6。实现时，“if available” 要区分**护符牌堆**（Hermit、Warlock 奖励）和这些**牌堆内自带的实体卡**。
- Treasure 卡弃置时移出游戏，是第一种 “discard 时不回弃牌堆” 的卡，需要在弃牌逻辑里给牌堆加属性。

## C.10 对 `src/data/types.ts` 的影响（实现备忘）
- `DeckId` 新增 `'dungeon' | 'treasure' | 'warlock_quest'`；Reaper 的 Grim Reaper 卡可以作为静态数据，不入牌堆。
- `RegionId` 新增 `'dungeon'`；`SpaceDef` 的地牢格需要线性 `next/prev`，加上 `Entrance ↔ Ruins(O20)` 的连接；Treasure Chamber 出口表映射到主版图格 id。
- `CardSub` 新增 `'cultist' | 'construct'`。
- 敌人数值要支持：力量和技巧同时存在（Cerberus、Lord of the Pit、Lord of Darkness）；“等于对手”（Nightmare、Mimic、Doppelganger）；“按阵营取值”（Vassal of Darkness 3/6/9）。可以考虑 `str?: number | 'match'` 加 `craftByAlign?`。
- 冒险卡要加 `requiresBoard?: 'dungeon'` 标记（Dungeon 图标）。
- 角色加 `startItems?: string[]`（Knight: sword、armour；Gladiator: helmet）和 `startGold?`（Merchant 5）。

---

# Part D — The Frostmarch（2009，小盒）

> 调研日期：2026-11-30。实现文件：`src/data/frostmarch.ts`（pack `'frostmarch'`）。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则单 [tm05_rules.pdf](https://www.talismanisland.com/tm05_rules.pdf)（2 页，pypdf 提取全文） | 组件数量、Warlock Quest 卡规则、替代结局的明置/暗置与遭遇规则 |
| [5e] | [Talisman Island Wiki “The Frostmarch Classic”](https://www.talismanisland.com/wiki/talisman-the-frostmarch-classic/) 的 113 个卡牌页（curl 逐页抓取） | 全部卡面文字、数值、张数。措辞是 5 版的：defeat 代替 kill，skip 代替 miss，“Upon defeat, collect this card as a trophy.” 已删去 |
| [FFG] | FFG 预览 [New Alternatives](https://www.talismanisland.com/archives/ffg-archived-news/new-alternatives/)（2009-10-23） | Ice Queen “has four lives”；Warlock Quests 结局需要完成 4 个任务 |
| [FFG] | FFG 论坛存档 [A Personal Commentary on Talisman – The Frostmarch](https://ffg-forum-archive.entropicdreams.com/topic/20600-a-personal-commentary-on-talisman-the-frostmarch-with-spoilers/) | 佐证 R4 卡名（Hieromartyr、Porter、两张 Pedlar）、有一张任务点名 Black Knight、Ice Queen 12/12 |

**张数核对**：5 版 Frostmarch Classic 每张卡页的 “# Cards” 字段（“n in Frostmarch Classic”）加总后，冒险 84、法术 20、任务 24、结局 3、角色 4，与 [RB] 组件表完全一致。所以 5 版**没有**额外加卡，没有需要剔除的 5 版专属卡。冒险牌按类型：事件 7、敌人 28、陌生人 8、物品 19、魔法物品 9、追随者 5、地点 8，共 68 种。

**重印牌**：Bag of Gold ×5、Two Bags of Gold ×2（基础版），Pack of Wolves ×1（Reaper）。id 加 `_f` 后缀，数值和效果与原卡相同。

## D.1 组件 [RB]
84 Adventure、20 Spell、24 Warlock Quest、3 Alternative Ending、4 Character（含 4 个人偶）。所有卡带**雪花**标记。Adventure 和 Spell 直接洗进对应牌堆，没有新版图。

## D.2 替代结局（Alternative Ending）规则 [RB]
- **可选规则**，开局前约定是否使用。
- **明置 Revealed**：开局把 3 张结局洗匀，随机抽 1 张**正面朝上**放在谕令王冠上，所有人一开始就知道胜利条件。
- **暗置 Hidden**：先把左上角带**明置图标**的结局卡移出游戏（本扩展只有 *Warlock Quests* 带这个图标，见 `FROSTMARCH_REVEALED_ONLY`），剩下的洗匀后随机抽 1 张**面朝下**放在王冠上，第一个抵达王冠的角色才翻开。
- **取代谕令术**：结局卡取代基础版的胜利条件。在谕令王冠上的角色必须遭遇结局卡并照卡面执行，**不能施放谕令术，也不能遭遇王冠上的其他角色**，除非卡面另有说明（Crown and Sceptre 就是这样的例外）。
- 内域其他规则照旧：内域生物和结局卡**不受任何法术影响，也不能被回避**；王冠上的角色不能移动，除非卡面允许（Ice Queen 的 5–6 逃回危难平原）；**一旦有角色抵达王冠，此后被杀死的角色直接输掉游戏**。
- **星形图标（☀︎/★）**：结局卡一般只影响王冠上的角色；文字前带星形图标的条目影响**所有角色**，无论在哪个区域，包括王冠上的角色。代码里用 “★” 标出这些条目。
- 5 版把结局分为 Standard（明置、暗置都能用）和 Revealed（只能明置），与 R4 的明置图标对应。

### D.2.1 结局卡（3）
| 英文名 | 中文名 | 5 版子类型 | 数值 | 原文 [5e] |
|---|---|---|---|---|
| Crown and Sceptre | 王冠与权杖 | Standard（明置/暗置均可） |  | If a character is on the Crown of Command and no other characters are present, they must cast one Command Spell at the start of each character’s turn (including their own). However, they do not need to roll a die to cast the Command Spell, it automatically succeeds and all other characters lose one life. If a character is on the Crown of Command and there is another character present, at the beginning of their turn they must attack the other character instead of casting the Command Spell. However, they may choose to fight in battle or psychic combat. They may not choose when they are attacked by another character. ☀︎ Once a character reaches the Crown of Command, characters cannot heal or gain life for the rest of the game. If all other characters are killed, the character on the Crown wins the game! |
| Ice Queen | 冰雪女王 | Standard（明置/暗置均可） | S 12 / C 12 / 4 生命 | The Ice Queen has a strength of 12 and a craft of 12. A character on the Crown of Command must choose whether to attack the Ice Queen using strength or craft. Each time they defeat the Ice Queen, they must remove one of her lives and immediately attack her again. If they are defeated, in addition to losing 1 life, their turn ends and they must roll 1 die: 1-2) They must skip their next 2 turns. 3-4) They must skip their next turn. 5-6) They may flee and immediately move to the Plain of Peril. If a new character removes the Ice Queen’s last life, they win the game! If another character has already removed some of the Ice Queen’s lives, then a character only needs to remove the Ice Queen’s remaining lives to win the game. If there are no characters on the Crown of Command, the Ice Queen heals all her lives. |
| Warlock Quests | 术士任务 | Revealed（仅明置） |  | ☀︎ Each character begins the game with four randomly drawn warlock quests. ☀︎ Whenever a character completes a warlock quest, it is not removed from the game. Instead the card is kept in the character’s play area facedown. Characters do not receive any rewards (i.e., being teleported to the Warlock’s Cave and gaining a Talisman) for completing their first three warlock quests. When a character completes their fourth warlock quest (and has four quests facedown in front of them) they receive the normal reward. ☀︎ If a character is killed, they must keep all of their warlock quests (both completed and uncompleted). ☀︎ You do not discard quests when you gain a Talisman. ☀︎ The first character to reach the Crown of Command with four or more completed warlock quests wins the game! |

- ⚠ Ice Queen 的 **4 条生命**来自 [FFG] 预览原话（“This hearty foe has four lives”）；5 版卡页没有写生命数。
- ⚠ R4 卡面的 Crown and Sceptre 原文没有拿到，以上是 [5e] 措辞。5 版写的是 “all other characters lose one life”（R4 原文很可能是 “lose 1 life”），效果相同。
- 实现备注：Ice Queen 的数据带了 `str: 12, craft: 12, either: true`，引擎可以把她当成可选力量或技巧作战的敌人复用战斗代码。“新角色” 一词指另一名角色，女王已失去的生命会保留，直到王冠上没人时才回满。

## D.3 Warlock Quest 卡（24 张）[RB]
- **可选规则**。开局把 Warlock Quest 卡洗成一叠面朝下的牌堆。**同时使用 Reaper 时，把 Reaper 的 12 张任务卡也洗进来。**
- **获得任务**：停在术士洞穴时**不掷骰**，改为**抽牌堆顶 1 张**，正面朝上放在面前。注意：Reaper 规则书是 “从剩余任务里自选”，Frostmarch 改成了抽顶牌。混用时以 Frostmarch 规则为准 ⚠（两份规则书在这点上冲突）。
- 完成的任务卡**移出游戏**，每张每局只能完成一次。持有任务卡的角色被杀死，或任务被弃掉时（例如 Glory Seeker、False Grail），任务卡回到牌堆，**并重新洗牌**。
- 其他基础规则照旧：同时只能有一个任务；能完成时必须立即完成；有任务时不能开启威能之门；完成后被传送回术士洞穴，拿一张护符。
- **变体（都是可选的）**：
  - *Starting Quests*：开局每人随机发 1 张任务卡（加快游戏）。
  - *Treasure Rewards*（需要 Dungeon）：完成任务后仍传送回术士洞穴，但可以改为随机抽 1 张宝藏卡，代替护符。
  - *Replacing Quests*：已有任务时若又有机会接任务（卡牌效果或拜访术士洞穴），可以照常抽 1 张新任务，然后在新旧两张中弃掉 1 张。
- 会改动任务的新卡：Glory Seeker（输了弃全部任务，赢了可接 1 个任务）、False Grail（弃全部任务，去城堡前不能接任务）、Lake of Visions（湖上放 4 张任务，每次来访自选 1 张）、Path of Destiny（强制没有任务的角色抽 1 张）、Warlock 角色（完成任务可改拿购买牌）、Warlock Quests 结局。

### D.3.1 任务清单
| R4 卡名（推定） | 5 版卡名 | 中文名 | 实现判定 | 风味文字 [5e] 节选 |
|---|---|---|---|---|
| Defeat the Sentinel | Defeat the Sentinel | 击败哨兵 | 在哨兵格击败哨兵。 | “Travel the path to the Mid-Realm and you will find your way blocked by a towering… |
| Discard a Seven Point Trophy | Discard a Seven Point Trophy | 交出 1 张 7 点战利品 | 弃掉 1 张价值 7 点或以上的战利品；这张战利品不能再用来兑换力量或技巧。（卡面注：To complete this quest, you must discard 1 trophy worth 7 or more points. You cannot exchange this trophy to gain strength or craft.） | “There are creatures in this world far worse than your imagining. You claim to be… |
| Discard One Armour | Discard One Armour | 交出 1 件盔甲 | 弃掉 1 件盔甲。 | “What you believe protects you is what keeps you from your desire. To possess the… |
| Discard One Weapon | Discard One Weapon | 交出 1 件武器 | 弃掉 1 件武器。 | “Do you think your armaments are what make you powerful? Ha! They are your greatest… |
| Discard Two Followers | Discard Two Followers | 交出 2 名随从 | 弃掉 2 名随从。 | “If you would possess a Talisman, you will walk a very lonely path. The seeds of… |
| Discard Two Objects | Discard Two Objects | 交出 2 件物品 | 弃掉 2 件物品。 | “Perhaps they are mere trinkets to you, but to me they are more precious than… |
| Gain One Craft | Gain One Craft | 获得 1 点技巧 | 接受任务后获得 1 点技巧。 | “Your mind is too undisciplined. You must learn to concentrate and focus your… |
| Gain One Strength | Gain One Strength | 获得 1 点力量 | 接受任务后获得 1 点力量。 | “Should I give you a Talisman when so many would kill you to possess it? No, I shall… |
| Give Another Character One Gold | Give Another Character One Gold | 给另一名角色 1 金币 | 停在另一名角色所在格时遭遇他，并给他 1 金币，对方必须接受。这次遭遇中你不能攻击他，也不能对他使用任何特殊能力。（卡面注：To complete this quest, you must encounter a character that you land on and give them 1 gold. The other character must accept it. You may not attack or use any special ability on the character during this encounter.） | “You come before me reeking of greed. Rid yourself of it. If you seek conquest, you… |
| Kill One Animal | Kill One Animal | 杀死 1 只动物 | 接受任务后杀死 1 个动物类敌人。 | “Indeed, who could be trusted to guard such a treasure, until a worthy soul came to… |
| Kill One Dragon | Kill One Dragon | 杀死 1 条龙 | 接受任务后杀死 1 个龙类敌人。 | “The road you wish to travel shall require courage. I wonder if you are truly brave.… |
| Kill One Monster | Kill One Monster | 杀死 1 个怪物 | 接受任务后杀死 1 个怪物类敌人。 | “And who are you to make such a request of me? What good have you done for the… |
| Kill One Spirit | Kill One Spirit | 杀死 1 个灵体 | 接受任务后杀死 1 个灵体类敌人。 | “Do me this favour and I will gladly grant your request. The shade of my dearest… |
| Lose One Craft | Lose One Craft | 失去 1 点技巧 | 弃掉 1 点你获得的技巧；技巧不能因此低于你的起始技巧。（卡面注：To complete this quest, you must discard 1 point of craft you have gained – your craft may not be reduced below your starting craft.） | “You are not yet ready for a Talisman. Your mind is too willful, too proud. You must… |
| Lose One Life | Lose One Life | 失去 1 条生命 | 失去 1 条生命；只有当你当前至少有 2 条生命时，才能这样完成任务。（卡面注：You may only lose one life to complete this quest if you currently have at least two lives.） | “For what you ask there can be but one price. Bare your arm before my knife. If you… |
| Lose One Strength | Lose One Strength | 失去 1 点力量 | 弃掉 1 点你获得的力量；力量不能因此低于你的起始力量。（卡面注：To complete this quest, you must discard 1 point of strength you have gained – your strength may not be reduced below your starting strength.） | “Who are you underneath the disguise you wear to deceive the world? Who are you when… |
| Pray at the Temple | Pray at the Temple | 在神殿祈祷 | 拜访神殿并祈祷。 | “Do not give in to your pride or it shall be your undoing. Only by the will of… |
| Roll One Die to Accept a Quest | Roll One Die to Accept a Quest | 掷骰决定任务 | 接受时掷 1 颗骰决定你的任务：（1）夺取另一名角色的 1 条生命（2）杀死 1 个敌人（3）交出 1 名随从（4）交出 1 件魔法物品（5）交出 3 金币（6）交出 2 金币。 | “Which do you believe guides your life, random chance or inescapable destiny? Spin… |
| Skip Your Next Two Turns | Skip Your Next Two Turns | 失去接下来 2 个回合 | 失去你接下来的 2 个回合。 | “I will tell you a secret. You possess the Talisman already, but it is hidden from… |
| Visit the Alchemist | Visit the Alchemist | 拜访炼金术士 | 在城市拜访炼金术士。 | “Simple fool! You already possess the Talisman you seek, but you cannot see it! Go… |
| Visit the Enchantress | Visit the Enchantress | 拜访女魔法师 | 在城市拜访女魔法师。 | “There is a woman you must visit, a powerful Enchantress who dwells within the City.… |
| Visit the Black Knight | Visit the Grave Knight | 拜访黑骑士 | 拜访黑骑士（照常结算该格）。 | “There is one so adept in the ways of combat that he cannot be defeated. Face him… |
| Visit the Mystic | Visit the Mystic | 拜访神秘人 | 在村庄拜访神秘人。 | “If I am to give you a Talisman, I will require raw materials. What I need can be… |
| Visit the Tavern | Visit the Tavern | 拜访酒馆 | 拜访酒馆。 | “Searched every sacred shrine, have you? Scrutinized every ancient place and found… |

- 任务要求就是卡名本身。5 版只有 4 张卡在风味文字后附了 “*” 注释（已并入判定列），其余由卡名决定。
- ⚠ **Visit the Grave Knight**：5 版把 R4 版图上的 Black Knight 改名为 Grave Knight。R4 卡名推定为 “Visit the Black Knight”（FFG 论坛评测提到 “a Warlock Quest which specifically mentions the Black Knight”），本项目 id 为 `q_fm_black_knight`。
- ⚠ R4 卡名可能用 Kill 而不是 Defeat（如 Defeat the Sentinel），这里按 5 版和 Reaper 惯例推定，不影响实现。
- ⚠ Discard Two Objects 是否允许交魔法物品没有核实。按 R4 术语 Object 通常包含 Magic Object，建议允许。
- ⚠ Visit the Alchemist / Enchantress / Mystic / Tavern、Pray at the Temple：推定为停在该格并照常遭遇（选择相应人物）后完成，与 Reaper 的 “Travel to the City（无需遭遇）” 不同，待核实。
- Gain One Craft / Strength 只计接受任务**之后**获得的点数。Lose One Craft / Strength 不能低于起始值，相当于交出一个标记。

## D.4 角色（4）
| 角色 | 起点 | 阵营 | 力量 | 技巧 | 生命 | 命运 | 起始法术 | 能力原文 [5e] |
|---|---|---|---|---|---|---|---|---|
| Leprechaun 矮妖 | Forest | Neutral | 2 | 4 | 4 | 3 | 2 | You begin the game with two spells. You need not roll the die in the Forest unless you wish to. If you choose to roll, you must accept the result. Whenever you land on the Woods, you may gain 3 gold. Whenever you roll a 6 for your move, you may teleport to any other space in the same region instead of moving normally. |
| Necromancer 死灵法师 | Graveyard | Evil | 2 | 4 | 4 | 2 | 2 | You begin the game with two spells. When you attack another character, you can choose to use psychic combat. You cannot use this ability if attacked by another character. Enemy spirits will not attack you, although you may choose to attack them. If you do not attack a spirit, you may enthral it if your craft is higher than the spirit’s craft. The spirit joins you as a follower and adds its craft to yours in psychic combat, after which it departs to the discard pile. You may use any number of enthralled spirits during a psychic combat. |
| Ogre Chieftain 食人魔酋长 | Crags | Neutral | 5 | 2 | 6 | 1 | 0 | Enemy monsters will not attack you, although you may choose to attack them. Whenever you defeat a monster in battle, you may keep it as a follower instead of a trophy. The monster adds its strength to yours in battle, after which it departs to the discard pile. You may use any number of dominated monsters during a battle. |
| Warlock 术士 | Warlock's Cave | Neutral | 2 | 5 | 4 | 1 | 2 | You begin the game with two spells. At the start of your turn, you may gain your full complement of spells, according to your current craft. Whenever you complete a quest, you may take one card of your choice from the Purchase deck for free instead of gaining a Talisman as your reward. |

- 起始金币都是 1（5 版卡页写 Gold: 1）。数值取自 [5e] 卡页，与 FFG 预览描述一致（Ogre Chieftain 高力量高生命，Warlock 技巧 5）。⚠ R4 实体卡数值没有逐张对照扫描图核实。
- Leprechaun 的 “在森林中可以不掷骰” 与基础版 Pixie 相同；Necromancer 的奴役与 Ogre Chieftain 的支配都会生成 “一次性随从”，用完就进弃牌堆，不能当战利品兑换。

## D.5 冒险卡（84 张，68 种；全部 [5e] 措辞）
遭遇编号规律同基础版。例外：**Eastern Dragon 是 enc 1**（它要求按你较弱的属性作战：力量低于技巧时进行战斗，否则进行灵能战斗）。

### D.5.1 事件 Event（7 张）
| 英文名 | 中文名 | enc | 张数 | 原文 [5e] |
|---|---|---|---|---|
| Divine Protection | 神佑 | 1 | 1 | For the next 2 rounds (including this turn), characters do not lose life if creatures defeat them in battle or psychic combat. |
| Fate Bound | 命运既定 | 1 | 1 | The Norns have determined the destiny of each character. All characters, no matter what region they are in, must discard all of their fate. Then discard this card. |
| Howl of the Wendigo | 温迪戈之嚎 | 1 | 1 | All characters, no matter what region they are in, must attack a character they land on. If a character defeats another character, they must choose to take a life as their reward. Once this happens, the howl then echoes to the discard pile. |
| Planeswalker | 旅界者 | 1 | 1 | A planeswalker offers to teleport you to any space in the Outer Region or Middle Region. Whether or not you accept, roll 1 die to see where the Planeswalker teleports to: 1) Discard pile. 2) Portal of Power. 3) Chasm. 4) Forest. 5) Crags. 6) Village. |
| Ragnarok | 诸神黄昏 | 1 | 1 | The final destiny of the gods has arrived! Discard all faceup enemies, places, and strangers in all regions. |
| Snowdrifts | 雪堆 | 1 | 1 | All characters in this region must roll 1 die. If the result is higher than your craft, lose 1 life and skip your next turn. The Snowdrifts then melt away to the discard pile. |
| Ymir's Glow | 尤弥尔之光 | 1 | 1 | Starting with yourself, each character may gain their full complement of spells, according to their current craft. Ymir’s glow then darkens to the discard pile. |

### D.5.2 敌人 Enemy（28 张，24 种）
| 英文名 | 中文名 | enc | 子类型 | 张数 | 力量/技巧 | 原文 [5e] |
|---|---|---|---|---|---|---|
| Ice Bear | 冰熊 | 2 | Animal | 1 | S 2 | A voracious ice bear is running amok in this area. It will remain here until it is defeated. |
| Icecap Elk | 冰原麋鹿 | 2 | Animal | 1 | S 1 | A majestic icecap elk is grazing in this area. It will remain here until it is defeated. |
| Pack of Wolves | 狼群 | 2 | Animal | 1 | S 2 | Roll 1 extra die for the wolves’ attack roll and use the highest result. They will remain here until they are defeated. （Reaper 同名卡重印，id 加 _f） |
| Winter Wolf | 冬狼 | 2 | Animal | 1 | S 1 | A lone winter wolf is hunting in this area. It will remain here until it is defeated. |
| Eastern Dragon | 东方龙 | 1 | Dragon | 1 | S 6 / C 6 | If your strength is lower than your craft, you must fight in battle. Otherwise you must fight in psychic combat. If you are defeated, in addition to losing 1 life, you must ditch 1 magic object at random. It will remain here until it is defeated. （enc 1；强制用较弱的属性作战） |
| Frost Drake | 霜龙 | 2 | Dragon | 1 | S 7 | A formidable frost drake is raiding this area. It will remain here until it is defeated. |
| Basilisk | 蛇怪 | 2 | Monster | 1 | S 2 | The basilisk rolls 2 dice for its attack roll and uses the highest result. If it rolls doubles, you are killed. It will remain here until it is defeated. |
| Frost Giant | 霜巨人 | 2 | Monster | 1 | S 6 | A titanic frost giant is lumbering around this area. It will remain here until it is defeated. |
| Glory Seeker | 逐荣者 | 2 | Monster | 2 | S 3 | If you are defeated, in addition to losing 1 life, you must discard all of your quests. If you defeat the glory seeker, you may accept 1 warlock quest. He will remain here until he is defeated. |
| Griffon | 狮鹫 | 2 | Monster | 1 | S 5 | A griffon is terrorising this space and will attack anyone who enters. It will remain here until it is defeated. |
| Sky Screecher | 天嚎怪 | 2 | Monster | 1 | S 2 | If your attack roll is lower than your craft value, you are automatically defeated. It will remain here until it is defeated. |
| Snow Goblin | 雪地哥布林 | 2 | Monster | 2 | S 1 | A ravening snow goblin is laying waste to this area. It will remain here until it is defeated. |
| Yeti | 雪人 | 2 | Monster | 1 | S 4 | Before you engage the yeti in battle you must roll 1 die. If the result is less than your craft, you dodge the boulder it throws at you. If the result is equal or higher, lose 1 life. It will remain here until it is defeated. |
| Cryomancer | 冰霜术士 | 3 | Cultist | 1 | C 3 | If you are defeated, in addition to losing 1 life, you must skip your next turn. He will remain here until he is defeated. |
| Apparition | 鬼影 | 3 | Spirit | 2 | C 1 | A spectral apparition is haunting this area. It will remain here until it is defeated. |
| Barrow Wight | 古冢尸妖 | 3 | Spirit | 1 | C 1 | A barrow wight will attack anyone who trespasses in this area. It will remain here until it is defeated. |
| Chill Wraith | 寒冰亡灵 | 3 | Spirit | 2 | C 2 | If you are defeated, in addition to losing 1 life, you must skip your next turn. It will remain here until it is defeated. |
| Chillbane | 冰噬魔 | 3 | Spirit | 1 | C 6 | A horrifying chillbane is attacking everything in this area. It will remain here until it is defeated. |
| Ice Elemental | 冰元素 | 3 | Spirit | 1 | C 7 | A giant ice elemental is drifting through this area. It will remain here until it is defeated. ⚠ 5 版子类型是 Elemental；R4 子类型未核实，本项目按 Spirit 处理（CardSub 没有 elemental） |
| Lich | 巫妖 | 3 | Spirit | 1 | C 4 | If you are defeated, in addition to losing 1 life, place 1 life counter on this card. If the lich is defeated and has any life counters, it is not killed and it loses 1 life counter instead. It will remain here until it is defeated. |
| Medusa | 美杜莎 | 3 | Spirit | 1 | C 5 | If you are defeated, you do not lose a life. Instead, you must skip your next 2 turns. She will remain here until she is defeated. |
| Rimespawn | 霜孽 | 3 | Spirit | 1 | C 1 | A terrible rimespawn is lurking in this area. It will remain here until it is defeated. |
| Shiver Nymph | 寒颤仙子 | 3 | Spirit | 1 | C 2 | A mischievous shiver nymph is frolicking in this area. When revealed, if your craft is higher than 2, the shiver nymph will flee 1 space clockwise instead of fighting you. Otherwise it will remain here until it is defeated. |
| Trickster | 诡术师 | 3 | Spirit | 1 | C 2 | If you are defeated, in addition to losing 1 life, you must ditch 1 object at random. If you defeat the trickster, you may take 1 object of your choice from any character in the same region. He will remain here until he is defeated. |

### D.5.3 陌生人 Stranger（8 张，7 种）
| 英文名 | 中文名 | enc | 张数 | 原文 [5e] |
|---|---|---|---|---|
| Centaur | 半人马 | 4 | 1 | Roll 1 die to determine how the centaur reacts to you: 1-2) Attacks you; lose 1 life. 3-4) Ignores you. 5-6) Joins you as a follower; you may discard any enemy you are about to encounter. The centaur will then canter off to the discard pile. |
| Dwarf Smith | 矮人铁匠 | 4 | 1 | The dwarf smith will grant the first character who visits him one weapon or armour of their choice from the Purchase deck for free. He will then depart to the discard pile. |
| Goblin Sapper | 哥布林工兵 | 4 | 1 | You may pay 1 gold to move the sapper to any space with an Adventure card. You must then choose 1 Adventure card on that space and discard it. |
| Lore Master | 学识大师 | 4 | 1 | Gain your full complement of spells, according to your current craft. If you gain 3 spells during a visit, the lore master departs to the discard pile to find a new apprentice. |
| Pedlar | 货郎 | 4 | 2 | A pedlar has set up his stall here. You may buy available items at these prices: Sword 1G; Water Bottle 1G; Axe 2G; Raft 1G; Helmet 1G; Mule 2G; Shield 2G; Spell 2G. Then roll 1 die and move him that many spaces clockwise around the board. |
| Pegasus | 飞马 | 4 | 1 | Pegasus, the winged horse, offers you a ride to any other space in the same region. Whether or not you accept the ride, pegasus then flies off to the discard pile. |
| Talismonger | 护符商 | 4 | 1 | The talismonger will remain here for the rest of the game. Roll 1 die: 1) Become a Toad for 1 turn. 2) Lose strength.* 3) Lose craft.* 4) Gain 1 strength. 5) Gain 1 craft. 6) Gain a Talisman. * All but strength and craft values and points gained from followers and objects. |

### D.5.4 物品 Object（19 张，11 种）
| 英文名 | 中文名 | enc | 张数 | 原文 [5e] |
|---|---|---|---|---|
| Astrolabe | 星盘 | 5 | 1 | Whenever an event is drawn, you may choose to be unaffected by it, although all other characters are affected as normal. |
| Bag of Gold | 一袋金币 | 5 | 5 | Immediately gain 1 gold. Then, discard this card. （基础版重印，id 加 _f） |
| False Grail | 伪圣杯 | 5 | 1 | You must take the grail and discard all of your quests. You may not accept any quests until you rid yourself of the grail by visiting the Castle. You may then discard it. |
| Helm of Warding | 护法头盔 | 5 | 1 | If you are defeated in psychic combat and just lost a life, roll 1 die. If you roll a 6, the helm protected you and you did not lose that life, though you still lost the psychic combat. |
| Lucky Charm | 幸运符 | 5 | 2 | You may discard the charm when you are about to make a die roll. You choose which result on the die to use instead of rolling it. |
| Mirror Shield | 镜盾 | 5 | 1 | If you are defeated in psychic combat and just lost a life, roll 1 die. If you roll a 5 or 6, the shield protected you and you did not lose that life, though you still lost the psychic combat. |
| Poisoned Dagger | 淬毒匕首 | 5 | 1 | Add 1 to your strength during battle. If you roll a 1 for your attack roll during battle, you may roll an additional die and add the result to your attack score. |
| Royal Decree | 王室敕令 | 5 | 1 | The decree may be used on any stranger or place you are about to encounter. The stranger or place is banished to the discard pile, along with this card. |
| Treasure Chest | 宝箱 | 5 | 2 | You may discard the chest during your turn to draw the top 5 Adventure cards and take 1 object of your choice. Discard the remaining cards. If you do not draw any objects, gain 3 gold instead. If you have the treasure map, you may draw 10 Adventure cards instead of 5. |
| Treasure Map | 藏宝图 | 5 | 2 | You may discard the treasure map during your turn to roll 1 die and gain that much gold. |
| Two Bags of Gold | 两袋金币 | 5 | 2 | Immediately gain 2 gold. Then, discard this card. （基础版重印，id 加 _f） |

### D.5.5 魔法物品 Magic Object（9 张）
| 英文名 | 中文名 | enc | 张数 | 原文 [5e] |
|---|---|---|---|---|
| Ancient Artefact | 远古神器 | 5 | 1 | Roll 1 die when you are about to engage in battle or psychic combat: 1) It explodes (discard) and you lose 1 life. 2) It explodes (discard). 3-4) It fails to work. 5) Add 1 to your attack roll. 6) Add 3 to your attack roll. |
| Bag of Carrying | 储物袋 | 5 | 1 | The bag can carry an extra 4 objects for you. If you lose an attack, the victor may not take either the bag or any object stored inside. Similarly, neither may be taken by any character’s special ability or spell. If you lose the bag, you also lose any object stored inside. |
| Book of Wizardry | 巫术之书 | 5 | 1 | You may discard the book during your turn to gain your full complement of spells, according to your current craft. |
| Celestial Bauble | 天界宝珠 | 5 | 1 | No evil character may have the celestial bauble. When you engage an enemy in psychic combat, you may discard the bauble after you make your attack roll to automatically win the psychic combat, regardless of your attack score. |
| Chalice of Shadow | 暗影圣杯 | 5 | 1 | No good character may have the chalice of shadow. Add 1 to your strength. You do not lose a life in the Desert. |
| Frostbite | 霜噬 | 5 | 1 | Add 1 to your strength during battle. If you defeat a character in battle and choose to take a life, the character must also skip their next turn. |
| Horn of Summoning | 召唤号角 | 5 | 1 | You may blow the horn whenever you land on a space with instructions to draw 1 or more Adventure cards. Before you encounter the space, you may move 1 faceup enemy in the same region to your space. You may only do this once per turn. |
| Ice Fang | 冰牙 | 5 | 1 | Add 1 to your craft during psychic combat. If you defeat a character in psychic combat and choose to take a life, the character must also skip their next turn. |
| Winged Boots | 飞翼靴 | 5 | 1 | Whenever you roll a 6 for your move, you may cross the Storm River as if you were using a raft. |

### D.5.6 追随者 Follower（5 张，4 种）
| 英文名 | 中文名 | enc | 张数 | 原文 [5e] |
|---|---|---|---|---|
| Champion | 女勇士 | 5 | 1 | The champion may fight in your place with a strength of 3. If the champion wins, the creature is killed or the opposing character must lose 1 life. If the champion loses, she is killed and your turn immediately ends. Enemies killed may be taken as trophies. |
| Herbalist | 草药师 | 5 | 1 | Whenever you land on the Forest or Woods, you may heal 1 life. |
| Hieromartyr | 殉道圣徒 | 5 | 1 | If you are defeated in battle or psychic combat, you may discard the hieromartyr instead of losing life. （5 版页面卡名误写，R4 卡名经 FFG 论坛评测确认） |
| Porter | 脚夫 | 5 | 2 | If you want the porter as your follower, pay 1 gold. If not, he waits here for a character willing to pay him. While he is your follower, he can carry an extra four objects for you. If you lose the porter, leave any surplus objects of your choice in the space you are in. （5 版页面的 Card Name 字段误写为 Hieromartyr） |

### D.5.7 地点 Place（8 张，6 种）
| 英文名 | 中文名 | enc | 张数 | 原文 [5e] |
|---|---|---|---|---|
| Altar | 祭坛 | 6 | 1 | The altar will remain here for the rest of the game. Roll 1 die to pray with the following results: 1) Skip your next turn. 2) Ignored. 3) Gain 1 fate. 4) Gain 1 life. 5) Gain 1 spell. 6) Immediately take another turn. |
| Arcane Archive | 奥秘书库 | 6 | 2 | The archive will remain here for the rest of the game. You may either discard any number of spells you have and gain 1 gold for each, or buy 1 spell for 1 gold, if your craft allows. You may only buy 1 spell per visit. |
| Ice Queen's Palace | 冰雪女王的宫殿 | 6 | 1 | The palace will remain here for the rest of the game. Roll 1 die: 1) Become a slimy little Toad for 1 turn. 2-3) Ignored. 4) Gain 1 life. 5) Gain 1 spell. 6) Teleport to any other space in this region. |
| Lake of Visions | 幻视之湖 | 6 | 2 | Randomly draw 4 warlock quests and place them on this card. Once per visit, you may accept 1 quest of your choice from this card. When all 4 quests have been taken, the lake drains to the discard pile. The quests do not count towards the number of cards on this space. |
| Mystic Portal | 秘法传送门 | 6 | 1 | The mystic portal will remain here for the rest of the game. You may pass through it if you wish. Roll 1 die and add your craft to determine where you are teleported to: 2) Stay here. 3) Crags.  4) City. 5) Village. 6) Castle. 7) Temple. 8+) Any space listed on this card. |
| Transmutor | 嬗变炉 | 6 | 1 | Roll 1 die: 1-2) Become a slimy little Toad for 1 turn. 3-4) The transmutor explodes to the discard pile. 5-6) You may change any or all strength points you have (except those derived from objects or followers) into craft points, or vice versa. |

## D.6 法术卡（20 张，14 种；全部 [5e] 措辞）
| 英文名 | 中文名 | 张数 | 原文 |
|---|---|---|---|
| Black Ice | 黑冰 | 1 | Cast on any space (except the Inner Region) after a character rolled a die for movement but before they move. Until the start of your next turn, any character landing on this space must move to the next space, continuing in the same direction (clockwise or counterclockwise). |
| Bolster | 鼓舞 | 2 | Cast on yourself when you are about to engage in battle or psychic combat. Roll 1 die and add the result to your attack score. |
| Brainwave | 灵光乍现 | 2 | Cast on yourself at any time. Your craft value is doubled until the end of the turn. ⚠ “craft value” 指技巧值还是当前技巧总值未核实，实现暂按当前技巧总值翻倍 |
| Energise | 振奋 | 2 | Cast on yourself at any time. Your strength value is doubled until the end of the turn. ⚠ 同 Brainwave，按当前力量总值翻倍 |
| Freeze | 冰冻 | 1 | Cast on a creature or character you are about to engage in battle or psychic combat. The creature or character cannot roll a die for their attack roll. |
| Hydra Spell | 九头蛇咒 | 1 | Cast as required. Any spell that has just been cast on a character will also affect any other characters of your choice (including your own character). Treat the spell as if it was cast individually on each character, ignoring region and timing restrictions. |
| Marked for Glory | 荣耀印记 | 1 | Cast on yourself when you are about to make a die roll. After rolling, you may add up to 6 to the result of the die roll. |
| Metamorph | 变形术 | 1 | Cast on an enemy who is about to engage in battle or psychic combat. Discard the enemy and replace it with another faceup enemy from any region (both enemies must have the same encounter number). |
| Obliterate | 湮灭 | 1 | Cast at the start of your turn, or when you have just completed your move. Remove all faceup Adventure cards from this region and place them on the discard pile. |
| Path of Destiny | 命途 | 2 | Cast on any character that does not have a quest at the start of their turn. That character must draw and accept a Warlock Quest card. |
| Syphon Strength | 汲力术 | 1 | Cast on any character with at least 1 strength counter at the start of their turn. The character must lose 1 strength, and your character gains 1 strength. |
| Time Steal | 窃时 | 2 | Cast on any character at the start of their turn. That character must immediately end their turn. Then, you immediately take an additional turn. |
| Toadify! | 蟾蜍术 | 2 | Cast on a creature or character you are about to engage in battle. Roll 1 die: 1) The spell backfires and you are turned into a Toad for 1 turn. 2-3) No effect. 4-6) If cast on a creature, its strength is reduced to 1 until the end of the turn. If cast on a character, they are turned into a Toad for 1 turn. |
| Vortex | 漩涡 | 1 | Cast on any character in your region at the start of their turn. Instead of moving normally, the character must roll 1 die to determine where they move: 1) Crags. 2) Tavern. 3) City. 4) Castle. 5) Temple. 6) Portal of Power. |

- ⚠ Divine Protection 的 5 版文字没写 2 轮后弃掉，按同类卡（Prophesy）惯例应在 2 轮后置入弃牌堆。
- ⚠ Pedlar 的价目表中 Helmet 1G 是 5 版文字，与 R4 是否一致没有核实。
- 新增关键字和机制：**Toad**（蟾蜍 N 回合，同基础版 Enchantress）；**“full complement of spells”**（按当前技巧补满法术，Ymir's Glow、Lore Master、Book of Wizardry、Warlock）；**生命标记放在敌人身上**（Lich）；**一次性随从**（Centaur、Necromancer/Ogre Chieftain 收服的敌人）；“ditch” 指丢在当前格（Eastern Dragon、Trickster）。

## D.7 实现要点（需要专门引擎逻辑的卡）
- **结局**：三张结局都要在 `REG.ending` 中注册（`crownTurn` / `crownArrive` / `check`），并支持明置/暗置；暗置时排除 `FROSTMARCH_REVEALED_ONLY`。Crown and Sceptre 要让 “每名角色回合开始时自动谕令术” 和 “全场禁止回血” 生效；Warlock Quests 要支持开局 4 张任务、完成任务面朝下累计、死亡保留。
- **任务牌堆**：抽顶牌而不是自选；回牌堆时重洗；24 张新任务的判定（Gain/Lose Str/Craft、Kill <类型>、Visit <人物>、Give Gold、Skip 2 Turns、Roll One Die、Defeat the Sentinel、7 点战利品）。
- **敌人**：Eastern Dragon（强制属性、随机丢魔法物品）、Basilisk（掷 2 骰取高，对子即死）、Lich（生命标记）、Medusa（不扣生命改为失去 2 回合）、Chill Wraith / Cryomancer（额外失去回合）、Yeti（战前躲石）、Sky Screecher（攻击骰低于技巧值自动落败）、Shiver Nymph（技巧 >2 时逃走）、Trickster（丢物品 / 夺物品）、Glory Seeker（弃任务 / 接任务）、Pack of Wolves（已有 Reaper 逻辑）。
- **事件**：Divine Protection、Fate Bound、Howl of the Wendigo、Planeswalker（游走的事件）、Ragnarok、Snowdrifts、Ymir's Glow。
- **陌生人 / 地点**：Centaur、Dwarf Smith、Goblin Sapper、Lore Master、Pedlar（移动商店）、Pegasus、Talismonger、Altar、Arcane Archive、Ice Queen's Palace、Lake of Visions（牌上存任务）、Mystic Portal、Transmutor。
- **物品**：Astrolabe、False Grail（强制拿取）、Helm of Warding / Mirror Shield（灵能战斗的盔甲判定）、Lucky Charm、Poisoned Dagger、Royal Decree、Treasure Chest + Treasure Map 联动、Treasure Map、Ancient Artefact、Bag of Carrying（不可被夺）、Book of Wizardry、Celestial Bauble、Chalice of Shadow（沙漠免伤）、Frostbite / Ice Fang（夺命附带失去回合）、Horn of Summoning、Winged Boots、Champion（代战）、Herbalist、Hieromartyr、Porter（付 1 金才跟随）。
- **法术**：Black Ice、Bolster、Brainwave、Energise、Freeze、Hydra Spell、Marked for Glory、Metamorph、Obliterate、Path of Destiny、Syphon Strength、Time Steal（额外回合）、Toadify!、Vortex。
- **角色**：Leprechaun（森林免骰、树林 3 金、掷 6 传送）、Necromancer（灵体不主动攻击、奴役灵体）、Ogre Chieftain（怪物不主动攻击、支配怪物）、Warlock（每回合补满法术、任务奖励换购买牌）。
- 纯静态加成已写进 `mods`：Poisoned Dagger / Frostbite（battle +1）、Ice Fang（psychic +1）、Chalice of Shadow（str +1，善良禁用）、Celestial Bauble（邪恶禁用）、Bag of Carrying / Porter（capacity +4）。
- `DeckId` 还没有 `'ending'`，结局卡在数据里用 `'ending' as DeckId` 强转。正式接入时建议把 `'ending'` 加进 `DeckId`（`types.ts` 本次未改）。客户端卡牌页 `Cards.tsx` 只过滤掉 `_r` 后缀，`_f` 重印牌会重复显示，需要顺手改成同时过滤 `_f`。

---

# Part E — The City（2013，大盒角落版图）

> 调研日期：2026-11-30。实现文件：`src/data/city-board.ts`（版图，c1–c30）、`src/data/city.ts`（pack `'city'`）、`test/city.test.ts`、美术提示词 `scripts/artgen/prompts-city.json`。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则书 [72-talisman-the-city-rulebook.pdf](https://cdn.1j1ju.com/medias/f0/bc/72-talisman-the-city-rulebook.pdf)（12 页，pypdf 提取全文） | 组件数量、进出城市、单向街道、商店、通缉令/赏金、监狱、商店牌堆、饰品、替代结局；第 12 页速查表给出军械库/马厩/魔法商行价格 |
| [5e] | [Talisman Island Wiki “The City Classic”](https://www.talismanisland.com/wiki/talisman-the-city-classic/) 的 139 个卡牌页，加 [Apparition](https://www.talismanisland.com/wiki/apparition/)（索引页漏链，[Card Type: City](https://www.talismanisland.com/wiki/card-type-city/) 列有）；[Board Region: The City](https://www.talismanisland.com/wiki/board-region-the-city/) 下的 30 个格子页 | 全部卡面文字、数值、张数；格子原文。措辞是 5 版的：defeat 代替 kill，skip 代替 miss；表中已删去 “Upon defeat, collect this card as a trophy.” |
| [IMG] | 同页的版图图片 `the-city.png`（544×490，放大后判读） | 格子位置、街道箭头方向、商店与街道的相邻关系 |
| [ed] | [edwebb: The City](http://talisman.edwebb.net/expansions/expansion-419.html) | 卡名、类型、张数核对（不含通缉令） |

**张数核对**：5 版每页 “n in City Classic” 加总：City 82、Armoury 12、Pet 12、Magic Emporium 16、Potion 16、Stables 8、Wanted Poster 18、结局 3、角色 6，与 [RB] 组件表完全一致。City 牌堆按类型：事件 16、敌人 18、陌生人 16、追随者 10、物品 5、魔法物品 1、地点 16，共 75 种。[ed] 的 City 牌堆只有 81 张（事件 15，Travelling Bazaar 记为 1 张），与官方 82 差 1；5 版是 2 张，正好凑满 82，所以采用 5 版（⚠ 见 E.13）。
**Neutral Alignment 卡（4 张）**5 版没有收录（数字版直接显示阵营），没有卡面文字；R4 实物是纯阵营标记卡，用法见 [RB] 第 3 页。

**重印牌**（id 加 `_c`，文字与原卡相同）：Giant Rat（Dungeon）、Apparition（Frostmarch）、Rune Gate（Dungeon）、Psychic Crystal / Riding Horse / Warhorse / Horse and Cart（Reaper）、Mule（基础版）、Elixir of Destiny / Might / Wisdom（Reaper）、Elixir of Rage / Wrath（Dungeon）、Potion of Strength（基础版）、Mirror Shield（Frostmarch 也有同名魔法物品，文字相同）。陌生人 Assassin、Philosopher 与已有角色同名，也加 `_c`。

## E.1 组件 [RB]
1 块 City 版图；168 张小牌：82 City、12 Armoury、12 Pet、16 Magic Emporium、16 Potion、8 Stables、18 Wanted Poster、4 Neutral Alignment；3 张替代结局；6 张角色卡和人偶。

**开局**：City 版图放在主版图城市格旁边。Potion、Pet 牌堆洗混；Potion、Magic Emporium、Armoury、Pet、Stables 牌堆面朝下放在各自商店旁（Armoury / Emporium / Stables 是“任选购买”，不需要洗）。Wanted Poster 洗混，翻 3 张正面朝上放在 City Gate。City 牌堆洗混。Neutral Alignment 卡留在盒里，需要时再拿。可选：随机抽 1 张替代结局放到 Crown of Command。新角色和结局卡可以脱离版图单独使用。

## E.2 规则要点 [RB]
- **进入**：城市区域只连主版图的 City 格（o12）。从 City 格**直接移到 City Gate** 要花 1 点移动（移动点数要够）。进不进城是自愿的，可以照常绕外域走；正好停在 City 格的照常遭遇 City 格。规则书示例：Bounty Hunter 从 Woods 掷 5 → City（2）→ City Gate（3）→ 停在 Royal Lane（5）。
- **移动**：照常掷 1 骰。每格街道都印有箭头，**只能顺箭头走**，除非能力或效果强制逆行。商店从相邻那一格街道进入，花 1 点移动，**剩余移动作废**。在商店开始回合时，先花 1 点回到相邻街道；不能直接走到隔壁商店；本回合不能再进同一家商店，但可以进别的商店。
- **离开**：只有三种方式——某些城市牌、Wharf 格、经 City Gate 出城。出城不必正好停在 City Gate：移动点数够时越过 City Gate 进入 City 格，然后**自选顺时针或逆时针**继续在外域移动。在 City Gate 开始回合的角色可以移到 City 格，也可以顺箭头继续在城里走。示例：Tavern Maid 在 Speakers' Corner 掷 4 → City Gate（1）→ City（2）→ 外域再走 2 格，顺时针到 Hills 或逆时针到 Woods。
- **商店遭遇**：进入商店必须遭遇该商店（按格子文字购买或行动）或遭遇该格的角色，**不能进店什么都不做**。
- **城市牌**：街道格要抽牌时抽 City 牌而不是冒险牌，即使牌或能力写的是“冒险牌”。在城市区域，所有涉及冒险牌的能力和效果都改为作用于 City 牌（例：Prophetess 在城里弃一张换一张时用 City 牌）。
- **通缉令**：在 City Gate 可以以每张 1 金币买下格上任意张通缉令，或领取格上通缉令的赏金。买下的通缉令可以在自己回合的任意时机领赏。
  - 目标是**敌人类型**的：回合结束时弃掉任意张该类型的战利品，获得等同于这些敌人力量或技巧之和的金币，然后弃掉通缉令。
  - 目标是**某阵营角色**的：在战斗或灵能战斗中击败该阵营的另一名角色时领取，掷 1 骰得等量金币，然后弃掉通缉令。
  - 有 2 张同目标的通缉令时只能领一次（例：两张 Animal、弃 1 张力量 3 的战利品，只得 3 金，弃 1 张通缉令）。
  - City Gate 上的通缉令被买走或领赏后，在**回合结束时**补到 3 张（示例：Tinkerer 用 Giant Rat 3 + Giant Fly 2 领 5 金）。
- **监狱**：不是商店也不是街道，只能被效果“投入监狱”进入，投入时回合立即结束。在监狱开始回合时不掷移动骰，改为按 Jail 格的表掷骰；失败下回合再掷。**不能用效果或能力离开监狱**，只能按格子文字越狱。监狱里的角色互不遭遇，但仍可被法术指定，照常受事件影响。
- **顺/逆时针**：街道上的角色或牌被要求顺时针移动时，沿箭头去下一格街道；逆时针则逆着箭头去上一格街道。
- **饰品（Trinket）**：带 Trinket 关键字的物品不计入携带上限（可以带 4 件普通物品加任意件饰品），可以照常被抛弃、弃掉、偷走、卖掉。
- **商店牌堆**：Armoury、Magic Emporium、Pet、Potion、Stables、Wanted Poster 和**基础版 Purchase 牌堆**统称商店牌堆。它们的牌在其他方面等同冒险牌，但**弃置时放回对应牌堆底部**，可以再次购买；某种物品卖完时就不能买。效果“免费获得 / 拿取”Potion、Pet、Wanted Poster 牌时拿**牌堆顶**；Armoury、Magic Emporium、Stables、Purchase 牌则**任选**。
- **Neutral Alignment 卡**：角色阵营改变后（与角色卡上印刷的不同）用作标记。
- **替代结局** [RB p9–10]：可选，与其他扩展的结局卡通用。分 Revealed（明置）和 Hidden（暗置）两种用法，带另一种图标的牌要先移除。用结局卡时，Crown 上的角色必须遭遇结局卡，不能施放 Command Spell，也不能遭遇其他角色，除非卡上另有说明。内区规则照旧：内区生物和结局卡不受法术影响、不能回避；在 Crown 的角色不能移动；有人到达 Crown 后，被杀死的角色直接出局。带 ★ 的条目影响所有角色，无论身在哪个区域。

## E.3 City 版图格子（[5e] 格子页原文，顺序按 [IMG]）
18 格街道组成单向环路，11 家商店在版图外缘，Jail 在左上角。版图呈 L 形：上臂是两排街道（靠商店的一排向右走，外侧一排向左走），左臂也是两排（靠商店的内排向上走，外侧一排向下走）。

**街道（路径顺序 c1 → c18 → c1）**
| id | Space | 文字 [5e] |
|---|---|---|
| c1 | **City Gate**（与主版图 City 格 o12 相连） | WANTED LIST — You may either buy any wanted posters on this space for 1 gold each, or claim any bounties from wanted posters on this space. CITY GATE — At the end of your turn, draw new wanted posters until there are a total of 3 on this space. |
| c2 | Square of Kings | DRAW 1 CARD — Do not draw a card if there are already 3 cards in this space. |
| c3 | Royal Lane | 同上 |
| c4 | South Side Alley | 同上 |
| c5 | Sanctuary Square | 同上（相邻商店：High Temple） |
| c6 | Noble Street | 同上（Academy） |
| c7 | Flask Street | 同上（Apothecary） |
| c8 | Elemental Avenue | 同上（Sorcerer） |
| c9 | **Town Square**（拐角格） | MOVE 1 CARD — Move 1 card of your choice in this region to this space. If there are no other cards in this region, draw 1 card instead. Discard all cards remaining on this space at the end of your turn.（相邻商店：Magic Emporium、Soothsayer） |
| c10 | Guild Street | DRAW 1 CARD（Armoury） |
| c11 | Rat's Road | DRAW 1 CARD（Menagerie） |
| c12 | Droppings Lane | DRAW 1 CARD（Stables） |
| c13 | Beggar's Row | DRAW 1 CARD（Wharf） |
| c14 | Thieves' Alley | DRAW 1 CARD（Rogues' Guild） |
| c15 | North Side Alley | DRAW 1 CARD |
| c16 | Cobble Lane | DRAW 1 CARD |
| c17 | Gold Street | DRAW 1 CARD |
| c18 | Speakers' Corner | DRAW 1 CARD（下一格就是 City Gate） |

**商店（c19–c29）与监狱（c30）**
| id | Space | 进出街道 | 文字 [5e] |
|---|---|---|---|
| c19 | Soothsayer | c9 Town Square | READ FORTUNE — Replenish fate up to your fate value, at the cost of 1 gold each. |
| c20 | Armoury | c10 Gold Street | BUY ANY, IF AVAILABLE — Stiletto (1G) Bow (2G) Greatsword (3G) Battle Axe (4G) Flail (5G) Full Plate (6G) |
| c21 | Menagerie | c11 Rat's Road | BUY A PET — Pay 2 gold plus 1 additional gold for each pet you already own, then draw 1 Pet card. You may only buy 1 pet per visit. |
| c22 | Stables | c12 Droppings Lane | BUY ANY, IF AVAILABLE — Riding Horse (2G) Mule (3G) Warhorse (4G) Horse and Cart (5G) |
| c23 | Wharf | c13 Beggar's Row | PAY 1 GOLD — On your next turn, instead of moving normally, move to any space in the Outer or Middle Region. |
| c24 | Rogues' Guild | c14 Thieves' Alley | VISIT THE ROGUE CHAPLAIN OR GUILDMASTER — Rogue Chaplain: If you are good or evil, you become neutral. If you are neutral, you become good or evil. Guildmaster: You may only visit the guildmaster if you are neutral. Roll 1 die: 1-4) Ignored. 5) Gain 1 gold. 6) Gain 2 gold. |
| c25 | Magic Emporium | c9 Town Square | BUY ANY, IF AVAILABLE — Scroll (1G) Psychic Crystal (2G) Mirror Shield (3G) Crystal Sceptre (4G) Magic Ring (5G) Spellbook (6G) |
| c26 | Sorcerer | c8 Elemental Avenue | BUY OR SELL SPELLS — Either discard any number of spells you have and gain 1 gold for each, or buy spells for 2 gold each, if your craft allows. |
| c27 | Apothecary | c7 Flask Street | BUY POTIONS — Pay 1, 2, or 3 gold, then draw 1 Potion card for each gold you paid. |
| c28 | Academy | c6 Noble Street | RECEIVE TRAINING — You may discard 7 points of trophies to gain your choice of 1 strength or 1 craft. |
| c29 | High Temple | c5 Sanctuary Square | ROLL DICE TO PRAY — Pay 1, 2, or 3 gold, then roll 1 die for each gold you paid: 1-3) Lose all of your gold. 4-6) Move to the Temple. 7-9) Roll 1 die to accept a quest at the Warlock's Cave. 10-12) Gain 1 strength or 1 craft. 13-15) Gain 1 strength and 1 craft. 16-18) Gain a Talisman. |
| c30 | Jail | 无（只能被投入） | ESCAPE: ROLL 1 DIE — Before you roll the die, you may pay any amount of gold to bribe the guard. Add 1 to your score for each gold you paid. 1-2) Caught trying to escape; lose 1 life. 3-4) You fail to escape. 5+) Escape; leave the Jail. |

**核对**：顺序与 [RB] 三个示例一致——Royal Lane 是 City Gate 之后第 2 格（Bounty Hunter 示例）；Speakers' Corner 紧挨 City Gate 之前（Tavern Maid 示例）；从 Noble Street 掷 2 可以进 Academy（相邻 Noble）、Apothecary（相邻下一格 Flask Street）或走到 Elemental Avenue，不能逆行到 Sanctuary Square（Tinkerer 示例）。

## E.4 City 牌堆（82 张，75 种）
敌人 Stat 列：S = 力量、C = 技巧。5 版标了 Trinket 的写作 *(Trinket)*。
### E.4.1 事件 Event（16 张，15 种）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Charity | Event | 1 | The character with the most gold must give 1 gold to the character with the least gold. If there is a tie, the current player chooses. Then, discard this card. |
| City Patrol | Event | 1 | The city patrol is trying to maintain law and order in this area. Discard all faceup cards in this region (including this card). |
| Corrupt Sheriff | Event | 1 | You may bribe the sheriff by paying up to 3 gold. You must then roll 1 die and add 1 to the result for each gold you paid: 1-2) You are thrown in Jail. 3-4) You are safe. 5-6) Choose any character and throw them in Jail. The sheriff then departs to the discard pile. |
| Crowded Streets | Event | 1 | For 2 rounds, whenever characters encounter a street space, they draw 3 cards instead of only 1. If any cards are already on the space, only draw enough to take the total to 3. The crowded streets then disperse to the discard pile. |
| Discount Day | Event | 1 | For 2 rounds, whenever characters buy a card from a shop they may pay 1 gold less (to a minimum of 1). The discount day then expires to the discard pile. |
| Drunken Revelry | Event | 1 | All characters roll 1 die. The character with the lowest result (reroll ties) is thrown in Jail. Then, discard this card. |
| Festival | Event | 1 | For 2 rounds, all characters in this region may only move 1 space per turn. The festival then marches off to the discard pile. |
| Free Samples | Event | 1 | An alchemist is handing out free samples of his latest concoctions. Gain 3 Potion cards for free, then discard this card. |
| Grumpy Wizard | Event | 1 | You must draw spells until you reveal one that can be cast on a character. The spell is immediately cast on your character ignoring any restrictions (treat the spell as if the next player cast it on your character). Then, discard this card along with the drawn spells. |
| Lost! | Event | 1 | You must skip 1 turn asking for directions, then discard this card. The next time you move, you may teleport to any other space in the City instead of moving normally. |
| Lottery | Event | 1 | All characters roll 1 die. The character with the highest result (reroll ties) gains an amount of gold equal to their final die roll. Then, discard this card. |
| Loyal Companion | Event | 1 | A stray pet has chosen to follow you as its new master. Gain 1 Pet card for free, then discard this card. |
| Taxation | Event | 1 | Roll 1 die to see who a tax of 2 gold has been levied on: 1-2) All good characters. 3-4) All neutral characters. 5-6) All evil characters. If a character cannot pay, they are thrown in Jail. The tax is then lifted to the discard pile. |
| Trading Day | Event | 1 | It’s trading day across the land. Clockwise starting with yourself, characters in this region may purchase one card from any Shop deck (if able). The trading day then ends and moves to the discard pile. |
| Travelling Bazaar | Event | 2 | Take all other cards on street spaces, shuffle them, and place the cards facedown on top of the base game Adventure deck. |

### E.4.2 敌人 Enemy（18 张，15 种）
| Card | Sub-type | Stat | # | Text [5e] |
|---|---|---|---|---|
| Air Elemental | Elemental | C4 | 1 | If you are defeated, in addition to losing 1 life, you are blown away 1 die roll clockwise around the board and then immediately end your turn. The elemental will remain here until it is defeated. |
| Apparition | Spirit | C1 | 1 | A spectral apparition is haunting this area. It will remain here until it is defeated. |
| Bravo | Monster | S6 | 1 | A bravo challenges you to a battle with a side bet on the outcome. If you are defeated, in addition to losing 1 life, you lose 1 gold. If you defeat him, gain 1 gold. He will remain here until he is defeated. |
| City Rat | Animal | S1 | 2 | A foul city rat is infesting this space. It will remain here until it is defeated. |
| City Watch | Law | S5 | 2 | You may evade the city watch instead of attacking them. If you are defeated, you do not lose a life. Instead, you are thrown into Jail. They will remain here until they are defeated. |
| Clockwork Cabinet | Construct | S4 | 1 | If you defeat the clockwork cabinet in battle, you may keep it as a follower instead of a trophy. While the cabinet is your follower, you may carry an extra 4 objects. It will remain here until it is defeated. |
| Clockwork Dragon | Construct | S7 | 1 | If you kill the clockwork dragon, you may gain a Talisman instead of taking it as a trophy. It will remain here until it is defeated. |
| Feral Pet | Animal | S3 | 1 | If you defeat the feral pet in battle, you may discard it instead of keeping it as a trophy to gain 1 Pet card for free. It will remain here until it is defeated. |
| Fire Elemental | Elemental | C3 | 1 | When revealed, discard all other cards in this space. It will remain here until it is defeated. |
| Giant Fly | Animal | S2 | 1 | The smell of the city has attracted this foul thing. It will remain here until it is defeated. |
| Giant Rat | Animal | S3 | 1 | A giant rat lurks in this area. It will remain here until it is defeated. |
| Heretic Priest | Cultist | C2 | 1 | If you are defeated, in addition to losing 1 life, you must roll 1 die to pray with the same results as the High Temple. He will remain here until he is defeated. |
| Night Guard | Law | C5 | 2 | You may evade the night guard instead of attacking them. If you are defeated, you do not lose a life. Instead, you are thrown in Jail. They will remain here until they are defeated. |
| Sneakthief | Cultist | C3 | 1 | If you kill the sneakthief you may discard this card instead of keeping it as a trophy to take 1 object from another character. He will remain here until he is defeated. |
| Water Elemental | Elemental | C6 | 1 | If you are defeated, in addition to losing 1 life, 1 of your followers, chosen at random, is washed away to a space 1 die roll clockwise around the board. The elemental will remain here until it is defeated. |

### E.4.3 陌生人 Stranger（16 张，15 种）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Assassin | Stranger | 1 | You may pay up to 3 gold, then choose a character to lose 1 life for each gold you paid. Once a character has chosen to do so, discard this card. |
| Barterer | Stranger | 1 | You may discard 1 of your objects to take 1 object of your choice from the Armoury or Magic Emporium deck. Once a character has chosen to do so, discard this card. |
| Beggar King | Stranger | 1 | You may pay up to 3 gold. You must then roll 1 die and add 1 to the result for each gold you paid: 1-2) You are cursed for your stinginess; turn into a Toad for 1 turn. 3-4) You are thanked for your generosity. 5-6) All other characters must give you 1 of their objects, then discard this card. |
| Cutpurse | Stranger | 1 | Roll 1 die. If the result is equal to or higher than your craft, lose 1 gold. If it is lower than your craft, gain an amount of gold equal to the difference, then discard this card. |
| Dung Sweeper | Stranger | 2 | A dung sweeper offers you a job. If you accept, gain 3 gold, but you must skip your next turn doing the dirty work. Once a character has chosen to do so, discard this card. |
| Grifter | Stranger | 1 | Roll 1 die (place anything you lose on this card): 1-2) Lose 1 object. 3-4) Lose 1 gold. 5-6) Take any objects and gold on the grifter, then discard this card. Objects on the grifter do not count towards the number of cards on this space. |
| Madcap | Stranger | 1 | The madcap will remain here for the rest of the game. Roll 1 die and change to that alignment: 1-2) Evil. 3-4) Neutral. 5-6) Good. If you change into the same alignment, you may take another turn after this one. |
| Philosopher | Stranger | 1 | You may pay 1 gold and skip 1 turn to gain 1 craft. Once a character has chosen to do so, discard this card. |
| Pied Piper | Stranger | 1 | Roll 2 dice and move the piper that many spaces clockwise around the board. Any enemies in a space the piper moves through must move along with the piper. |
| Racketeer | Stranger | 1 | Roll 1 die. If the result is equal to or higher than your craft, discard 1 of your objects. If it is lower than your craft, take 1 card from any Shop deck for free, then discard this card. |
| Shady Dealer | Stranger | 1 | Lose 1 gold. Then roll 1 die: 1-3) You may pay 1 gold to roll again. 4-6) Gain a Talisman; the shady dealer then vanishes to the discard pile. |
| Spendthrift | Stranger | 1 | When revealed, roll 2 dice and place that much gold on this card. Once per visit, you may take 2 gold from this card. When all the gold has been taken, discard this card. |
| Street Sage | Stranger | 1 | The street sage will remain here for the rest of the game. Draw 3 City cards, place 1 facedown in front of you, and discard the other cards. You may place your facedown City card on top of its deck at the start of any character’s turn. |
| Temporal Mage | Stranger | 1 | You may pay 3 gold to take 3 successive turns before play passes to the next player. Once a character has done so, discard this card. |
| Weapon Master | Stranger | 1 | You may pay 1 gold and skip 1 turn to gain 1 strength. Once a character has chosen to do so, discard this card. |

### E.4.4 追随者 Follower（10 张，10 种）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Demagogue | Follower | 1 | You may change your alignment at will. However, you may only have 1 alignment at any given time. If you pray, you must ditch the demagogue. |
| Gremlin | Follower | 1 | You must take the gremlin as a follower. Whenever you gain an object you must first roll 1 die: 1-2) Discard the object and lose 1 life. 3-4) The object is ditched on your current space. 5-6) You keep the object and you may discard the gremlin. |
| Haggler | Follower | 1 | You may trade with a character that you land on by exchanging any 1 object of yours for 1 object of theirs. |
| Jailer | Follower | 1 | Whenever you defeat a character whose alignment is different from your own, you may throw them in Jail instead of claiming your normal reward. If you are thrown in Jail, you may discard the jailer to cancel the effect. |
| Panhandler | Follower | 1 | If you land on a character, that character must either give you 1 gold or 1 object of their choice. The panhandler then joins that character as a follower. |
| Physician | Follower | 1 | At the start of your turn before you move, you may pay 1 gold to heal 1 life. You may do this once per turn. |
| Scribe | Follower | 1 | If you have 2 or more spells, you may keep a spell after you cast it and discard 1 of your other spells in its place. The scribe then wanders off to the discard pile. |
| Sellsword | Follower | 1 | If you pay 1 gold, the sellsword will fight in your place with a strength of 3. If the sellsword wins, the creature is killed or the opposing character loses 1 life. If the sellsword loses, he is killed and your turn immediately ends. Enemies killed may be taken as trophies. |
| Trophy Hunter | Follower | 1 | Add 1 to your attack score if your opponent matches any of your wanted posters. Whenever you claim the bounty on a wanted poster, you gain 1 additional gold. |
| Urchin | Follower | 1 | You may roll 2 dice for your movement in the City and add them together to determine how far you move. |

### E.4.5 物品 / 魔法物品（6 张）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Broken Armour | Object | 1 | If you visit the Armoury, you may pay 2 gold and discard this card to take a full plate from the Armoury deck. |
| Broken Sword | Object | 1 | If you visit the Armoury, you may pay 1 gold and discard this card to take a greatsword from the Armoury deck. |
| Crooked Scales | Object *(Trinket)* | 1 | Whenever you encounter a card or space and pay a total of 2 or more gold, you may pay 1 gold less. |
| Everfull Purse | Object *(Trinket)* | 1 | If you do not have any gold at the start of your turn, you may gain 1 gold. |
| Hourglass | Object *(Trinket)* | 1 | If you are instructed to skip 1 or more turns, you may discard the hourglass to cancel the effect. You may discard the hourglass at the end of your turn to immediately take another turn. |
| Brew Stein | Magic Object *(Trinket)* | 1 | You do not lose a life in the Desert. You may discard the stein during your turn to heal 1 life. |

### E.4.6 地点 Place（16 张，14 种）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Assassins’ Conclave | Place | 1 | You may pay 1 gold to choose 1 faceup enemy in any region and take it as a trophy. Once a character has chosen to do so, discard this card. |
| Black Market | Place | 2 | You may pay 1 gold to take 1 card from any Shop deck, then roll 1 die: 1-3) You must immediately discard the card, and you are thrown in Jail. 4-6) You are safe. Once a character has chosen to do so, discard this card. |
| Cutbacks | Place | 1 | You may discard any of your followers and gain 1 gold for each. Once a character has chosen to do so, discard this card. |
| Den of Thieves | Place | 1 | You may pay 1 gold to take 1 object of your choice from another character. Once a character has chosen to do so, discard this card. |
| Gambling Hall | Place | 1 | You may pay 1 gold to gamble. If you choose to do so, roll 1 die: 1) Lose all of your gold. 2) Lose 3 gold. 3) Lose 1 gold. 4) Gain 1 gold. 5) Gain 3 gold. 6) Gain 6 gold, then discard this card. |
| Merchants’ Quarter | Place | 1 | You may buy 1 object of your choice from the Purchase deck for 1 gold. Once a character has chosen to do so, discard this card. |
| Pantheon | Place | 1 | Once per visit to the pantheon, you may change your alignment. When all 3 alignments have been chosen, the pantheon tumbles to the discard pile. |
| Pawnshop | Place | 1 | The pawnshop will remain here for the rest of the game. You may either sell any of your objects for 1 gold each (place the objects on this card) or buy any objects on this card for 2 gold each. The objects do not count towards the number of cards on this space. |
| Rune Gate | Place | 1 | On your next turn, instead of your normal move, you may teleport to any other faceup rune gate or any Runes space. Once the rune gate has been used, it vanishes to the discard pile. |
| Shortcut | Place | 2 | You may immediately move to any shop. Once a character has chosen to do so, discard this card. |
| Six-Fates Inn | Place | 1 | The inn will remain here for the rest of the game. You may either roll 1 die with the same results as at the Tavern or buy a water bottle from the Purchase deck for 1 gold. |
| Wanted List | Place | 1 | Draw 4 wanted posters and place them on this card when revealed. Once per visit, you may gain 1 wanted poster of your choice from this card. When all 4 posters have been taken, the wanted list crumbles to the discard pile. The posters do not count towards the number of cards on this space. |
| Wishing Well | Place | 1 | You may pay 1 gold. If you choose to do so, roll 1 die and add 1 to the result for each fate you have: 1-3) Nothing happens. 4-6) Gain 1 fate. 7+) Take 1 card from any Shop deck for free; then discard this card. |
| Wizards’ Chess | Place | 1 | You may summon 1 character from any region to play a game of wizards’ chess. Place the character on this space and resolve a psychic combat except the winner gains 1 craft instead of their normal reward. Once a character has chosen to do so, discard this card. |

## E.5 Armoury 军械库（12 张，6 种）
| Card | Type | Price | # | Text [5e] |
|---|---|---|---|---|
| Battle Axe | Object | 4G | 2 | Add 3 to your strength during battle. If you defeat another character in battle and force them to lose a life, the character cannot use armour to prevent the loss of life. |
| Bow | Object | 2G | 2 | At the start of battle, you may roll 1 die and add the result to your attack score. You may only do this once per battle. Whenever you use the bow, you must either discard 1 gold or discard the bow. |
| Flail | Object | 5G | 2 | You may roll 2 dice during battle and add them together to determine your attack roll. If you roll doubles, your opponent cannot add their attack roll to their attack score. |
| Full Plate | Object | 6G | 2 | Add 1 to your strength during battle. If you are defeated in battle, roll 1 die: 1-3) You lose the attack as normal. 4-6) You do not lose the battle, it is considered a stand-off instead. |
| Greatsword | Object | 3G | 2 | Add 2 to your strength during battle. |
| Stiletto | Object *(Trinket)* | 1G | 2 | Add 1 to your strength during battle. |

## E.6 Magic Emporium 魔法商行（16 张，6 种）
| Card | Type | Price | # | Text [5e] |
|---|---|---|---|---|
| Crystal Sceptre | Magic Object | 4G | 3 | When you attack another character you may choose to make the attack psychic combat. You may not do this when you are attacked by another character. |
| Magic Ring | Magic Object *(Trinket)* | 5G | 2 | Add 1 to your strength and 1 to your craft. |
| Mirror Shield | Magic Object | 3G | 3 | If you are defeated in psychic combat and just lost a life, roll 1 die. If you roll a 5 or 6, the shield protected you and you did not lose that life, though you still lost the psychic combat. |
| Psychic Crystal | Magic Object | 2G | 3 | Add 1 to your craft during psychic combat. |
| Scroll | Magic Object *(Trinket)* | 1G | 3 | You may discard the scroll at any time to gain 1 spell, if your craft allows. |
| Spellbook | Magic Object | 6G | 2 | At the start of your turn you may gain 1 spell, if your craft allows. |

## E.7 Stables 马厩（8 张，4 种）
| Card | Type | Price | # | Text [5e] |
|---|---|---|---|---|
| Horse and Cart | Follower | 5G | 2 | The horse and cart can carry an extra 8 objects for you. If you lose the horse and cart, you must leave any surplus objects of your choice in the space you are in. |
| Mule | Follower | 3G | 2 | The mule carries an additional four objects for you. If you lose the mule, immediately discard any surplus objects of your choosing on the space you are on. |
| Riding Horse | Follower | 2G | 2 | You may roll 2 dice and add them together to determine how far you can move. |
| Warhorse | Follower | 4G | 2 | Add your craft value to your strength during battle. If you lose a life during any battle or psychic combat, you must discard the warhorse. |

## E.8 Pet 宠物（12 张，12 种）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Fang | Follower | 1 | Once per battle or psychic combat, you may reroll your attack roll. Fang cannot be taken by another character’s special ability or spell. |
| Fez | Follower | 1 | Whenever you land on a space with instructions to draw 1 or more Adventure cards, before you encounter the space you may move 1 faceup Adventure card in the same region to your space. You may only do this once per turn. |
| Glitter | Follower | 1 | You always have at least 1 spell, regardless of your craft. If, at any time, you do not have a spell, gain 1 spell. |
| Hopper | Follower | 1 | Whenever you land on a space with a card or character, you may move to the next space continuing in the same direction you are moving (clockwise or counterclockwise). |
| Lucky | Follower | 1 | At the start of your turn, you may replenish 1 fate. |
| Luna | Follower | 1 | Whenever you pay a fate to reroll a die, you choose which result on the die to use instead of rolling it. |
| Singe | Follower | 1 | Add 1 to your strength and 1 to your craft. If you are defeated by an enemy dragon, you must discard singe. |
| Stinker | Follower | 1 | Instead of attacking an enemy, you may place it in the next space clockwise or counterclockwise. You may only do this once per turn. |
| Stompy | Follower | 1 | After you have finished moving, you may discard 1 Adventure card on your space. |
| Terrance | Follower | 1 | Instead of rolling the die for your movement, you may move 1 space. |
| Wart | Follower | 1 | After you resolve an encounter with another character, the character must roll a die. If they roll a 1, they are turned into a slimy little Toad for 1 turn. |
| Whiskers | Follower | 1 | Whenever you encounter a space with instructions to draw 1 or more Adventure cards, you may draw 1 extra Adventure card and place it in that space. |

## E.9 Potion 药水（16 张，16 种）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Dragon’s Blood | Magic Object *(Trinket)* | 1 | You may discard this potion at any time. When you drink it you must lose 1 life, but your strength value is doubled until the end of the turn. |
| Elixir of Destiny | Magic Object *(Trinket)* | 1 | You may drink the elixir of destiny at any time. When you do, roll 1 die: 1) Poison; lose 1 life. 2-5) Gain 1 fate. 6) Gain 2 fate. The empty vessel is then placed on the discard pile. |
| Elixir of Might | Magic Object *(Trinket)* | 1 | You may drink the elixir of might at any time. When you do, roll 1 die: 1) Poison; lose 1 life. 2-5) Gain 1 strength. 6) Gain 2 strength. The empty vessel is then placed on the discard pile. |
| Elixir of Rage | Magic Object *(Trinket)* | 1 | You may drink the elixir of rage at any time. When you do, roll 1 die: 1-2) Poison, lose 1 life. 3-6) Add 3 to your strength until the end of the turn. The empty vessel is then placed on the discard pile. |
| Elixir of Vitality | Magic Object *(Trinket)* | 1 | You may drink the elixir of vitality at any time. When you do, roll 1 die: 1) Poison, lose 1 life. 2-5) Gain 1 life. 6) Gain 2 life. The empty vessel is then placed on the discard pile. |
| Elixir of Wisdom | Magic Object *(Trinket)* | 1 | You may drink the elixir of wisdom at any time. When you do, roll 1 die: 1) Poison; lose 1 life. 2-5) Gain 1 craft. 6) Gain 2 craft. The empty vessel is then placed on the discard pile. |
| Elixir of Wrath | Magic Object *(Trinket)* | 1 | You may drink the elixir of wrath at any time. When you do, roll 1 die: 1-2) Poison, lose 1 life. 3-6) Add 3 to your craft until the end of the turn. The empty vessel is then placed on the discard pile. |
| Flight Potion | Magic Object *(Trinket)* | 1 | You may discard this potion instead of rolling the die for your movement to move to any other space in the same region. |
| Healing Potion | Magic Object *(Trinket)* | 1 | You may discard this potion at any time to heal 1 life or prevent a follower from being killed. |
| Invisibility Potion | Magic Object *(Trinket)* | 1 | You may discard this potion at any time to evade any creature or character until the end of the turn. |
| Phoenix Potion | Magic Object *(Trinket)* | 1 | You may discard this potion when you lose your last life to immediately heal all of your lives. |
| Potion of Strength | Magic Object *(Trinket)* | 1 | Drink this potion at any time to increase your strength by 2 until the end of the turn. Then, discard this card. |
| Renewal Potion | Magic Object *(Trinket)* | 1 | You may discard this potion at any time to discard any of your spells and then draw an equal number of spells. |
| Spellbound Potion | Magic Object *(Trinket)* | 1 | You may discard this potion at any time to gain 1 spell, if your craft allows. |
| Unstable Potion | Magic Object *(Trinket)* | 1 | You may discard this potion at any time to roll 1 die: 1) Become a Toad for 1 turn. 2) Lose 1 strength. 3) Lose 1 craft. 4) Gain 1 life. 5) Gain 1 craft. 6) Gain 1 strength. |
| Vial of Poison | Magic Object *(Trinket)* | 1 | If you defeat a character in battle or psychic combat and cause them to lose a life, you may discard this potion and force them to lose an additional life. |

## E.10 Wanted Poster 通缉令（18 张，10 种）
| Card | Type | # | Text [5e] |
|---|---|---|---|
| Wanted: Animal | Object *(Trinket)* | 2 | When you claim this bounty, gain gold equal to the amount of trophy points you discard from enemy animals. |
| Wanted: Construct | Object *(Trinket)* | 1 | When you claim this bounty, gain gold equal to the amount of trophy points you discard from enemy constructs. |
| Wanted: Cultist | Object *(Trinket)* | 1 | When you claim this bounty, gain gold equal to the amount of trophy points you discard from enemy cultists. |
| Wanted: Dragon | Object *(Trinket)* | 1 | When you claim this bounty, gain gold equal to the amount of trophy points you discard from enemy dragons. |
| Wanted: Elemental | Object *(Trinket)* | 1 | When you claim this bounty, gain gold equal to the amount of trophy points you discard from enemy elementals. |
| Wanted: Evil Character | Object *(Trinket)* | 3 | If you defeat an evil character in battle or psychic combat, you may immediately claim this bounty in addition to your normal reward: roll 1 die and gain that amount of gold. |
| Wanted: Good Character | Object *(Trinket)* | 1 | If you defeat an good character in battle or psychic combat, you may immediately claim this bounty in addition to your normal reward: roll 1 die and gain that amount of gold. |
| Wanted: Monster | Object *(Trinket)* | 2 | When you claim this bounty, gain gold equal to the amount of trophy points you discard from enemy monsters. |
| Wanted: Neutral Character | Object *(Trinket)* | 2 | If you defeat an neutral character in battle or psychic combat, you may immediately claim this bounty in addition to your normal reward: roll 1 die and gain that amount of gold. |
| Wanted: Spirit | Object *(Trinket)* | 4 | When you claim this bounty, gain gold equal to the amount of trophy points you discard from enemy spirits. |

## E.11 Neutral Alignment（4 张）
阵营标记卡，无效果文字（[RB] p3：“These four cards are used when a character has changed alignment (with respect to what's printed on his character card).”）。数据里作为 `deck: 'alignment'`、`neutral_alignment` ×4 收录。

## E.12 角色（6）与替代结局（3）
| 角色 | 起点 | 阵营 | 力量 | 技巧 | 生命 | 命运 | 能力 [5e] |
|---|---|---|---|---|---|---|---|
| Bounty Hunter 赏金猎人 | Sentinel | Evil | 5 | 2 | 4 | 2 | ① Whenever you defeat a character that does not match your current alignment in battle or psychic combat, you may gain 1 gold in addition to your normal reward. ② Whenever you kill an enemy you may gain 1 gold. ③ If you have a stand-off during battle or psychic combat, you win the attack instead. ④ You may take 1 trophy of your choice from a character that you land on. |
| Cat Burglar 飞贼 | City | Neutral | 2 | 5 | 4 | 3 | ① Whenever you encounter a space with 2 or more cards, you may encounter the cards in any order you wish, instead of the order of their encounter number. If 2 or more enemies have the same encounter number, they still fight together as normal. ② Whenever you visit a card or space that allows you to buy an object, you may burgle instead: choose 1 object that is available to purchase, roll 1 die, and add the result to the object's cost. If the score is equal to or lower than your craft, you take the card for free. If higher, you must miss your next turn and discard the object. |
| Elementalist 元素使 | City | Neutral | 1 | 1 | 4 | 3 | ① At the start of the game, and once during your turn, you may choose to add 4 to your strength or craft. ② You automatically kill enemy elementals without resorting to battle or psychic combat (you keep killed elementals as trophies as normal). |
| Spy 间谍 | Any space with another character | Evil | 3 | 3 | 4 | 4 | ① Once during your turn, you may take a secret look at the top card on any deck. ② At any time during the game, you may look at the Spell cards held by other characters. ③ Instead of rolling the die for your movement, you may shadow a character in the same region and teleport to their space. If you choose to do so, you cannot encounter that character during this turn. |
| Tavern Maid 酒馆女侍 | Tavern | Good | 3 | 3 | 4 | 4 | ① You start the game with 5 Potion cards. ② When you visit the Tavern, choose a result instead of rolling a die. ③ If you move into a space with any characters, you may end your move there and pour them a drink (choose order if 2+). They must give you 1 gold and roll 1 die: 1) Give the Tavern Maid 1 of your objects. 2) Give the Tavern Maid another gold and roll again on this chart. 3) Skip your next turn. 4) Take your move as normal next turn, except that the Tavern Maid decides in which direction you move. 5) Gain 1 life. 6) Gain 1 Potion card. |
| Tinkerer 工匠 | City | Good | 2 | 4 | 4 | 3 | ① You start the game with 3 objects of your choice from the Purchase deck. ② You may turn any objects you have into automated followers: you may use their abilities and effects as normal (weapon and armour limits still apply); they are no longer objects and do not count towards your carrying capacity. ③ After you encounter a space and have drawn the required number of cards, you may discard an automated follower to discard any number of cards on the space and draw new cards to replace them, which you must encounter. ④ Whenever you encounter a construct, you may take it as an automated follower instead of attacking it; while it is an automated follower you cannot use its ability. |

全部角色起始 1 金币，没有起始法术。

| 结局 | 变体 [5e] | 文字 [5e] |
|---|---|---|
| Assassins' Guild 刺客公会 | Revealed | ★ Whenever a character starts their turn and does not have any wanted posters, they may draw 1 from the top of the deck. ★ Whenever a character claims the bounty on a wanted poster, the wanted poster is not discarded. Instead, the card is kept facedown by the player. ★ If a character is killed they may keep up to 3 of their facedown wanted posters. ★ The first character to reach the Crown of Command with 4 or more facedown wanted posters wins the game! |
| Merchants' Guild 商人公会 | Revealed | ★ Whenever a character starts their turn and does not have any gold, they may gain 1 gold. ★ The first character to reach the Crown of Command with 20 or more gold wins the game! |
| Thieves' Guild 盗贼公会 | Standard（两种变体都能用） | A character on the Crown of Command must roll one die for the thieves' guild during each of their turns: 1-2) You must take 1 gold from all other characters. 3-4) You must take 1 object from all other characters. 5-6) You must take 2 objects from all other characters. A character on the Crown of Command can hold an unlimited number of objects. When a gold or object must be taken, and a character does not have one to take, they are killed. If all other characters are killed, you win the game! Characters on the Crown of Command cannot encounter each other, they must roll 1 die for the thieves' guild instead. If all remaining characters are on the Crown of Command, the game ends. The character with the most total objects and gold wins the game. |

## E.13 ⚠ 不确定点
1. **格子顺序和商店相邻关系**来自低清版图图片（544×490）判读，已用 [RB] 三个示例核对。（2026-11-30 用 1600px 扫描复核：与军械库相邻的是 Guild Street，外排第 3 格是 Gold Street，已对调。）原先 Guild Street 的位置是按排除法补上的；Town Square 同时邻接 Soothsayer 和 Magic Emporium 也是按图片判断。最好拿高清扫描复核。
2. **街道格文字**：5 版是 “Draw 1 card. Do not draw a card if there are already 3 cards in this space”（每次都抽，最多累积 3 张），和主版图“没有牌才抽”不同。R4 原文未见，可能是 5 版改写。
3. **Travelling Bazaar 张数**：5 版 2 张（总数才凑满官方 82），[ed] 记 1 张（其总数 81）。文字 “place on top of the base game Adventure deck” 在 R4 里是否就是这样也未核实。
4. **Trinket 关键字**：[RB] 只说“部分物品”带 Trinket。5 版给所有药水、所有通缉令、Stiletto、Magic Ring、Scroll、Brew Stein、Crooked Scales、Everfull Purse、Hourglass 都标了 Trinket，R4 实卡是否一致未核实。数据里一律在文字前加【饰品】。
5. **Wanted Poster 分布**：Spirit ×4、Evil ×3、Neutral ×2、Animal ×2、Monster ×2，其余各 1，Good 只有 1 张。总数 18 对得上，单卡张数只能信 5 版。
6. **敌人子类型**：Law（City Watch、Night Guard）和 Elemental（Air / Fire / Water Elemental）是 R4 City 新增子类型（[ed] 同样记为 Enemy - Law / Elemental）。Frostmarch 的 Ice Elemental 在本项目按 Spirit 处理，Wanted: Elemental 和 Elementalist 的能力需要决定它算不算元素。
7. **Spy 起点**是“任意有其他角色的格子”，`CharacterDef.start` 只能填固定 id，暂填 o12，需要引擎在开局让玩家改选。
8. **Healing Potion** 的 5 版页面卡名误写成 “Flight Potion”，按页面 slug 和 [ed] 改正。
9. Gremlin 在 5 版带 “Cursed!” 关键字（Harbinger 之后才有），R4 原卡没有，数据里不加。
10. 价格：Armoury / Emporium / Stables 的价格同时见于 [RB] 第 12 页速查表和格子文字，可信；药水统一记 1 金（Apothecary 每金 1 张），通缉令记 1 金（City Gate 每张 1 金）；宠物价格随已有宠物数变化，不记在牌上。

## E.14 实现要点（需要引擎改动）
- `RegionId` 加 `'city'`，`DeckId` 加 `'city' | 'armoury' | 'pet' | 'emporium' | 'potion' | 'stables' | 'wanted' | 'alignment' | 'ending'`，`CardSub` 加 `'elemental' | 'law'`；`CardDef` 可以考虑正式加 `price?` 和 `trinket?`（目前用 `CityCardDef` 扩展类型和文字前缀【饰品】）。
- **移动**：街道单向环路（`CITY_NEXT` / `CITY_PREV`）；商店是支路，进店吞掉剩余步数；在店里开始回合要先花 1 步出来、本回合不能再进同店；o12 ↔ c1 的双向连接，越过 City Gate 出城后自选外域方向；Wharf 下回合任意外域/中域格。
- **抽牌**：在城市区域，“冒险牌”一律替换为 City 牌（包括角色能力，如 Prophetess、Philosopher、宠物 Fez / Stompy / Whiskers）；街道格累积上限 3（`CITY_STREET_CAP`）；Town Square 回合结束清空；Crowded Streets 改为补到 3。
- **商店**：任选购买（Armoury / Emporium / Stables / Purchase）与抽顶牌（Potion / Pet / Wanted）两种模式；商店牌弃置时回到对应牌堆底；Discount Day、Crooked Scales 的折扣；Cat Burglar 的行窃（掷骰 + 价格 ≤ 技巧）。
- **监狱**：投入即结束回合；回合开始掷越狱表（可贿赂加值），不能用能力或效果离开；狱中角色不互相遭遇。来源：City Watch / Night Guard 落败、Corrupt Sheriff、Drunken Revelry、Taxation、Black Market、Jailer。
- **通缉令**：City Gate 的 3 张公开牌（回合结束补满）、按战利品类型和点数结算、同目标只领一次、击败某阵营角色时掷骰领赏；Trophy Hunter +1；Assassins' Guild 结局把领过的通缉令面朝下保留计数。
- **阵营变化**：Rogues' Guild、Pantheon、Madcap、Demagogue 等频繁改阵营；需要“当前阵营”状态（Neutral Alignment 卡只是显示用）。Bounty Hunter、Jailer 按“当前阵营”判断。
- **饰品**：不占 4 件携带上限。
- **其他特殊效果**：Clockwork Cabinet 击败后可作随从（+4 携带）；Clockwork Dragon 击杀可换护符；Elementalist 自动杀元素；Tinkerer 的自动随从；Pied Piper 带走沿途敌人；Street Sage 暗置一张城市牌；Pawnshop / Grifter / Wanted List 牌上放物品且不计格上牌数；Wizards' Chess 召唤角色；Temporal Mage 连续 3 回合；Grumpy Wizard 强制施法；结局 Merchants' Guild（20 金）、Thieves' Guild（王冠上掠夺）。
- 接入时：`src/data/index.ts` 需要导出 `CITY_CARDS` / `CITY_CHARACTERS` / `CITY`（本次未改，另有改动在进行）；客户端卡牌页要同时过滤 `_c` 重印牌；`scripts/artgen/prompts-city.json`（6 角色 + 115 张牌，重印牌、结局、阵营卡沿用旧图或不出图）需要合并进 `prompts.json` 或让 `gen.ts` 读取它。


---

# Part F — The Highland（高地，2010，区域版图）

> 调研日期：2026-11-30。实现文件：`src/data/highland-board.ts`（版图，h1–h29）、`src/data/highland.ts`（pack `'highland'`）、`src/client/game/highland-layout.ts`（格子矩形）、`test/highland.test.ts`、美术提示词 `scripts/artgen/prompts-highland.json`。版图图片 `public/art/board/highland.webp`（1540×1355，已裁切、遮罩并旋转 180°，文字朝上）。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则书 The Highland（1j1ju.com PDF，12 页，文本提取） | 组件数量、进出高地、移动、高地牌替代冒险牌、鹰王之巢 / 鹰王 / 圣物、替代结局、饰品、失落之城奖励、鹰巢先锋说明、三个移动示例 |
| [EN] | talismanwiki.com（英文粉丝 wiki，经 Wayback Machine 存档）高地相关的 151 个页面：卡牌页（标题、类型、子类型、力量/技巧、文字、遭遇编号、“Copies of this Card: N（N in The Highland Expansion …）”）和 14 个格子页 | 全部卡面文字、数值、张数；格子文字 |
| [PL] | wiki.magiaimiecz.eu（波兰语，Galakta 译本）“Góry” 类目；论坛 forum.magiaimiecz.eu t=3482 的逐张内容清单（142 / 12 / 10 / 4 / 3 / 6） | 交叉核对张数、补上英文缺页的 Treasure Map |
| [IMG] | `art-src/board/highland.png`（= highland.webp） | 格子顺序、箭头方向、格子文字核对、矩形测量 |

**张数核对**：[EN] 各页 “n in The Highland Expansion” 加总，高地牌 + 冒险牌共 153 张；[PL] 清单比 [EN] 多一张 Treasure Map（Mapa skarbów，英文页缺失），合计 154 = 142 + 12。冒险牌 12 张按 [PL] 清单拆分：Eyrie Vanguard ×2、Earth Elemental ×1、Roc ×2、Magic Gateway ×1、Landslide ×2、Mountain Trail ×2、Rune Gate ×2；这些牌在 [EN] 里与高地牌堆版本合并计数（Eyrie Vanguard 3 = 高地 1 + 冒险 2，Roc 3 = 1 + 2，Earth Elemental 2 = 1 + 1，Rune Gate 4 = 2 + 2）。高地牌堆按类型：事件 12、敌人 50、陌生人 12、追随者 12、物品 21、魔法物品 23、地点 12，共 117 种 / 142 张。法术 5 种各 2 张；圣物 4；结局 3；角色 6，全部与 [RB] 组件表一致。

**重印牌**（id 加 `_h`，文字取自已有数据）：Blizzard（基础版）；Ymir's Glow、Frost Drake、Frost Giant、Snow Goblin、Chill Wraith、Shiver Nymph、Cryomancer、Ice Elemental、Lucky Charm（Frostmarch）；Hippogriff、Storm Caller（Reaper）；Miner、Rune Gate（Dungeon）；Dragon's Blood、Flight Potion、Healing Potion、Invisibility Potion、Renewal Potion、Spellbound Potion、Unstable Potion（City 药水）。冒险牌里的 Rune Gate 用 `rune_gate_h_adv`。
**同名不同卡**：Hermit、Cave、Treasure Chest、Treasure Map 与已有牌同名但效果不同，id 加 `_highland`；Leprechaun 陌生人与 Frostmarch 的矮妖角色同名，id `leprechaun_stranger`；Alchemist 角色与基础版冒险牌 Alchemist 同名，角色 id `alchemist_char`（中文名也区分：炼金师 / 炼金术士）。Cauldron Crone（Blood Moon）、Luck Fairy / Pool of Fortitude / Well of Life（Woodland）、Amphiptere / Cloud Dragon / Mountain Dragon / Wyvern（Dragon）也出现在本项目尚未收录的扩展里，暂用本名 id。

## F.1 组件 [RB]
1 块高地版图；142 张高地牌；10 张法术；12 张冒险牌；4 张圣物（Relic）；3 张替代结局；6 张角色卡和人偶。

**开局**：新角色、冒险牌、法术洗入各自牌堆；高地版图放在主版图峭壁（Crags）旁边，高地牌堆洗混放在旁边；圣物留在盒里，需要时再拿；可选随机抽 1 张替代结局放到谕令王冠。只用角色、法术、结局卡而不放版图也可以；这时带高地限定图标的冒险牌抽到要弃掉重抽（或开局前移除）。

## F.2 规则要点 [RB]
- **高地图标**：所有高地牌带扩展符号。部分冒险牌在标题旁另有**高地限定图标**，只有用高地版图时才用；不用时抽到即弃掉重抽（数据：`needsBoard: 'highland'`，12 张冒险牌里 10 张有，Rune Gate 2 张没有）。
- **进入**：高地只连主版图的峭壁（o8）。从峭壁**直接移到高地入口**算 1 步，移动点数要够；自愿，可以照常绕外域走。另外 Landslide（移到入口或任意正面朝上的 Mountain Trail）、Mountain Trail（下回合可改为移到入口）、Magic Gateway（技巧检定失败传送到失落之城）、Earth Elemental / Roc 的冒险牌版也会把角色送进高地。
- **移动**：照常掷 1 骰。每格印有箭头，指向鹰王之巢。可以**顺箭头或逆箭头**走，但只能沿路径，不能横穿文字框（“不能从 Mountain Pass 直接走到 The Ridgeway”）。卡牌说“顺时针”= 顺箭头，“逆时针”= 逆箭头。
- **离开**：只有三种——某些高地牌直接送出；抵达鹰王之巢；从高地入口逆箭头走出到峭壁。走出时若还有移动点数，自选顺时针或逆时针继续在外域移动。
- **示例**（[RB] 第 6–8 页）：① Rogue 在礼拜堂（o6）掷 5，顺时针 → 田野 → 峭壁 → 高地入口 → 丘陵 → 停在**悬崖**（h3）。② 在悬崖顺箭头掷 4，停在**废弃矿井**（h7）。③ 在悬崖逆箭头掷 4 → 丘陵 → 入口 → 峭壁 → 田野（逆时针）或平原（顺时针）。④ 在**冰桥**掷 6，冰桥与鹰王之巢相隔 2 格，必须停在鹰王之巢。
- **高地牌**：在高地区域要抽牌时一律抽高地牌，即使牌或能力写的是“冒险牌”；在高地遭遇的牌提到冒险牌时也改为作用于高地牌（例：Astrologer 在高地抽 3 张高地牌；Prophetess 在高地弃一换一时用高地牌）。
- **鹰王之巢（Eyrie）**：路径最后一格。到达必须停下（即使还有点数）。停下必须与**鹰王**战斗：力量 8、技巧 8，自选战斗或灵能战斗；不能回避；只能由角色本人迎战，随从、法术、物品都不能代打。落败照常失去 1 条生命（可以用物品、法术、能力防止）。
  - **杀死鹰王**：从圣物牌堆**随机**抽 1 张（牌堆空了就什么也得不到）；然后必须选外域或中域任意一格立即移过去，并照常遭遇该格或格上角色。
  - **平局或落败**：没有奖励，立即移到峭壁并结束回合。
  - **永恒守护者**：鹰王被杀后会以满力量 / 技巧复活，之后来的角色照常与他战斗；离开后再回来再次杀死鹰王可以再得 1 张圣物。
- **圣物**：到手后视同冒险牌（可以被抛弃、弃掉、偷走、卖掉），但**被弃掉时移出游戏**，不回弃牌堆，也不回圣物牌堆。
- **落败后移动**（[RB] 第 10 页）：角色落败并被要求“落到”某格时（Harpy → 峭壁、Roc → 山口、Tuskgore 逆时针后退、Earth Elemental → 入口），移过去后立即结束回合，不能遭遇该格或格上角色。
- **失落之城奖励**：获得武器 / 盔甲时可以翻看购买牌堆，任选一张带 Weapon / Armour 关键字的物品；获得圣物时随机抽。
- **Eyrie Vanguard**（高地牌堆和冒险牌堆都有）：无论在哪抽到，都是把**高地牌堆**顶 3 张放到**基础冒险牌堆**顶——让外域 / 中域的角色也遇到高地的挑战。
- **饰品（Trinket）**：卡面印有 Trinket 关键字的物品不计入携带上限（4 件普通物品 + 任意件饰品），可以照常被抛弃、弃掉、偷走、卖掉。
- **替代结局**（[RB] 第 9 页）：与 City / Frostmarch 相同的明置 / 暗置规则。用结局卡时王冠上的角色必须遭遇结局卡，不能施放谕令术，也不能遭遇其他角色，除非卡上另有说明；内区规则照旧；★ 条目影响所有角色。高地的 3 张结局都是 “Standard”，没有 ★ 条目，两种变体都能用。

## F.3 高地版图格子（[EN] 格子页，顺序按 [IMG] 箭头）
L 形：左侧三列竖臂（每格文字框在左），下方三排横带（文字框在下），右上角空白。高地入口在第 3 列顶端，紧挨主版图峭壁（图上有 “To the Crags” 路牌）。路径：第 3 列向下 → 横带上排向右 → 中排向左（到山口拐角）→ 第 2 列向上 → 第 1 列向下（到失落之城拐角）→ 底排向右到鹰王之巢。

| id | Space | 位置（箭头方向） | 文字 [EN]/[IMG] |
|---|---|---|---|
| h1 | Highland Entrance 高地入口 | 第 3 列 ↓ | DRAW 1 CARD — Do not draw a card if there is already one in this space.（版图上另有 “To the Crags” 路牌） |
| h2 | Hills 丘陵 | 第 3 列 ↓ | DRAW 1 CARD — Do not draw a card if there is already one in this space. |
| h3 | Cliff 悬崖 | 第 3 列 ↓ | DRAW 1 CARD — Do not draw a card if there is already one in this space. |
| h4 | The Ridgeway 山脊道 | 第 3 列 ↓ | CROSS THE RIDGEWAY — Roll 1 die to see what dangers lurk on the Ridgeway: 1) Marauders demand all your gold. Pay up or fight them with Strength 6. 2-3) Rock slide; lose 1 life. 4-5) Safe. 6) A prospector leads you across; gain 1 gold. |
| h5 | Ravine 沟壑 | 横带上排 → | DRAW 2 CARDS — If there are already any cards in this space, draw only enough to take the total to two. |
| h6 | Hills 丘陵 | 横带上排 → | 同上 |
| h7 | Ruined Mine 废弃矿井 | 横带上排 → | ROLL 1 DIE — 1) Attacked by a Cave Troll with Strength 6. 2) Attacked by a Wraith with Craft 5. 3) Lost for 1 turn. 4) Gain 1 gold. 5) Gain 2 gold. 6) Gain 3 gold. |
| h8 | Cliff 悬崖 | 横带上排 → | 同上 |
| h9 | Ravine 沟壑 | 横带中排 ← | 同上 |
| h10 | Hills 丘陵 | 横带中排 ← | 同上 |
| h11 | Glacier 冰川 | 横带中排 ← | ROLL 2 DICE — If the score is less than your combined Strength and Craft, move to any Hills in any Region. If the score is equal to or higher, lose your next turn. |
| h12 | Cliff 悬崖 | 横带中排 ← | 同上 |
| h13 | Canyon 峡谷 | 横带中排 ← | DRAW 3 CARDS — If there are already any cards in this space, draw only enough to take the total to three. |
| h14 | Mountain Pass 山口 | 横带中排 ← | DRAW 1 CARD — Draw 1 card even if there are already any cards in this space. On your next turn, instead of your normal move, roll 1 die: 1-3) No way across; encounter this space again. 4-5) Move away normally. 6) Move to the Lost City. |
| h15 | Cliff 悬崖 | 第 2 列 ↑ | 同上 |
| h16 | Hills 丘陵 | 第 2 列 ↑ | 同上 |
| h17 | Precipice 绝壁 | 第 2 列 ↑ | DRAW 1 CARD — Draw 1 card even if there are already any cards in this space. Discard all cards remaining on this space at the end of your turn. |
| h18 | Ravine 沟壑 | 第 2 列 ↑ | 同上 |
| h19 | Hills 丘陵 | 第 1 列 ↓ | 同上 |
| h20 | Cliff 悬崖 | 第 1 列 ↓ | 同上 |
| h21 | Waterfall 瀑布 | 第 1 列 ↓ | CHOOSE ONE — Either heal 1 life, replenish 1 fate, or gain 1 Spell, if your Craft allows. |
| h22 | Canyon 峡谷 | 第 1 列 ↓ | 同上 |
| h23 | Cliff 悬崖 | 第 1 列 ↓ | 同上 |
| h24 | Lost City 失落之城 | 第 1 列 ↓ | ROLL 2 DICE — 2) Lose 1 Craft. 3) Lose 1 Strength. 4) Lose 1 life. 5) Either lose 1 Follower or 1 life. 6) Lost; stay here until you roll a 4, 5 or 6 for your move. 7) Gain 1 gold. 8) Gain 3 gold. 9) Gain a Talisman. 10) Gain 1 Armour from the Purchase deck. 11) Gain 1 Weapon from the Purchase deck. 12) Gain 1 Relic from the Relic deck. |
| h25 | Precipice 绝壁 | 底排 → | 同上 |
| h26 | Ravine 沟壑 | 底排 → | 同上 |
| h27 | Ice Bridge 冰桥 | 底排 → | CROSS THE BRIDGE — Roll 1 die and subtract the number of Followers you have. If the score is zero or less, the bridge gives way and you are killed! You may ditch any number of Followers before you roll the die. |
| h28 | Canyon 峡谷 | 底排 → | 同上 |
| h29 | Eyrie 鹰王之巢 | 底排 → | FIGHT THE EAGLE KING — The Eagle King has Strength 8 and Craft 8. If you win, you may gain 1 Relic and move to any space in the Outer or Middle Region. If you have a stand-off or are defeated, move to the Crags. |

**核对**：格子种类数量与 [EN] 一致——丘陵 5、悬崖 6、沟壑 4、峡谷 3、绝壁 2，其余各 1，共 29 格。[RB] 的四个示例全部吻合（入口 = 第 1 格，悬崖 = 第 3 格；悬崖 + 4 = 废弃矿井；冰桥到鹰王之巢相隔 2 格；山口 h14 与山脊道 h4 在图上相邻但路径上相隔 10 格）。逐格箭头在 [IMG] 放大后确认（第 3 列 ↓、上排 →、上排末格 ↓ 转入中排、中排 ←、第 2 列 ↑、第 1 列 ↓、底排 →）。

**抽牌格**：入口 / 丘陵 / 悬崖“没有牌才抽 1 张”（`draw: 1`）；沟壑补到 2（`draw: 2`）；峡谷补到 3（`draw: 3`）；绝壁和山口是“即使已有牌也抽 1 张”，不是“补足”，数据里没写 `draw`，改用 `HIGHLAND_ALWAYS_DRAW`；绝壁回合结束清空（`HIGHLAND_DISCARD_AT_END`）。

## F.4 高地牌堆（142 张，117 种）
Stat 列：S = 力量、C = 技巧。卡面印有 Trinket 关键字的写作 *(Trinket)*。Enc = 遭遇编号。

### F.4.1 事件 Event（12 张，11 种）
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Ambush | Event |  |  | 1 | 1 | Move the closest Enemy in this Region to this space. If two or more Enemies are an equal distance away, you choose which Enemy is moved here. If there are no Enemies in this Region, draw 1 card instead. Then discard this card. |
| Avalanche | Event |  |  | 1 | 1 | Roll 1 die: 1) Buried; lose your turn then discard this card 2-6) Move the Avalanche 3 spaces counter-clockwise. For each space the Avalanche moves onto, any characters there lose their next turn and any cards there are discarded. |
| Blizzard *(reprint: base)* | Event |  |  | 1 | 1 | Winter has come with a vengeance and a Blizzard envelops the land. For two rounds, all characters, no matter what Region they are in, may only move one space per turn. The Blizzard then abates to the discard pile. |
| Electrical Storm | Event |  |  | 1 | 1 | All characters in this Region that have any Armour or Weapons are struck by lightning and lose 1 life. The Storm then thunders off to the discard pile. |
| Eyrie Vanguard | Event |  |  | 1 | 1 | Take the top 3 cards from the Highland deck without looking at them or changing their order, and place them on top of the Adventure deck. Then discard this card. |
| Hidden Chasm | Event |  |  | 1 | 1 | If you have a Horse and Cart, Mule, Riding Horse, or Warhorse, they fall down the snow-covered chasm and are killed. Then discard this card. |
| Highland Raiders | Event |  |  | 1 | 1 | Highland Raiders attack you and abduct all your Followers. They immediately imprison the Followers at the Ridgeway (place the cards there). The Raiders then sneak away to their hideout in the discard pile. |
| Rumour of Riches | Event |  |  | 1 | 1 | A great wealth is rumoured to exist somewhere in the land. Roll 1 die and place 3 gold on the indicated space: 1) Ruined Mine 2) Mountain Pass 3) Lost City 4) Oasis 5) Crags 6) Waterfall The Rumour then passes to the discard pile. |
| Tumbling Boulder | Event |  |  | 1 | 2 | Roll 1 die: 1) Crushed; lose 1 life then discard this card 2-6) Move the Boulder 6 spaces counter-clockwise. For each space the Boulder moves onto, any characters there lose 1 life and any cards there are discarded. |
| Volcanic Eruption | Event |  |  | 1 | 1 | Molten lava courses down the mountains. Roll 1 die for each faceup Adventure Card in this Region. On a roll of 1, 2, or 3, the Adventure Card is swept away to the discard pile. The Eruption then flows to the discard pile. |
| Ymir's Glow *(reprint: Frostmarch)* | Event |  |  | 1 | 1 | Starting with yourself, each character may gain his full complement of Spells, according to his current Craft. Ymir’s Glow then darkens to the discard pile. |

### F.4.2 敌人 Enemy（50 张，42 种）
子类型：动物 10、龙 5、怪物 14、灵体 15、邪教徒 2、元素 4（张数）。
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Amphiptere | Enemy | Dragon | S4 | 2 | 1 | Before you engage the Amphiptere in battle, it makes a breath attack; if you have any Armour you lose 1 life. It will remain here until it is killed. |
| Carrion Crows | Enemy | Animal | S1 | 2 | 1 | If you are defeated, in addition to losing 1 life, you must discard all of your trophies. It will remain here until it is killed. |
| Chill Wraith *(reprint: Frostmarch)* | Enemy | Spirit | C2 | 3 | 1 | If you are defeated, in addition to losing 1 life, you must miss your next turn. It will remain here until it is killed. |
| Cloud Dragon | Enemy | Dragon | S8 | 2 | 1 | A monstrous Cloud Dragon is terrorising this area. It will remain here until it is killed. |
| Crag Crawler | Enemy | Animal | S5 | 2 | 1 | An enormous Crag Crawler infests the caverns of this area. It will remain here until it is killed. |
| Crag Growler | Enemy | Animal | S2 | 2 | 1 | A ravenous Crag Growler now dwells in this area. It will remain here until it is killed. |
| Cryomancer *(reprint: Frostmarch)* | Enemy | Cultist | C3 | 3 | 1 | If you are defeated, in addition to losing 1 life, you must miss your next turn. He will remain here until he is killed. |
| Earth Elemental | Enemy | Elemental | C5 | 3 | 1 | It will remain here until it is killed. If you are defeated, in addition to losing 1 life, you are dragged down to the Highland Entrance. |
| Eyrie Outrider | Enemy | Monster | S3 | 2 | 2 | A keen-eyed Eyrie Outrider soars among the clouds above this area. It will remain here until it is killed. |
| Falconer | Enemy | Spirit | C3 | 3 | 2 | You cannot evade the Falconer. She will remain here until she is killed. |
| Felclaw | Enemy | Spirit | S6/C6 | 1 | 1 | If your Craft is lower than your Strength, you must fight in psychic combat. Otherwise you must fight in battle. It will remain here until it is killed. |
| Frost Drake *(reprint: Frostmarch)* | Enemy | Dragon | S7 | 2 | 1 | A formidable Frost Drake is raiding this area. It will remain here until it is killed. |
| Frost Giant *(reprint: Frostmarch)* | Enemy | Monster | S6 | 2 | 1 | A titanic Frost Giant is lumbering around this area. He will remain here until he is killed. |
| Harpy | Enemy | Monster | C4 | 3 | 2 | It will remain here until it is killed. If you are defeated, in addition to losing 1 life, the Harpy drops you in the Crags. |
| Hatchling | Enemy | Animal | S1 | 2 | 1 | A hungry Hatchling gazes across the land from its highest perches. It will remain here until it is killed. |
| Hippogriff *(reprint: Reaper)* | Enemy | Monster | S2 | 2 | 1 | A hungry Hippogriff is hunting in this area. It will remain here until it is killed. |
| Ice Elemental *(reprint: Frostmarch)* | Enemy | Elemental | C7 | 3 | 1 | A giant Ice Elemental is drifting through this area. It will remain here until it is killed. |
| Kobold | Enemy | Monster | S1 | 2 | 2 | A miscreant Kobold is roaming this area. It will remain here until it is killed. |
| Lightning Elemental | Enemy | Elemental | C8 | 3 | 1 | This formidable entity dominates the horizon with its savage energies. It will remain here until it is killed. |
| Manticore | Enemy | Monster | S4 | 2 | 1 | This ferocious Manticore preys on any intruders it finds within this area. It will remain here until it is killed. |
| Mountain Dragon | Enemy | Dragon | S8 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Craft you lose 1 life. It will remain here until it is killed. |
| Mountain Goat | Enemy | Animal | S2 | 2 | 2 | An imposing Mountain Goat stubbornly refuses to leave this area. It will remain here until it is killed. |
| Mountain Lion | Enemy | Animal | S3 | 2 | 1 | A Mountain Lion is stalking everything in this area. It will remain here until it is killed. |
| Night Gaunt | Enemy | Spirit | C6 | 3 | 1 | The Night Gaunt fills beings who enter this area with a bone-chilling dread. It will remain here until it is killed. |
| Phantasm | Enemy | Spirit | C1 | 3 | 1 | A terrifying Phantasm haunts this place. It will remain here until it is killed. |
| Revenant | Enemy | Spirit | C1 | 3 | 1 | A sinister Revenant has been doomed to linger within this cursed area. It will remain here until it is killed. |
| Roc | Enemy | Animal | S5 | 2 | 1 | It will remain here until it is killed. If you are defeated, in addition to losing 1 life, the Roc drops you in the Mountain Pass. |
| Rock Mauler | Enemy | Monster | S6 | 2 | 1 | A Rock Mauler is carving a path of destruction through the area. It will remain here until it is killed. |
| Shiver Nymph *(reprint: Frostmarch)* | Enemy | Spirit | C2 | 3 | 1 | A mischievous Shiver Nymph is frolicking in this area. If your Craft is higher than 2, the Shiver Nymph will flee 1 space clockwise instead of fighting you. Otherwise it will remain here until it is killed. |
| Sky Seeker | Enemy | Spirit | C2 | 3 | 2 | A vigilant Sky Seeker patrols this area from its winged mount. It will remain here until it is killed. |
| Skyfall Sentry | Enemy | Monster | S3 | 2 | 1 | Before you engage the Skyfall Sentry in battle, you must roll 1 die. If the result is less than your Craft, you dodge the boulder it drops. If the result is equal to or higher, lose 1 life. It will remain here until it is killed. |
| Snow Goblin *(reprint: Frostmarch)* | Enemy | Monster | S1 | 2 | 1 | A ravening Snow Goblin is laying waste to this area. It will remain here until it is killed. |
| Storm Caller *(reprint: Reaper)* | Enemy | Cultist | C2 | 3 | 1 | If you have any Armour you lose 1 life before fighting the Storm Caller. He will remain here until he is killed. |
| Stormcrow | Enemy | Elemental | C3 | 3 | 1 | This ominous creature has summoned a storm in this area. It will remain here until it is killed. |
| Stormwing | Enemy | Spirit | C4 | 3 | 1 | A fearsome Stormwing soars above this area, ready to strike at any moment. It will remain here until it is killed. |
| Talon Mage | Enemy | Spirit | C3 | 3 | 2 | A powerful Talon Mage commands this area. It will remain here until it is killed. |
| Thundercrest | Enemy | Animal | S4 | 2 | 1 | This noble creature will defend the nest it has built in this area. It will remain here until it is killed. |
| Tuskgore | Enemy | Animal | S3 | 2 | 1 | If you are defeated, in addition to losing 1 life, roll 1 die and move that many spaces counter-clockwise. It will remain here until it is killed. |
| Wind Rider | Enemy | Monster | S2 | 2 | 2 | A merciless Wind Rider keeps a watchful eye on this area from above. It will remain here until it is killed. |
| Windlasher | Enemy | Spirit | C4 | 3 | 1 | Spells cannot be cast on the Windlasher. It will remain here until it is killed. |
| Winged Stalker | Enemy | Spirit | C5 | 3 | 1 | A Winged Stalker is silently hunting for prey in this area. It will remain here until it is killed. |
| Wyvern | Enemy | Dragon | S5 | 2 | 1 | This foul creature has made its lair here. It will remain here until it is killed. |

### F.4.3 陌生人 Stranger（12 张，11 种）
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Astrologer | Stranger |  |  | 4 | 1 | The Astrologer will remain here for the rest of the game. Draw 3 Adventure Cards, place one facedown in front of you, and discard the other cards. You may place your facedown Adventure Card on top of its deck at the start of any character's turn. |
| Cauldron Crone | Stranger |  |  | 4 | 1 | The Cauldron Crone will remain here for the rest of the game. Roll 1 die: 1) Become a Toad for 3 turns 2) Lose 2 lives 3) Lose 1 life 4) Heal 1 life 5) Heal 2 lives 6) Heal up to your life value |
| Cyclops | Stranger |  |  | 4 | 1 | Roll 1 die to determine how the Cyclops reacts to you: 1) It kills one of your Followers at random 2) It kills one of your Followers at random 3) It discards one of your Objects at random 4) It discards one of your Objects at random 5) It ignores you and plods off to the discard pile 6) It ignores you and plods off to the discard pile |
| Guru | Stranger |  |  | 4 | 1 | The Guru grants you a Spell, if your Craft allows. Look through the Spell discard pile and take one of your choice. Then mix together the Spell deck and Spell discard pile and shuffle them. Once the Guru has granted a Spell he vanishes to the discard pile. |
| Hermit | Stranger |  |  | 4 | 1 | Roll 1 die and place the Hermit on the indicated space: 1) Cursed Glade 2) Ruined Mine 3) Mountain Pass 4) Glacier 5) Crags 6) Waterfall He will give the first character to visit him there a Talisman, if available, and then vanish to the discard pile. |
| Leprechaun | Stranger |  |  | 4 | 1 | The Leprechaun will remain here for the rest of the game. Roll 1 die: 1) Become a Toad for 3 turns 2) Lose all of your gold 3) Lose 1 gold 4) Gain 1 gold 5) Gain 2 gold 6) Roll 1 die and gain that much gold |
| Luck Fairy | Stranger |  |  | 4 | 1 | The Luck Fairy will remain here for the rest of the game. Roll 1 die: 1) Become a Toad for 3 turns 2) Lose all of your fate 3) Lose 1 fate 4) Replenish 1 fate 5) Replenish 2 fate 6) Replenish fate up to your fate value |
| Prospector | Stranger |  |  | 4 | 2 | You may sell any of your gems to the Prospector; discard the Lodestone, Opal, Emerald, Ruby, or Diamond as if you were at the City and gain the indicated amount of gold. The Prospector will depart to the discard pile once a character sells him gems. |
| Sage Owl | Stranger |  |  | 4 | 1 | The Sage Owl will remain here for the rest of the game. On your next turn, during movement, you may move any number of spaces up to your die roll, instead of moving the full distance as indicated by the die roll. |
| Spellweaver | Stranger |  |  | 4 | 1 | The Spellweaver will remain here for the rest of the game. Draw 3 Spells, keep one if your Craft allows, and discard the other Spells. |
| Tracker | Stranger |  |  | 4 | 1 | The Tracker will remain here for the rest of the game. On your next turn, instead of your normal move, you may move to any faceup Enemy in this Region. |

### F.4.4 追随者 Follower（12 张，11 种）
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Beastmaster | Follower |  |  | 5 | 1 | You may tame one Animal you encounter instead of attacking it. The Animal adds its Strength to yours during your next battle, and then journeys off to the discard pile along with this card. |
| Clansman | Follower |  |  | 5 | 1 | Add 2 to your Strength during battle. You must reduce your attack score by 2 during psychic combat. |
| Friendly Giant | Follower |  |  | 5 | 1 | The Giant may fight in your place with a Strength of 6 or a Craftof 3. If the Giant wins, the creature is killed or the opposing character must lose 1 life, then you must ditch the Giant on your space. If the Giant loses or has a stand-off, it is killed and your turn immediately ends. Enemies killed may be taken as trophies. |
| Horned Owl | Follower |  |  | 5 | 1 | Add 1 to your Craft. If you are instructed to lose one or more turns, you may discard the Horned Owl to negate the loss. |
| Magpie | Follower |  |  | 5 | 1 | Whenever you encounter a space, Objects in that space are considered to have an encounter number of 1 instead of 5. |
| Miner *(reprint: Dungeon)* | Follower |  |  | 5 | 1 | The Miner can carry an extra four Objects for you if you pay him 1 gold. If you do not pay him, he wanders off to the discard pile. If you lose the Miner, leave any surplus Objects of your choice in the space you are in. |
| Trailblazer | Follower |  |  | 5 | 2 | You may roll two dice for your movement in the Highland and choose one of the results to use for your move. |
| Treasure Hunter | Follower |  |  | 5 | 1 | If you move into a space that contains one or more Objects, you may end your move there, instead of moving the full distance as indicated by the die roll. The Treasure Hunter departs to the discard pile if you lose a battle or psychic combat. |
| Vagabond | Follower |  |  | 5 | 1 | You must take the Vagabond as a Follower. Whenever you roll a 1 for your move, your turn immediately ends. You may discard the Vagabond if you pay him 2 gold. |
| Wayfarer | Follower |  |  | 5 | 1 | You need not roll the die in the Crags unless you wish to. If you choose to roll, you may add up to 2 to the score. |
| Wildlander | Follower |  |  | 5 | 1 | Instead of rolling the die for movement, you may encounter the space you are in, as if you just landed there (either encounter the space or a character in the space). The Wildlander then wanders off to the discard pile. |

### F.4.5 物品 Object（21 张，9 种）
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Diamond | Object *(Trinket)* |  |  | 5 | 2 | If you visit the Alchemist in the City, you may discard the Diamond to gain 4 gold. |
| Emerald | Object *(Trinket)* |  |  | 5 | 4 | If you visit the Alchemist in the City, you may discard the Emerald to gain 2 gold. |
| Lodestone | Object |  |  | 5 | 2 | You must take the Lodestone. It counts as 2 Objects for your carrying limit. If you visit the Alchemist in the City, you may discard the Lodestone to gain 1 gold. |
| Lucky Charm *(reprint: Frostmarch)* | Object |  |  | 5 | 2 | You may discard the Charm when you are about to make a die roll. You choose which result on the die to use instead of rolling it. |
| Opal | Object *(Trinket)* |  |  | 5 | 5 | If you visit the Alchemist in the City, you may discard the Opal to gain 1 gold. |
| Ruby | Object *(Trinket)* |  |  | 5 | 3 | If you visit the Alchemist in the City, you may discard the Ruby to gain 3 gold. |
| Treasure Chest | Object |  |  | – | 1 | You may discard the Chest during your turn to roll 1 die and gain that much gold. If you have the Treasure Map, you may roll 1 additional die and gain that much gold. |
| Walking Stick | Object |  |  | 5 | 1 | After you roll the die for your move, you may add 1 to the score. |
| Treasure Map ⚠ | Object | | | 5 | 1 | ⚠ 英文页缺失，按波兰语 wiki 回译：Whenever you cash in any Bag of Gold card, gain 1 additional gold. You may discard the Treasure Map at the Crags to gain 2 gold. |

### F.4.6 魔法物品 Magic Object（23 张，22 种）
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Crystal Shard | Magic Object *(Trinket)* |  |  | 5 | 1 | Add 1 to your Craft. |
| Dawnstone | Magic Object *(Trinket)* |  |  | 5 | 1 | Place 2 lives on this card. Whenever you lose a life, you may discard 1 life from the Dawnstone instead. The Dawnstone crumbles to the discard pile once both lives have been discarded. |
| Dragon's Blood *(reprint: City)* | Magic Object *(Trinket)* |  |  | 5 | 1 | You may discard this potion at any time. When you drink it you must lose 1 life, but your Strength value is doubled until the end of the turn. |
| Dragon's Eye | Magic Object *(Trinket)* |  |  | 5 | 1 | You may enslave one Enemy Dragon you encounter instead of attacking it. The Dragon adds its Strength to yours during your next battle, and then soars off to the discard pile along with this card. |
| Dragon's Teeth | Magic Object *(Trinket)* |  |  | 5 | 1 | You may discard the Teeth when you are about to engage in battle. Roll 1 die and add the result to your attack score. |
| Eagle Talon | Magic Object *(Trinket)* |  |  | 5 | 1 | Add 1 to your Strength. |
| Flight Potion *(reprint: City)* | Magic Object *(Trinket)* |  |  | 5 | 1 | You may discard this potion instead of rolling the die for your movement to move to any other space in the same Region. |
| Healing Potion *(reprint: City)* | Magic Object *(Trinket)* |  |  | 5 | 2 | You may discard this potion at any time to heal 1 life or prevent a Follower from being killed. |
| Horns of Power | Magic Object |  |  | 5 | 1 | Add 1 to your Strength and 1 to your Craft. |
| Ice Sceptre | Magic Object *(Trinket)* |  |  | 5 | 1 | If you defeat a character in battle or psychic combat and choose to take a life, the character must also miss his next turn. |
| Invisibility Potion *(reprint: City)* | Magic Object *(Trinket)* |  |  | 5 | 1 | You may discard this potion at any time to evade any creature or character until the end of the turn. |
| Lightning Hammer | Magic Object | Weapon |  | 5 | 1 | Add 1 to your Strength during battle. Whenever you fight more than one Enemy at the same time, you may add 3 to your Strength instead of 1. |
| Luckstone | Magic Object *(Trinket)* |  |  | 5 | 1 | Place 2 fate on this card. Whenever you pay a fate, you may discard 1 fate from the Luckstone instead. The Luckstone crumbles to the discard pile once both fate have been discarded. |
| Magic Helmet | Magic Object | Armour |  | 5 | 1 | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 5 or 6, the Helmet protected you and you did not lose that life, though you still lost the battle. |
| Magic Mace | Magic Object | Weapon |  | 5 | 1 | Add 2 to your Strength during battle. |
| Magic Shield | Magic Object | Armour |  | 5 | 1 | If you are defeated in battle and just lost a life, roll 1 die. If you roll a 4, 5, or 6, the Shield protected you and you did not lose that life, though you still lost the battle. |
| Renewal Potion *(reprint: City)* | Magic Object *(Trinket)* |  |  | 5 | 1 | You may discard this potion at any time to discard any of your Spells and then draw an equal number of Spells. |
| Ring of Protection | Magic Object *(Trinket)* |  |  | 5 | 1 | If you are defeated in battle or psychic combat, you may discard the Ring instead of losing a life. |
| Spellbound Potion *(reprint: City)* | Magic Object *(Trinket)* |  |  | 5 | 1 | You may discard this potion at any time to gain 1 Spell, if your Craft allows. |
| Spellstone | Magic Object *(Trinket)* |  |  | 5 | 1 | The Spellstone has 2 Spells (take them from the Spell deck, look at them, and place them on this card). It will cast the Spells whenever you wish (treat the Spells as though you had cast them). The Spellstone crumbles to the discard pile when the last Spell is cast. |
| Spellsword | Magic Object | Weapon |  | 5 | 1 | Add 1 to your Craft during psychic combat. When you use the Spellsword in psychic combat to defeat an Enemy or another character and then cause him to lose a life, you gain 1 Spell, if your Craft allows. |
| Unstable Potion *(reprint: City)* | Magic Object *(Trinket)* |  |  | 5 | 1 | You may discard this potion at any time to roll 1 die: 1) Become a Toad for 3 turns 2) Lose 1 Strength 3) Lose 1 Craft 4) Gain 1 life 5) Gain 1 Craft 6) Gain 1 Strength |

### F.4.7 地点 Place（12 张，11 种）
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Cave | Place |  |  | 6 | 1 | See what you discover inside by rolling 1 die: 1) Cave-in; lose 1 life and discard this card 2) Attacked by a Cave Troll with Strength 6 3) Lose your next turn 4) Gain 1 gold 5) Gain 2 gold 6) Gain 3 gold |
| Eagle's Nest | Place |  |  | 6 | 1 | Place this card on the Mountain Pass. The first character to visit may climb to the nest and collect the Talisman that the Eagle left behind. Discard the Eagle’s Nest once the Talisman has been collected. |
| Gong of War | Place |  |  | 6 | 1 | You may summon 1 character from any Region to fight. Place the character on this space and attack him as if you had encountered him (by battle, or by psychic combat if you are permitted). Once the Gong has been used, it crumbles to the discard pile. |
| Icy Path | Place |  |  | 6 | 1 | The Icy Path will remain here for the rest of the game. Roll 1 die: 1) Lose your next turn 2) Move 3 spaces counter-clockwise 3) Move 3 spaces counter-clockwise 4) Move 3 spaces clockwise 5) Move 3 spaces clockwise 6) Immediately take another turn |
| Narrow Path | Place |  |  | 6 | 1 | The Narrow Path will remain here for the rest of the game. Roll one die for yourself, and one for each of your Followers. If a 1 or 2 is rolled for yourself, lose 1 life. If a 1 or 2 is rolled for a Follower, it is killed. |
| Pool of Fortitude | Place |  |  | 6 | 1 | Place a total of 2 Strength and 2 life here when revealed. You may drink at the Pool once per visit and either gain 1 Strength or gain 1 life by taking the appropriate counter. When all 4 counters have been taken, the Pool vanishes to the discard pile. |
| Rock Face | Place |  |  | 6 | 1 | The Rock Face will remain here for the rest of the game. Roll 2 dice. If the score is less than the combined total of your Strength and Craft, you climb the Rock Face successfully. If the score is equal to or higher, you must either lose 1 life or discard 1 Follower. |
| Rune Gate *(reprint: Dungeon/City)* | Place |  |  | 6 | 2 | On your next turn, instead of your normal move, you may teleport to any other faceup Rune Gate or any Runes space. Once the Rune Gate has been used, it vanishes to the discard pile. |
| Sky Haven | Place |  |  | 6 | 1 | The Sky Haven will remain here for the rest of the game. You may heal up to your life value and replenish fate up to your fate value at the cost of one gold each. |
| Stream of Knowledge | Place |  |  | 6 | 1 | Place a total of 2 Craft and 2 life here when revealed. You may drink at the Stream once per visit and either gain 1 Craft or gain 1 life by taking the appropriate counter. When all 4 counters have been taken, the Stream vanishes to the discard pile. |
| Well of Life | Place |  |  | 6 | 1 | Place a total of 2 fate and 2 life here when revealed. You may drink at the Well once per visit and either gain 1 fate or gain 1 life by taking the appropriate counter. When all 4 counters have been taken, the Well vanishes to the discard pile. |

## F.5 冒险牌（12 张，7 种）
🏔 = 高地限定图标（[EN] 页注 “can only be used if the Highland board is in use”）。
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Earth Elemental 🏔 | Enemy | Elemental | C5 | 3 | 1 | It will remain here until it is killed. If you are defeated, in addition to losing 1 life, you are dragged down to the Highland Entrance. |
| Eyrie Vanguard 🏔 | Event |  |  | 1 | 2 | Take the top 3 cards from the Highland deck without looking at them or changing their order, and place them on top of the Adventure deck. Then discard this card. |
| Landslide 🏔 | Event |  |  | 1 | 2 | Move your character to the Highland Entrance or to any faceup Mountain Trail. The Landslide then rolls off to the discard pile. |
| Magic Gateway 🏔 | Event |  |  | 1 | 1 | You stumble across a magical portal. Roll 2 dice. If the score is equal to or less than your Craft, you may avoid the portal. If it is higher, you are teleported to the Lost City. The Magic Gateway then vanishes to the discard pile. |
| Mountain Trail 🏔 | Place |  |  | 6 | 2 | The Mountain Trail will remain here for the rest of the game. On your next turn, instead of your normal move, you may move to the Highland Entrance. |
| Roc 🏔 | Enemy | Animal | S5 | 2 | 2 | It will remain here until it is killed. If you are defeated, in addition to losing 1 life, the Roc drops you in the Mountain Pass. |
| Rune Gate *(reprint: Dungeon/City)* | Place |  |  | 6 | 2 | On your next turn, instead of your normal move, you may teleport to any other faceup Rune Gate or any Runes space. Once the Rune Gate has been used, it vanishes to the discard pile. |

## F.6 法术（10 张，5 种）
| Spell | # | Text |
|---|---|---|
| Eyes of the Hawk | 2 | Cast on yourself after you have rolled a die for your move. You may move any number of spaces up to your die roll, instead of moving the full distance as indicated by the die roll. |
| Lightning Bolt | 2 | Cast at any time on any character. That character is stunned (may do nothing apart from negating this Spell with Counterspell) for the duration of that turn. |
| Mind Steal | 2 | Cast on another character at any time. Look at that character's Spells and take one of your choice. |
| Simulacrum | 2 | Cast on yourself when you are about to engage in battle or psychic combat. Resolve the attack as normal, except that if your attack score is less than your opponent’s, you are not defeated and the attack is considered a stand-off instead. |
| Soul Shatter | 2 | Cast on any character or creature who you are about to engage in psychic combat. If cast on a character, he loses 2 lives. If cast on a creature, it is killed. Enemies killed may be taken as trophies. |

数据里的施放时机：Eyes of the Hawk “在你掷完移动骰后对自己施放”；Lightning Bolt “随时对任意角色施放”；Mind Steal “随时对另一名角色施放”；Simulacrum “在你即将进行战斗或灵能战斗时对自己施放”；Soul Shatter “在你即将与某名角色或某个生物进行灵能战斗时，对其施放”。

## F.7 圣物 Relic（4 张）
[RB] 第 12 页 Relic Lore 对应：Dreadwing（巨型猛禽坐骑）、Rage Talon（鹰王的武器）、Windlord Amulet（护符首饰）、Arnkell（图腾头饰）。
| Card | Type | Sub | Stat | Enc | # | Text |
|---|---|---|---|---|---|---|
| Arnkell | Magic Object |  |  | 5 | 1 | Instead of moving normally, you may discard Arnkell to teleport to any space in the same Region. You must ditch any Followers before you move. |
| Dreadwing | Follower |  |  | 5 | 1 | You may roll 2 dice and add them together to determine how far you move. If you roll the same result on both dice for your move, you may teleport to any space in the same Region instead. |
| Rage Talon | Magic Object | Weapon |  | 5 | 1 | Add 2 to your Strength during battle. If you defeat another character and force him to lose a life, the character cannot use Armour to prevent the loss of life. |
| Windlord Amulet | Magic Object | Weapon |  | 5 | 1 | Add 2 to your Craft during psychic combat. If you defeat another character and force him to lose a life, the character cannot use Armour to prevent the loss of life. |

## F.8 角色（6）与替代结局（3）
| Character | Start | Align | S | C | Life | Fate | Abilities |
|---|---|---|---|---|---|---|---|
| Alchemist | City | Neutral | 2 | 4 | 4 | 3 | ① You begin the game with 5 gold. ② During your turn, you may alchemise any Objects you have into gold. Discard the chosen Objects and gain 1 gold for each Object and 3 gold for each Magic Object. ③ During your turn, you may alchemise any gold you have into potions. For each gold you discard you may replenish 1 fate, heal 1 life, or gain 1 Spell, if your Craft allows. You may alchemise Objects into gold and alchemise gold into potions during the same turn. |
| Highlander | Crags | Neutral | 4 | 2 | 4 | 2 | ① You need not roll the die in the Crags or the Chasm unless you wish to. If you choose to roll, you must accept the result. ② Whenever you land on the Hills, you may draw two Adventure Cards, instead of one, but you must encounter both cards. If there is a card already on the Hills when you land there, you may draw a second card, but you must encounter both cards. ③ Whenever you are about to engage in battle, you may charge and add 2 to your attack score. If you charge, you must miss your next turn recovering your wits. |
| Rogue | Tavern | Neutral | 3 | 3 | 4 | 4 | ① Whenever you fight more than 1 Enemy at the same time, you may roll 1 die and add the result to your attack score. ② Whenever you defeat a character in battle or psychic combat and choose to take a gold, you may take all of his gold instead. ③ Whenever you visit the Tavern, Mystic, or Enchantress, you may roll 2 dice and choose one of the results to use. |
| Sprite | Forest | Good | 1 | 5 | 4 | 1 | ① You begin the game with 2 Spells. ② During the game, you always have at least 2 Spells. (Whenever casting a Spell reduces your total to less than 2, draw another Spell immediately to replace it). ③ You may evade creatures and characters in the Woods and Forest. |
| Valkyrie | Ruins | Good | 3 | 4 | 4 | 3 | ① You may add 1 to your attack score during battle. ② You may visit the Graveyard as if you were of evil alignment. ③ Whenever a Follower is killed, you may resurrect it and keep it as your Follower instead of allowing it to be placed on the discard pile. You may only resurrect each Follower once per turn. |
| Vampiress | Graveyard | Evil | 3 | 3 | 5 | 3 | ① When you attack another character, you may choose to make the attack psychic combat. You may not do this when you are attacked by another character . ② Whenever you visit the Graveyard, you may heal up to your life value. ③ You may take any 1 Follower from a character that you land on. ④ During your turn, you may drain the lifeforce from any of your Followers. Discard the chosen Followers and gain 1 life for each. |

起点映射：City o12、Crags o8、Tavern o18、Forest o22、Ruins o20、Graveyard o2。Alchemist 起始 5 金币（`gold: 5`），Sprite 起始 2 个法术（`spells: 2`），其余照常 1 金币、无法术。

| Ending | Variant | Text |
|---|---|---|
| Battle Royale | Standard | All characters that do not have a Talisman, except for the character who first entered the Crown of Command, lose the game. All characters that have a Talisman are immediately placed on the Crown of Command. The character who first entered the Crown of Command must choose a character to attack. The winner of the attack must force the loser to lose a life; he cannot choose to take an Object or gold instead. The winner of the attack then chooses any other character to attack (the loser cannot be chosen unless he is the only other character remaining). If the attack is a stand-off, the same characters fight again. Characters must continue attacking each other in this manner until only one character remains. The last character remaining wins the game! When a character attacks, he may choose to fight in battle or psychic combat. He may not choose when he is attacked by another character. |
| Eagle King | Standard | S12/C12/Life 4. A character on the Crown of Command must choose whether to attack the Eagle King using Strength or Craft. Each time he defeats the Eagle King, he must remove one of the Eagle King’s lives and immediately attack him again. If a character has a stand-off or is defeated, his turn ends and he must immediately move to the Crags. If a character removes the Eagle King’s last life, he wins the game! If there are no characters on the Crown of Command, the Eagle King heals all his lives. |
| Hand of Doom | Standard | A character on the Crown of Command must roll 1 die for the Hand of Doom during each of his turns: 1) All characters are killed, – all players lose the game. 2-3) Lose 1 life. 4-5) Choose one character; that character is killed. If all other characters are killed, you win the game! 6) All other characters are killed – you win the game! Characters on the Crown of Command cannot encounter each other; they must roll 1 die for the Hand of Doom instead. |

## F.9 ⚠ 不确定点
1. **Treasure Map（高地版）英文卡页缺失**，[EN] 只在 Treasure Chest 文字里提到它；文字按 [PL]（“Za każdym razem, kiedy wymieniasz dowolną kartę mieszka złota, otrzymujesz 1 sztukę złota więcej. Możesz odrzucić mapę skarbów na Skałach, aby otrzymać 2 sztuk złota.”）回译。“karta mieszka złota” 理解为 Bag of Gold 牌，“Skały” = Crags；遭遇编号 5、非饰品，均取自 [PL]。需要 R4 实卡复核。
2. **Felclaw 的遭遇编号**：[EN] 和 [PL] 都写 1（同类 “either” 敌人 Eastern Dragon 在 Frostmarch 也是 1），数据照录。
3. **Treasure Chest（高地版）**：[EN] 页没有遭遇编号，[PL] 写 5，按物品惯例记 5。
4. **Windlord Amulet 子类型**：[EN] 和 [PL] 都把它归为 Weapon（加的是灵能战斗技巧）。数据照录 `sub: 'weapon'`，这意味着它会占用“只能用一件武器”的名额——是否是原卡就印了 Weapon 关键字未见实卡。
5. **Ice Elemental 子类型**：高地卡类目和 [EN] Frostmarch 类目都是 Elemental，但本项目 Frostmarch 数据按 Spirit 录入（见 E.13-6）。高地重印 `ice_elemental_h` 改用 `elemental`，两处不一致需要统一。
6. **Unstable Potion**：City 数据（取自 5 版）写“变成蟾蜍 1 回合”，[EN] 高地版写 “Toad for 3 turns”。高地重印按 [EN] 改为 3 回合；City 版是否也应为 3 回合未核实。
7. **冒险牌拆分**：Eyrie Vanguard / Roc / Earth Elemental / Rune Gate 在冒险牌堆和高地牌堆各几张，只有 [PL] 清单给出；与总数 12 / 142 吻合。
8. **Highland Entrance 文字**：[EN] 只写 Draw 1 Card；图上的 “To the Crags” 是路牌，数据里附注“（通往峭壁）”。
9. **The Ridgeway / Ruined Mine 格子文字**与 [IMG] 一致；Ruined Mine 第 3 项 “Lost for 1 turn” 按“失去下一回合”理解。
10. **Highlander 的 Hills 能力**原文用 “Adventure Cards”；在高地丘陵上按 [RB] 改为高地牌。
11. **鹰王复活**：[RB] “The Eternal Guardian” 只说复活后满力量 / 技巧；同一回合连续到达的情况没有说明。
12. **矩形**：拐角格（山脊道、山口、失落之城）是 L 形，`HIGHLAND_RECTS` 取外接矩形，与相邻格有少量重叠（测试保证各格中心不落在别的格里）。

## F.10 实现要点（需要引擎改动）
- **类型**：`RegionId` 已加 `'highland'`；`DeckId` 已加 `'highland' | 'relic'`；`needsBoard` 扩为 `'dungeon' | 'highland'`；`CardSub` 没有新增（`elemental` 已有）。`src/data/index.ts` / `board.ts` 尚未接入 `HIGHLAND_CARDS` / `HIGHLAND_CHARACTERS` / `HIGHLAND_SPACES`。
- **版图连接**：o8（峭壁）↔ h1（入口），进入花 1 步、自愿；h1 逆行走出到 o8 后若有剩余步数，自选外域方向；路径 `HIGHLAND_NEXT` / `HIGHLAND_PREV`（双向可选，不同于城市的单向环路）；到达 h29 强制停下。
- **鹰王之巢**：固定敌人鹰王（S8 / C8，`EAGLE_KING`），自选战斗 / 灵能战斗，不能回避，不能由随从 / 法术 / 物品代打；胜：随机抽圣物（牌堆空则无）+ 移到外域或中域任意格并遭遇；平 / 负：移到峭壁并结束回合；鹰王每次都满血复活。
- **圣物牌堆**：开局不洗入任何牌堆；圣物被弃掉时移出游戏（`HIGHLAND_RELICS`）。失落之城 12 点也给圣物。
- **高地牌替代冒险牌**：在高地区域，所有“抽冒险牌”（格子、牌、能力：Prophetess、Astrologer、Highlander、Fez / Whiskers 等）改抽高地牌；Volcanic Eruption 的“冒险牌”也指本区域的高地牌。
- **Eyrie Vanguard**：把高地牌堆顶 3 张原序放到冒险牌堆顶（跨牌堆转移，高地牌会在外域 / 中域被遭遇——引擎要能遭遇非冒险牌堆的牌，并把它们弃回高地弃牌堆）。
- **抽牌格的三种规则**：补足型（`draw`）、“即使已有也抽 1 张”（绝壁、山口，`HIGHLAND_ALWAYS_DRAW`）、回合结束清空（绝壁）。
- **特殊格子**：山脊道（强盗：交出全部金币或与 S6 战斗）、废弃矿井（S6 洞穴巨魔 / C5 亡灵临时敌人）、冰川（2 骰 < 力量 + 技巧 → 移到任意区域任意丘陵，否则失去下一回合）、山口（下回合不正常移动而是掷骰：再遭遇 / 正常移动 / 去失落之城）、瀑布（三选一）、失落之城（2 骰 11 项表；“迷路”直到移动骰 4–6；从购买牌堆任选武器 / 盔甲；圣物）、冰桥（1 骰 − 随从数 ≤ 0 即死；掷前可抛弃随从）。
- **移动类效果**：“顺 / 逆时针”在高地 = 顺 / 逆箭头；Avalanche（逆移 3 格，沿途角色失去下一回合、牌弃掉）、Tumbling Boulder（逆移 6 格，沿途角色失去 1 命、牌弃掉）——“移动的事件牌”需要沿路径逐格结算；Icy Path、Tuskgore、Shiver Nymph 按箭头移动；Harpy / Roc / Earth Elemental 落败后送到指定格（落败移动不遭遇，立即结束回合）；Landslide / Mountain Trail / Magic Gateway 从主版图送进高地；Tracker（移到本区域任意正面朝上的敌人）；Sage Owl / Eyes of the Hawk（可少走）；Treasure Hunter（经过有物品的格可停下）；Trailblazer（高地内 2 骰择一）；Walking Stick（移动骰 +1）；Dreadwing（2 骰相加，对子可传送本区域任意格）；Arnkell（弃掉传送，须先抛弃所有随从）；Wildlander（不移动，原地重新遭遇）；Vagabond（移动骰 1 立即结束回合）；Glacier → 任意区域任意丘陵（包括主版图 o5 / o14 / m3）。
- **放置到指定格**：Eagle's Nest 放到山口（护符）；Hermit 掷骰放到 6 个格之一（含主版图诅咒林地 / 峭壁）；Rumour of Riches 在指定格放 3 金币（含主版图绿洲、峭壁）——格子需要能存放金币；Highland Raiders 把随从囚禁在山脊道（格上放随从牌，别人可以拿走？[RB] 未说明，⚠）。
- **新关键字 / 计数器**：饰品不占携带上限（`HIGHLAND_TRINKETS`）；宝石（`HIGHLAND_GEMS`：在城市格炼金术士处或 Prospector 处卖钱；Treasure Map 兑换 Bag of Gold 额外 +1）；磁石必须拿且占 2 格（数据 `mods.capacity: -1`）；Dawnstone / Luckstone 牌上放生命 / 命运计数；Pool of Fortitude / Stream of Knowledge / Well of Life 各 4 个计数器、每次来访拿 1 个；Spellstone 牌上存 2 个法术。
- **战斗相关**：Felclaw（力量 / 技巧都是 6，按角色属性强制战斗方式，`either: true`）；Amphiptere / Mountain Dragon / Skyfall Sentry / Storm Caller 战前判定失去生命；Falconer 不能回避；Windlasher 不受法术影响；Carrion Crows 落败弃光战利品；Lightning Hammer / Rogue 多敌人加成；Clansman 灵能 −2；Dragon's Teeth、Highlander 冲锋（+2，失去下一回合）；Beastmaster / Dragon's Eye 收服动物 / 龙，下一场战斗加其力量；Friendly Giant 代打（S6 或 C3），胜后须抛弃在当前格；Magic Helmet（5–6）/ Magic Shield（4–6）护甲判定；Ring of Protection 弃戒免伤；Ice Sceptre 夺命时附带失去下一回合；Rage Talon / Windlord Amulet 无视盔甲；Spellsword 灵能胜并致伤得法术；Simulacrum 把落败改成平局；Soul Shatter 灵能战斗前秒杀生物 / 角色失去 2 命；Gong of War 召唤任意区域角色来战。
- **法术**：Lightning Bolt（目标本回合被击晕，只能用反制术）；Mind Steal（看对手法术并拿走 1 个）；Guru（从法术弃牌堆任选，再洗混）；Spellweaver（抽 3 留 1）；Sprite 至少保持 2 个法术；Ymir's Glow 补满。
- **遭遇顺序**：Magpie 把格上物品的遭遇编号视为 1。
- **角色能力**：Alchemist（回合中物品 → 金币：普通 1、魔法 3；金币 → 命运 / 生命 / 法术）；Highlander（峭壁 / 深渊可不掷；丘陵抽 2 张都要遭遇；冲锋）；Rogue（多敌人 +1 骰；击败角色拿全部金币；酒馆 / 神秘人 / 女魔法师 2 骰择一）；Sprite（森林 / 树林回避）；Valkyrie（战斗攻击 +1；按邪恶阵营拜访墓地；随从被杀可复活，每回合每名一次）；Vampiress（攻击角色可选灵能；墓地回满生命；拿走所停格角色的 1 名随从；吸随从回血）。
- **结局**：Eagle King（S12 / C12 / 4 命，王冠上连续攻击，失败去峭壁，无人在王冠时回满）；Battle Royale（无护符者出局，有护符者全部传送王冠，轮流攻击直到剩 1 人）；Hand of Doom（王冠上每回合掷骰：全灭 / 失 1 命 / 指定 1 人死 / 其他人全死）。`HIGHLAND_REVEALED_ONLY` 为空。
- **美术**：`scripts/artgen/prompts-highland.json` 收录 108 张新卡 + 6 名角色的提示词；重印牌（`_h`）、冒险牌复本（`*_adv`、`rune_gate_h_adv`，与高地牌堆版同图）和结局卡不出图。客户端卡牌页需要同时过滤 `_h` 和 `_adv` 复本。

# Part G — The Woodland（林地，2014，区域版图）

> 调研日期：2026-11-30。实现文件：`src/data/woodland-board.ts`（版图，w1–w29）、`src/data/woodland.ts`（pack `'woodland'`）、`src/client/game/woodland-layout.ts`（格子矩形）、`test/woodland.test.ts`、美术提示词 `scripts/artgen/prompts-woodland.json`。版图图片 `public/art/board/woodland.webp`（1550×1365，已裁切、遮罩并旋转 180°，文字朝上；原图 `art-src/board/woodland.png`）。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则书 The Woodland（1j1ju.com PDF，16 页，文本提取） | 组件数量、进出林地、移动、林地牌替代冒险牌、光明 / 黑暗命运、命运之缚、路途、天命牌、天命之约、替代结局、饰品、角色标记、可选规则 |
| [EN] | talismanwiki.com（经 Wayback Machine 存档）林地相关的 156 个页面：卡牌页和 14 个格子页 | 全部卡面文字、数值、张数；格子文字。**命运之缚的 ☀ / ☾ 图标在文本提取中丢失**（只剩行首 “ : ”） |
| [PL] | wiki.magiaimiecz.eu（波兰语，Galakta 译本）“Las” 类目 158 页；论坛 forum.magiaimiecz.eu t=3482 的逐张内容清单（103 / 10 / 5 / 14 / 20 / 5 / 3） | 交叉核对张数、林地 / 冒险牌堆拆分；**命运之缚图标**（`Jasna Strona Losu.png` = ☀、`Ciemna_Strona_Losu.png` = ☾）；补上 [EN] 缺页的 Bog 格子 |
| [RU] | Talisman Digital Edition 俄语 wiki 56 页 | 路途 / 天命 / 结局交叉核对；Faerie Gate、Cut the Thread、Forge Destiny 的图标顺序（与 [PL] 一致） |
| [IMG] | `art-src/board/woodland.png`（= woodland.webp） | 格子顺序、箭头方向、格子文字核对、矩形测量 |

**张数核对**：[PL] 清单与 [RB] 组件表一致——林地牌 103、冒险牌 10、路途 20、天命 14、法术 5、结局 3、角色 5。[EN] 把 Faerie Trod 的林地牌堆和冒险牌堆合并计为 4（[PL]：林地 2 + 冒险 2）。林地牌堆按类型：事件 12、敌人 37、陌生人 14、随从 8、物品 7、魔法物品 13、地点 12，共 93 种 / 103 张。敌人子类型（张数）：妖精 Fae 19、动物 10、龙 2、怪物 2、元素 1、灵体 1、邪教徒 1、诺伦 Norn 1；力量敌人 19（遭遇编号 2）、技巧敌人 18（遭遇编号 3）。

**重印牌**（id 加 `_w`，文字取自已有数据）：Lion、Unicorn、Bandit（基础版）；Centaur、Herbalist、Lucky Charm（Frostmarch）；Dryad、Pool of Fortune、Black Unicorn（Reaper）；Rune Gate（Dungeon）；Leprechaun（陌生人）、Luck Fairy、Pool of Fortitude、Well of Life（Highland）。Bandit / Lion / Black Unicorn 在 [EN] 有单独的 “(Woodland)” 页（Bandit 页注 “slightly different card text”），但效果与本项目已有数据相同；[PL] 清单也把 Bandit、Lion 与基础版算作同一张牌。Black Unicorn 在 Reaper 数据里按灵体录入，林地版按 [EN] 是动物（`sub: 'animal'` 覆盖）。
**其他扩展的牌**：Personal Journal、Whetstone（Cataclysm）、Tranquil Glade、Woodland Drake（Dragon，Woodland Drake 的 [EN] 页注 “slightly different card text”）在本项目尚未收录的扩展里，暂用本名 id。冒险牌堆的 Faerie Trod 用 `faerie_trod_adv`。天命牌 id 前缀 `the_`。

## G.1 组件 [RB]
1 块林地版图；103 张林地牌；10 张冒险牌；20 张路途牌（Path）；14 张天命牌（Destiny，光明 7、黑暗 7）；5 张法术；3 张替代结局；5 张角色卡和人偶；角色标记：5 个隐秘小径（Hidden Path，斥候）、3 个图腾之灵（Totem Spirit，图腾战士）、3 个传送门（Portal，地脉行者）、6 个蜘蛛（Spider，蛛后；一面 Web 蛛网、一面 Crawler 爬蛛）、5 个生长（Growth，古橡；红 / 蓝两面）。

> 规则书第 3 页组件图里的 “Web Crawler” 是蜘蛛标记两面的标签，**不是**替代结局；林地的 3 张结局是 Wanderlust、War of Seasons、Judged by Fate（[PL] 清单、[EN]、[RU] 一致）。

**开局**：版图放在主版图森林（Forest）旁；路途牌堆洗混，翻开 3 张明牌放在旁边；林地牌堆、天命牌堆洗混；使用林地角色的玩家拿走角色卡上说明的标记；可选随机抽 1 张替代结局放到谕令王冠。角色和结局卡可以不放版图单独使用（卡上另有说明的除外）；不用版图时，带林地限定图标的冒险牌抽到即弃掉重抽。

## G.2 规则要点 [RB]
- **林地图标**：所有林地牌带扩展符号；部分冒险牌标题旁另有**林地限定图标**，只有用林地版图时才用（数据：`needsBoard: 'woodland'`）。
- **进入**：林地只连主版图的森林（o22）。从森林**直接移到林地入口**算 1 步，移动点数要够；自愿。妖精之门 / Oberon's Gate 等牌也可能把角色送进林地。
- **移动**：照常掷 1 骰。每格印有箭头指向天命之约；可以顺或逆箭头，但只能沿路径，不能横穿文字框（“不能从沼泽地直接走到妖精环”）。卡牌说“顺时针”= 顺箭头（深入），“逆时针”= 逆箭头（走出）。
- **离开**：某些林地牌直接送出；抵达天命之约；从林地入口逆箭头走出到森林，若还有移动点数，自选外域顺 / 逆时针继续。
- **示例**（[RB] 第 6–7 页）：① 图腾战士在村庄（o0）掷 5，逆时针 → 田野 → 森林 → 林地入口 → 树林 → 停在**林间空地**（w3）。② 在该林间空地顺箭头掷 4，停在**女巫树**（w7）。③ 逆箭头掷 4 → 树林 → 入口 → 森林 → **平原（o21）或田野（o23）**。
- **林地牌**：在林地区域要抽牌时一律抽林地牌（即使写的是“冒险牌”）；在林地遭遇的牌提到冒险牌时，改为作用于林地牌。
- **光明 / 黑暗命运**（取代基础规则的命运；可用于任何对局）：命运标记一面金色（光明）、一面深蓝（黑暗）。
  - 每次掷骰最多花 1 点命运重掷 1 颗骰，适用于：移动骰、攻击骰、卡牌 / 格子要求的掷骰；重掷后必须接受，同一颗骰不能再被重掷；多骰掷骰只能重掷其中 1 颗；不能为生物的掷骰花命运。
  - **光明命运只能重掷自己角色刚掷的骰；黑暗命运只能重掷别的角色刚掷的骰**。掷骰者可以先用光明命运重掷，然后别人才能用黑暗命运逼他重掷。
  - 开局命运按命运值拿，每点自选光明或黑暗。“恢复（replenish）”只能补到命运值；“获得（gain）”可以超过命运值。获得 / 恢复时自选朝向，除非指明光明 / 黑暗。
  - 放在牌上的命运只是标记，不算光明也不算黑暗；从牌上拿走或花费时可以当作任意一种。
- **命运之缚（Fatebound）**：卡面 ☀（光明之缚效果）或 ☾（黑暗之缚效果）符号后面的文字。
  - **光明之缚**（光明 > 黑暗）：遭遇的牌必须结算 ☀ 效果；自己的物品 / 随从 / 法术只能用 ☀ 效果。
  - **黑暗之缚**（黑暗 > 光明）：同理用 ☾ 效果。
  - **无缚**（两者相等且 > 0）：忽略所有命运之缚效果，自己的物品 / 随从 / 法术也不能用。
  - **无命运**（命运为 0）：遭遇的牌必须结算**卡面靠下的那条**命运之缚效果；自己的物品 / 随从 / 法术不能用。
  - 事件、敌人、陌生人、地点上的命运之缚效果在遭遇时结算（另有说明除外，如 Fomorian 在被击败时）；物品、随从、法术按牌上说明结算。
  - 数据约定：`text` 先写普通文字，再按卡面顺序写 “☀光明：…” 和 “☾黑暗：…”（常量 `LIGHTBOUND` / `DARKBOUND`；`WOODLAND_FATEBOUND` 列出 40 种）。“卡面靠下的那条” = 文字里**后出现**的那条。
- **路途（Paths）**：角色在自己回合以任何方式进入林地，移动结束时必须从 3 张明牌路途中拿 1 张；在别人回合进入则立即拿。拿走后从路途牌堆补 1 张明牌，始终保持 3 张。离开该区域时弃掉路途牌。持有路途时必须遵守其**旅途（Travel）效果**；抵达天命之约时结算其**天命（Destiny）效果**，然后弃掉路途牌。数据：`deck: 'path'`，`text` = “旅途：…\n天命：…”。
- **天命牌（Destiny）**：获得后正面朝上放在游戏区，永久生效；不算物品 / 法术 / 随从，不能被抛弃、偷走、卖掉或交易（除非效果明确提到天命牌）；数量不限；**角色死亡后传给玩家的新角色**。“获得天命”= 抽天命牌堆顶 1 张（可选规则 Choose Your Destiny：改为翻找任选）。光明 / 黑暗见 `WOODLAND_DESTINY_SIDE`（名字后标“（光明）/（黑暗）”）。
- **天命之约（Meeting with Destiny）**：路径最后一格，到达必须停下；结算路途牌的天命效果；之后若仍在此格，离开林地移到森林。没有路途牌时（例如路途已被弃掉）只移到森林（⚠ 规则书未明说）。
- **替代结局**（[RB] 第 12 页）：明置 / 暗置变体照旧；明置变体移除带“暗置”图标的牌，暗置变体移除带“明置”图标的牌；★ 条目影响所有角色。
- **其他**：饰品（Trinket）不占携带上限；角色死亡时移除其所有标记；“顺 / 逆时针”在林地 = 顺 / 逆箭头；**有技巧值的动物**（白牡鹿、图腾熊、斯基泰独角兽、黑独角兽）不受“针对有力量的动物”的效果影响（吟游诗人不能魅惑它们，但它们仍不攻击他）。
- **可选规则**（第 14–15 页）：Choose Your Destiny（获得天命时任选）；Destiny Bound（不用光明 / 黑暗命运，开局每人抽 1 张天命，按光明 / 黑暗天命张数决定命运之缚，“光明 / 黑暗命运”一律读作“命运”）；Fight or Flight（在林地只能顺时针移动，除非卡 / 格要求或“逃离林地”）；Fleeing the Woodland（掷移动骰后宣布逃离，必须一路逆时针直到回到主版图）。

## G.3 林地版图格子（[EN] 格子页 + [IMG]，顺序按箭头）
L 形：右侧三列竖臂（插画在左、竖排文字框在右），下方三排横带（文字框在下），左上角空白。林地入口在最内侧第 1 列顶端，紧挨主版图森林（图上有 “To the Forest” 路牌）。路径：第 1 列向下（到拐角妖精环）→ 横带上排向左 → 中排向右（到拐角沼泽地）→ 第 2 列向上 → 第 3 列向下（到拐角秘境幽谷）→ 底排向左到天命之约（左下角）。

| id | Space | 位置（箭头方向） | 文字 [EN]/[IMG] |
|---|---|---|---|
| w1 | Woodland Entrance 林地入口 | 第 1 列 ↓ | DRAW 1 CARD — Do not draw a card if there is already one in this space.（版图另有 “To the Forest” 路牌） |
| w2 | Woods 树林 | 第 1 列 ↓ | DRAW 1 CARD — Do not draw a card if there is already one in this space. |
| w3 | Glade 林间空地 | 第 1 列 ↓ | DRAW 1 CARD — Do not draw a card if there is already one in this space. |
| w4 | Faerie Ring 妖精环 | 第 1 列 ↓（拐角，接上排） | REPLENISH 1 FATE AND ROLL 1 DIE — 1) Cursed; lose all of your fate 2) Enchanted; lose 1 turn 3) Attacked; lose 1 life 4) Welcomed; heal 1 life 5) Blessed; gain 1 fate 6) Favoured; draw 1 Spell |
| w5 | Thicket 灌木丛 | 上排 ← | DRAW 2 CARDS — If there are any cards already in this space, draw only enough to take the total to two. |
| w6 | Woods 树林 | 上排 ← | 同上 |
| w7 | Witch Tree 女巫树 | 上排 ← | ROLL 1 DIE — If you roll evens, move that many spaces clockwise. If you roll odds, move that many spaces counterclockwise. |
| w8 | Glade 林间空地 | 上排 ←（末格 ↓ 转入中排） | 同上 |
| w9 | Thicket 灌木丛 | 中排 → | 同上 |
| w10 | Woods 树林 | 中排 → | 同上 |
| w11 | Crossroads 十字路口 | 中排 → | ROLL 2 DICE — If the score is less than your combined Strength and Craft, move to the Woods in any Region. Otherwise, discard your Path and draw a new one. |
| w12 | Glade 林间空地 | 中排 → | 同上 |
| w13 | Dense Forest 密林 | 中排 → | DRAW 3 CARDS — If there are any cards already in this space, draw only enough to take the total to three. |
| w14 | Swampland 沼泽地 | 中排 →（拐角，接第 2 列） | DRAW 1 CARD — Draw 1 card even if there are already any cards in this space. On your next turn, instead of your normal move, roll 1 die: 1-3) Trapped in the Swamp; encounter this space again. 4-6) Move 1 space. |
| w15 | Glade 林间空地 | 第 2 列 ↑ | 同上 |
| w16 | Woods 树林 | 第 2 列 ↑ | 同上 |
| w17 | Bog 泥沼 | 第 2 列 ↑ | DRAW 1 CARD — Draw 1 card even if there are already any cards in this space. Subtract 1 from each of your die rolls while on this space, to a minimum of 1.（[EN] 无页面，按 [IMG] / [PL]） |
| w18 | Thicket 灌木丛 | 第 2 列 ↑（顶端 → 第 3 列） | 同上 |
| w19 | Faerie Village 妖精村落 | 第 3 列 ↓ | GAIN 1 FATE AND DRAW 1 CARD — Do not draw a card if there is already one in this space. |
| w20 | Glade 林间空地 | 第 3 列 ↓ | 同上 |
| w21 | Blasted Heath 焦枯荒原 | 第 3 列 ↓ | DRAW 1 CARD — Do not draw a card if there is already one in this space. You cannot spend fate while on this space. |
| w22 | Dense Forest 密林 | 第 3 列 ↓ | 同上 |
| w23 | Faerie Village 妖精村落 | 第 3 列 ↓ | 同上 |
| w24 | Mystic Glen 秘境幽谷 | 第 3 列 ↓（拐角，接底排） | EXPLORE THE GLEN — Roll 2 dice. Draw a number of cards equal to the difference between each die result. If you roll doubles, teleport to the Swampland or the Faerie Ring. If there are already any cards in this space, draw only enough to take the total to a number of cards equal to the difference between each die result. |
| w25 | Bog 泥沼 | 底排 ← | 同上 |
| w26 | Thicket 灌木丛 | 底排 ← | 同上 |
| w27 | Mab's Lair 玛布的巢穴 | 底排 ← | CONFRONT QUEEN MAB — Queen Mab has Strength 10 and Craft 10. You must fight her in either battle or psychic combat. She adds 3 to her Attack Score for each Destiny you have. If you win, gain a Destiny. |
| w28 | Dense Forest 密林 | 底排 ← | 同上 |
| w29 | Meeting with Destiny 天命之约 | 底排 ←（终点） | FACE YOUR DESTINY — Resolve the Meeting with Destiny effect on your Path card. Then, if you are still on this space, move to the Forest. |

**核对**：林间空地 5、树林 4、灌木丛 4、密林 3、妖精村落 2 与 [EN] 一致；泥沼 2（[EN] 缺页，[PL] “Trzęsawisko” 2 格，[IMG] 两处可见）；其余各 1，共 29 格。[RB] 三个示例全部吻合（入口 = 第 1 格、林间空地 = 第 3 格；w3 + 4 = 女巫树；森林两侧是平原 o21 / 田野 o23）；沼泽地 w14 与妖精环 w4 在图上相邻、路径上相隔 10 格。逐格箭头在 [IMG] 放大后确认（第 1 列 ↓、上排 ←、上排末格 ↓ 转入中排、中排 →、第 2 列 ↑、第 2 列顶端 → 转入第 3 列、第 3 列 ↓、底排 ←）。

**抽牌格**：入口 / 树林 / 林间空地 / 妖精村落 / 焦枯荒原“没有牌才抽 1 张”（`draw: 1`）；灌木丛补到 2；密林补到 3；泥沼和沼泽地“即使已有牌也抽 1 张”（`draw: 1` 只作标记，`WOODLAND_ALWAYS_DRAW`）；秘境幽谷按两骰之差补足（没有 `draw`）。

## G.4 林地牌堆（103 张，93 种）
Stat 列：S = 力量、C = 技巧。卡面印有 Trinket 关键字的写作 *(Trinket)*。Enc = 遭遇编号。☀ = 光明之缚效果、☾ = 黑暗之缚效果（[EN] 原文丢失图标，按 [PL] 恢复，顺序即卡面顺序）。

### G.4.1 事件 Event（12 张，9 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Faerie Feast | 妖精盛宴 | Event |  |  | 1 | 1 | All mortals have been invited to attend a feast hosted by King Oberon and Queen Titania. Each lightbound character gains 1 Spell, if his Craft allows. Each darkbound character gains 1 life. Each unbound character gains 1 fate. Each fateless character loses 1 life. The festivities then die down and are placed in the discard pile. |
| Faerie Market | 妖精集市 | Event |  |  | 1 | 2 | Starting with yourself and continuing clockwise, each character must pass 1 Object, Follower or Spell to the character to his right, if able. Then each character must pass 1 life, 1 fate or 1 gold to the character to his right. The Faerie Market then travels on to the discard pile. |
| Faerie Trod | 妖精小径 | Event |  |  | 1 | 2 | You risk fate by travelling a faerie path, not knowing where it might lead. Discard your current Path, if able, and take a new Path from the top of the Path deck. Then discard this card. |
| Greenman | 绿人 | Event |  |  | 1 | 1 | If you are neutral, you gain 1 life. If you are good or evil, you lose 1 life. The Greenman then vanishes off to the discard pile. |
| Mysterious Mist | 神秘迷雾 | Event |  |  | 1 | 1 | Each character in this Region must roll 1 die to see what happens to him: 1) Become a Toad for 3 turns 2) Teleport to the Forest 3) Gain 1 life 4) Replenish all of your fate 5) Gain 1 Spell 6) Teleport to the Mystic Glen The Mist then drifts away to the discard pile. |
| Old Growth | 古木新生 | Event |  |  | 1 | 2 | Draw 3 Woodland Cards and add them to this space. Then discard this card. |
| Skuld | 斯库尔德 | Event |  |  | 1 | 1 | Skuld gives you visions of your future before fading away to the discard pile. Look at the top 10 cards of the Adventure deck without changing their order. For each fate you have, you may discard one of these cards. Then place all remaining cards in a stack in front of you. When you would draw Adventure Cards, draw from these cards instead, until none are available. |
| Tapestry Rewoven | 命运织锦重织 | Event |  |  | 1 | 1 | The Norns have rewoven the Tapestry of Fate and changed the destiny of the world. Each character flips all his fate. Then replace any Alternative Ending you are using with a random hidden Alternative Ending. Take a secret look at the new hidden Alternative Ending and discard this card. |
| Transformed | 变形 | Event |  |  | 1 | 1 | Draw a character at random from the unused character cards, lay it on top of your character card and then discard this card. Treat the new character as your character, using all printed values, special abilities, etc. After 3 turns, you revert back to your original form. Return the new character card to the unused character cards. |

### G.4.2 敌人 Enemy（37 张，32 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Bandit *(reprint)* | 强盗 | Enemy | Monster | S4 | 2 | 1 | A Bandit is marauding in this area. He will not attack if you pay 1 gold. He will remain here until killed. |
| Big Bad Wolf | 大坏狼 | Enemy | Animal | S6 | 2 | 1 | This beast can swallow its victims with one bite. If you are defeated by the Big Bad Wolf, you must ditch one of your Followers. It will remain here until killed. |
| Black Unicorn *(reprint)* | 黑独角兽 | Enemy | Animal | C7 | 3 | 1 | If you defeat the Black Unicorn in psychic combat, you may keep it as a Follower instead of a trophy. While the Black Unicorn is your Follower, add 1 to your Strength and 1 to your Craft. It will remain here until defeated. |
| Boggart | 博格特 | Enemy | Fae | S3 | 2 | 1 | This treacherous fae can drive any person to ruin in a fortnight. ☾ Lose 1 gold. ☀ Lose all of your gold. He will remain here until killed. |
| Breeze Sylph | 微风精灵 | Enemy | Fae | S2 | 2 | 2 | Gracefully riding on the lightest breeze, this fae will remain here until defeated. ☀ Gain 1 light fate. ☾ Lose 1 dark fate. |
| Brownie | 布朗尼 | Enemy | Fae | C3 | 3 | 1 | This fae brings prosperity to the lucky and ruin to those who violate his bewildering code of conduct. ☀ Gain 1 gold. ☾ Lose 1 gold. He will remain here until defeated. |
| Coblynau | 科布林瑙 | Enemy | Fae | S4 | 2 | 1 | This fae is causing disaster for miners and travellers in the area. Draw 1 Adventure Card: ☾ If it is an Object or Place, add it to this space. ☀ If it is an Enemy or Stranger, add it to this space. Otherwise, discard it. He will remain here until killed. |
| Earthbreaker | 裂地者 | Enemy | Elemental | S8 | 2 | 1 | If you are defeated by the Earthbreaker, discard a faceup Place, Object or Stranger in this Region. It will remain here until killed. |
| Fae Witch | 妖精女巫 | Enemy | Fae | C2 | 3 | 1 | The Fae Witch rolls 2 dice for her attack roll and uses the highest result. If she rolls doubles, you are turned into a slimy, little Toad for 3 turns. She will remain here until killed. |
| Fomorian | 弗摩尔巨人 | Enemy | Monster | S7 | 2 | 1 | This hideous giant delights in displaying his might. If you defeat him, instead of taking him as s trophy: ☾ Gain 1 Strength and leave him faceup on this space. ☀ Discard him. If you are unbound, take him as a trophy as normal. |
| Forest Goat | 森林山羊 | Enemy | Animal | S2 | 2 | 2 | An imposing Forest Goat stubbornly refuses to leave this area. It will remain here until killed. |
| Knocker | 敲矿精 | Enemy | Fae | C4 | 3 | 1 | The knocking of this fae can lead a man to great fortune, or sound his ruin. Draw 1 Adventure Card: ☀ If it is an Object or Follower, add it to this space. ☾ If it is an Enemy or Place, add it to this space. Otherwise, discard it. He will remain here until killed. |
| Lion *(reprint)* | 狮子 | Enemy | Animal | S3 | 2 | 1 | A Lion is preying on everything in this area. It will remain here until killed. |
| Naiad | 那伊阿得 | Enemy | Fae | C5 | 3 | 2 | She sits by the still waters, enticing mortals to their doom. During psychic combat with the Naiad: ☀ Add 2 to your Craft. ☾ Subtract 2 from your Craft. She will remain here until killed. |
| Puca | 普卡 | Enemy | Fae | S1 | 2 | 1 | The clever Puca is a bringer of both good fate and bad. She is causing much mischief in the area. ☀ All characters gain 1 fate. ☾ All characters lose 1 fate. She will remain here until killed. |
| Red Cap | 红帽 | Enemy | Fae | S4 | 2 | 1 | He seeks blood to stain his horrid red hat. If you are defeated: ☾ Lose 1 additional life. ☀ You are killed. He will remain here until killed. |
| Rusalka | 鲁萨尔卡 | Enemy | Fae | S5 | 2 | 2 | The Rusalka drowns her victims in swift-running rivers. During battle with the Rusalka: ☾ Add 2 to your Strength. ☀ Subtract 2 from your Strength. She will remain here until killed. |
| Scythian Unicorn | 斯基泰独角兽 | Enemy | Animal | C5 | 3 | 1 | Fierce, stubborn and pure, its horn is said to have healing properties. If you defeat the Unicorn, heal 1 life. It will remain here until killed. |
| Servant of Mab | 玛布的仆从 | Enemy | Spirit | C6 | 3 | 1 | This entity of twisted fate is bent on devouring the threads of destiny. If you are defeated by this Enemy, lose 1 Destiny and each other character must: ☾ Lose all of his dark fate. ☀ Lose all of his light fate. It will remain here until killed. |
| Shaefoal | 妖驹 | Enemy | Animal | S4 | 2 | 1 | This creature strikes terror in even the bravest of hearts. If you are defeated, in addition to losing 1 life, move 4 spaces counterclockwise. It will remain here until killed. |
| Sidhe | 希德 | Enemy | Fae | C4 | 3 | 1 | She will answer any insult with the edge of her gossamer blade. If you are defeated: ☀ Lose 1 additional life. ☾ You are killed. She will remain here until killed. |
| Sluagh | 斯鲁亚 | Enemy | Fae | C4 | 3 | 1 | This dark fae is travelling the land, seeking the souls of the innocent to carry with it to damnation. If you are defeated by the Sluagh: ☾ Kill 1 of your Followers. ☀ Kill all of your Followers. It will remain here until killed. |
| Storm Sylph | 风暴精灵 | Enemy | Fae | C2 | 3 | 2 | Dancing among the storm clouds, she is a harbinger of dark times and a bringer of woe. ☾ Gain 1 dark fate. ☀ Lose 1 light fate. She will remain here until killed. |
| Thieving Piskies | 偷窃小精灵 | Enemy | Fae | C3 | 3 | 1 | If you defeat this Enemy, instead of taking it as a trophy, move it to a space containing a character. That character must ditch one of his Objects. |
| Totem Bear | 图腾熊 | Enemy | Animal | C3 | 3 | 1 | This bear fiercely defends the Woodland from all intruders. It will remain here until killed. |
| Vassal of Mab | 玛布的附庸 | Enemy | Cultist | C1 | 3 | 1 | This hollow-minded mortal serves the mad whims of Queen Mab. ☀ Lose 1 Strength. ☾ Lose 1 Craft. He will remain here until killed. |
| Verdandi | 薇儿丹蒂 | Enemy | Norn | C6 | 3 | 1 | The Norn who weaves the fate of the present appears to test your destiny. Use your fate instead of your Craft when in psychic combat with her. If you defeat Verdandi, gain a Destiny instead of taking her as a trophy. She will remain here until defeated. |
| Webspinner Spider | 织网蛛 | Enemy | Animal | S5 | 2 | 1 | When you enter the space with the Webspinner Spider, you must end your movement. It will remain here until killed. |
| White Stag | 白牡鹿 | Enemy | Animal | C2 | 3 | 1 | The White Stag brings luck, both good and bad. ☀ Gain 1 dark fate. ☾ Gain 1 light fate. It will remain here until defeated. |
| Woodland Drake | 林地幼龙 | Enemy | Dragon | C6 | 3 | 1 | If the Dragon is encountered in the Woods, add 3 to its attack roll. It will remain here until killed. |
| Wyrd Dragon | 宿命之龙 | Enemy | Dragon | S5 | 2 | 1 | Touched by the magic of the fae, the Wyrd Dragon is as wild as it is dangerous. If you defeat the Wyrd Dragon: ☾ Gain 1 fate. ☀ Gain 1 Spell, if your Craft allows. It will remain here until killed. |
| Wyrdling | 宿命异种 | Enemy | Fae | S6/C6 | 2 | 1 | An aberration of destiny, it is hungry to devour your fate. If you are unbound, your turn immediately ends; otherwise: ☾ Lose all of your dark fate and fight the Wyrdling in psychic combat. ☀ Lose all of your light fate and fight the Wyrdling in battle. It will remain here until killed. |

### G.4.3 陌生人 Stranger（14 张，14 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Archdruid | 大德鲁伊 | Stranger |  |  | 4 | 1 | The Archdruid seeks one who promotes balance in the world. To the first neutral character landing here, he will grant one of the following wishes before moving on to the discard pile: Gain 1 Spell, Strength, Craft, gold, life, or fate; or teleport to any other space in this Region. |
| Baba Yaga | 芭芭雅嘎 | Stranger |  |  | 4 | 1 | An old woman reveals herself as Baba Yaga, the most wicked of all witches. Roll 1 die to see what curse she lays on you. Add 1 to the result for each fate you have: 1) You are killed 2-3) Become a Toad for 3 turns 4) Kill 1 of your Followers 5) Discard 1 of your Objects 6) Lose 1 life 7) Lose 1 Spell 8+) Lose 1 fate |
| Centaur *(reprint)* | 半人马 | Stranger |  |  | 4 | 1 | Roll 1 die to determine how the Centaur reacts to you: 1-2) Attacks you; lose 1 life 3-4) Ignores you 5-6) Joins you as a Follower; you may discard any Enemy you are about to encounter. The Centaur will then canter off to the discard pile |
| Dryad *(reprint)* | 树精 | Stranger |  |  | 4 | 1 | A Dryad attempts to lure you through a magic portal. Roll 2 dice. If the total is equal to or less than your Craft, discard the Dryad and gain 1 Craft. If it is higher, you are teleported to the Forest. |
| Faerie Godmother | 妖精教母 | Stranger |  |  | 4 | 1 | This kindly faerie will make sure your destiny is set before moving on to the discard pile. ☀ Gain 1 Craft and 1 light fate. ☾ Gain 1 Strength and 1 dark fate. |
| Leprechaun *(reprint)* | 矮妖 | Stranger |  |  | 4 | 1 | The Leprechaun will remain here for the rest of the game. Roll 1 die: 1) Become a Toad for 3 turns 2) Lose all of your gold 3) Lose 1 gold 4) Gain 1 gold 5) Gain 2 gold 6) Roll 1 die and gain that much gold |
| Luck Fairy *(reprint)* | 幸运仙子 | Stranger |  |  | 4 | 1 | The Luck Fairy will remain here for the rest of the game. Roll 1 die: 1) Become a Toad for 3 turns 2) Lose all of your fate 3) Lose 1 fate 4) Replenish 1 fate 5) Replenish 2 fate 6) Replenish fate up to your fate value |
| Oberon | 奥伯龙 | Stranger |  |  | 4 | 1 | The King of the Fae grants you a brief audience. ☾ Gain 1 Strength and take 1 Follower or Object from another character. Oberon then dismisses you and moves on to the discard pile. ☀ Lose all of your light fate, lose half of your lives (rounded up), and discard 1 Object or Follower. |
| Puck | 帕克 | Stranger |  |  | 4 | 1 | The jester of the fae court is always ready to play the trickster. He might just play a trick on you before running off to the discard pile. ☾ Choose a darkbound character. ☀ Choose a lightbound character. If you are unbound or fateless, you must choose yourself instead. The chosen character is turned into a slimy little Toad for 3 turns. |
| Queen Mab | 玛布女王 | Stranger |  |  | 4 | 1 | The fickle Queen Mab rips apart your destiny, weaving it into something tattered and mad before vanishing to the discard pile. Discard all of your Destiny cards and gain 1 Destiny. Then: ☾ Lose 1 life for each light fate you have, and lose all of your dark fate. ☀ Lose 1 life for each dark fate you have, and lose all of your light fate. |
| Titania | 提泰妮娅 | Stranger |  |  | 4 | 1 | The Queen of the Fae blesses you with her presence. ☀ Gain 1 Craft, 2 lives, and your full complement of Spells. Titania then bids you farewell and moves on to the discard pile. ☾ Lose all of your dark fate, lose half of your lives (rounded up), and discard all of your Spells. |
| Toad King | 蟾蜍王 | Stranger |  |  | 4 | 1 | The King of all Toads welcomes you to its kingdom. If you are a Toad, you revert back to normal and gain 1 Strength or 1 Craft. If you are not a Toad, you are turned into a slimy, little Toad for 3 turns and the Toad King hops 3 spaces counterclockwise. |
| Urdr | 乌尔德 | Stranger |  |  | 4 | 1 | The Norn of the past will remain here for the rest of the game, reminding you of what you once were. ☀ Set your life to your life value. ☾ Set your fate to your fate value. Then move to your starting space. |
| Wise Willow | 智慧柳树 | Stranger |  |  | 4 | 1 | An ancient Willow resides here, seeking to trade knowledge. If you have 5 or more Craft, you may look at the top 3 cards of the Adventure deck. If you do, choose 1 card to put on top of the deck and 1 to put at the bottom of the deck. You immediately encounter the remaining card. |

### G.4.4 随从 Follower（8 张，8 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Baba Yaga's Hut | 芭芭雅嘎的小屋 | Follower |  |  | 1 | 1 | When you walk into the hut, it sprouts chicken legs and starts running! You must take it as a Follower. Instead of rolling for your movement, you must always move 5 spaces. Discard this Follower when you cross the Storm River, either by bridge, raft or ferry. |
| Fetch | 生魂替身 | Follower |  |  | 5 | 1 | When you are required to lose 1 or more life, fate, Strength, or Craft, or to discard one or more of your Objects, Followers or Spells, you may discard the Fetch to ignore that effect. |
| Herbalist *(reprint)* | 草药师 | Follower |  |  | 5 | 1 | Whenever you land on the Forest or Woods, you may heal 1 life. |
| Kelpie | 凯尔派水马 | Follower |  |  | 5 | 1 | ☀ Add your Craft value to your Strength during battle. ☾ You may roll 2 dice and add them together to determine how far you can move. |
| Leanan | 丽安南 | Follower |  |  | 5 | 1 | This beautiful fae seeks your love and will act as your muse even as she slowly drains your life. Whenever you gain Strength or Craft, gain 1 fate and lose 1 life. ☾ Add 2 to your Strength. ☀ Add 2 to your Craft. |
| Piskie Companion | 小精灵伙伴 | Follower |  |  | 5 | 1 | ☀ When you spend light fate to reroll a die, you may add 1 to the final result. ☾ When another character spends dark fate to reroll one of your dice, you may add 1 to the final result. |
| Undine | 温蒂妮 | Follower |  |  | 5 | 1 | ☾ When another character is about to cross the Storm River by bridge, raft or ferry, you may discard the Undine to immediately end his turn without him crossing the River. ☀ Instead of moving normally, you may discard the Undine to cross the Storm River as if you were using a Raft. |
| Unicorn *(reprint)* | 独角兽 | Follower |  |  | 5 | 1 | Add 1 to your Strength and 1 to your Craft. |

### G.4.5 物品 Object（7 张，6 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Elven Bow | 精灵弓 | Object | Weapon |  | 5 | 1 | Add 1 to your Strength during battle. If you lose a battle by 2 or less, it is considered a stand-off instead. |
| Lucky Charm *(reprint)* | 幸运符 | Object |  |  | 5 | 1 | You may discard the Charm when you are about to make a die roll. You choose which result on the die to use instead of rolling it. |
| Lucky Coin *(Trinket)* | 幸运币 | Object |  |  | 5 | 2 | Other characters cannot spend dark fate during your turn. You may discard the Coin at any time to gain 1 gold. |
| Personal Journal *(Trinket)* | 私人日志 | Object |  |  | 5 | 1 | When you turn in trophies for Strength and Craft, reduce the amount of Strength or Craft you need by 1. |
| Token of Promise *(Trinket)* | 承诺信物 | Object |  |  | 5 | 1 | If you have no fate at the start of your turn, you may replenish 1 fate. Discard this card at any time to gain 1 fate. |
| Whetstone *(Trinket)* | 磨刀石 | Object |  |  | 5 | 1 | Add 1 to your Strength in battle if you are using a Weapon. |

### G.4.6 魔法物品 Magic Object（13 张，13 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Book of Binding | 缚灵之书 | Magic Object |  |  | 5 | 1 | When you defeat a Fae, instead of taking it as a trophy, you may put 1 dark fate or 1 light fate on this card and gain 1 Spell, if your Craft allows. ☾ Increase your life value and fate value by 1 for each dark fate on this card. ☀ Increase your Spell limit by 1 for each light fate on this card. |
| Faerie Wand | 妖精魔杖 | Magic Object |  |  | 5 | 1 | At the start of your turn, you may: ☾ Spend 1 dark fate to look at another character's Spells and take one of your choice, if your Craft allows. ☀ Spend 1 light fate to gain 1 Spell, if your Craft allows. |
| Love Potion *(Trinket)* | 爱情药水 | Magic Object |  |  | 5 | 1 | Discard this card at any time to take 1 Follower from a character in your space. If losing that Follower forces that character to ditch any of his Objects, you may take any of those ditched Objects as well. |
| Lugh's Cloak | 卢格的斗篷 | Magic Object |  |  | 5 | 1 | No character with less than 5 Craft may have Lugh's Cloak. When you encounter a Stranger or an Event, you may choose to be unaffected by it. |
| Mab's Charm *(Trinket)* | 玛布的护身符 | Magic Object |  |  | 5 | 1 | You may spend 1 dark fate to reroll the attack roll of an Enemy in battle or psychic combat with another character. You may spend 1 light fate to reroll the attack roll of an Enemy in battle or psychic combat with you. |
| Mask of the Moon *(Trinket)* | 月之面具 | Magic Object |  |  | 5 | 1 | ☀ Once during your turn, you may flip one of your light fate. ☾ Once during your turn, you may flip one of your dark fate. |
| Nuadu's Torc | 努阿达的项环 | Magic Object |  |  | 5 | 1 | No character with less than 5 Strength may have Nuadu's Torc. Add 1 to your Strength. You cannot lose your Strength or be turned into a Toad. |
| Oberon's Bow | 奥伯龙之弓 | Magic Object |  |  | 5 | 1 | The magic arrows fired from this bow can travel many leagues and strike with unerring accuracy. ☾ After moving, you may spend 1 dark fate to choose a character in your space or within 4 spaces of you. That character loses 1 life. ☀ Ditch this card. |
| Scales of Balance | 平衡天秤 | Magic Object |  |  | 5 | 1 | No good or evil character may have the Scales of Balance. At the start of your turn, you may do one of the following: Gain 1 Spell if you have no Spells; change 1 Strength into 1 Craft (or vice versa); change 1 fate into 1 life (or vice versa). |
| Stone of Lia Fal | 利亚法尔之石 | Magic Object |  |  | 5 | 1 | The Stone is imbued with a single Destiny (draw a Destiny and put it faceup on this card). You count as having the Destiny on this card. |
| Sword of Destiny | 天命之剑 | Magic Object | Weapon |  | 5 | 1 | No character without a Destiny may have the Sword of Destiny. Add 3 to your attack roll in battle or psychic combat. |
| Titania's Wand | 提泰妮娅的魔杖 | Magic Object |  |  | 5 | 1 | The Wand is enchanted with a single Spell (draw a Spell from the Spell deck and put it faceup on this card). ☀ Once per round, you may spend 1 light fate to cast the Spell on this Object without discarding it (treat the Spell as though you had cast it). ☾ Ditch this card. |
| Verdant Talisman | 翠绿护符 | Magic Object |  |  | 5 | 1 | You may only enter the Valley of Fire if you have one of the fabled Talismans. Increase your life and fate values by 1. |

### G.4.7 地点 Place（12 张，11 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Faerie Mound | 妖精丘 | Place |  |  | 6 | 1 | A burial site sacred to the good folk. When you visit the Mound, search the Woodland discard pile for a Fae and: ☀ Take it as a trophy ☾ Place it on top of the Adventure or Woodland deck. If you are unbound, place that Fae on your space instead. |
| Mab's Gate | 玛布之门 | Place |  |  | 6 | 1 | Roll 1 die to see where you are teleported to. For each fate you have, you may add 1 to the result: 1-2) Chasm 3-4) Black Knight 5-6) Forest 7-8) Stay here 9-10) Mab's Lair 11+) Valley of Fire |
| Oberon's Gate | 奥伯龙之门 | Place |  |  | 6 | 1 | If you are unbound, teleport to the Forest. Otherwise, on your next turn, instead of moving normally: ☾ You may teleport to any space with a faceup Enemy not in the Inner Region. ☀ The character to your left teleports you to any space not in the Inner Region. |
| Pool of Fortitude *(reprint)* | 坚毅之池 | Place |  |  | 6 | 1 | Place a total of 2 Strength and 2 life here when revealed. You may drink at the Pool once per visit and either gain 1 Strength or gain 1 life by taking the appropriate counter. When all 4 counters have been taken, the Pool vanishes to the discard pile. |
| Pool of Fortune *(reprint)* | 幸运之池 | Place |  |  | 6 | 1 | Place a total of 4 fate here when revealed. You may bathe in the Pool once per visit and take 1 fate from the Pool. When all 4 have been taken, the Pool of Fortune drains away to the discard pile. |
| Riddle Stone | 谜语石 | Place |  |  | 6 | 1 | You may roll dice equal to your Craft value. For any doubles you get, draw 1 Spell and then discard down to your Spell limit. The Riddle Stone then crumbles away to the discard pile. If you get no doubles, then discard all of your Spells and the Riddle Stone stays on this space. |
| Rune Gate *(reprint)* | 符文门 | Place |  |  | 6 | 2 | On your next turn, instead of your normal move, you may teleport to any other faceup Rune Gate or any Runes space. Once the Rune Gate has been used, it vanishes to the discard pile. |
| Titania's Gate | 提泰妮娅之门 | Place |  |  | 6 | 1 | If you are unbound, teleport to the Forest. Otherwise, on your next turn, instead of moving normally: ☀ You may teleport to any space with a faceup Object not in the Inner Region. ☾ The character to your left teleports you to any space not in the Inner Region. |
| Tranquil Glade | 宁静空地 | Place |  |  | 6 | 1 | The Glade will remain here for the rest of the game. You may miss your next turn to heal life up to your life value. |
| Urdarbrunnr | 兀尔德之泉 | Place |  |  | 6 | 1 | It is at this well that the Norns spin the destiny of all things. ☾ Choose a character to lose 1 light fate and you gain 1 dark fate. ☀ Choose a character to lose 1 dark fate and you gain 1 light fate. You may spend either 5 light fate or 5 dark fate to gain a Destiny. |
| Well of Life *(reprint)* | 生命之井 | Place |  |  | 6 | 1 | Place a total of 2 fate and 2 life here when revealed. You may drink at the Well once per visit and either gain 1 fate or gain 1 life by taking the appropriate counter. When all 4 counters have been taken, the Well vanishes to the discard pile. |

## G.5 冒险牌（10 张，5 种）
🌳 = 林地限定图标（`needsBoard: 'woodland'`；⚠ 来源里都没有图标信息，按“是否离不开林地版图 / 林地牌堆 / 路途牌堆”推断：Master of Fate 只涉及命运，判为无图标）。
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN]（☀/☾ 按 [PL] 图标恢复） |
|---|---|---|---|---|---|---|---|
| Faerie Host 🌳 | 妖精大军 | Event |  |  | 1 | 2 | A great and glorious host of fae has marched out from the Woodland, bringing with them many wonders and dangers. Take the top 10 cards of the Woodland deck without looking at them or changing their order, and place them on top of the Adventure deck. Then discard this card. |
| Faerie Trod 🌳 | 妖精小径 | Event |  |  | 1 | 2 | You risk fate by travelling a faerie path, not knowing where it might lead. Discard your current Path, if able, and take a new Path from the top of the Path deck. Then discard this card. |
| Master of Fate | 命运主宰 | Event |  |  | 1 | 2 | It has been left to you to decide the fate of the world. All characters gain either 1 dark fate or 1 light fate. You choose which type of fate each character gains. Then discard this card. |
| Faerie Glade 🌳 | 妖精空地 | Place |  |  | 1 | 2 | The fae inhabit this place, inviting you to join in their mad and merry dance. When encountered, draw 1 Woodland Card and add it to this space. |
| Faerie Gate 🌳 | 妖精之门 | Place |  |  | 6 | 2 | ☀ Teleport to any other space in this Region. ☾ The character to your left teleports you to any space not in the Inner Region. If you are unbound, teleport to the Faerie Ring instead. |

## G.6 法术（5 张，3 种）
| Spell | 中文名 | # | 施放时机 | Text [EN] |
|---|---|---|---|---|
| Cut the Thread | 断线术 | 3 | 在另一名角色花费命运时，对其施放 | Cast on another character when he spends a fate. ☀ The effect of that fate is cancelled and you replenish all your fate. ☾ The effect of that fate is cancelled and that character loses all of his fate. |
| Forge Destiny | 铸命术 | 1 | 在任意角色的回合开始时，对其施放 | Cast on any character at the start of his turn. ☀ Pay 2 light fate to have that character draw 1 Destiny card. ☾ Pay 2 dark fate to force that character to discard one of his Destiny cards. |
| Rejuvenation | 回春术 | 1 | 在你的回合开始时对自己施放 | Cast on yourself at the start of your turn. Heal all of your lives and replenish all of your fate. You may then discard any of your Objects, Followers, or Spells. |

## G.7 路途牌 Path（20 张）
数据文字只保留“旅途：…\n天命：…”两行，卡面引言（Flavour）只记在这里。
| Path | 中文名 | Travel（旅途） | Destiny（天命） | Flavour |
|---|---|---|---|---|
| Clear Path | 坦途 | When rolling for movement, you may roll 2 dice and add them together to determine how far you can move. | When you reach the Meeting with Destiny space, move to any space not in the Woodland or Inner Region. | "The way is wide and open, and you make very good time in your travels". |
| Dangerous Path | 险途 | Subtract 2 from your attack roll during battle and psychic combat. | When you reach the Meeting with Destiny space, fight Queen Mab in either battle or psychic combat. She has a Strength and Craft of 10. If you defeat her, gain a Destiny. Then move to the Warlock's Cave. | "Danger greets you at every turn, every beast more fierce than the last, every spirit eagerly seeking your life". |
| Ill-fated Path | 不祥之途 | You cannot gain or replenish fate. | When you reach the Meeting with Destiny space, if you have fate equal to or greater than your fate value, gain a Destiny. | "The old woman warns you against travelling down this particular road, shrouded in a dark fog. Despite the woman's ominous words, you head down the road and soon find that the warning was quite justified". |
| Mage's Path | 法师之途 | Add 2 to your Craft. | When you reach the Meeting with Destiny space, fight Queen Mab in battle. She has a Strength equal to twice your Craft. If you defeat her, gain a Destiny. | "Shrouded in a shimmering mist, you feel yourself grow in power as you travel". |
| Mystic Path | 秘法之途 | At the start of your turn, if you do not have a Spell, you may draw 1 Spell, if your Craft allows. | When you reach the Meeting with Destiny space, fight Queen Mab in psychic combat. She has a Craft of 6. If you defeat her, draw 3 Spells and then discard down to your Spell limit. | "Flickering lights follow you as you travel, occasionally forming into glowing, arcane formulae". |
| Path of Burdens | 重负之途 | Your Object carrying limit is reduced by 2. | When you reach the Meeting with Destiny space, you may discard one of your Magic Objects to gain a Destiny. Then move to any space in the Outer Region. | "As you walk, a great weigth settles on your shoulders and even the lightest possessions feel like boulders". |
| Path of Folly | 愚行之途 | Whenever you roll 1 or more dice, subtract 1 from the result, to a minimum of 1. | When you reach the Meeting with Destiny space, gain a Destiny. Then move to any space in the Outer or Middle Region. | "It is less a path and more a tumble down a hill, a leaky boat down a stream, a wrestling match with a blackberry thicket". |
| Path of Fortune | 财运之途 | When you roll 4,5 or 6 for your movement, you may gain 1 gold. | When you reach the Meeting with Destiny space, you may pay 5 gold to gain a Destiny. | "Within the first few steps of your journey, a hidden cache of coins. By the next day, your bags are filled with wealth that would be the envy of kings". |
| Path of Glory | 荣耀之途 | Whenever you win a battle or psychic combat, either heal 1 life or replenish 1 fate. | When you reach the Meeting with Destiny space, you may discard 3 trophies to gain a Destiny. | "Vitality emanates from your body and fate guides your steps. No matter where you go, glory illuminates your path and the multitudes marvel at your deeds". |
| Path of Greed | 贪婪之途 | Your Object carrying limit is increased by 2. | When you reach the Meeting with Destiny space, take one Object or all gold from another character. Then move to the City. | "As you travel, you notice that everyone you meet seems to be better off than you, carrying great treasures and bags filled with gold. If only you had such riches, then your life would be complete". |
| Path of Respite | 休憩之途 | You may miss your turn to heal up to 2 lives. | When you reach the Meeting with Destiny space, lose all of your lives but 1 and gain a Destiny. Then move to the Tavern. | "Cosy inns and friendly hosts frequent your journey, giving you plenty of time to rest and recover from your woes". |
| Path of Wisdom | 智慧之途 | When turning in trophies to gain Strength or Craft, reduce the number of Strength or Craft points you need by 1. | When you reach the Meeting with Destiny space, gain 1 Strength or 1 Craft. | "A subtle insight overtakes you as you walk and you feel that enlightenment awaits you at the end of your journey". |
| Path of the Determined | 坚毅之途 | Instead of your normal move, you only move 1 space. | When you reach the Meeting with Destiny space, gain a Destiny and a Talisman. Then move to the Portal of Power. | "This path is long and full of terrors, but with dedication and perseverance you know that the journey will be worth it in the end". |
| Path of the Seelie | 光明宫廷之途 | At the start of your turn, you may replenish 1 light fate. | When you reach the Meeting with Destiny space, fight King Oberon in battle. He has a Strength of 7 and adds 1 to his Strength for each light fate you have. If you defeat him, gain a Destiny. | "You see the fleeting form of Queen Titania before you and feel her blessing upon the path you have chosen, for good fortune follows in her wake". |
| Path of the Unseelie | 黑暗宫廷之途 | At the start of your turn, you may replenish 1 dark fate. | When you reach the Meeting with Destiny space, fight Queen Titania in psychic combat. She has a Craft of 7 and adds 1 to her Craft for each dark fate you have. If you defeat her, gain a Destiny. | "King Oberon stands before you with a stern gaze, commanding you to serve him for a time in exchange for a portion of his dark power". |
| Runebound Path | 符文缚途 | You cannot cast Spells. No Spells will affect you, other than the Command Spell. | When you reach the Meeting with Destiny space, each character must discard all of his Spells. If 3 or more Spells are discarded, gain a Destiny. Then move to any Runes space. | "Glowing runes are etched along your path, and you feel magic being drained away from the world around you". |
| Secret Path | 隐秘之途 | You may evade creatures with a Strength or Craft of 5 or higher. | When you reach the Meeting with Destiny space move to any Woods, not in the Woodland. | "Your path is dark and secluded, making it easy to slip by many dangers unseen". |
| Vile Path | 污秽之途 | You cannot gain or heal life. | When you reach the Meeting with Destiny space, if you have lives equal to or greater than your life value, gain a Destiny. Then move to the Cursed Glade. | "You feel sick as a cold dampness covers you, body and soul. Even the slightest scratch festers and the smell of rot is everywhere". |
| Warrior's Path | 战士之途 | Add 2 to your Strength. | When you reach the Meeting with Destiny space, fight Queen Mab in psychic combat. She has a Craft equal to twice your Strength. If you defeat her, gain a Destiny. | "The way is difficult, but invigorating. You feel yourself ready to take on any threat that crosses your path". |
| Wyrd Path | 宿命之途 | Draw a Destiny and put it on this card. You count as having this Destiny for as long as you are on this Path. | When you reach the Meeting with Destiny space, you may pay 4 fate to gain the Destiny on this card. | "Your destiny was set as soon as your foot hit the path. It will not be easy to escape it, but it is your choice to fulfill it". |

## G.8 天命牌 Destiny（14 张：光明 7、黑暗 7）
每张都是“数值 +1 + 命运值 +1”、一个“恢复 / 获得命运”的触发条件、一个“花费命运”的能力，外加引言。力量 / 技巧 +1 写进 `mods`；生命值 / 命运值 +1 需要引擎处理。
| Destiny | 中文名 | 光 / 暗 | Text [EN] |
|---|---|---|---|
| The Blessed | 蒙福者（光明） | Light | Increase your life value by 1. Increase your fate value by 1. When a character prays, you may replenish 1 light fate. Once per round, when you lose a battle or psychic combat, you may spend 1 light fate to make it a stand-off instead. “Weapons will be unable to pierce your holy flesh and the torments of dark spirits will wash over you like water.” |
| The Champion | 勇者（光明） | Light | Increase your Strength value by 1. Increase your fate value by 1. When a character rolls a 6 for his attack roll during battle or psychic combat, you may replenish 1 light fate. You may spend 1 light fate to roll 2 dice during battle or psychic combat and add them together to determine your attack roll. “No enemy will stand in your way, be it a contest of might or magic.” |
| The Enlightened | 开悟者（光明） | Light | Increase your Craft value by 1. Increase your fate value by 1. When a character successfully casts a Spell, you may replenish 1 light fate. At the start of your turn, you may spend 1 light fate to draw 1 Spell and then discard down to your Spell limit. “Arcane knowledge will fill your mind, power forever coursing through your veins.” |
| The Fated | 天选者（光明） | Light | Increase your Craft value by 1. Increase your fate value by 1. When another character replenishes or gains 1 or more fate, you may replenish 1 light fate. You may spend light fate as if it were dark fate. You may spend dark fate as if it were light fate. “Your fate is your own. Do with it what you will.” |
| The Noble | 高贵者（光明） | Light | Increase your Strength value by 1. Increase your fate value by 1. When a Follower is drawn, you may replenish 1 light fate. When another character discards or ditches a Follower, you may spend light fate to take that Follower. “Your noble actions will echo throughout the land and many will flock to your banner.” |
| The Wealthy | 富有者（光明） | Light | Increase your Strength value by 1. Increase your fate value by 1. When a character gains 1 or more gold, you may gain 1 light fate. You may spend light fate as if it were gold. “You will never again want for gold. Wealth will be easily found at every turn.” |
| The Wise | 智者（光明） | Light | Increase your Craft value by 1. Increase your fate value by 1. When an Event is drawn, you may replenish 1 light fate. When drawing Adventure Cards, you may spend 1 light fate to discard any of those cards and draw an equal amount of cards, which you must encounter. “You will grow in discernment and wisdom, joining the ranks of the greatest sages and prophets of this age.” |
| The Cursed | 受诅者（黑暗） | Dark | Increase your Strength value by 1. Increase your fate value by 1. When another character spends dark fate to reroll a die a character just rolled, you may replenish 1 dark fate. When a character spends light fate to reroll a die, you may spend 1 dark fate to cancel the reroll. The light fate is discarded with no effect. “Misfortune will follow in your wake, afflicting all those who cross your path.” |
| The Divisive | 离间者（黑暗） | Dark | Increase your Craft value by 1. Increase your fate value by 1. When you gain a Follower, you may replenish 1 dark fate. Once per round, you may spend 1 dark fate to force a character to ditch 1 Follower of your choice. “Your insidious words will divide audiences, causing friendships to crumble and loyalty to wear away.” |
| The Doomed | 厄运者（黑暗） | Dark | Increase your Strength value by 1. Increase your fate value by 1. When another character loses a battle or psychic combat, you may replenish 1 dark fate. When a character heals or gains 1 or more lives, you may spend 1 dark fate to reduce the number of lives healed or gained by 1. “Death will hound you, leaving corpses wherever you go.” |
| The Dreaded | 骇人者（黑暗） | Dark | Increase your Strength value by 1. Increase your fate value by 1. When you win a battle or psychic combat, you may replenish 1 dark fate. When you are about to engage in battle or psychic combat with a character, you may spend 1 dark fate to force him to lose 1 life. “Even the brave shy away from your presence, while all others flee your approach.” |
| The Immortal | 不朽者（黑暗） | Dark | Increase your life value by 1. Increase your fate value by 1. When another character heals or gains 1 or more lives, you may replenish 1 dark fate. Once per round, you may spend 1 dark fate to prevent the loss of 1 life. “You will make dark bargains for eternal youth, and watch the world around you grow old and die.” |
| The Vagabond | 流浪者（黑暗） | Dark | Increase your Craft value by 1. Increase your fate value by 1. When a character rolls a 1 for his movement, you may replenish 1 dark fate. When a character is about to roll the die for his movement, you may spend 1 dark fate to choose the result instead of rolling. “You will wander the lands with no place to call your own, friendless and alone.” |
| The Void | 虚无者（黑暗） | Dark | Increase your Craft value by 1. Increase your fate value by 1. When another character successfully casts a Spell, you may replenish 1 dark fate. When another character casts a Spell, you may spend 1 dark fate to negate the effects of that Spell, except for the Command Spell. “You will become a void in the tapestry of magic. Magicians and sorceresses will curse your very existence.” |

## G.9 角色（5）与替代结局（3）
| Character | Start | Align | S | C | Life | Fate | Abilities |
|---|---|---|---|---|---|---|---|
| Ancient Oak | Forest | Neutral | 3 | 2 | 4 | 2 | ① You begin the game with 1 Growth token on your character card, with either side faceup. ② Whenever you turn in trophies to gain 1 point of Strength or Craft, you may put a Growth token on your character card instead. You cannot have more than 5 Growth tokens on your character card. ③ For each Growth token on your character card increase your life value by 1. For each Growth token with the red side faceup, increase your Strength value by 1. For each Growth token with the blue side faceup, increase your Craft value by 1. ④ At the start of your turn, you may flip your Growth tokens to any side you wish. ⑤ When you end your turn in the Woods or the Forest, you may either heal 1 life or replenish 1 fate. ⑥ You cannot use Armour or Weapons. |
| Leywalker | Portal of Power | Neutral | 1 | 5 | 4 | 3 | ① You begin the game with 3 Portal tokens on your character card. ② Whenever a character not in the Inner Region casts a Spell, you may place a Portal token from your character card onto his space. ③ Instead of your normal move, you may teleport to any space with one of your Portal tokens. After moving, return that Portal token to your character card. ④ Whenever you land on the Runes and/or on a space with one of your Portal tokens, you may gain 1 Spell, if your Craft allows. ⑤ When you are about to engage in battle, you may discard a Spell to use your Craft instead of your Strength during that battle. |
| Scout | Crags | Good | 3 | 3 | 4 | 3 | ① You begin the game with 5 Hidden Path tokens on your character card. ② When you draw an Enemy, Stranger, or Place, you may place one of your Hidden Path tokens from your character card onto that card. If you do so, draw 1 extra card and add it to your space. ③ You may choose not to encounter cards with Hidden Path tokens on them. Other characters cannot encounter cards with a Hidden Path token on them. They still count as faceup cards in that space. If a card with a Hidden Path token is removed from its space, return that token to your character card. ④ When you roll the die for movement, you may add 1 to the result. ⑤ You need not roll the die in the Chasm, Crags, or Forest unless you wish to. If you choose to roll, you must accept the result. |
| Spider Queen | Cursed Glade | Evil | 2 | 4 | 4 | 3 | ① You begin the game with 6 Spider tokens on your character card. ② At the start of your turn you may place a Spider token from your character card onto any space with a character, with its Web side faceup. ③ When you enter a space with a Web token, you may immediately end your movement. When another character enters a space with a Web token he must immediately end his movement. Whenever a character ends his movement in a space with a Web token, flip the token to its Crawler side. ④ Whenever a character on a space with a Crawler token makes a roll, you may return a Crawler token on his space to your character card to add or subtract 1 from that roll, to a minimum of 1. |
| Totem Warrior | Forest | Neutral | 3 | 3 | 4 | 2 | ① You begin the game with an Axe from the Purchase deck. ② When you defeat an Enemy in battle or psychic combat, put 1 Totem Spirit token on your character card. You cannot have more than 3 Totem Spirit tokens on your character card. ③ After dice are rolled in battle or psychic combat, you may discard 1 Totem Spirit token from your character card to add 1 to your attack score. ④ At the start of your turn, you may discard 1 Totem Spirit token from your character card to either heal 1 life, replenish 1 fate, or gain 1 Spell, if your Craft allows. |

起点映射：Forest o22、Portal of Power m0、Crags o8、Cursed Glade m4。Totem Warrior 开局从购买牌堆拿斧头（`items: ['p_axe']`）；其余照常 1 金币、无法术。

| Ending | Variant | 需要的扩展 | Text |
|---|---|---|---|
| Wanderlust | Revealed（`WOODLAND_REVEALED_ONLY`） | Dungeon + Highland + City + Woodland | In order to use this Alternative Ending, you must be playing with the Dungeon, the Highland, the City, and the Woodland expansions. During set up, instead of setting up the Path deck as normal, shuffle the Path deck and place it next to this card. Whenever a character enters the Dungeon, the Highland, the City, or the Woodland, he draws a random Path Card from the top of the Path deck. The first time a character with a Path resolves the Treasure Room, the Eyrie, the Town Square, or the Meeting with Destiny space, he places his current Path facedown in his play area instead of discarding it. If a character is killed, he keeps all of his facedown Path cards. The first character to reach the Crown of Command with 3 or more facedown Paths in his play area wins the game! |
| War of Seasons | Standard | Woodland（其余部分） | In order to use this Alternative Ending, you must be playing with the rest of the Woodland expansion. When the first character reaches the Crown of Command he places 1 dark fate or 1 light fate on this card. Then each character loses all of his dark fate and all of his light fate, putting it on this card, and moves to the Forest. Instead of encountering the Forest, the character who reached the Crown of Command gains 1 fate and take another turn. If there is any fate on this card when a character reaches the Meeting with Destiny, then instead of resolving the Destiny effect on his Path, he must either attack Oberon in battle or Titania in psychic combat. If he is defeated, he loses all of his fate, moves to the Forest and ends his turn. Oberon has a Strength of 10 and adds 1 to his Strength for each dark fate on this card. Titania has a Craft of 10 and adds 1 to her Craft for each light fate on this card. The first character to defeat Oberon or Titania wins the game! |
| Judged by Fate | Hidden（`WOODLAND_HIDDEN_ONLY`） | — | When revealed, all characters in the Inner Region are teleported to the Portal of Power and your turn immediately ends. Characters cannot enter the Inner Region for the rest of the game. At the start of each character's turn, he must roll 1 die to see what happens to him. He adds 1 to his die roll for each fate he has. 1-2) He is killed 3-4) He loses 1 life 5-6) He loses all of his fate 7+) He loses 1 fate. The last character alive wins the game! |

## G.10 ⚠ 不确定点
1. **命运之缚图标**：[EN] 文本提取丢了 ☀ / ☾，全部按 [PL] wikitext 的图片文件名恢复（40 种牌）；[RU] 只有 Faerie Gate、Cut the Thread、Forge Destiny 三张带图标，与 [PL] 一致。几张反直觉的组合照录：White Stag（☀ 获得黑暗命运 / ☾ 获得光明命运）、Boggart（☾ 失 1 金 / ☀ 失全部金币）、Red Cap（☾ 多失 1 命 / ☀ 被杀）、Sluagh（☾ 杀 1 随从 / ☀ 杀全部）、Rusalka（☾ +2 / ☀ −2）。需要实卡复核。
2. **冒险牌的林地限定图标**：所有来源都没有图标信息。数据按推断：Faerie Host、Faerie Trod、Faerie Glade、Faerie Gate 有（8 张），Master of Fate 没有（2 张）。
3. **Baba Yaga's Hut 遭遇编号**：[EN] 1，[PL] 5（[PL] 还在文字前标 “Przeklęty”= Cursed 关键字，并把弃置写成“可以通过渡河摆脱”）。数据按 [EN] 记 1，未加 Cursed 关键字。
4. **Verdandi 遭遇编号**：[EN] 3，[PL] 1。数据按技巧敌人惯例记 3。
5. **Titania's Gate**：[EN] “the character to your left teleports you”，[PL] 写“右边”。数据按 [EN]。
6. **Wyrdling**：力量 / 技巧都是 6，遭遇编号 2（[EN]/[PL] 一致），数据 `str: 6, craft: 6, either: true`（实际战斗方式由命运之缚决定，不能自选）。
7. **Bog（泥沼）格子**：[EN] 没有页面，文字按 [IMG] 读出，[PL] “Trzęsawisko” 页一致（2 格）。
8. **Trinket**：[EN] 把 Lucky Coin、Token of Promise、Personal Journal 标为 Trinket，[PL] 页面子类型栏没有，但正文首行写 “Drobiazg”；数据按 [EN] 加【饰品】。
9. **Bandit / Lion / Black Unicorn / Woodland Drake 的 “(Woodland)” 页**：[EN] 说 Bandit 与 Woodland Drake 文字“略有不同”。Bandit 的林地文字与本项目基础版数据一致，按重印处理；Black Unicorn 林地版是动物（Reaper 数据是灵体），用 `sub` 覆盖，两处不一致需统一。
10. **Faerie Glade** 是地点但遭遇编号 1（[EN]/[PL] 一致），照录。
11. **路途 / 天命牌的 `type`**：`CardType` 没有对应类型，暂记 `'event'`，靠 `deck` 区分；它们没有遭遇编号。
12. **Scales of Balance** “善良或邪恶角色不能持有”：`CardMods.forbid` 只能填一个阵营，没写 mods，需引擎单独判断（只有中立可持有）。Lugh's Cloak（技巧 < 5 不能持有）、Nuadu's Torc（力量 < 5 不能持有）、Sword of Destiny（没有天命不能持有）同样需要持有条件判断。
13. **Sword of Destiny** “攻击点数 +3（战斗或灵能战斗）” 写成 `mods: { battle: 3, psychic: 3 }`。
14. **天命之约没有路途牌时**（例如 Faerie Trod / 十字路口之后牌堆空了）规则书没说，暂定只移到森林。
15. **矩形**：拐角格（妖精环、沼泽地、秘境幽谷）是 L 形，`WOODLAND_RECTS` 取外接矩形，与相邻格有少量重叠（测试保证各格中心不落在别的格里）。
16. **中文名**：Woodland = 林地，Glade = 林间空地（主版图 Cursed Glade 沿用“诅咒林地”），Fae = 妖精，Destiny = 天命，Path = 路途；Wyrd Dragon / Wyrdling / Wyrd Path 统一用“宿命”。

## G.11 实现要点（需要引擎改动）
- **类型**：`RegionId` 加 `'woodland'`；`DeckId` 加 `'woodland' | 'path' | 'destiny'`；`needsBoard` 扩为 `'dungeon' | 'highland' | 'woodland'`；`CardSub` 加 `'fae' | 'norn'`（客户端子类型中文标签需要补“妖精”“诺伦”）。`src/data/index.ts` / `board.ts` 尚未接入 `WOODLAND_CARDS` / `WOODLAND_CHARACTERS` / `WOODLAND_SPACES`。
- **版图连接**：o22（森林）↔ w1（入口），进入花 1 步、自愿；w1 逆行走出到 o22 后若有剩余步数，自选外域方向；`WOODLAND_NEXT` / `WOODLAND_PREV` 双向；到达 w29 强制停下。可选规则 Fight or Flight / Fleeing the Woodland。
- **光明 / 黑暗命运**（整个游戏的命运系统都要改）：
  - 命运从“数字”改为“光明数 + 黑暗数”；开局按命运值自选分配；获得 / 恢复时自选朝向（指明光明 / 黑暗的除外）；“恢复”上限为命运值（光 + 暗合计），“获得”可超过。
  - 重掷时机：移动骰、攻击骰、卡 / 格要求的掷骰；每颗骰最多重掷一次、多骰只能重掷 1 颗；**光明只能重掷自己的骰，黑暗只能重掷别人的骰**；掷骰者先有机会用光明，然后其他玩家才能用黑暗；生物的掷骰不能重掷。在线 / 离线都需要一个“其他玩家是否花黑暗命运”的响应窗口（类似反制术）。
  - 牌上的命运标记不分光暗（Pool of Fortune、Well of Life、Book of Binding、War of Seasons 例外按牌说明）。
  - “翻面”操作：Tapestry Rewoven（全部翻面）、Mask of the Moon（每回合翻 1 点）。The Fated 可以光暗互用；The Wealthy 光明当金币；Lucky Coin 在你回合他人不能花黑暗；焦枯荒原不能花命运；Cut the Thread 在花命运时打断。
- **命运之缚状态** `fatebound(p)`：`light > dark` → lightbound；`dark > light` → darkbound；`light === dark > 0` → unbound；`light + dark === 0` → fateless。结算：遭遇的事件 / 敌人 / 陌生人 / 地点按状态取 ☀ 或 ☾ 段（fateless 取文字中靠后的一段，unbound 跳过）；自己的物品 / 随从 / 法术只能用与状态一致的段（unbound / fateless 都不能用）。需要逐卡实现的 40 种见 `WOODLAND_FATEBOUND`；状态在结算时实时计算（Wyrdling 先失去命运再战斗）。
- **路途**：三张明牌路途 + 路途牌堆；进入林地（任何方式）在移动结束时选 1 张（别人回合进入则立即选）；离开区域弃掉；旅途效果常驻（2 骰移动、攻击 −2、不能获得 / 恢复命运或生命、技巧 / 力量 +2、携带上限 ±2、所有掷骰 −1、移动 4–6 得金、胜利回复、可放弃回合回 2 命、兑换战利品折扣、每回合只走 1 格、回合开始恢复光 / 暗命运、不能施法也不受法术影响、可回避 ≥5 的生物、身上放 1 张天命视为拥有）；天命效果在 w29 结算（与玛布女王 / 奥伯龙 / 提泰妮娅的固定敌人战斗、获得天命、移动到指定格：林地与内域以外任意格、术士洞穴、外域、外域或中域、城市、酒馆、威能之门、任意符文格、林地以外任意树林、诅咒林地）。Faerie Trod / 十字路口要能换路途。
- **天命牌**：天命牌堆；获得 = 抽顶牌（Choose Your Destiny 可选）；永久、不可偷 / 弃（除 Forge Destiny、Queen Mab、Servant of Mab 明确提到）；死亡后传给新角色；数值加成（力量 / 技巧走 `mods`，生命值 / 命运值 +1 另算）；各自的触发器（祈祷、掷出 6、随从被抽出、事件被抽出、有人获得金币 / 命运 / 生命、有人施法、有人移动掷 1、有人战败……）与花费能力（改平局、2 骰攻击、取消重掷、迫使抛弃随从、减少回复、战前致伤、防止失命、选定他人移动骰、使法术无效、光明当金币、弃换冒险牌）。Stone of Lia Fal / Wyrd Path 上的天命“视为拥有”。Mab's Lair 每张天命 +3。
- **特殊格子**：妖精环（先恢复 1 命运再掷骰 6 项）；女巫树（偶数顺箭头 / 奇数逆箭头移动，可能走出林地）；十字路口（2 骰 < 力量 + 技巧 → 任意区域任意树林，否则换路途）；沼泽地（总抽 1 张；下回合掷骰 1–3 再遭遇此格 / 4–6 移动 1 格）；泥沼（总抽 1 张；在此格每次掷骰 −1，最低 1）；焦枯荒原（不能花命运）；妖精村落（获得 1 命运 + 抽 1）；秘境幽谷（2 骰差值补足抽牌，对子传送到沼泽地或妖精环）；玛布的巢穴（固定敌人玛布女王 S10 / C10，自选战斗方式，每张天命 +3 攻击，胜得天命；`QUEEN_MAB`）；天命之约（强制停下，结算路途天命，然后移到森林）。
- **林地牌替代冒险牌**：在林地区域所有“抽冒险牌”改抽林地牌（Coblynau、Knocker、Skuld、Wise Willow、The Wise、斥候的额外抽牌等）。Faerie Host 把林地牌堆顶 10 张原序放到冒险牌堆顶；Faerie Glade 在外域抽林地牌放到格上；Faerie Mound 从林地弃牌堆找妖精放回冒险 / 林地牌堆顶或放到格上——引擎要能遭遇非冒险牌堆的牌并弃回各自弃牌堆。
- **移动 / 传送类**：“顺 / 逆时针”在林地 = 顺 / 逆箭头（Shaefoal 逆移 4、Toad King 逆跳 3、女巫树）；Webspinner Spider（进入即停）；Baba Yaga's Hut（总是移动 5 格，渡风暴河弃掉）；Kelpie / Clear Path（2 骰移动）；Mab's Gate（1 骰 + 命运数决定传送地点，含玛布的巢穴、烈焰谷）；Oberon's Gate / Titania's Gate（无缚 → 森林；否则下回合传送到有正面朝上敌人 / 物品的格，或由左手玩家传送）；Faerie Gate（本区域任意格 / 左手玩家传送 / 无缚 → 妖精环）；Mysterious Mist（本区域所有角色掷骰，含传送到森林 / 秘境幽谷）；Dryad（传送到森林）；Urdr（回到起始格）；Undine（作为木筏渡河 / 阻止他人渡河）；Oberon's Bow（4 格内射击）；Judged by Fate（内域角色传送到威能之门并封锁内域）。
- **蟾蜍 / 变身**：Fae Witch（两骰取高、对子变蟾蜍）、Puck（按命运之缚选人）、Toad King（蟾蜍复原 +1 力量 / 技巧）、Baba Yaga（1 骰 + 命运数 8 项）、Transformed（3 回合内换成随机未用角色，用其全部数值和能力，之后恢复）、Nuadu's Torc 免疫蟾蜍和失去力量。
- **其他卡牌机制**：Faerie Market（每人向右传 1 件物品 / 随从 / 法术，再传 1 命 / 1 命运 / 1 金）；Skuld（私人冒险牌摞：看顶 10 张、每点命运弃 1 张、之后抽冒险牌先从这摞抽）；Tapestry Rewoven（全员命运翻面 + 把结局换成随机暗置结局并偷看）；Greenman / Archdruid（按阵营）；Wise Willow（技巧 ≥ 5 看顶 3：1 顶 1 底 1 遭遇）；Fetch（弃掉以忽略一次失去）；Leanan（获得力量 / 技巧时 +1 命运 −1 生命）；Piskie Companion（重掷结果 +1）；Elven Bow（输 ≤ 2 改平局）；Lugh's Cloak（可不受陌生人 / 事件影响）；Love Potion（偷随从及其掉落物品）；Mab's Charm（花命运重掷敌人的攻击骰——唯一可以重掷生物骰的效果）；Titania's Wand / Faerie Wand / Book of Binding（牌上存法术 / 命运）；Riddle Stone（掷技巧值颗骰数对子）；Thieving Piskies（被击败后移到他人格并令其抛弃物品）；Earthbreaker（落败弃掉本区域 1 张明牌）；Big Bad Wolf / Sluagh（失去随从）；Red Cap / Sidhe（按命运之缚多失 1 命或被杀）；Verdandi（用命运代替技巧做灵能战斗，胜得天命而非战利品）；Woodland Drake（在树林攻击 +3）；Fomorian（按命运之缚：+1 力量并留在格上 / 弃掉 / 无缚照常拿战利品）；Servant of Mab（落败失 1 天命，其他角色按各自命运之缚失去光 / 暗命运）；有技巧值的动物不受“针对力量动物”的效果影响（Minstrel、Beastmaster 等）。
- **角色标记**（死亡时全部移除）：古橡——生长标记（红 = 力量 +1、蓝 = 技巧 +1、每个生命值 +1，上限 5，回合开始可翻面，兑换战利品时可改拿标记；树林 / 森林结束回合回 1 命或 1 命运；不能用盔甲 / 武器）；地脉行者——传送门标记（3 个，有人在内域外施法时放到其格；可传送到有标记的格并收回；停在符文 / 有标记的格得法术；战斗前弃法术改用技巧）；斥候——隐秘小径标记（5 个，抽到敌人 / 陌生人 / 地点时放上并额外抽 1 张；放了标记的牌只有斥候可选遭遇，别人不能遭遇但仍算明牌；牌离开格子标记回收；移动骰 +1；深渊 / 峭壁 / 森林可不掷）；蛛后——蜘蛛标记（6 个，回合开始放到有角色的格，蛛网面：自己可停、他人必须停，停下后翻成爬蛛面；爬蛛格上有人掷骰时可收回标记令结果 ±1）；图腾战士——图腾之灵标记（击败敌人得 1 个，上限 3；掷骰后弃 1 个攻击 +1；回合开始弃 1 个回 1 命 / 1 命运 / 得 1 法术）。
- **结局**：Wanderlust（只能明置；需要地下城、高地、城市、林地四块版图都启用，`WOODLAND_ENDING_REQUIRES`；路途牌改为进入任何区域版图时随机抽，第一次结算宝藏室 / 鹰王之巢 / 市镇广场 / 天命之约时把路途牌面朝下收起，死亡保留，3 张以上到王冠获胜）；War of Seasons（需要林地其余部分；第一个到王冠者放 1 命运，所有人的光暗命运放到牌上并移到森林，到达者获得 1 命运再进行一回合；之后天命之约改为挑战奥伯龙（S10 + 牌上黑暗命运数）或提泰妮娅（C10 + 牌上光明命运数），败者失去全部命运、移到森林；先击败者胜）；Judged by Fate（只能暗置；翻开时内域角色传送到威能之门、内域封锁；每人回合开始掷 1 骰 + 命运数 4 档；最后存活者胜）。
- **美术**：`scripts/artgen/prompts-woodland.json` 收录 120 张新卡（林地牌 79 种 + 冒险牌 4 种 + 法术 3 + 路途 20 + 天命 14）+ 5 名角色的提示词；重印牌（`_w`）、冒险牌复本（`faerie_trod_adv`）和结局卡不出图。客户端卡牌页需要过滤 `_w` 和 `_adv` 复本。

---

# Part H — The Sacred Pool（圣池，2010，小盒）

> 调研日期：2026-11-30。实现文件：`src/data/sacred_pool.ts`（pack `'sacred_pool'`）、`test/sacred_pool.test.ts`、美术提示词 `scripts/artgen/prompts-sacred_pool.json`。没有新版图。`src/data/index.ts` 尚未接入 `SACRED_POOL_CARDS` / `SACRED_POOL_CHARACTERS`。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则单 The Sacred Pool（1j1ju.com PDF，4 页，文本提取） | 组件数量、中立阵营卡、马厩、任务奖励（可选规则）、替代结局、明置图标、★ 图标、角色背景 |
| [EN] | talismanwiki.com（经 Wayback Machine 存档）圣池相关的 109 个页面 | 全部卡面文字、数值、张数、角色、结局。缺 Necropolis 一页 |
| [PL] | wiki.magiaimiecz.eu（波兰语，Galakta 译本 “Pani Jeziora”）109 页；论坛 forum.magiaimiecz.eu t=3482 的逐张内容清单（72 / 16 / 24 / 12 / 3 / 4 / 4） | 交叉核对张数与种类；补上 Necropolis（Nekropolia）；Theurgist of Light 的阵营限制；Redeemer / Renegade / Ritual Master 的“翻开时”时机 |
| [RU] | Talisman Digital Edition 俄语 wiki 20 页 | 角色、结局交叉核对；结局卡上加粗斜体的条目（推断为 ★ 条目） |

**张数核对**：[PL] 清单与 [RB] 组件表一致——冒险牌 72（62 种）、法术 16（12 种）、任务奖励 24、马厩 12、替代结局 3、中立阵营卡 4、角色 4。[EN] 每页的 “Copies of this Card” 是**跨扩展合计**（例如 Riding Horse 7 = Reaper 2 + Sacred Pool 3 + City 2；Mule 10 = 基础 5 + 圣池 3 + 城市 2；Madcap 3 = 圣池 2 + 城市 1），全部按括号里的 “in The Sacred Pool Expansion” 取数；Portent 的 [PL] 页写 1 张，但 [PL] 清单第 8、38 号都是 Zwiastun，[EN] 也是 2 张，按 2 张。冒险牌按类型：事件 14、敌人 16、陌生人 10、随从 10、物品 5、魔法物品 7、地点 10。敌人子类型：灵体 5、邪教徒 5、怪物 3、构装体 2、动物 1；力量敌人 7（遭遇编号 2）、技巧敌人 7（遭遇编号 3）、两个哨兵遭遇编号 1。

**重印牌**（id 加 `_s`，名字 / 文字取自已有数据）：Horse Thief、Riding Horse、Horse and Cart、Warhorse（Reaper）；Mule（基础版）；Madcap、Pantheon、Neutral Alignment（City）。Pantheon 的城市数据是 5 版转述（没写“放 3 张阵营卡、不计入格上牌数”），`pantheon_s` 改用 R4 原文，城市那张建议以后对齐。
**其他扩展也收录的牌**：Dark Fey、Deathstalker、Wrathborn Witch（Nether Realm 的 Pandora's Box 也有）、Shadowsoul（Deep Realms）——这些扩展本项目还没收录，用本名 id。与已有牌同名但效果不同的 Treasure Chest、Treasure Map、Rumour of Riches 用 `_pool` 后缀。任务奖励 id 前缀 `qr_`。
**没有**命运之缚（光明 / 黑暗）效果，没有饰品（Trinket），没有需要版图的限定图标。

## H.1 组件 [RB]
规则单 1 张；72 张冒险牌；16 张法术；24 张任务奖励（Quest Reward）；12 张马厩牌（Stables）；3 张替代结局；4 张中立阵营卡；4 张角色卡和 4 个塑料人偶。卡上的扩展符号是“湖中仙女”（Lady of the Pool）。

## H.2 规则要点 [RB]
- **冒险牌 / 法术 / 角色**：和基础版完全一样，洗进对应牌堆即可。
- **部分使用**：角色、法术、马厩、阵营卡可以单独使用，不必同时用任务奖励和替代结局。
- **中立阵营卡**：开局和基础版的阵营卡放在一起；角色阵营变成中立时使用；变回角色卡上印的阵营时弃掉。数据：`neutral_alignment_s` ×4（`deck: 'alignment'`，与城市的 4 张同名同效果）。
- **马厩（Stables）**：开局**正面朝上**放在版图旁，组成马厩牌堆。本扩展的部分遭遇（马行 Livery Stable、火鬃马、邪魔战驹、任务奖励牧歌、侠义骑士 / 恐怖骑士的开局坐骑）允许购买或拿取指定的马厩牌。牌面**没有价格**——价格印在马行上（坐骑 2、骡子 3、马车 4、战马 6，见 `SACRED_POOL_LIVERY_PRICES`；与城市马厩商店的 2 / 3 / 5 / 4 不同）。12 张 = 坐骑、骡子、马车、战马各 3 张（`riding_horse_s` 等，`deck: 'stables'`）。与城市同用时两套马厩牌共用 `'stables'` 牌堆 ⚠（规则未说明是否合并）。
- **任务奖励（Quest Reward，可选规则）**：开局前所有玩家商定是否使用。
  - 设置：洗混任务奖励牌，面朝下放在版图旁。
  - 基础规则里完成术士任务的角色立即传送到术士洞穴并获得 1 张护符；使用本规则时，他**可以改为抽任务奖励牌堆顶的 1 张**，代替获得护符。即使选奖励，仍然传送到术士洞穴。
  - 获得的奖励正面朝上放在游戏区。有的立即给予奖励后弃掉（“Discard immediately”，10 张），有的保留到玩家选择使用为止（“Keep this card”，14 张，`SACRED_POOL_REWARD_KEPT`）。
  - 弃掉的任务奖励**移出游戏**，所以每张一局只能获得一次。
  - 任务奖励不算物品、法术或随从：不能被抛弃、偷走、卖掉或交易。角色被杀死时必须弃掉全部任务奖励。数量不限。
  - 数据：`deck: 'reward'`，`type: 'event'`（`CardType` 没有对应类型，靠 `deck` 区分），没有遭遇编号；力量值 / 技巧值 +1 写进 `mods`，生命值 / 命运值 +1 需要引擎处理。
- **替代结局**：明置 / 暗置两种变体，与 Frostmarch 相同。暗置变体移除带明置图标的牌（本扩展只有 Sacred Pool 一张，`SACRED_POOL_REVEALED_ONLY`）。在谕令王冠上必须遭遇结局卡，不能施放谕令术，也不能遭遇王冠上的其他角色（结局另有说明除外）；内域生物和结局卡不受法术影响、不能回避；王冠上的角色不能移动；有人到达王冠后，被杀死的角色直接出局。★ 开头的条目影响所有角色（无论在哪个区域）。
- **术语**：`Quest Reward` = 任务奖励；`Stables` = 马厩；`Livery Stable` = 马行；`Wrathborn` = 怒生；`Theurgist` = 神术师；`Oathsworn` = 誓约。

## H.3 冒险牌（72 张，62 种）
Stat 列：S = 力量、C = 技巧。Enc = 遭遇编号。文字按 [EN] 原样，标 [sic] 的是英文页笔误。

### H.3.1 事件 Event（14 张，12 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Angel of Mercy | 慈悲天使 | Event |  |  | 1 | 1 | You may heal life up to your life value. The Angel of Mercy then ascends to the discard pile. |
| Avatar of Justice | 正义化身 | Event |  |  | 1 | 1 | If you are of neutral alignment, gain 1 Strength. If you are good or evil, she instead converts you to neutral. She then departs to the discard pile. |
| Discordant Dirge | 不谐挽歌 | Event |  |  | 1 | 1 | Take all Enemies in the discard pile, shuffle them, and place them back on top of the Adventure deck. The Dirge then fades to the discard pile. |
| Equinox | 昼夜平分 | Event |  |  | 1 | 1 | All characters except those of neutral alignment must miss one turn. The Equinox then passes to the discard pile. |
| Fallen Angel | 堕落天使 | Event |  |  | 1 | 1 | You must discard all of your fate. If you have none, you lose 2 lives instead. The Fallen Angel then descends to the discard pile. |
| Fortune's Fool | 命运弄人 | Event |  |  | 1 | 1 | For 2 rounds (including this turn), characters cannot replenish fate, gain fate, or pay fate to reroll dice. Then discard this card. |
| Glorious Hymn | 荣耀圣歌 | Event |  |  | 1 | 1 | A heavenly song fills the land. All characters except those of good *[sic]* alignment must miss one turn. The Hymn then fades to the discard pile. |
| Hate Monger | 仇恨煽动者 | Event |  |  | 1 | 1 | Roll 1 die for each of your Followers. The one with the highest roll (reroll any ties) immediately attacks you with a Craft of 3. Whether or not you win the psychic combat, your Follower is then discarded along with this card. |
| Horse Thief *(reprint)* | 偷马贼 | Event |  |  | 1 | 1 | A Horse Thief is roaming the land. If you have a Horse and Cart, Mule, Riding Horse, or Warhorse, they must be discarded, along with this card. You must leave any surplus Objects of your choice in the space you are in. |
| Portent | 预兆 | Event |  |  | 1 | 2 | All characters, no matter what Region they are in, may accept a Warlock Quest. The Portent then vanishes to the discard pile. |
| Rumour of Riches | 财富传闻 | Event |  |  | 1 | 2 | Roll 1 die and place that much gold on this card when revealed. Whenever a character in this Region rolls a 1 for his move, he may take 1 gold from this card. The Rumour passes to the discard pile when all of the gold has been taken from this card. |
| Spiteful Imp | 怀恨小鬼 | Event |  |  | 1 | 1 | Choose another character in any Region and teleport to that character’s space. You must then encounter that character; you cannot choose to encounter the space instead. The Imp then teleports himself off to the discard pile. |

### H.3.2 敌人 Enemy（16 张）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Firemane | 火鬃马 | Enemy | Animal | S5 | 2 | 1 | If you defeat the Firemane in battle, you may take a Riding Horse from the Stables deck instead of keeping Firemane as a trophy. It will remain here until it is defeated. |
| Infernal Legion | 地狱军团 | Enemy | Monster | S10 | 2 | 1 | Evil characters may automatically evade the Legion instead of attacking it. The Legion cannot be evaded by good characters. It will remain here until it is killed. |
| Pit Fiend | 深渊恶魔 | Enemy | Monster | S4 | 2 | 1 | A Pit Fiend has emerged from the Inner Region and is pillaging this area. It will remain here until it is killed. |
| Vindicator | 制裁者 | Enemy | Cultist | S ?（3/6/9） | 2 | 1 | The Vindicator has a Strength of 3 if you are good, a Strength of 6 if you are neutral, or a Strength of 9 if you are evil. If you kill him, gain 1 Strength, but you must discard him instead of taking him as a trophy. He will remain here until he is killed. |
| Wrathborn Knight | 怒生骑士 | Enemy | Cultist | S4 | 2 | 1 | If the Wrathborn’s attack roll is lower than its Strength, roll 1 die and add the result to its attack score. It will remain here until it is killed. |
| Wrathborn Warrior | 怒生战士 | Enemy | Cultist | S2 | 2 | 1 | If the Wrathborn’s attack roll is lower than its Strength, roll 1 die and add the result to its attack score. It will remain here until it is killed. |
| Wretched | 卑贱者 | Enemy | Monster | S1 | 2 | 1 | You may not pay fate to reroll dice during battle with the Wretched. It will remain here until it is killed. |
| Dark Fey | 黑暗妖精 | Enemy | Spirit | C2 | 3 | 1 | The Dark Fey rolls 2 dice for her attack roll and uses the highest result. If she rolls doubles, you are turned into a slimy little Toad for 3 turns. She will remain here until she is killed. |
| Fel Steed | 邪魔战驹 | Enemy | Spirit | C7 | 3 | 1 | If you defeat the Fel Steed in psychic combat, you may take a Warhorse from the Stables deck instead of keeping the Steed as a trophy. It will remain here until it is defeated. |
| Heavenly Host | 天军 | Enemy | Spirit | C10 | 3 | 1 | Good characters may automatically evade the Host instead of attacking it. The Host cannot be evaded by evil characters. It will remain here until it is killed. |
| Shadowsoul | 影魂 | Enemy | Spirit | C1 | 3 | 1 | You may not pay fate to reroll dice during psychic combat with the Shadowsoul. It will remain here until it is killed. |
| Swamp Siren | 沼泽塞壬 | Enemy | Spirit | C3 | 3 | 1 | If you are defeated, in addition to losing a life, you must encounter this space again instead of moving normally next turn. She will remain here until she is killed. |
| Wrathborn Acolyte | 怒生侍僧 | Enemy | Cultist | C2 | 3 | 1 | If the Wrathborn’s attack roll is lower than its Craft, roll 1 die and add the result to its attack score. It will remain here until it is killed. |
| Wrathborn Witch | 怒生女巫 | Enemy | Cultist | C4 | 3 | 1 | If the Wrathborn’s attack roll is lower than its Craft, roll 1 die and add the result to its attack score. It will remain here until it is killed. |
| Ebony Sentinel | 乌木哨兵 | Enemy | Construct | C6 | 1 | 1 | The Sentinel cannot be evaded. Any good or neutral character who enters this space during his move must end his movement and encounter this space. It will remain here until it is killed. |
| Ivory Sentinel | 象牙哨兵 | Enemy | Construct | S6 | 1 | 1 | The Sentinel cannot be evaded. Any evil or neutral character who enters this space during his move must end his movement and encounter this space. It will remain here until it is killed. |

### H.3.3 陌生人 Stranger（10 张，8 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Augur | 占卜师 | Stranger |  |  | 4 | 1 | Draw 6 Adventure Cards. Place any Events on top of the deck facedown in any order you wish, and discard the other cards. If no Events are drawn, discard this card. |
| Grace Hearted | 仁心者 | Stranger |  |  | 4 | 1 | The Grace Hearted will remain here for the rest of the game. You may either replenish 1 fateor heal 1 life per visit, free of charge. |
| Lawbringer | 律法使者 | Stranger |  |  | 4 | 1 | The Lawbringer will grant the first neutral character to visit him one of the following wishes of his choice, then vanish to the discard pile: Gain one Spell, gold, Strength, Craft, life, or fate; or teleport to any space in this Region. |
| Madcap *(reprint)* | 疯子 | Stranger |  |  | 4 | 2 | The Madcap will remain here for the rest of the game. Roll 1 die and change to that alignment: 1-2) Evil 3-4) Neutral 5-6) Good. If you change into the same alignment, you may take another turn after this one. |
| Redeemer | 救赎者 | Stranger |  |  | 4 | 1 | Evil and neutral characters must lose 1 fate and place it on this card. The first good character who visits the Redeemer gains all of the fate placed on this card, then the Redeemer departs to the discard pile. |
| Renegade | 叛离者 | Stranger |  |  | 4 | 1 | Good and evil characters must lose 1 gold and place it on this card. The first neutral character who visits the Renegade gains all of the gold placed on this card, then the Renegade departs to the discard pile. |
| Ritual Master | 仪式大师 | Stranger |  |  | 4 | 1 | Good and neutral characters must lose 1 life and place it on this card. The first evil character who visits the Ritual Master gains all of the life placed on this card, then the Ritual Master departs to the discard pile. |
| Warlock's Apprentice | 术士学徒 | Stranger |  |  | 4 | 2 | If you do not have a Warlock Quest, you may accept one. If you already have a Warlock Quest, you may take another turn after this one. Once a character accepts a quest from the Warlock’s Apprentice, he departs to the discard pile. |

### H.3.4 随从 Follower（10 张）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Dark Theurgist | 黑暗神术师 | Follower |  |  | 5 | 1 | No good character may have the Dark Theurgist. Whenever you kill an Enemy or defeat a good character, roll 1 die to receive a gift from the Forces of Darkness: 1-2) Ignored 3-4) Heal 1 life 5-6) Gain 1 Spell, if your Craft allows |
| Deathstalker | 死亡追猎者 | Follower |  |  | 1 | 1 | You must take the Deathstalker as a Follower. If you are defeated in battle or psychic combat and lose a life, you are killed. You may discard the Deathstalker if you defeat a creature or character in battle or psychic combat. |
| Defender of Justice | 正义捍卫者 | Follower |  |  | 5 | 1 | Add 1 to your Strength during battle. The Defender of Justice will join another character if he encounters you, unless you evade the character. |
| False Prophet | 伪先知 | Follower |  |  | 1 | 1 | You must take the False Prophet as a Follower. You cannot pay fate to reroll dice. You may discard him after you visit the Enchantress in the City. |
| Guardian Angel | 守护天使 | Follower |  |  | 5 | 1 | No evil character may have the Guardian Angel. You may discard the Guardian Angel during battle or psychic combat if your attack score is less than your opponent’s. If you choose to do so, you do not lose the attack; it is considered a stand-off instead. |
| Kraven | 克拉文 | Follower |  |  | 5 | 1 | If you encounter a space with instructions to draw one or more Adventure Cards, you may draw one more card than required. Kraven will run off to the discard pile if you encounter an Enemy with a Strength or Craft of 6 or higher. |
| Mendicant | 托钵僧 | Follower |  |  | 5 | 1 | If you want the Mendicant as your Follower, pay 1 gold. If not, he waits here for a character willing to pay him. After you roll the die to pray, you may pay him any amount of gold to add 1 to the score for each gold that you pay him. |
| Oathsworn Guide | 誓约向导 | Follower |  |  | 5 | 1 | The Guide will only become your Follower if you have a quest. You must discard the Guide if you complete a quest. During movement, you may move any number of spaces up to your die roll, instead of moving the full distance as indicated by the die roll. |
| Oathsworn Oracle | 誓约神谕者 | Follower |  |  | 5 | 1 | The Oracle will only become your Follower if you have a quest. You must discard the Oracle if you complete a quest. Whenever you draw Adventure Cards, you may discard one card of your choice that you do not wish to encounter and draw one more card to replace it, which you must encounter. |
| Theurgist of Light | 光明神术师 | Follower |  |  | 5 | 1 | No evil character may have the Dark Theurgist *[sic，应为 Theurgist of Light，[PL] 正确]*. Whenever you kill an Enemy or defeat a evil character, roll 1 die to receive a blessing from the Spirits of Light: 1-2) Ignored 3-4) Replenish 1 fate 5-6) Gain 1 Spell, if your Craft allows |

### H.3.5 物品 Object（5 张，3 种）/ 魔法物品 Magic Object（7 张）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Gilded Compass | 镀金罗盘 | Object |  |  | 5 | 1 | After you roll the die for your move, you may subtract 1 from the score. |
| Treasure Chest | 宝箱 | Object |  |  | 5 | 2 | Roll 1 die to open the Chest: 1-2) Trap; lose 1 life 3-4) Gain 2 gold 5) Take any Object in the Purchase deck for free 6) Gain a Talisman. Once the Chest is opened, it crumbles to the discard pile. If you have the Treasure Map you may add up to 3 to the score. |
| Treasure Map | 藏宝图 | Object |  |  | 5 | 2 | Whenever you draw an Object from the Adventure deck, you may also gain 1 gold. You may discard the Treasure Map at the Ruins to gain 2 gold. |
| Baleful Eye | 邪眼 | Magic Object |  |  | 5 | 1 | No good character may have the Baleful Eye. If you engage an Enemy in battle, you may discard the Eye after you make your attack roll to automatically win the battle regardless of your attack score. |
| Holy Relic | 神圣遗物 | Magic Object |  |  | 5 | 1 | No evil character may have the Holy Relic. Whenever you visit the Chapel, you may replenish fate up to your fate value. |
| Profane Relic | 亵渎遗物 | Magic Object |  |  | 5 | 1 | No good character may have the Profane Relic. Whenever you visit the Graveyard, you may heal up to your life value. |
| Shield of Defiance | 不屈之盾 | Magic Object | Armour |  | 5 | 1 | You may use the Shield whenever another character attacks you, but not when you attack another character . If your Strength or Craft is lower than your opponent’s, you are considered to have the same total Strength or Craft as your opponent, including any bonuses. |
| Staff of Balance | 平衡之杖 | Magic Object |  |  | 5 | 1 | No good or evil character may have the Staff of Balance. Add 1 to your Strength and 1 to your Craft. |
| Sword of Truth | 真理之剑 | Magic Object | Weapon |  | 5 | 1 | No evil character may have the Sword of Truth. Add 1 to your Strength during battle. If your attack roll is lower than your opponent’s attack roll, you may change your attack roll into a 6 result. |
| Wrathborn Wand | 怒生魔杖 | Magic Object | Weapon |  | 5 | 1 | No good character may have the Wrathborn Wand. Add 1 to your Craft during psychic combat. If your attack roll is lower than your Craft value, roll 1 die and add the result to your attack score. |

### H.3.6 地点 Place（10 张，6 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Cathedral | 大教堂 | Place |  |  | 6 | 1 | The Cathedral will remain here for the rest of the game. When you visit the Cathedral, it is treated as if you were visiting the Chapel. |
| Glittering Gorge | 闪金峡谷 | Place |  |  | 6 | 1 | Place a total of 4 gold on this card when revealed. Once per visit you may take 1 gold from the Gorge. When all 4 have been taken, the Gorge dries up to the discard pile. |
| Livery Stable | 马行 | Place |  |  | 6 | 4 | The Livery Stable will remain here for the rest of the game. On each visit you may buy available Stables Cards at these prices: Riding Horse 2G, Mule 3G, Horse and Cart 4G, Warhorse 6G |
| Necropolis ⚠ | 亡者之城 | Place |  |  | 6 | 1 | [PLW] The Necropolis will remain here for the rest of the game. Every character who visits it has an encounter as if visiting the Graveyard.（[EN] 无页面，从波兰语回译） |
| Pantheon *(reprint, R4 text)* | 万神殿 | Place |  |  | 6 | 2 | Place 1 good, evil, and neutral Alignment Card on this card when revealed. Once per visit, you may change your alignment by taking 1 card from the Pantheon. When all 3 cards have been taken, the Pantheon tumbles to the discard pile. The Alignment Cards do not count towards the number of cards on this space. |
| Reliquary | 遗物龛 | Place |  |  | 6 | 1 | Draw 4 Quest Rewards and place them on this card when revealed. Once per visit, you may discard one of your Talismans to gain a Reward of your choice from this card. When all 4 Rewards have been taken, the Reliquary crumbles to the discard pile. The Rewards do not count towards the number of cards on this space. |


## H.4 法术（16 张，12 种）
| Spell | 中文名 | # | 施放时机 | Text [EN] |
|---|---|---|---|---|
| Cheat Fate | 欺命术 | 1 | 在任意至少有 1 点命运的角色回合开始时对其施放 | Cast on any character with at least 1 fate at the start of his turn. The character must lose all of his fate, and your character gains an equal number of fate. |
| Feeble Mind | 心智衰弱 | 1 | 随时对任意角色或生物施放 | Cast at any time on a character or creature. The target’s Craft is lowered by 3 until the end of the turn. A character's Craft may not be lowered below his Craft value. |
| Generosity | 慷慨术 | 1 | 在另一名角色的回合开始时对其施放 | Cast on another character at the start of his turn. The character must give you all of his gold. |
| Invoke Favour | 祈恩术 | 2 | 在任意角色的回合开始时对其施放 | Cast on any character at the start of his turn. The character must roll 2 dice to pray with the same results as at the Temple. If he is enslaved, he must remain on the same space until he rolls a 4, 5, or a 6 for his move. |
| Life Tap | 汲命术 | 1 | 在另一名角色的回合开始时对其施放 | Cast on another character at the start of his turn. The character must lose 1 life, and your character gains 1 life. |
| Mini-Vortex | 小漩涡 | 1 | 随时对任意一格施放 | Cast on any space at any time. All characters in that space must discard all of their Spells, and any Spells cast on the space are discarded. |
| Misfortune | 厄运术 | 2 | 在任意角色即将掷骰时对其施放 | Cast on any character who is about to roll a die. That die automatically rolls a “1” result and cannot be rerolled. |
| Retribution | 报复术 | 1 | 在你于战斗或灵能战斗中落败或打成平局后施放 | Cast after you have been defeated or had a stand-off in battle or psychic combat. Ignore the result and immediately attack again. Any effects, special abilities, Objects, or Spells used in the first attack remain in effect for the second attack. You must accept the result of the second attack. |
| Reverence | 虔敬术 | 1 | 在任意角色即将祈祷时对其施放 | Cast on any character who is about to pray. The character may choose which result to use instead of rolling. |
| Stasis | 停滞术 | 2 | 在任意角色抽到冒险牌后、遭遇之前对其施放 | Cast on any character after he draws an Adventure Card but before he encounters it. Place the Adventure Card faceup in front of you, then the character must draw another Adventure Card as a replacement. You must place the faceup Adventure Card on top of its deck at the start of your next turn. |
| Temporary Change | 暂时转变 | 2 | 随时对任意角色施放 | Cast on any character at any time. The character changes to the alignment of your choice for 2 rounds (including this turn). |
| Vindication | 神裁术 | 1 | 在任意角色的回合开始时对其施放 | Cast on any character at the start of his turn. The character must roll 1 die to pray: 1) You are killed 2) Lose 2 lives 3) Lose all of your fate 4) Ignored 5) Heal up to your life value 6) Replenish fate up to your fate value |

## H.5 马厩 Stables（12 张，4 种，各 3 张）与中立阵营卡（4 张）
| Card | 中文名 | # | id | 马行价格 | Text [EN] |
|---|---|---|---|---|---|
| Riding Horse | 坐骑 | 3 | `riding_horse_s` | 2G | You may roll 2 dice and add them together to determine how far you can move. |
| Mule | 骡子 | 3 | `mule_s` | 3G | The Mule can carry an extra four Objects for you. If you lose the Mule, leave any surplus Objects of your choice in the space you are in. |
| Horse and Cart | 马车 | 3 | `horse_and_cart_s` | 4G | The Horse and Cart can carry an extra 8 Objects for you. If you lose the Horse and Cart, you must leave any surplus Objects of your choice in the space you are in. |
| Warhorse | 战马 | 3 | `warhorse_s` | 6G | Add your Craft value to your Strength during battle. If you lose a life during any battle or psychic combat, you must discard the Warhorse. |
| Neutral | 中立阵营 | 4 | `neutral_alignment_s` | — | This card shows that a character has changed to Neutral alignment. |

[EN] 的 “Purchasable” 一栏列出 Stables（城市商店）与 Livery Stable 两处价格，前者是城市扩展的，牌面本身无价。

## H.6 任务奖励 Quest Reward（24 张，各 1 张）
“用法”：保留 = Keep this card（`SACRED_POOL_REWARD_KEPT`，14 张）；立即 = Discard immediately（10 张）。数据文字只保留效果，引言（Flavour）记在这里。
| Reward | 中文名 | 用法 | Text [EN] | Flavour |
|---|---|---|---|---|
| A Familiar Prize | 熟悉的奖赏 | 立即 | Discard immediately and take any card in the Purchase deck for free. | “No fantastical reward from exotic lands can ever equal that which you have always known and always wished to have. No jewel-encrusted trinket can ever equal the simplicity of getting precisely that which you want.” |
| A Favour Owed | 人情债 | 立即 | Discard immediately and draw Adventure Cards until a Follower is revealed. You may take the Follower, then discard the other cards. If you choose not to take the Follower (or cannot), you receive no reward. | “There is another, indebted to me for aid I provided. The life that was owed to me is now owed to you. Take this one into your charge.” |
| Ancient Names | 远古之名 | 保留 | Keep this card. Each spirit has 1 Spell (take 4 Spells from the Spell deck, look at them, and place them on this card). The spirits will cast the Spells whenever you wish (treat the Spells as though you had cast them). Discard this card when the last Spell is cast. | “I will tell you the names of four ancient spirits. Say the name to call the spirit to your aid, but do so wisely. Each of these entities will offer you aid but once.” |
| Auspice | 吉兆 | 保留 | Keep this card. You may discard this card after you draw an Adventure Card to draw an additional Adventure Card. Then choose one of the Adventure Cards that you do not wish to encounter and discard it. | “When the time is right you will have a vision. It will show not only what lays ahead on your path, but what awaits on another path as well. Then, choose wisely.” |
| Book of Magic | 魔法之书 | 保留 | Keep this card. You may discard this card at any time to gain your full complement of Spells. | “When you are ready, this text will unveil the secrets of the hidden world. You will be able to manipulate the magic arts in ways you never before dreamed possible.” |
| Chant of Wisdom | 智慧颂歌 | 保留 | Keep this card. Increase your Craft value by 1. | “Repeat the words I have taught you and they will sharpen your mind, hone your senses, and unveil the hidden world to your perceptions. These words will focus your thoughts and strengthen your will.” |
| Dream Prize | 梦中奖赏 | 立即 | Discard immediately and draw Adventure Cards until a Magic Object is revealed. You may take the Magic Object, then discard the other cards. If you choose not to take the Magic Object (or cannot), you receive no reward. | “Sleep now. And in your dreams you will find your reward. Find it and hold on to it. When you wake, you may find that it returned with you to the waking realm.” |
| Gift of the Wild | 荒野之赐 | 保留 | Keep this card. You may discard this card after rolling a die to add up to 3 to the result. | “That which you have accomplished was more than just a favour to me. All the beasts of the wild are grateful as well. When you wish to be repaid, simply call upon them. You may borrow the speed of a cobra or the strength of an elephant. Whatever your need, they will pay what they owe.” |
| Glass Guardians | 琉璃守卫 | 保留 | Keep this card and place 4 lives on it. Whenever you lose a life, you may discard 1 life from this card instead. Discard this card when all its lives have been discarded. | “I grant you the boon of these mysterious, invisible beings of pure selflessness. When you would be struck down, one will take your place and allow itself to be shattered in your stead. Make sure your continued life is worth such a sacrifice.” |
| Good Luck Knot | 好运结 | 保留 | Keep this card. Increase your fate value by 1. | “Take this string and tie a knot as I instruct you. It will tie good luck to you and make sure that success follows you where ever you go.” |
| Ironskin Charm | 铁肤咒 | 保留 | Keep this card. Increase your life value by 1. | “For your efforts I shall enchant your flesh and your bones. This charm will help protect you from the many knives and cudgels that certainly await you on your path.” |
| Lightning Trap | 捕雷器 | 立即 | Discard immediately and take three successive turns before play passes to the next player. | “When your need is great, the storm will come for you. Use this device of glass and wire to catch the lightning. Harness its quickness to aid you on your quest.” |
| Luck of the Dead | 亡者之运 | 保留 | Keep this card and place 4 fate on it. Whenever you pay a fate, you may discard 1 fate from this card instead. Discard this card when all its fate have been discarded. | “Over the years I have collected the unused luck of those who passed on before their time. For your efforts, I will pass some of this good fortune to you. After all, its original owner has no further use for it.” |
| Might of Giants | 巨人之力 | 保留 | Keep this card. Increase your Strength value by 1. | “In this flask is a powerful concoction, made from the powdered bones of giants. Drink all of it, every last drop, and you shall be granted strength beyond that which you currently possess. You shall be mighty indeed.” |
| Moon Charm | 月之咒 | 保留 | Keep this card. You may discard this card after rolling a die to change the die into a 6 result. | “Always changing, the moon is what it decides to be. And by the moon I grant you this enchantment. You too will come to a moment where you will be able to choose. What fate deemed a failure, you may choose to be a success.” |
| Pastoral Tune | 牧歌 | 立即 | Discard immediately and take any card in the Stables deck for free. | “This song binds you to a steed, true and faithful. Loyalty and companionship. What more could one wish?” |
| Prolific Pockets | 丰盈口袋 | 保留 | Keep this card. If you do not have any gold at the start of your turn, you may gain 1 gold. | “You have risked much to achieve success, and you should be rewarded in kind. From this day forward, your pockets will never be empty. If not filled by coins of your own earning, then gold provided by my arcane arts.” |
| Rite of Passage | 成年礼 | 立即 | Discard immediately and gain 1 life, 1 fate, 1 gold, and 1 Spell, if your Craft allows. | “You are granted a life beyond the one you have known. You will be transformed into the favoured child of fortune and you will know both wealth and power.” |
| Self-Portrait | 自画像 | 保留 | Keep this card. You may discard this card at any time to heal up to your life value. | “Create an image of yourself. Present yourself in this image in perfect health. When the time comes you will be able to make an exchange, giving your wounds to the image and taking the image’s health for yourself.” |
| The Magic Door | 魔法之门 | 立即 | Discard immediately and teleport to any space in any Region, except the Inner Region. | “I have prepared a door for you. It will open for only you. In your moment of need, you will find this door and it will lead to where ever you wish to go.” |
| The Whispers | 低语 | 立即 | Discard immediately and change any character to the alignment of your choice. | “These invisible little creatures can do much for you. Set them loose and they will track down their prey. Then they will fill their victim’s mind with quiet doubts and insidious thoughts until his personality is barely recognizable.” |
| Vast Wealth | 巨额财富 | 立即 | Discard immediately and gain 3 gold. | “I need no arcane insight to know what prize would meet with your approval. Take this gold and then take more. You have earned it.” |
| Vengeance Hex | 复仇咒 | 立即 | Discard immediately. Then choose a character and roll a die: 1) You are turned into a Toad for 3 turns 2-6) The character is turned into a Toad for 3 turns | “Speak truly. Is there not someone who has wronged you? Someone who deserves to suffer for their transgressions? Tell me who and the deed shall be done.” |
| Weaver's Mark | 织命者印记 | 保留 | Keep this card. You may discard this card at any time to replenish fate up to your fate value. | “This scar will be a sign to the powers that weave together the threads of your life. They can unravel that which would harm you. They can replace it with golden threads of victory and reward.” |

## H.7 角色（4）与替代结局（3）
| Character | 中文名 | Start | Align | S | C | Life | Fate | Abilities |
|---|---|---|---|---|---|---|---|---|
| Chivalric Knight | 侠义骑士 | Castle | Good | 3 | 3 | 4 | 2 | ① You begin the game with a Riding Horse from the Stables deck. If you lose the Riding Horse, you may take one from the Stables deck for free if you visit the Castle. ② Whenever another character in your Region engages an Enemy in battle, you may aid him. Move to the character's space and add your Strength value to the character's attack score. If the Enemy is killed, you receive 1 Quest Reward but you must miss your next turn. ③ You may not attack other characters in battle if their Strength is less than yours, except on the Crown of Command space, where you must attack them as normal. |
| Cleric | 牧师 | Chapel | Good | 3 | 4 | 3 | 3 | ① Whenever you are about to pray, you may replenish 1 fate. ② You may choose to automatically destroy any Spirits without resorting to psychic combat. When you destroy a Spirit in this manner, you may not keep the Enemy as a trophy but you may replenish 1 fate. ③ You may discard 1 fate to prevent your character from losing a life or one of your Followers from being killed. You may only do this once per turn. |
| Dread Knight | 恐怖骑士 | Graveyard | Evil | 2 | 3 | 4 | 1 | ① You begin the game with a Warhorse from the Stables deck. If you lose the Warhorse, you may take one from the Stables deck for free if you visit the Graveyard. ② Whenever you kill an Enemy you may gain 1 Spell, if your Craft allows. |
| Magus | 魔导师 | City | Evil | 2 | 4 | 4 | 1 | ① You begin the game with 1 Spell. ② If you do not have any Spells at the start of your turn, you may gain 1 Spell. ③ Whenever you acquire a Follower, they become indoctrinated to fight with you during psychic combat. You may use all, none, or some of your Followers to fight with you in any psychic combat of your choice. Each Follower used in this way adds 1 to your Craft during psychic combat. If a character defeats you in psychic combat, he may kill one of your Followers that fought with you, in addition to his normal reward. |

起点映射：Castle m15、Chapel o6、Graveyard o2、City o12。侠义骑士 `items: ['riding_horse_s']`、恐怖骑士 `items: ['warhorse_s']`（开局从**马厩牌堆**拿，不是购买牌堆）；魔导师 `spells: 1`；其余照常 1 金币。[RU] 四名角色数值、起点、能力与 [EN] 一致。

| Ending | 中文名 | Variant | Text [EN] |
|---|---|---|---|
| Demon Lord | 恶魔领主 | Standard | Craft 12, Life 4. A character on the Crown of Command must attack the Demon Lord using Craft. Each time he defeats the Demon Lord he must remove one of the Demon Lord's lives and immediately attack him again. If a character is defeated or has a stand-off, his turn ends and he must attack the Demon Lord at the start of his next turn. If a character removes the Demon Lord's last life, he wins the game! ★ If there are no characters on the Crown of Command, the Demon Lord heals all his lives. ★ Characters may not cross the Portal of Power to the Plain of Peril while a character is on the Crown of Command. |
| Judgement Day | 审判日 | Standard | Starting with the character who entered the Crown of Command and continuing clockwise, each character must take 1 fate from the stockpile and place it on this card (when a character places his fate, he must choose if the token reveals its light or dark side). Then the character who entered the Crown of Command rolls 1 die. Add 1 to the result for each light fate and subtract 1 from the result for each dark fate (to a minimum of 1): 1) No character is deemed worthy; discard this card and encounter the Crown of Command normally. 2-3) You are deemed unworthy; you are killed! 4-5) All characters with the same alignment as you are judged worthy and win the game! 6+) You have been judged worthy; you win the game! |
| Sacred Pool | 圣池 | Revealed（`SACRED_POOL_REVEALED_ONLY`） | ★ Whenever a character starts his turn and does not have a Warlock Quest, he may immediately accept one. ★ Whenever a character discards a Quest Reward, it is not removed from the game. Instead, the card is kept in the character's play area facedown. ★ If a character is killed, he must keep all of his Quest Rewards. ★ The first character to reach the Crown of Command with four or more Quest Rewards wins the game! |

## H.8 ⚠ 不确定点
1. **★ 图标**：[EN] 文本提取没有图标。[RU] 把 Demon Lord 的后两条和 Sacred Pool 的全部四条写成加粗斜体，与 Frostmarch / City 结局里 ★ 条目的排版习惯一致，据此加 ★。需要实卡复核。
2. **Judgement Day 的“光明 / 黑暗命运”**：[EN] 写成每人从公共堆拿 1 点命运、自选光明面或黑暗面放到卡上，光明 +1、黑暗 -1；但光明 / 黑暗命运是 2014 年林地扩展才有的规则。[RU] 写成“每名角色投票王冠上的角色是否配得上胜利”，没有命运标记。两者机制等价（光明 = 赞成、黑暗 = 反对），数据按 [EN] 原文；不用林地规则时，引擎可把命运标记当投票筹码处理。[PL] 页面没有文字。
3. **Necropolis（亡者之城）**：[EN] 无页面，按 [PL] “Nekropolia”（地点、遭遇编号 6、1 张）回译：留到游戏结束，拜访时视为拜访墓地。与 Cathedral（视为拜访礼拜堂）对称，可信度高，但措辞不是官方英文。
4. **Redeemer / Renegade / Ritual Master 的时机**：[EN] 只写 “Evil and neutral characters must lose 1 fate…”，没说何时结算；[PL] 明确是“翻开此牌时（Po odkryciu tej karty），每名……角色”。数据按 [PL] 写“翻开此牌时，所有……角色”。未说明遭遇者本人恰好是收取对象阵营时是否也付；按字面所有该阵营角色（包括遭遇者）都要付。
5. **Theurgist of Light**：[EN] 页写 “No evil character may have the Dark Theurgist”，是笔误；[PL] 写“光明神术师不会加入邪恶角色”，数据按 [PL]。
6. **Vindicator**：卡面力量印“?”，按遭遇者阵营 3 / 6 / 9。数据 `str: 3` 只是占位，真实值见 `SACRED_POOL_ALIGNMENT_STR`。
7. **Ebony / Ivory Sentinel** 是敌人但遭遇编号 1（[EN]/[PL] 一致），照录。Deathstalker、False Prophet 是随从、遭遇编号 1（强制收为随从），照录。
8. **Swamp Siren**：[EN] “If you are defeated”；[PL] 写“在灵能战斗中落败”。她是技巧敌人，两者等价。
9. **Treasure Chest（圣池版）**：[EN] “Roll 1 die to open the Chest”，没说何时开；[PL] 写“你可以弃掉宝箱来掷骰”。数据按 [EN] 翻译；引擎宜做成持有者随时可用的主动动作 ⚠。[EN] 骰表编号丢失，按 [PL] 与卡面惯例恢复为 1–2 / 3–4 / 5 / 6。
10. **Rumour of Riches（圣池版）**：[EN] “a character in this Region”；[PL] 没有“本区域”限定。数据按 [EN]。
11. **Feeble Mind**：“A character's Craft may not be lowered below his Craft value” 字面意思是对角色只能扣掉加成部分，照录。
12. **马厩牌价格**：牌面无价格（马行列出价格，且与城市马厩商店价格不同，可佐证）。若与城市同用，城市的马厩商店能否出售圣池的马厩牌、两套牌是否合并成一个牌堆，规则都没说。
13. **Chivalric Knight 的“获得 1 张任务奖励”**：没用任务奖励可选规则时如何处理，规则单没说。可选做法：没启用任务奖励时此能力不给奖励 / 改为获得护符 ⚠。
14. **Sacred Pool 结局**离不开任务奖励牌堆：卡面没写“必须同时使用任务奖励”，数据用 `SACRED_POOL_ENDING_REQUIRES = { end_sacred_pool: ['sacred_pool'] }` 表示，属推断。
15. **Staff of Balance**“善良或邪恶角色不能持有”：`CardMods.forbid` 只能填一个阵营，没写 forbid，需引擎单独判断（只有中立可持有）。
16. **中文名**：Wrathborn = 怒生，Theurgist = 神术师，Oathsworn = 誓约，Livery Stable = 马行，Reliquary = 遗物龛，Holy / Profane Relic = 神圣 / 亵渎遗物（避开高地圣物 Relic 的译名），Magus = 魔导师，Chivalric Knight = 侠义骑士。

## H.9 实现要点（需要引擎改动）
- **接入**：`src/data/index.ts` 加 `SACRED_POOL_CARDS` / `SACRED_POOL_CHARACTERS` 和 PACKS 条目（`sacred_pool`：72 张冒险牌、16 张法术、24 张任务奖励、12 张马厩、4 张中立阵营卡、3 张替代结局、4 名角色）；`DeckId` 已有 `'reward'`、`'stables'`、`'alignment'`。客户端卡牌页需要过滤 `_s` 复本。
- **阵营系统**（本扩展的核心主题）：角色当前阵营可变（中立阵营卡标记）；改变阵营的效果：Avatar of Justice（非中立 → 中立）、Madcap（掷骰改阵营，阵营不变则再进行一回合）、Pantheon（卡上 3 张阵营卡，每次拜访拿 1 张换阵营，拿完倒塌，阵营卡不算格上牌数）、Temporary Change（2 轮内改为指定阵营，到期恢复）、The Whispers（任务奖励，永久改阵营）。按阵营分支的效果：Equinox（非中立失去 1 回合）、Glorious Hymn（非善良失去 1 回合）、Lawbringer（中立许愿）、Redeemer / Renegade / Ritual Master（翻开时向两种阵营收命运 / 金币 / 生命，交给第一个来访的第三种阵营角色）、Vindicator（力量按阵营 3/6/9，杀死得 1 力量并弃掉）、Heavenly Host（善良可自动回避、邪恶不能回避）、Infernal Legion（反之）、Ebony / Ivory Sentinel（指定阵营进入时必须停下遭遇，不能回避）、Judgement Day（4–5 同阵营一起获胜）。物品 / 随从的阵营禁止：`mods.forbid`（Staff of Balance 双阵营禁止另判）；阵营改变后已持有的受限牌要弃掉。
- **马厩牌堆**：正面朝上公开；从中按名字拿指定牌（Firemane → 坐骑、Fel Steed → 战马、角色开局坐骑、骑士 / 恐怖骑士在城堡 / 墓地免费补拿）；马行按 `SACRED_POOL_LIVERY_PRICES` 出售；牧歌（任意 1 张）；Horse Thief 弃掉坐骑后多出的物品留在格上（弃回马厩牌堆）。马厩牌被弃掉时回到马厩牌堆（沿用城市商店牌的规则）⚠。
- **任务奖励**：开局可选开关；完成术士任务时“获得护符 / 抽任务奖励”二选一（仍传送回术士洞穴）；奖励区（不能被抛弃 / 偷 / 卖 / 交易，死亡全部弃掉，弃掉即移出游戏）；14 张保留型需要触发时机：随时（Book of Magic 补满法术、Self-Portrait 回满生命、Weaver's Mark 补满命运、Ancient Names 存 4 个法术随时施放）、掷骰后（Gift of the Wild 至多 +3、Moon Charm 改为 6——可改任意掷骰，包括战斗 / 移动）、抽冒险牌后（Auspice 多抽 1 张再弃 1 张）、回合开始（Prolific Pockets 没钱得 1 金）、失去生命时（Glass Guardians 4 层替身）、支付命运时（Luck of the Dead 4 点替用命运）、常驻数值（Might of Giants / Chant of Wisdom 走 `mods`，Ironskin Charm 生命值 +1、Good Luck Knot 命运值 +1 另算）。10 张立即型：免费拿购买牌堆任意 1 张、连续抽冒险牌直到出现随从 / 魔法物品、连续进行 3 个回合、传送到内域以外任意格、改任意角色阵营、得 3 金、得 1 命 1 命运 1 金 1 法术、蟾蜍咒（1：自己变蟾蜍，2–6：目标变蟾蜍）。Reliquary：翻开时抽 4 张奖励放在卡上，拜访时弃 1 张护符换 1 张。Chivalric Knight 援助击杀也给奖励。
- **术士任务相关**：Portent（所有角色无论在哪都可以接受任务）、Warlock's Apprentice（没任务可接，有任务则再进行一回合）、Oathsworn Guide / Oracle（只有持有任务才加入，完成任务时弃掉）、Sacred Pool 结局（回合开始没任务可立即接；弃掉的奖励面朝下保留、死亡保留；带 4 张奖励到王冠获胜）。
- **祈祷**：Invoke Favour（在回合开始迫使目标按神殿 2 骰祈祷，被奴役则留到移动骰 4–6）、Vindication（1 骰 6 档祈祷表）、Reverence（祈祷时直接选结果）、Mendicant（祈祷掷骰后每付 1 金 +1）、Cleric（即将祈祷时恢复 1 命运）。Cathedral / Necropolis 卡面地点按礼拜堂 / 墓地格结算（按阵营）；Holy / Profane Relic 拜访礼拜堂 / 墓地时补满命运 / 回满生命（Cathedral / Necropolis 是否算“拜访礼拜堂 / 墓地”未说明 ⚠）。
- **命运限制**：Fortune's Fool（2 轮内全员不能恢复 / 获得命运、不能花命运重掷——需要“持续 N 轮”的全局效果计时）、False Prophet（持有者不能花命运重掷，拜访城市女魔法师后可弃）、Wretched / Shadowsoul（与它们战斗时不能花命运重掷）、Misfortune（目标即将掷的骰自动为 1 且不能重掷）、Fallen Angel（弃掉全部命运，没有则失 2 命）、Cheat Fate（夺走目标全部命运）。
- **战斗**：怒生 Wrathborn 敌人（攻击骰低于其数值时再加 1 骰）与 Wrathborn Wand（攻击骰低于技巧值时再加 1 骰，灵能 +1）；Dark Fey（2 骰取高、对子变蟾蜍）；Sword of Truth（攻击骰低于对手时改为 6）；Baleful Eye（与敌人战斗掷骰后弃掉自动获胜）；Guardian Angel（落败时弃掉改平局）；Shield of Defiance（被角色攻击时数值至少等于对手）；Retribution（落败 / 平局后重打一次，沿用第一次的加成）；Swamp Siren（落败后下回合再遭遇此格，不移动）；Deathstalker（落败失命即死，战胜后可弃）；Hate Monger（随机 1 名随从以技巧 3 攻击你，之后弃掉）；Feeble Mind（技巧 -3 至回合结束，角色不低于技巧值）；Cleric（自动消灭灵体，不拿战利品改恢复 1 命运；每回合一次弃 1 命运防止失命或随从被杀）；Magus（随从在灵能战斗中各 +1 技巧，可自选参与；被角色击败时对方可杀 1 名参战随从）；Chivalric Knight（同区域他人与敌人战斗时可移过去把力量值加到对方攻击点数上；击杀得任务奖励并失去下一回合；不能主动攻击力量低于自己的角色，王冠除外）；Dread Knight（杀敌得法术）；Theurgist of Light / Dark Theurgist（杀敌或击败异阵营角色后掷骰得奖励）；Defender of Justice（遭遇你的角色会把他带走，除非你回避）；Kraven（多抽 1 张；遇到 ≥ 6 的敌人逃走）。
- **抽牌操纵**：Augur（看 6 张，事件按选择顺序放回顶，其余弃）；Discordant Dirge（弃牌堆所有敌人洗回牌堆顶）；Stasis（截下他人刚抽的冒险牌放在自己面前，下回合开始放回牌堆顶）；Oathsworn Oracle（抽牌时弃 1 张换 1 张）；Treasure Map（从冒险牌堆抽到物品得 1 金，可在废墟弃掉得 2 金）。
- **移动**：Gilded Compass（移动骰 -1）、Oathsworn Guide（可走不超过骰点的任意步数）、Spiteful Imp（传送到任意区域另一角色处并必须遭遇他）、Ebony / Ivory Sentinel（进入即停）、Rumour of Riches（本区域内移动掷出 1 时拿 1 金）、Demon Lord（王冠上有人时其他人不能穿过威能之门）。
- **其他**：Glittering Gorge（卡上 4 金、每次拜访拿 1）、Grace Hearted（永久，每次拜访免费 1 命运或 1 生命）、Mini-Vortex（某格所有角色弃掉全部法术、作用在该格的法术也弃掉）、Generosity（夺走全部金币）、Life Tap（吸 1 命）、Mendicant（付 1 金才加入，否则留在格上）。
- **结局**：Demon Lord（C12、4 命；王冠上的角色必须用技巧连续攻击，每胜一次移除 1 命再打；输或平局回合结束、下回合开始必须再打；王冠无人时回满；★ 王冠有人时其他人不能从威能之门进危难平原）；Judgement Day（全员按顺时针各放 1 个光 / 暗命运标记，掷 1 骰 ± 标记数，最低 1，四档结果，含“同阵营全部获胜”的多人胜利）；Sacred Pool（明置专用，需启用任务奖励）。
- **美术**：`scripts/artgen/prompts-sacred_pool.json` 收录 95 张新卡（冒险牌 59 种 + 法术 12 + 任务奖励 24）+ 4 名角色的提示词；重印牌（`_s`）、马厩、中立阵营卡和结局卡不出图。

---

# Part I — The Blood Moon（血月，2012，小盒，无版图）

> 调研日期：2026-11-30。实现文件：`src/data/blood_moon.ts`（pack `'blood_moon'`）、`test/blood_moon.test.ts`、美术提示词 `scripts/artgen/prompts-blood_moon.json`。没有新版图；`src/data/index.ts` 尚未接入。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则单 The Blood Moon（1j1ju.com PDF，4 页，文本提取） | 组件数量、时间牌（白天 / 夜晚）、时间流逝、月相事件、游荡的狼人、成为狼化者、替代结局 |
| [EN] | talismanwiki.com（经 Wayback Machine 存档）血月类目 113 页 | 94 种冒险牌、9 种法术、3 名角色、3 张结局、Day / Night、Lycanthrope、Werewolf (NPC) 的文字、数值。文本提取丢了骰子表的序号（表项只剩行首空格，按顺序编号恢复） |
| [PL] | wiki.magiaimiecz.eu（波兰语，Galakta 译本《Wilkołak》）117 页；论坛 forum.magiaimiecz.eu t=3482 逐张清单（111 / 10 / 1 / 6 / 3 / 3 / 1） | 张数、遭遇编号交叉核对；补上 [EN] 缺页的 Restless Dead（Niepokój umarłych）、Wall of Fire（Ściana Ognia）、Fortune Teller（Wróżbiarka）；Aegis of Daylight 的遭遇编号 |
| [FFG] | FFG 论坛 “Talisman: The Blood Moon – Card Checklist” 帖（ffg-forum-archive.entropicdreams.com/topic/64729） | 按类型 / 子类型的完整卡名清单与张数、Weapon / Armour 标记；确认三张缺页牌的英文名 |
| [S] | 搜索引擎对 talismanwiki “Wall of Fire”、“Fortune Teller (Adventure)” 页面的摘要（原站已无法直连） | 两张缺页牌的英文措辞（间接读取，⚠） |
| [RU] | Talisman Digital Edition 俄语 wiki 4 页 | 仅 Crypt Wyvern、Flesh Golem、Sepulchre Spectre、Pharaoh's Crown，与 [EN] 一致 |

**张数核对**：[RB] 组件表 = [PL] 清单 = [FFG] 清单——冒险牌 111、法术 10、时间牌 1、狼化牌 6、替代结局 3、角色 3、狼人卡 1（+ 狼人人偶）。冒险牌按类型：事件 18（月相事件 16 + 普通 2）、敌人 36、陌生人 12、物品 9、魔法物品 12、随从 12、地点 12，共 97 种 / 111 张。敌人子类型（张数）：灵体 10、怪物 8、动物 4、邪教徒 4、龙 4、构装体 3、元素 3；力量敌人 18（遭遇编号 2）、技巧敌人 18（遭遇编号 3）。法术 9 种 / 10 张（Curse of the Werewolf 2 张）。
**[EN] 张数会重复计算**：talismanwiki 的 “Copies of this Card” 是全部扩展的合计（Cauldron Crone 2 = 高地 1 + 血月 1；Mummy 2 = 收割者 1 + 血月 1；Sepulchre Spectre 3 = 血月 2 + Nether Realm 1；Crypt Wyvern、Pharaoh's Crown、Flesh Golem、Zombie Dragon 各 2 = 血月 1 + 其他扩展 1）。数据只记括号里的血月张数。[EN] 113 页 = 94 冒险 + 9 法术 + 3 角色 + 3 结局 + Day + Night + Lycanthrope + Werewolf；缺的 3 种冒险牌见上。

**重印牌**（id 加 `_b`，文字取自已有数据）：Mummy（Reaper）、Vampire Bats（Dungeon；措辞略不同，效果相同）、Cauldron Crone（Highland）。
**同名异效**（id 加 `_blood_moon`）：Night Gaunt（高地版只有风味文字；血月版夜晚杀死时翻到白天并 +1 技巧）、Vampire Prince（地下城数据是 [PLW] 回译的“弃掉 1 名随机随从”，血月 [EN] 是 “kill 1 of your Followers at random”，与女武神等“随从被杀死”触发相关，暂分开）。
**其他扩展的牌**：Crypt Wyvern、Pharaoh's Crown（Deep Realms）、Flesh Golem、Sepulchre Spectre、Restless Dead（Nether Realm）、Zombie Dragon（Dragon）在本项目尚未收录的扩展里，暂用本名 id。

## I.1 组件 [RB]
1 张规则单；111 张冒险牌；10 张法术；1 张时间牌（双面：白天 / 夜晚）；6 张狼化牌（Lycanthrope）；3 张替代结局；3 张角色卡和人偶；1 张狼人卡（Werewolf Card）和 1 个狼人人偶。卡牌带血月符号。

**必用 / 可选**：使用血月扩展时必须同时使用时间牌、狼化牌、狼人卡和人偶。新角色、Horrible Black Void 结局可以随扩展使用，也可以单独使用；Blood Moon Werewolf 与 Lightbearers 需要扩展其余部分。

## I.2 规则要点 [RB]
- **时间牌（白天 / 夜晚）**：开局白天面朝上。**白天**：战斗和灵能战斗中每个生物的攻击点数 −1（最低 1）；**夜晚**：+1。同时与多个敌人战斗时，每个敌人各自 ±1。部分冒险牌 / 法术在白天、夜晚效果不同。
  - 数据约定：`text` 先写普通文字，再按卡面顺序写 “☼白天：…” 和 / 或 “☾夜晚：…”（常量 `DAY` / `NIGHT`；前缀本身即“若是白天 / 夜晚”）；`BLOOD_MOON_DAY_NIGHT` 列出 29 种。卡面夜晚在前的：Disciple of Darkness、Fallen Adventurer。只有一条的：夜晚——Lunar Witch、Lurking Horror、Night Gaunt、Duskwood Wraith、Night Stalker、Nightshroud、Witch's Broom、Shadow Dagger、Feral Hunger、Dawn Bringer、Lycanthrope、Werewolf；白天——Umbral Drake、Hammer of Light、Sun Shield、Benediction、Exorcise。
- **时间流逝**：角色在**自己的回合**抽到 1 张或更多事件时，在遭遇任何牌**之前**，把时间牌翻到另一面（每次抽牌只翻一次）。翻到白天 = 破晓（Daybreak），翻到夜晚 = 入夜（Nightfall）。卡牌要求翻到某一面而已经是该面时，不翻。
- **月相事件（Lunar Event）**：事件的子类型，其余与事件相同。① 不是翻到另一面，而是翻到牌上指定的一面（已是该面则不翻）；② 不放在版图上，而是放在时间牌旁持续生效，**时间牌翻面时弃掉**；可以同时有多张在场。规则单示例：夜晚抽到 Vampiric Thirst（翻到夜晚，不翻）→ 之后抽到普通事件 Restless Dead → 时间牌翻到白天，Vampiric Thirst 被弃掉，然后结算 Restless Dead。数据：文字前加【月相事件】（`LUNAR`），翻到哪面见 `BLOOD_MOON_FLIP_TO`（白天 8、夜晚 8）。
- **其他翻面牌**：“翻开时把时间牌翻到…”：Herald of the Dawn（白天）、Eventide Invoker（夜晚）、Keeper of the Vigil（白天）、Torchbearer（白天）——同在 `BLOOD_MOON_FLIP_TO`。条件翻面：Eventide Invoker 被杀 → 白天；Night Gaunt 夜晚被杀 → 白天；Dawn Bringer（夜晚）→ 白天；Twilight Forest（白天）→ 夜晚；Champion of Light / Disciple of Darkness 弃掉 → 白天 / 夜晚；Solstice Ritual 随时翻转。
- **游荡的狼人（Werewolf 人偶）**：
  - 开局放在**森林**（`WEREWOLF_START = 'o22'`），狼人卡正面朝上放在版图旁。
  - **移动**：玩家移动骰掷出 **1** 时，照常完成回合，然后再掷 1 颗骰，按角色的移动规则移动狼人（移动它的玩家选方向）。例外：**夜晚**进入有角色的格子必须停下；可以在哨兵处自由渡过风暴河；不能穿过威能之门；可以按角色规则进出扩展版图，若到达扩展版图最后一格（如地下城宝藏室），立即移到任意区域（内域除外）的任意一格并停下（由移动它的玩家选）。
  - **遭遇**：狼人在有角色的格子**结束移动**时，移动它的玩家选该格 1 名角色，该角色掷 1 颗骰查狼人表（狼化者 +1）。角色自己停到狼人所在格**不会**遭遇狼人。
  - **狼人表**（`WEREWOLF_CHART`）：1）变成狼化者；2）失去 1 命并立即再掷；3）随机 1 名随从被杀，没有则失 1 命；4）狼人以力量 8 攻击你（`WEREWOLF_STR`）；5）狼人传送到你选的另一名角色处，他立即查表；6+）任选：生命全满 / 命运全满 / 弃掉版图上任意 1 张冒险牌 / 下一次移动改为传送到本区域任意一格。
- **成为狼化者（Lycanthrope）**：遭遇狼人人偶（表上 1）、与狼化者角色战斗（被其击败时查表）、Direwolf 击败、Curse of the Werewolf 等都可能使角色成为狼化者。拿 1 张狼化牌正面朝上放在角色卡旁；已有狼化牌的再次“成为”则忽略。**狼化牌上的效果只在夜晚生效，但白天仍算作狼化者**（Peasant Mob、Wolf Slayer、Growing Suspicions、Wolfwood、Wolfsbane 等判断的是“是否狼化者”）。变成蟾蜍时弃掉狼化牌；蟾蜍成为狼化者时恢复原角色，再拿狼化牌。
  - 狼化牌（夜晚）：战斗和灵能战斗攻击点数 +2；停在有其他角色的格子（内域除外）必须攻击他而不遭遇该格；击败其他角色时对方查狼人表，自己不拿通常奖励。
- **替代结局**：明置 / 暗置变体照旧（与其他扩展的结局混用）；明置变体移除带暗置图标的牌，反之亦然；★ 条目影响所有角色；王冠上的角色必须遭遇结局卡，不能施放谕令术、不能遭遇王冠上的其他角色（除非卡上另说）；内域生物与结局卡不受法术影响、不能被回避；有人到达王冠后被杀死的角色直接输掉。

## I.3 冒险牌（111 张，97 种）
Stat 列：S = 力量、C = 技巧。Enc = 遭遇编号。月相事件的 Sub 列写 “Lunar Event”。[EN] 原文中的 “If it is Day / Night …” 在数据里写成 ☼白天 / ☾夜晚 段。

### I.3.1 事件 Event（18 张，18 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Aegis of Daylight | 白昼神盾 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. Whenever a character is defeated by a creature, the attack is considered a stand-off instead. Discard this card when Night falls. |
| All Hallows Eve | 万圣夜 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. Whenever a character visits a Stranger or Place, he may gain 2 gold. Discard this card when Day breaks. |
| Blinding Radiance | 炫目光辉 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. Characters may evade Enemies instead of attacking them. Discard this card when Night falls. |
| Children of the Night | 暗夜之子 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. Whenever a character encounters a space with instructions to draw 1 or more Adventure Cards, he must draw 1 more card than required. Discard this card when Day breaks. |
| Divine Retribution | 神罚 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. Whenever a character kills an Enemy during his turn, he may take an extra turn (each character may only do this once per round). Discard this card when Night falls. |
| Fright Night | 惊魂夜 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. Whenever a character moves into a space that has an Enemy, he must end his move there instead of moving the full distance as indicated by the die roll. Discard this card when Day breaks. |
| Growing Suspicions | 疑心渐起 | Event |  |  | 1 | 1 | Each character must roll 1 die and subtract 1 from his score for each Lycanthrope character in play (to a minimum of 1): 1) Lose 2 lives 2) Lose 1 life 3) Lose 1 life 4) Miss 1 turn 5) Miss 1 turn 6) No effect Then discard this card. |
| Guiding Light | 指引之光 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. Whenever a character rolls a die for his move, he may move any number of spaces up to his die roll, instead of moving the full distance as indicated by his die roll. Discard this card when Night falls. |
| Holy Day | 圣日 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. After a character rolls the die when praying, he may add up to 3 to the score. Discard this card when Night falls. |
| Luminous Blessing | 光辉祝福 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. Whenever a character starts his turn, he may either heal 1 life or replenish 1 fate. Discard this card when Night falls. |
| Midnight Howl | 午夜狼嚎 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. Whenever a character is defeated by an Enemy in battle or psychic combat, in addition to losing 1 life, he must roll 1 die on the Werewolf’s chart. Discard this card when Day breaks. |
| Moon Mist | 月雾 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. Whenever a character rolls a die for his movement, he must roll an additional die and use the lowest result for his move. Discard this card when Day breaks. |
| Morning Song | 晨歌 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. Whenever a character has just completed his move, he may discard any Adventure Cards of his choice on his space. Discard this card when Night falls. |
| Night of the Pumpkin King | 南瓜王之夜 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. All Fields spaces are considered to be "Draw 3 Cards" spaces. If there are already any cards in the Fields space, draw only enough to take the total to 3 cards. Discard this card when Day breaks. |
| Restless Dead | 亡者不安 | Event |  |  | 1 | 1 | ⚠ [PL] 回译：Take all trophies from every character and shuffle them. Starting with your space and continuing clockwise, place 1 faceup Enemy on each space until the trophies run out. Then discard this card. |
| Triumphant Daybreak | 凯旋黎明 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Day. Whenever a character engages a creature in battle or psychic combat, he may add 2 to his attack score. Discard this card when Night falls. |
| Vampiric Thirst | 嗜血渴望 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. Whenever a character kills an Enemy, he may gain 1 life. Discard this card when Day breaks. |
| Witching Hour | 巫术时刻 | Event | Lunar Event |  | 1 | 1 | When revealed, flip the Time Card to Night. Whenever a character starts his turn, he may gain his full complement of Spells, according to his current Craft. Discard this card when Day breaks. |

### I.3.2 敌人 Enemy（36 张，27 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Balefire Dragon | 灾火之龙 | Enemy | Dragon | S7 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Craft, you must discard all other cards in this Region. It will remain here until it is killed. |
| Crawling Hand | 爬行断手 | Enemy | Monster | S1 | 2 | 2 | If you do not kill the Crawling Hand, roll 1 die and move it that number of spaces clockwise. |
| Crypt Wyvern | 墓穴飞龙 | Enemy | Dragon | C5 | 3 | 1 | It will remain here until it is killed. If you are defeated, in addition to your losing 1 life, the Dragon drops you in the Graveyard. |
| Direwolf | 恐狼 | Enemy | Animal | S2 | 2 | 3 | If you are defeated, in addition to losing 1 life, you become a Lycanthrope. It will remain here until it is killed. |
| Duskwood Wraith | 暮林幽魂 | Enemy | Spirit | C2 | 3 | 2 | If it is Night, add 1 to the Wraith's attack score. It will remain here until it is killed. |
| Eventide Invoker | 暮色召唤者 | Enemy | Cultist | C4 | 3 | 1 | When revealed, flip the Time Card to Night. If you kill the Invoker, flip the Time Card to Day. He will remain here until he is killed. |
| Fire Giant | 火巨人 | Enemy | Monster | S8 | 2 | 1 | If you do not kill the Fire Giant, roll 1 die and move him that number of spaces clockwise. For each space he moves onto, any characters there lose 1 life and any cards there are discarded. |
| Fire Salamander | 火蜥蜴 | Enemy | Animal | S1 | 2 | 1 | When revealed, discard all other cards in this Region. It will remain here until it is killed. |
| Flesh Golem | 血肉魔像 | Enemy | Construct | S? | 2 | 1 | The Golem's Strength is equal to the number of trophy points you have (to a minimum of 1). If you kill the Golem, gain 1 Strength, but you must discard him instead of taking him as a trophy. He will remain here until he is killed. |
| Harvest Horror | 收获恐魔 | Enemy | Elemental | C1 | 3 | 3 | A minion of the Pumpkin King has claimed this area for its master. It will remain here until it is killed. |
| Headless Horseman | 无头骑士 | Enemy | Spirit | C3 | 3 | 1 | If you are defeated, the Horseman will move to your space at the end of your movement next turn. |
| Herald of the Dawn | 黎明使者 | Enemy | Construct | S6 | 2 | 1 | When revealed, flip the Time Card to Day. Good characters may automatically evade the Herald of the Dawn instead of attacking it. It will remain here until it is killed. |
| Lunar Witch | 月之女巫 | Enemy | Cultist | C3 | 3 | 2 | If you kill the Witch during the Night, you may gain 1 Spell, if your Craft allows. She will remain here until she is killed. |
| Lurking Horror | 潜伏恐魔 | Enemy | Monster | S3 | 2 | 1 | If you attack the Lurking Horror during the Night, you cannot roll a die for your attack roll. It will remain here until it is killed. |
| Mummy *(reprint)* | 木乃伊 | Enemy | Spirit | C2 | 3 | 1 | A rotting Mummy roams this area in search of his tomb. If you are defeated and lose 1 life, your wounds become infected and you must lose 1 additional life. It will remain here until it is killed. |
| Mummy King | 木乃伊王 | Enemy | Spirit | C7 | 3 | 1 | If you kill the Mummy King, you may look through the Adventure discard pile and take one Object of your choice. It will remain here until it is killed. |
| Night Gaunt *(同名异效)* | 夜魇 | Enemy | Spirit | C6 | 3 | 1 | If you kill the Night Gaunt during the Night, flip the Time Card to Day and gain 1 Craft. It will remain here until it is killed. |
| Night Stalker | 夜行猎手 | Enemy | Cultist | S5 | 2 | 1 | If you are defeated during the Night, you do not lose a life. Instead, you must take the Night Stalker as a Follower with the following effect: You lose 1 life at the start of each of your turns. Discard the Night Stalker when Day breaks. |
| Pit Fiend Shirker | 怠惰坑魔 | Enemy | Monster | S4 | 2 | 1 | You may move the Shirker to any other space in this Region instead of attacking it. |
| Scarecrow | 稻草人 | Enemy | Construct | S2 | 2 | 1 | When revealed, place the Scarecrow in a Fields space of your choice in any Region. It will remain there until it is killed. |
| Sepulchre Spectre | 墓窟怨灵 | Enemy | Spirit | C1 | 3 | 2 | When revealed, move all Spirits in every Region to this space. It will remain here until it is killed. |
| Swamp Creature | 沼泽怪物 | Enemy | Monster | S3 | 2 | 1 | A creature from the swamp is menacing this area. It will remain here until it is killed. |
| Umbral Drake | 暗影幼龙 | Enemy | Dragon | S6 | 2 | 1 | You may evade the Dragon during the Day. It will remain here until it is killed. |
| Vampire Bats *(reprint)* | 吸血蝠群 | Enemy | Spirit | C2 | 3 | 1 | A swarm of Vampire Bats swoops down upon you. If you defeat them, the attack counts as a stand-off unless your attack score wins by 2 or more points. The swarm will remain here until it is killed. |
| Vampire Prince *(同名异效)* | 吸血鬼亲王 | Enemy | Spirit | C9 | 3 | 1 | An imperious Vampire Prince dominates this area. If you are defeated, in addition to your losing 1 life, he will kill 1 of your Followers at random. If you have none, you lose 1 additional life instead. He will remain here until he is killed. |
| Wolfen | 狼魔 | Enemy | Monster | S3 | 2 | 2 | If you are defeated, in addition to losing 1 life, you must roll 1 die on the Werewolf's chart. It will remain here until it is killed. |
| Zombie Dragon | 僵尸龙 | Enemy | Dragon | C8 | 3 | 1 | A dreadful Zombie Dragon is terrorising this area. It will remain here until it is killed. |

### I.3.3 陌生人 Stranger（12 张，12 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Cairn Caretaker | 石冢守墓人 | Stranger |  |  | 4 | 1 | The Caretaker will remain here for the rest of the game. You may discard any of your trophies to gain 1 Strength or Craft for each. |
| Cauldron Crone *(reprint)* | 坩埚老妪 | Stranger |  |  | 4 | 1 | The Cauldron Crone will remain here for the rest of the game. Roll 1 die: 1) Become a Toad for 3 turns 2) Lose 2 lives 3) Lose 1 life 4) Heal 1 life 5) Heal 2 lives 6) Heal up to your life value |
| Corpse Collector | 收尸人 | Stranger |  |  | 4 | 1 | When revealed, draw 8 Adventure Cards and place any Enemies on this card as trophies, then discard the rest. Once per visit, you may take one trophy of your choice from this card. When all trophies have been taken, discard this card. The trophies do not count towards the number of cards on this space. |
| Dawn Bringer | 破晓者 | Stranger |  |  | 4 | 1 | Gain 2 fate, then all other characters in this Region may gain 1 fate. If it is Night, flip the Time Card to Day, then discard this card. |
| Deranged Alchemist | 疯狂炼金术士 | Stranger |  |  | 4 | 1 | Roll 1 die: 1) Become a Toad for 3 turns 2) Lose 1 Craft 3) Lose 1 Strength 4) Gain 1 Strength 5) Gain 1 Craft 6) You may change any or all your Strength points you have into Craft points, or vice versa, then discard this card |
| Fallen Adventurer | 阵亡冒险者 | Stranger |  |  | 4 | 1 | If it is Night, the corpse springs to life and attacks you with Strength 4. If it is Day, you may take one Object of your choice from the Purchase deck for free, then discard this card. |
| Ghostwood Ent | 鬼木树人 | Stranger |  |  | 4 | 1 | You may discard one of your trophies to gain your full complement of Spells, according to your current Craft. Once a character chooses to do so, discard this card. |
| Lantern Sprite | 提灯精灵 | Stranger |  |  | 4 | 1 | The Lantern Sprite will remain here for the rest of the game. Take a secret look at the top card on the Adventure deck and place it facedown in front of any character of your choice. At the start of that character's next turn, he must place the card on top of the Adventure deck. |
| Mischievous Devil | 捣蛋小恶魔 | Stranger |  |  | 4 | 1 | Roll 1 die: 1) You must give one of your Objects to another character of your choice 2) You must give one of your Objects to another character of your choice 3) You must ditch one of your Objects at random. 4) You must ditch one of your Objects at random. 5) Take one Object of your choice from any character, then discard this card. 6) Take one Object of your choice from any character, then discard this card. |
| Night Carriage | 夜行马车 | Stranger |  |  | 4 | 1 | If it is Day, roll 1 die and move the Carriage that many spaces clockwise. If it is Night, immediately move to any other space in this Region, then discard this card. |
| Peasant Mob | 暴民 | Stranger |  |  | 4 | 1 | If you are a Lycanthrope, you are killed! If you are not a Lycanthrope, you may move the Peasant Mob to any space with an Adventure Card, then discard all other Adventure Cards on that space. |
| The Phantom | 魅影 | Stranger |  |  | 4 | 1 | When revealed, draw 8 Adventure Cards and place any Followers on this card, then discard the rest. Once per visit, you may take one Follower of your choice from this card. When all Followers have been taken, discard this card. The Followers do not count towards the number of cards on this space. |

### I.3.4 物品 Object（9 张，6 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Book of the Dead | 亡者之书 | Object |  |  | 5 | 1 | Whenever you kill an Enemy in psychic combat, you may place it on this card instead of keeping it as a trophy. You may discard any Enemies on this card to add their Craft to yours during a psychic combat of your choice. |
| Nightshroud | 夜幕斗篷 | Object |  |  | 5 | 1 | If it is Night, you may evade any creatures or characters. |
| Prayer Book | 祈祷书 | Object |  |  | 5 | 1 | After rolling the die when praying, you may add up to 3 to the score. |
| Tricks and Treats | 不给糖就捣蛋 | Object |  |  | 5 | 2 | If you land on another character, you may take one Object of your choice from him and then give him this card. This counts as your encounter for the turn. |
| Wolfsbane | 狼毒草 | Object |  |  | 5 | 2 | After rolling the die for the Werewolf's chart, you may add up to 2 to the score. If you are a Lycanthrope, you may discard the Wolfsbane to discard your Lycanthrope card. |
| Wooden Stake | 木桩 | Object | Weapon |  | 5 | 2 | You may discard the Stake when you are about to engage a creature in battle or psychic combat to automatically roll a 6 for your attack roll. |

### I.3.5 魔法物品 Magic Object（12 张，12 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Doomsword | 末日之剑 | Magic Object | Weapon |  | 5 | 1 | Add 3 to your Strength during battle. If you roll a 1 for your attack roll, you are automatically defeated regardless of your attack score. |
| Ghostwood Wand | 鬼木魔杖 | Magic Object |  |  | 5 | 1 | Whenever a Spirit is placed in the discard pile, you may gain 1 Spell, if your Craft allows. |
| Hammer of Light | 光明之锤 | Magic Object | Weapon |  | 5 | 1 | Add 1 to your Strength during battle. If it is Day, add 3 to your Strength during battle instead. |
| Holy Water | 圣水 | Magic Object |  |  | 5 | 1 | No evil character may have the Holy Water. You do not lose a life in the Desert. You may discard the Holy Water to discard any Enemies you are about to engage in psychic combat. |
| Hungering Artefact | 饥渴神器 | Magic Object |  |  | 5 | 1 | At the end of your turn, you must discard all Adventure Cards on your space. |
| Living Doll | 活人偶 | Magic Object |  |  | 5 | 1 | You must take the Doll and ditch all of your other Objects. You may have no other Objects until you visit the Alchemist in the City and discard this Object to gain a gold. |
| Pharaoh's Crown | 法老之冠 | Magic Object |  |  | 5 | 1 | If you engage a creature in battle or psychic combat, you may force the creature to reroll its attack roll. You may only do this once per turn. |
| Self-Portrait | 自画像 | Magic Object |  |  | 5 | 1 | When revealed, place 4 lives on this card. Whenever you lose a life, you may discard 1 life from the Portrait instead. Discard this card when all its lives have been discarded. |
| Shadow Dagger | 暗影匕首 | Magic Object | Weapon |  | 5 | 1 | Add 1 to your Craft during psychic combat. If it is Night, add 3 to your Craft during psychic combat instead. |
| Sun Shield | 太阳盾 | Magic Object | Armour |  | 5 | 1 | If you are defeated in battle or psychic combat, roll 1 die (if it is Day, you may add up to 3 to the score): 1-5) You lose the attack as normal 6) You do not lose the attack; it is considered a stand-off instead |
| Syphoning Sceptre | 汲能权杖 | Magic Object | Weapon |  | 5 | 1 | If you defeat a character in battle or psychic combat, you may take one of his Strength or Craft points and add it to your own instead of your normal reward. |
| Witch's Broom | 女巫扫帚 | Magic Object |  |  | 5 | 1 | Whenever you move during the Night, you may move any number of spaces up to your die roll instead of moving the full distance as indicated by the die roll. |

### I.3.6 随从 Follower（12 张，11 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Black Cat | 黑猫 | Follower |  |  | 5 | 1 | You must take the Cat as a Follower and discard all of your fate. You cannot replenish or gain fate. You may discard the Cat if you roll a 1 during your turn. |
| Champion of Light | 光明勇士 | Follower |  |  | 5 | 1 | No evil character may have the Champion of Light. If it is Day, you may roll an additional die in battle and psychic combat and add the result to your attack score. If it is Night, you may discard the Champion to flip the Time Card to Day. |
| Disciple of Darkness | 黑暗信徒 | Follower |  |  | 5 | 1 | No good character may have the Disciple of Darkness. If it is Night, you may always have at least 1 Spell if your Craft allows (gain a Spell each time you cast your last Spell). If it is Day, you may discard the Disciple to flip the Time Card to Night. |
| Fortune Teller | 算命师 | Follower |  |  | 5 | 1 | ⚠ [S]：At the start of your turn, you may take a secret look at the top card on the Adventure deck. |
| Keeper of the Vigil | 守夜人 | Follower |  |  | 5 | 2 | When revealed, flip the Time Card to Day. After you draw an Adventure Card, you may discard it and draw another Adventure Card to replace it, which you must encounter. The Keeper of the Vigil then departs to the discard pile. |
| Lost Soul | 迷失之魂 | Follower |  |  | 5 | 1 | After you visit the Chapel or Graveyard, you may discard the Lost Soul to gain 1 Strength, Craft, life, fate or Spell, if your Craft allows. |
| Red Riding Hood | 小红帽 | Follower |  |  | 5 | 1 | After you have completed your move, you must move the closest Enemy in your Region to your space. If two or more Enemies are an equal distance away, you choose which Enemy is moved. |
| The Bride | 新娘 | Follower |  |  | 5 | 1 | The Bride will become your Follower if you discard one of your trophies. Whenever you attack another character you may choose to make the attack psychic combat. You may not do this when you are attacked by another character. |
| Torchbearer | 持火炬者 | Follower |  |  | 5 | 1 | When revealed, flip the Time Card to Day. If you are defeated by a creature, you suffer all the penalties but you may immediately attack the creature again, instead of ending your turn. You may only do this once per turn. |
| Witch Finder | 猎巫人 | Follower |  |  | 5 | 1 | After you encounter a space with instructions to draw one or more Adventure Cards and have drawn the required number of cards, you may draw one additional card if there are no Enemies on your space. |
| Wolf Slayer | 屠狼者 | Follower |  |  | 5 | 1 | No Lycanthrope character may have the Wolf Slayer. If it is Day, add 2 to your Strength. If it is Night, add 2 to your Craft. |

### I.3.7 地点 Place（12 张，11 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Boneyard | 骸骨场 | Place |  |  | 1 | 1 | The Boneyard will remain here for the rest of the game. Once per visit, if the top card on the Adventure discard pile is an Enemy, you must place it on this space. |
| City of the Shadows | 暗影之城 | Place |  |  | 6 | 1 | If it is Day, roll 1 die; if it is Night, roll 2 dice: 1-2) Attacked by a Vampire Prince with Craft 9 3-5) Roll 1 die on the Werewolf's Chart 6-8) Gain 1 Spell 9-11) Gain 1 Craft 12) Gain a Talisman, then discard this card. |
| Gypsy Caravan | 吉普赛篷车 | Place |  |  | 6 | 1 | Once per visit, you may pay 3 gold to do the following: If it is Day, gain 1 Strength. If it is Night, gain 1 Craft. Then roll 1 die and move the Caravan that many spaces clockwise. |
| Haunted Hamlet | 闹鬼村落 | Place |  |  | 1 | 1 | The Hamlet will remain here for the rest of the game. If you visit the Hamlet during the Day, it is treated as if you were visiting the Village. If you visit the Hamlet during the Night, you must move 1 Spirit from any Region to this space. |
| Laboratory | 实验室 | Place |  |  | 6 | 1 | You may reanimate one of your trophies (place this card on the Enemy). The reanimated Enemy becomes your Follower and adds its Strength or Craft to yours during a battle or psychic combat of your choice; then discard this card and the reanimated Enemy. |
| Raging Volcano | 狂暴火山 | Place |  |  | 6 | 1 | Roll 1 die: 1) Lose 1 life 2) Lose 1 life 3) Discard all other Adventure Cards in this Region 4) Discard all other Adventure Cards in this Region 5) Discard all Adventure Cards (including this card) in every Region. 6) Discard all Adventure Cards (including this card) in every Region. |
| Sacred Ground | 圣地 | Place |  |  | 6 | 1 | The Sacred Ground will remain here for the rest of the game. If it is Day, roll 1 die to pray with the same results as at the Chapel. If it is Night, roll 1 die to pray with the same results as at the Graveyard. |
| Treasure Trove | 宝藏窖 | Place |  |  | 6 | 2 | When revealed, roll 2 dice and place that much gold on this card. Once per visit, you may take up to 2 gold from this card. When all gold has been taken, discard this card. |
| Twilight Forest | 暮光森林 | Place |  |  | 1 | 1 | If it is Day, flip the Time Card to Night; then discard this card. If it is Night, roll 1 die and draw that number of Adventure Cards. Place 1 Adventure Card of your choice on this space and then discard the rest. |
| Wall of Fire | 火墙 | Place |  |  | 1 | 1 | ⚠ [S]：Any character who enters this space during his move must end his movement. If you do not have a Talisman, lose 1 life. If you have a Talisman, gain 1 Strength and 1 Craft and then discard this card.（[PL]：1 Strength **or** Craft） |
| Wolfwood | 狼林 | Place |  |  | 6 | 1 | The Wolfwood will remain here for the rest of the game. If you are a Lycanthrope, move the Werewolf to any space with another character. The character must then roll 1 die on its chart. If you are a not a Lycanthrope, move the Werewolf to this space and roll 1 die on its chart. |

## I.4 法术（10 张，9 种）
| Spell | 中文名 | # | 施放时机 | Text [EN] |
|---|---|---|---|---|
| Benediction | 祝祷术 | 1 | 在任意角色的回合开始时对其施放 | Cast on any character at the start of his turn. The character gains 2 lives. If it is Day, the character gains an additional 2 lives. |
| Burial Rites | 葬礼仪式 | 1 | 在你的回合开始时施放 | Cast at the start of your turn. If it is Day, roll 1 die to pray with the same results as at the Chapel. If it is Night, roll 1 die to pray with the same results as at the Graveyard. |
| Curse of the Werewolf | 狼人诅咒 | 2 | 在任意角色的回合开始时对其施放 | Cast on any character at the start of his turn. If the character is not a Lycanthrope, he becomes a Lycanthrope. If the character is a Lycanthrope, he must roll 1 die on the Werewolf’s chart. |
| Drain Life | 吸取生命 | 1 | 对你即将遭遇的敌人施放 | Cast on an Enemy you are about to encounter. Discard the Enemy and heal an amount of life equal to the Enemy's Strength or Craft. |
| Exorcise | 驱魔术 | 1 | 在你刚完成移动时施放 | Cast when you have just completed your move. Discard 1 Spirit in any Region. If it is Day, you may take the Spirit as a trophy instead of discarding it. |
| Feral Hunger | 野性饥渴 | 1 | 在任意角色即将与生物进行战斗或灵能战斗时施放 | Cast when a character is about to engage a creature in battle or psychic combat. The creature automatically rolls a 6 for its attack roll. If it is Night, all creatures automatically roll a 6 for their attack rolls until the start of your next turn. |
| Haunting Poltergeist | 缠身骚灵 | 1 | 在任意角色的回合开始时对其施放 | Cast on any character at the start of his turn. That character must take this card as a Follower and only moves 1 space per turn. The character must discard this card if he crosses the River, either by bridge, raft or ferry. |
| Reanimate | 复活术 | 1 | 对你刚杀死的敌人施放（把此牌放在该敌人上） | Cast on an Enemy you just killed (place this card on the Enemy). The reanimated Enemy becomes your Follower and adds its Strength or Craft to yours during 1 battle or psychic combat of your choice. Then, discard this card and the reanimated Enemy. |
| Solstice Ritual | 至日仪式 | 1 | 随时施放 | Cast at any time to flip the Time card. |

## I.5 时间牌、狼化牌、狼人卡与替代结局
| Card | 中文名 | Deck | # | Text [EN] |
|---|---|---|---|---|
| Time Card (Day / Night) | 时间牌（白天 / 夜晚） | `time` | 1 | Day: During the Day, each creature subtracts 1 from its attack score during battle and psychic combat (to a minimum of 1). If a character fights two or more Enemies at the same time, each Enemy subtracts 1 from the attack score. / Night: During the Night, each creature adds 1 from its attack score during battle and psychic combat. If a character fights two or more Enemies at the same time, each Enemy adds 1 to the attack score. |
| Lycanthrope | 狼化者 | `lycanthrope` | 6 | You gain the following abilities during the Night: • Add 2 to your attack score during battle and psychic combat. • Whenever you land on a space with another character (except in the Inner Region), you must attack him instead of encountering the space. • Whenever you defeat another character in battle or psychic combat, the defeated character must roll 1 die on the Werewolf’s chart instead of you claiming your normal reward. |
| Werewolf | 狼人 | `lycanthrope` | 1 | Whenever a character rolls a 1 for his move, he must roll 1 die and move the Werewolf that number of spaces at the end of his turn. If it is Night, the Werewolf must end its movement in the first space that it enters with a character. Werewolf Chart When the Werewolf lands on your character, you must roll 1 die (add 1 to your score if you are a Lycanthrope): 1) You become a Lycanthrope (take a Lycanthrope Card). 2) Lose 1 life then immediately roll again on this chart. 3) One of your Followers, determined at random, is killed. If you have no Followers, you lose 1 life instead. 4) The Werewolf attacks you with a Strength of 8. 5) The Werewolf teleports to another character of your choice, who must immediately roll 1 die on this chart. 6+) You may either heal all of your lives, replenish all of your fate, discard any Adventure Card from the board, or teleport to any space in this Region as your next move. |

| Ending | Variant | 需要的扩展 | Text [EN] |
|---|---|---|---|
| Blood Moon Werewolf（血月狼人） | Hidden（S12 / C12 / 4 命） | Blood Moon 其余部分 | In order to use this Alternative Ending, you you must be playing with the rest of the Blood Moon expansion. If you are not a Lycanthrope, you must choose whether to attack the Blood Moon Werewolf using Strength or Craft. Each time you defeat the Blood Moon Werewolf, remove one of its lives and immediately attack it again. If you have a stand-off or are defeated, your turn ends and you must roll on the Werewolf’s chart. The character who removes the Blood Moon Werewolf’s last life wins the game! If you are a Lycanthrope, at the start of each of your turns, you must choose one character in any Region and attack him (your character remains on the Crown of Command). If you defeat the character, he is killed. If the character defeats you, he claims a reward as normal. If all other characters are killed, you win the game! |
| Horrible Black Void（恐怖黑洞） | Hidden | — （规则单：可单独使用） | You and all of your possessions are pulled into the Horrible Black Void, you lose the game! After a character encounters the Horrible Black Void, remove it from the game. Then draw another Alternative Ending Card and place it facedown on the Crown of Command for the next character to encounter. |
| Lightbearers（持光者） | Revealed | Blood Moon 其余部分（[PL]：时间牌规则） | In order to use this Alternative Ending, you must be playing with the rest of the Blood Moon expansion. All players start the game with characters of good alignment. Characters are always good; if an effect changes a character's alignment, he loses 1 life instead. At the start of the game, each character must take 2 fate from the stockpile and place them on this card. Whenever Night falls, discard 1 fate from this card. If the last fate is discarded, the game ends and all players lose. If a character enters the Crown of Command before the last fate is discarded, all players win the game! Characters cannot attack each other. Instead, characters may freely exchange gold, Objects, and Followers when they encounter each other. If 2 or more characters are on the same space, they may add their Strength value or Craft value together during battle or psychic combat. |

## I.6 角色（3）
| Character | Start | Align | S | C | Life | Fate | Abilities [EN]（[PL] 一致） |
|---|---|---|---|---|---|---|---|
| Doomsayer 末日预言者 | City（o12） | Neutral | 3 | 4 | 4 | 3 | ① Whenever any character draws an Enemy, you may replenish 1 fate. ② Whenever any character draws an Event, you may gain 1 Spell, if your Craft allows. ③ Whenever you draw an Adventure Card that is not an Enemy or an Event, you may draw 1 additional card. You may only do this once per turn. |
| Grave Robber 盗墓贼 | Graveyard（o2） | Evil | 2 | 4 | 4 | 3 | ① Whenever you encounter a space with instructions to draw 1 or more Adventure Cards, you may draw the top card on the Adventure discard pile and then draw the remaining cards from the Adventure deck as normal. You may only do this once per turn. ② Whenever you discard an Adventure Card, you must place it at the bottom of the discard pile. ③ Whenever you visit the Graveyard, you may draw the top 8 cards from the Adventure deck and take 1 Object of your choice. Then, discard the remaining cards. |
| Vampire Hunter 吸血鬼猎人 | Chapel（o6） | Good | 3 | 3 | 4 | 2 | ① After you encounter a space with instructions to draw 1 or more Adventure Cards and have drawn the required number of cards, you may investigate. To do so, discard 1 card on your space that is not an Enemy and draw one more card to replace it, which you must encounter. ② Whenever you engage an Enemy in battle or psychic combat, add 1 to your attack roll.（[PL]：attack score） ③ Whenever you visit the Graveyard, you may draw 1 Adventure Card instead of resolving the instructions on the space. |

三人都是 1 金币、无起始法术、无起始物品。

## I.7 ⚠ 不确定点
1. **三张缺页牌**：talismanwiki 存档里没有 Restless Dead、Wall of Fire、Fortune Teller。Restless Dead 按 [PL] 回译（[FFG] 帖里玩家的转述与之一致）；Fortune Teller 按 [S] 摘要，与 [PL] 一致；**Wall of Fire** [S] 摘要（两次搜索一致）写 “gain 1 Strength **and** 1 Craft”，[PL] 写“1 点力量**或**技巧”——数据按 [S] 记“和”，需要实卡复核。
2. **Aegis of Daylight 遭遇编号**：[EN] 页缺，按 [PL] 记 1（与其他月相事件一致）。
3. **Flesh Golem 力量 “?”**：等于遭遇者的战利品点数（至少 1）。`str` 记最小值 1，引擎需按遭遇者动态计算。
4. **Vampire Prince**：血月版 “kill” 随从，地下城数据（[PLW] 回译）“discard”。若地下城实卡也是 kill，两者可合并为重印（`vampire_prince_b`）。Vampire Bats 两版措辞不同但效果一致，按重印处理。
5. **Lightbearers**：[EN] “must be playing with the rest of the Blood Moon expansion”，[PL] 写“需要使用时间牌规则”；最后一条 [EN] “add their Strength value or Craft value together”，[PL] 写“初始（printed）力量 / 技巧值”。数据按 [EN]。
6. **Vampire Hunter** 第 2 条：[EN] attack roll（攻击骰），[PL] 攻击点数；数据按 [EN]，实际效果相同。
7. **地点遭遇编号 1**：Boneyard、Haunted Hamlet、Twilight Forest、Wall of Fire 是地点但遭遇编号 1（[EN]/[PL] 一致），照录。
8. **狼人卡的 DeckId**：没有单独的牌堆，和狼化牌一起放在 `'lycanthrope'`（id `werewolf_npc`，`copies: 1`）；发狼化牌时只能拿 `BLOOD_MOON_LYCANTHROPE_ID`。时间牌、狼化牌、狼人卡的 `type` 暂记 `'event'`，靠 `deck` 区分，没有遭遇编号。
9. **Wolf Slayer** “狼化者不能拥有”：`CardMods.forbid` 只管阵营，需引擎单独判断（角色成为狼化者时要抛弃它）。Hammer of Light / Shadow Dagger 的 `mods` 只记常驻 +1，白天 / 夜晚的 +3 需引擎按时间牌替换。
10. **Midnight Howl** 原文 “roll 1 die on the Werewolf's chart.” 后面的行首空格是排版残留，不是表项。
11. **中文名**：Lycanthrope = 狼化者（与主版图内域的“狼人巢穴”区分，Werewolf 人偶 = 狼人）；Lunar Event = 月相事件；Wolfen = 狼魔；Pumpkin King = 南瓜王；Time Card = 时间牌。

## I.8 实现要点（需要引擎改动）
- **数据接入**：`src/data/index.ts` 加 `BLOOD_MOON_CARDS` / `BLOOD_MOON_CHARACTERS` 和 PACKS 条目；`'time'`、`'lycanthrope'` 牌堆不洗进任何抽牌堆（时间牌开局放出，狼化牌是 6 张的供给堆，狼人卡开局放出）。客户端卡牌页要过滤 `_b` 复本；子类型 `construct` 已有中文标签则无需改。
- **时间状态** `state.time: 'day' | 'night'`（开局 day）：
  - 翻面触发：自己回合抽到 ≥1 张事件时，在遭遇前翻一次；月相事件 / `BLOOD_MOON_FLIP_TO` 里的牌翻到指定面；其余条件翻面（Eventide Invoker、Night Gaunt、Dawn Bringer、Twilight Forest、Champion of Light、Disciple of Darkness、Solstice Ritual）。已是该面不翻、不触发“入夜 / 破晓”。
  - 翻面时：弃掉在场的全部月相事件；“白昼来临时弃掉”的 Night Stalker 随从；Lightbearers 结局每次入夜弃 1 命运（为 0 全员输）。
  - 战斗修正：所有生物（敌人、狼人、固定敌人如哨兵 / 内域生物）攻击点数白天 −1（最低 1）、夜晚 +1，多敌人各自计算；Duskwood Wraith 夜晚再 +1。
  - 文字中的 ☼ / ☾ 段：遭遇 / 持有时按当前时间结算对应段（`BLOOD_MOON_DAY_NIGHT`）；持续效果（Wolf Slayer、Hammer of Light、Shadow Dagger、Nightshroud、Witch's Broom、Champion of Light、Disciple of Darkness、Lycanthrope）要随时间实时切换。
- **月相事件区**：时间牌旁的“在场月相事件”列表；16 种持续规则钩子：被生物击败改平局（Aegis）、拜访陌生人 / 地点 +2 金（All Hallows Eve）、可回避敌人（Blinding Radiance）、抽牌格多抽 1（Children of the Night）、杀敌后额外回合每轮一次（Divine Retribution）、进入有敌人的格必须停（Fright Night）、移动可少走（Guiding Light）、祈祷 +0~3（Holy Day）、回合开始回 1 命或 1 命运（Luminous Blessing）、被敌人击败后查狼人表（Midnight Howl）、移动掷 2 取低（Moon Mist）、移动后可弃本格冒险牌（Morning Song）、田野改为补到 3 张（Night of the Pumpkin King）、对生物攻击 +2（Triumphant Daybreak）、杀敌 +1 命（Vampiric Thirst）、回合开始补满法术（Witching Hour）。
- **狼人 NPC**：版图上的独立人偶（位置可在主版图和扩展版图）；触发：任一玩家移动骰掷出 1 → 回合结束后由该玩家掷骰移动狼人（选方向；夜晚遇角色即停；哨兵可自由渡河；不能过威能之门；到扩展版图末格时改放到内域外任意格）。停在有角色的格 → 移动者选 1 名角色查表。狼人表 6 项（含连锁再掷、随机杀随从、力量 8 攻击、传送到他人处再查、第 6 项 4 选 1 含“下一次移动改为本区域传送”）。查表修正：狼化者 +1、Wolfsbane 加至多 2。其他移动狼人的牌：Wolfwood（狼化者把狼人移到有其他角色的格并让其查表；否则移到此格自己查表）、狼人表第 5 项。
- **狼化者状态**：每名角色布尔 `lycanthrope`（拿 / 还狼化牌，6 张上限，已是则忽略）；变蟾蜍时移除；蟾蜍成为狼化者先恢复原形。夜晚：攻击点数 +2；停在有其他角色的格子（内域除外）强制攻击而不遭遇格子；击败角色时对方查狼人表代替奖励。判断“是否狼化者”的牌：Peasant Mob（是则被杀）、Wolf Slayer（不能拥有）、Growing Suspicions（场上狼化者数量修正）、Wolfwood、Wolfsbane（弃掉以移除狼化）、Curse of the Werewolf、Blood Moon Werewolf 结局。成为狼化者的来源：狼人表 1、Direwolf 击败、Curse of the Werewolf、与狼化者战斗落败（经狼人表）。
- **战斗相关**：Wooden Stake / Feral Hunger（攻击骰视为 6；Feral Hunger 夜晚持续到施法者下回合开始）；Pharaoh's Crown（每回合一次令生物重掷）；Doomsword（攻击骰 1 自动落败）；Sun Shield（落败后掷骰 6 改平局，白天 +0~3）；Torchbearer（被击败后可立即再战一次）；Champion of Light（白天额外 1 骰加攻击）；Vampire Hunter（对敌人攻击骰 +1）；Lurking Horror（夜晚不能掷攻击骰——攻击点数只算属性）；Vampire Bats（赢不到 2 点算平局）；Balefire Dragon（战前喷吐：1 骰 ≥ 技巧则弃本区域其他牌）；Flesh Golem（力量 = 战利品点数，杀死得 1 力量并弃掉）；Book of the Dead / Laboratory / Reanimate（把敌人存为一次性加成随从）；Syphoning Sceptre（击败角色时夺 1 点力量或技巧）；The Bride（攻击角色时可选灵能战斗）；Holy Water（弃掉以弃掉即将灵能战斗的敌人；沙漠不失命）；Drain Life（弃掉敌人并按其数值回命）。
- **移动 / 位置类**：Crawling Hand、Fire Giant（未被杀死则顺时针移动 1 骰格；火巨人沿途每格角色失 1 命、牌全弃）；Gypsy Caravan、Night Carriage（白天）顺时针移动；Headless Horseman（击败你后在你下回合移动结束时移到你的格）；Pit Fiend Shirker（可移到本区域另一格代替攻击）；Red Riding Hood（移动后把本区域最近的敌人拉到你格）；Scarecrow（翻开时放到任意区域的田野格）；Sepulchre Spectre（把所有区域的灵体集中到此格）；Haunted Hamlet（夜晚拉 1 个灵体过来）；Peasant Mob（移到任意有冒险牌的格并清空其他冒险牌）；Crypt Wyvern（落败丢到墓地）；Night Carriage 夜晚 / 狼人表 6 的区域内传送；Guiding Light / Witch's Broom（可少走）；Moon Mist（2 骰取低）；Fright Night / Wall of Fire（进入即停，即“穿过”触发）；Haunting Poltergeist（每回合只移动 1 格，渡风暴河弃掉）。
- **牌区 / 牌堆操作**：Fire Salamander、Balefire Dragon、Raging Volcano（弃掉本区域 / 所有区域的冒险牌）；Hungering Artefact（回合结束弃本格冒险牌）；Morning Song；Corpse Collector / The Phantom（抽 8 张，把敌人 / 随从存在牌上逐次领取，不计入格子牌数）；Boneyard（弃牌堆顶是敌人则放到此格）；Mummy King（从冒险弃牌堆拿物品）；Lantern Sprite（把牌堆顶牌暗置给某角色，下回合放回堆顶）；Fortune Teller（回合开始偷看堆顶）；Keeper of the Vigil（抽牌后可弃换 1 次）；Twilight Forest（夜晚抽 1 骰张留 1）；Restless Dead（收走所有战利品洗混，从当前格顺时针每格放 1 张敌人）；Grave Robber（抽弃牌堆顶、弃牌放弃牌堆底、墓地看 8 张拿物品）；Doomsayer（他人抽敌人 / 事件时触发，非敌非事件多抽 1）；Vampire Hunter（调查：弃非敌人牌重抽并必须遭遇；墓地改抽 1 张）；Witch Finder（无敌人时多抽 1）；Children of the Night。
- **其他卡牌机制**：Black Cat（弃光命运、不能恢复 / 获得命运，掷出 1 可弃）；Living Doll（抛弃其他物品且不能持有物品，直到在城市炼金术士处卖掉）；Self-Portrait（4 条替身生命）；Tricks and Treats（停在他人格时换走 1 件物品并把此牌交给他，算作本回合遭遇）；Mischievous Devil（给出 / 随机抛弃 / 夺取物品）；Deranged Alchemist（第 6 项力量 / 技巧任意互换）；Cairn Caretaker / Ghostwood Ent / The Bride（花战利品）；Lost Soul（拜访礼拜堂 / 墓地后弃掉得 1 项）；Prayer Book / Holy Day（祈祷 +0~3）；Sacred Ground / Burial Rites（按时间用礼拜堂或墓地的祈祷表）；Haunted Hamlet（白天当作村庄）；Fallen Adventurer（夜晚力量 4 攻击，白天免费拿购买牌堆物品）；Treasure Trove（2 骰金币，每次拿至多 2）；Ghostwood Wand（灵体进弃牌堆时得法术）；Exorcise（弃掉任意区域 1 个灵体，白天可作战利品）；Disciple of Darkness（夜晚至少 1 法术）；Divine Retribution（额外回合，每轮每人一次）。
- **结局**：Blood Moon Werewolf（暗置；S12 / C12 / 4 命，自选力量或技巧，连续攻击，平局或落败则回合结束并查狼人表；狼化者在王冠上每回合开始远程攻击任意区域的 1 名角色，击败即杀死，被击败则对方领奖，其余全灭则胜）；Horrible Black Void（暗置；遭遇者直接输，移出该结局并另抽 1 张暗置放回王冠）；Lightbearers（明置；全员善良且阵营锁定，改变阵营改为失 1 命；开局每人放 2 命运到牌上，每次入夜弃 1，为 0 全员输，任一角色进入王冠全员胜；角色不能互相攻击，相遇时可自由交换金币 / 物品 / 随从；同格角色战斗时可把力量值或技巧值相加——合作模式）。`BLOOD_MOON_REVEALED_ONLY` / `BLOOD_MOON_HIDDEN_ONLY` / `BLOOD_MOON_ENDING_REQUIRES`。
- **美术**：`scripts/artgen/prompts-blood_moon.json` 收录 106 张新卡（冒险牌 94 种 + 法术 9 + 时间牌、狼化者、狼人）+ 3 名角色的提示词；重印牌（`_b`）和结局卡不出图。

# Part J — The Firelands（火域，2013，小盒，无版图）

> 调研日期：2026-11-30。实现文件：`src/data/firelands.ts`（pack `'firelands'`）、`test/firelands.test.ts`、美术提示词 `scripts/artgen/prompts-firelands.json`。没有新版图；`src/data/index.ts` 尚未接入。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则单 The Firelands（1j1ju.com PDF，4 页，文本提取） | 组件数量、力量/技巧敌人、焚毁 / 防火、火域标记、地形牌（含与移动、其他扩展的交互）、贵族伊夫利特、饰品、替代结局；角色卡与结局卡的样图文字（提取时卡名排在正文之后） |
| [EN] | talismanwiki.com（经 Wayback Machine 存档）火域类目 96 页（64 种冒险牌 + 15 种法术 + 10 种地形 + 3 结局 + 4 角色，齐全） | 全部文字、数值、遭遇编号、Fireproof / Trinket / Weapon / Noble Ifrit 分类。文本提取丢了骰子表的序号（按顺序编号恢复） |
| [PL] | wiki.magiaimiecz.eu（波兰语，Galakta 译本《Kraina Ognia》）96 页；论坛 forum.magiaimiecz.eu t=3482 逐张清单（81 / 19 / 19 / 3 / 4 / 34） | 张数、遭遇编号、骰表顺序交叉核对；Trinket（Drobiazg）、Weapon（Broń）标记 |
| [RU] | Talisman Digital Edition 俄语 wiki 96 页 | 张数、遭遇编号、Fireproof（Огнеупорная карта）、Noble Ifrit（Знатный ифрит）分类交叉核对，与 [EN] 完全一致 |

**张数核对**：[RB] 组件表 = [PL] 清单 = [EN] / [RU] 张数（只计火域部分）——冒险牌 81、法术 19、地形牌 19、替代结局 3、角色 4、火域标记 34。冒险牌按类型（[PL] 清单顺序）：事件 21、敌人 15、陌生人 7、魔法物品 13、物品 10、随从 8、地点 7，共 64 种 / 81 张。敌人：伊夫利特（元素，力量/技巧，遭遇编号 1）14 张 / 9 种，其中贵族伊夫利特 6 种；烈焰邪教徒（邪教徒，力量 2，遭遇编号 2）1 张。法术 15 种 / 19 张（Crack the Earth、Extinguish、Restore the World、Terramorph 各 2 张）。地形牌 10 种 / 19 张。带防火符号的冒险牌 28 种 / 41 张；法术、地形、结局都没有防火标记。
**[EN] 张数会重复计算**：Leper 2 = 收割者 1 + 火域 1；Flying Carpet 2 = 收割者 1 + 火域 1；Ruins（地形）4 = 火域 3 + 先驱者（Harbinger）1。数据只记火域张数。

**重印牌**（id 加 `_x`，文字取自已有数据）：Leper、Flying Carpet（均为收割者，[EN] 文字一致）。`kindOf`（`src/engine/stats.ts`）目前只去掉 `_(r|d|t|c|h|w|s|b)$`，需要加上 `x`（`_f` 已被冰霜之地的 `pack_of_wolves_f` 等占用，所以没用）。
**地形牌 id**：前缀 `terrain_`（`terrain_ruins` 等 10 种），名称 / 文字直接取自基础版图同名格（`SPACES` 中 `pack === 'base'` 的第一格），`FIRELANDS_TERRAIN_KIND` 给出“地形牌 → 格子种类”。先驱者扩展里的 1 张 Ruins 地形牌是同一张牌，接入时可复用 `terrain_ruins`（另给 id 时注意不要撞名）。

## J.1 组件 [RB]
1 张规则单；81 张冒险牌；19 张法术；19 张地形牌（Terrain）；3 张替代结局；4 张角色卡和人偶；34 个火域标记（Fireland token）。卡牌带伊夫利特火焰符号。

**必用 / 可选**：使用火域扩展时必须同时使用新冒险牌、法术、火域标记和地形牌；新角色和替代结局可以随扩展使用，也可以单独使用。

## J.2 规则要点 [RB]
- **力量/技巧敌人（Strength/Craft）**：卡面只印一个“力量/技巧”数值。遭遇时角色可以选择用战斗或灵能战斗对付**所有**这类敌人（同时遭遇多个时一并选择）。这类战利品可以兑换成力量或技巧。数据：`str` = `craft` = 该值，`either: true`。
- **焚毁（Burn）**：把牌移出游戏放回盒中，成为“被焚毁的牌”；之后游戏效果不再与它互动，除非另有说明（Rise of the Phoenix 可把所有被焚毁的牌洗回各自牌堆；Ifrit Shapeshifter 在“敌人牌被焚毁”时加命运标记）。数据里统一译作“焚毁”。
- **防火（Fireproof）**：带防火符号的牌不受焚毁效果影响。要求焚毁某张牌时，不能选防火牌；全都是防火牌则无事发生。要求焚毁牌堆顶若干张时：翻开这么多张，把防火牌放到一边，焚毁其余的，再把放到一边的防火牌洗混放回牌堆顶。数据：文字前加【防火】（常量 `FIREPROOF`），列表 `FIRELANDS_FIREPROOF`（28 种）。让牌“获得防火”的效果：Simurgh Feather（你的所有牌）、Extinguish（直到你下回合开始，所有牌）、Winter Oil（本回合所有物品）。
- **火域标记（Fireland token）**：角色在有火域标记的格子**结束回合**时失去 1 条生命（`FIRELANDS_TOKEN_DAMAGE`）。每格最多 1 个（已有则不能再放，`FIRELANDS_TOKENS_PER_SPACE`）；不能放在内域（`FIRELANDS_NO_TOKEN_REGIONS`，含王冠）。总数 34（`FIRELANDS_TOKENS`）；Spreading Flames 结局在场时不限数量且可叠放。免疫：Ifrit Cloak、Extinguish。移除 / 移动：Restoring Rains、Taweez Amulet、Dousing Rod、Marid Sultana、Ifrit Sultan 被击败、Restore the World、Atlas of Al-Balkhi。
- **地形牌（Terrain）**：效果要求把地形牌放到某格时，该格原有的名字和文字被忽略，改用地形牌的名字和文字。若效果引用了因被地形牌覆盖而“不在版图上”的格子，该效果被忽略（例：神殿上放了废墟，酒馆掷 6 的“摆渡到神殿”无效；Ifrit Invasion 骰到不在版图上的格子则重掷）。地形牌只能被明确移除地形牌的效果移除（Restore the World、Royal Masons 只移废墟）。
  - 不能放在内域；不能放时忽略该效果。和城市扩展同用时，不能放在城市版图的“监狱”“城镇广场”（`FIRELANDS_NO_TERRAIN_KINDS`）。
  - 地形牌堆里没有所需种类时，从版图上选一张该种类的地形牌移过来。在已有地形牌的格子放新地形牌，原来那张回到地形牌堆。
  - 在版图上放置新角色时（如角色死亡后重新开始）忽略地形牌（按起始格原本的位置）。
  - **移动**：哨兵格被地形牌覆盖时，角色可以自由从外域渡到中域，不必击败哨兵；威能之门被覆盖时，可以自由从中域进入内域，不必撬锁 / 破门，术士也不会因未完成任务而拦住角色。
  - **扩展版图**：覆盖了版图之间连接格的地形牌不影响按扩展规则进出扩展版图；放在扩展版图最后一格（如地下城的宝藏室）时，角色进入该格必须停下，然后遭遇地形牌而不是该格。
  - 骰表：Ifrit Invasion 1–6 = 城堡 / 村庄 / 酒馆 / 礼拜堂 / 墓地 / 哨兵（`FIRELANDS_INVASION_TABLE`）；Terramorph 1–6 = 沙漠 / 峭壁 / 森林 / 丘陵 / 田野 / 树林（`FIRELANDS_TERRAMORPH_TABLE`）。会放地形牌的牌见 `FIRELANDS_PLACES_TERRAIN`。
- **贵族伊夫利特（Noble Ifrit）**：6 种用特殊颜色区分的敌人（Sultan、Sultana、Sheikh、Emir、Shapeshifter、Sorceress），翻开后有**持续效果**，直到被击败。数据：`FIRELANDS_NOBLE_IFRIT`（不加文字前缀）。“名字中带 Ifrit 的敌人”列表 `FIRELANDS_IFRIT_ENEMIES`（9 种，Emir、Sheikh、Ifrit Cloak 判断用）。
- **饰品（Trinket）**：卡面印 Trinket 关键字的物品，不计入携带上限；可以照常被抛弃、弃掉、偷走或卖掉。本扩展 4 张：Suleiman's Seal、Seeds of Paradise、Winter Oil、Dousing Rod——都是“用一次后放到某格（`FIRELANDS_TRINKET_HOME`：神殿 / 森林 / 城市 / 村庄），满足条件可在那里取回”。数据：文字前加【饰品】。
- **替代结局**：明置 / 暗置变体照旧（与其他扩展的结局混用）；★ 条目影响所有角色；王冠上的角色必须遭遇结局卡，不能施放谕令术、不能遭遇王冠上的其他角色（除非卡上另说）；内域生物与结局卡不受法术影响、不能被回避；有人到达王冠后被杀死的角色直接输掉。

## J.3 冒险牌（81 张，64 种）
Stat 列：S = 力量、C = 技巧、S/C = 力量/技巧（同值，可选战斗或灵能战斗）。Enc = 遭遇编号。Sub 列含 Fireproof / Noble Ifrit / Trinket / Weapon 标记。


### J.3.1 事件 Event（21 张，12 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Rise of the Phoenix | 凤凰重生 | Event | Fireproof |  | 1 | 1 | The Phoenix rises, bringing rebirth to the land. Choose one: All characters heal all their lives; all characters replenish all their fate; shuffle all burnt cards back into their respective decks. |
| Sandstorm | 沙暴 | Event |  |  | 1 | 1 | A violent storm has buried this space in sand. / Place a Desert Terrain Card on this space. The Sandstorm then dissipates to the discard pile. |
| Emerging Volcano | 火山涌现 | Event | Fireproof |  | 1 | 1 | An entire mountain, wreathed in flame, has erupted from the earth. / Place a Crags Terrain Card and a fireland token on this space. Then discard this card. |
| Flame Rift | 烈焰裂隙 | Event | Fireproof |  | 1 | 5 | The ground splits open, releasing flame and Ifrit into the world. Burn all Adventure cards in this space and the top 3 cards of the Adventure deck. Place a fireland token on this space. The ground then closes and Flame Rift is placed on the discard pile. |
| Ifrit Invasion | 伊夫利特入侵 | Event | Fireproof |  | 1 | 3 | Roll 1 die to see where the Invasion takes place: / Castle / Village / Tavern / Chapel / Graveyard / Sentinel / Place a fireland token and a Ruins Terrain Card on that space. If that space is not on the board, roll again. The Invasion then marches on to the discard pile. |
| Magma Storm | 岩浆风暴 | Event | Fireproof |  | 1 | 1 | Magma rains from the sky, turning the world into ash. Burn all faceup cards in this Region and the top 6 cards of the Adventure deck. The Storm then abates to the discard pile. |
| Eruption | 火山喷发 | Event | Fireproof |  | 1 | 1 | The earth bursts open, spewing lava and noxious fumes. Each character in a space with a fireland token must lose 1 life and burn 1 of his cards. If there are no fireland tokens in play, place a fireland token on each character's space. The Eruption then dies down and is placed on the discard pile. |
| Ifrit Hoard | 伊夫利特宝库 | Event | Fireproof |  | 1 | 2 | Reveal the top 5 cards of the Adventure deck. You may take any of the Objects revealed. Burn all remaining cards. If you reveal no Objects, place a fireland token on your space. |
| Mirage | 海市蜃楼 | Event |  |  | 1 | 2 | The character to your left rolls 1 die and moves you that many spaces in any direction. You encounter the space you land on. The Mirage then fades and is placed on the discard pile. |
| Restoring Rains | 复苏之雨 | Event |  |  | 1 | 2 | A gentle rain brings refreshment to the land. Discard 1 fireland token from a space in your Region. Then all characters in your Region heal 1 life and the Rains then flow off to the discard pile. |
| Temple in Flames | 神殿陷入火海 | Event | Fireproof |  | 1 | 1 | The Ifrit have brought their wrath upon the great Temple. / Place a fireland token and a Ruins Terrain Card on the Temple space. Then discard this card. |
| City in Flames | 城市陷入火海 | Event | Fireproof |  | 1 | 1 | The Ifrit have laid siege to the City, reducing the gates to smouldering rubble. / Place a fireland token and a Ruins Terrain Card on the City space. Then discard this card. |

### J.3.2 敌人 Enemy（15 张，10 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Ifrit Sultan | 伊夫利特苏丹 | Enemy | Elemental, Noble Ifrit, Fireproof | S/C8 | 1 | 1 | A character in the same Region as the Ifrit Sultan at the start of his turn must either place 1 fireland token on his space or burn 1 of his cards. When the Ifrit Sultan is defeated remove all fireland tokens from this Region. He will remain here until killed. |
| Ifrit Sultana | 伊夫利特女苏丹 | Enemy | Elemental, Noble Ifrit, Fireproof | S/C8 | 1 | 1 | The beautiful and terrifying Ifrit Sultana has claimed this world as her plaything. At the start of his turn each character must draw the top card of the Adventure deck. If the card is Fireproof, place it back on top of the deck, otherwise, burn it. She will remain here until killed. |
| Ifrit Sheikh | 伊夫利特酋长 | Enemy | Elemental, Noble Ifrit, Fireproof | S/C6 | 1 | 1 | Whenever a character draws an Enemy card with "Ifrit" in its title, he must place 1 fireland token on the space closest to the Sheikh which does not have a fireland token. If 2 spaces are equally close, that character chooses. The Sheikh will remain here until killed. |
| Ifrit Emir | 伊夫利特埃米尔 | Enemy | Elemental, Noble Ifrit, Fireproof | S/C7 | 1 | 1 | The Ifrit Emir leads the armies of the Firelands with skill and cunning. All other faceup Enemy cards with “Ifrit” in their title add 1 to their attack roll. He will remain here until killed. |
| Ifrit Shapeshifter | 伊夫利特变形者 | Enemy | Elemental, Noble Ifrit, Fireproof | S/C5 | 1 | 1 | Whenever an Enemy card is burnt place a fate token on this card. Add 1 to the Shapeshifter’s attack roll for each fate token on it. You cannot encounter the Ifrit Shapeshifter if there are no fate tokens on it. It remains here until killed. |
| Ifrit Sorceress | 伊夫利特女术士 | Enemy | Elemental, Noble Ifrit, Fireproof | S/C4 | 1 | 1 | The Ifrit Sorceress will not stop until all the mystic knowledge of the surface world has been turned to ash. Before a character in this Region can cast a Spell, he must burn 1 of his other Spells and the top card of the Spell deck. She will remain here until killed. |
| Ifrit Envoy | 伊夫利特使者 | Enemy | Elemental, Fireproof | S/C4 | 1 | 1 | When you encounter the Ifrit Envoy you may pay 1 gold to move him to another character in your Region, who must then discard 1 of his Followers. |
| Ifrit Invader | 伊夫利特侵略者 | Enemy | Elemental, Fireproof | S/C3 | 1 | 4 | When you encounter Ifrit Invader, place 1 fireland token on your space and burn the top 3 cards of the Adventure deck. He will remain here until killed. |
| Ifrit Raider | 伊夫利特劫掠者 | Enemy | Elemental, Fireproof | S/C1 | 1 | 3 | Ifrit Raider is burning and pillaging this space. Add 1 to the Raider’s attack roll for each fireland token in this Region. He will stay here until killed. |
| Cultist of Flame | 烈焰邪教徒 | Enemy | Cultist | S2 | 2 | 1 | When the Cultist of Flame is defeated, burn 1 card from the top of the Adventure deck for each fireland token on the board. He will remain here until killed. |

### J.3.3 陌生人 Stranger（7 张，7 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Nefarious Vizier | 奸邪维齐尔 | Stranger |  |  | 4 | 1 | The Vizier attempts to sway you with evil counsel. If you are good, you must lose 1 Craft. If you are neutral, you must either become evil or lose 1 Craft. If you are evil, gain 1 Craft, and the Vizier moves on to the discard pile. |
| Leper | 麻风病人（重印，`leper_x`） | Stranger |  |  | 4 | 1 | Characters that land on the Leper or are on a space to which the Leper is moved must roll 1 die. On a roll of 1 or 2 they must lose either a Follower or 1 life. The Leper then shambles on. Roll 1 die and move him that many spaces clockwise. |
| Djinn Sultan | 镇尼苏丹 | Stranger |  |  | 4 | 1 | This powerful Djinn will grant you a single wish before vanishing to the discard pile. Pick one: Gain 4 gold; kill 1 faceup Enemy and take it as a trophy; gain your full complement of Spells; heal all your lives; replenish all your fate; or take 1 Object, Follower or random Spell from another character. |
| Marid Sultana | 马里德女苏丹 | Stranger | Fireproof |  | 4 | 1 | The Sultana of the Marid has come to aid the world against the Ifrit. If you beseech her help, you may move 1 fireland token from any space to this card, where it will do no harm. When this card has 4 fireland tokens on it, she returns to the waters to rest; discard her along with all fireland tokens on this card. |
| Questing Prince | 寻宝王子 | Stranger |  |  | 4 | 1 | A foreign Prince is looking for a wondrous artefact to bring back to his kingdom. He rewards the first character to discard a Magic Object here with 4 gold and then journeys away to the discard pile. |
| Harbinger of Flame | 烈焰先驱 | Stranger |  |  | 4 | 1 | The Harbinger brings promises of flame and despair. Take all Fireproof cards in the Adventure deck discard pile, shuffle them together, and place them on the top of the Adventure deck. Then the Harbinger mysteriously vanishes off to the discard pile. |
| Brass Horseman | 黄铜骑士 | Stranger |  |  | 4 | 1 | The Brass Horseman will direct you to the Place you most desire. On your next turn, instead of moving normally, you may teleport to any space with a faceup Place card. |

### J.3.4 魔法物品 Magic Object（13 张，13 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Inferno Spear | 炼狱之矛 | Magic Object | Weapon, Fireproof |  | 5 | 1 | Add 2 to your Strength during battle. / When you defeat a character in battle and choose to take a life, that character must also burn one of his Objects. |
| Firelands Scourge | 火域之鞭 | Magic Object | Fireproof |  | 5 | 1 | A favourite of Ifrit slavers. When you defeat a character in battle or psychic combat, and choose to take a life, that character must also burn one of his Followers. |
| Enchanted Map | 魔法地图 | Magic Object |  |  | 5 | 1 | Instead of rolling for movement on your turn, you may teleport to another space with the same name as your current space. |
| Orb of Flames | 烈焰宝珠 | Magic Object |  |  | 5 | 1 | Whenever you draw Adventure cards, you may draw 1 more card than required. If you do so, you must then burn 1 of these cards, if able. |
| Shamshir of Khamsin | 喀新风弯刀 | Magic Object | Weapon |  | 5 | 1 | Add 2 to your Strength during battle. / Once during your turn, when you win a battle while not in the Inner Region, you may immediately move 1 space and encounter the space you land on. |
| Magic Shovel | 魔法铲 | Magic Object |  |  | 5 | 1 | This simple looking shovel is able to do the work of a hundred years in a single day. / During your turn you may lose 1 life to place a Hills, Fields or Plains Terrain Card on your space. |
| Brass Bottle | 黄铜瓶 | Magic Object |  |  | 5 | 1 | When you draw a Spirit or Elemental you may bind it instead of fighting it. If you do, place that Enemy on this card. You may discard this Enemy to cast the top Spell on the Spell discard pile. Burn the Spell afterward. You may only have 1 Enemy on this card at a time. |
| Suleiman's Seal | 苏莱曼封印 | Magic Object | Trinket |  | 5 | 1 | You may automatically defeat a Spirit or Elemental in your space. If you do, place this card on the Temple space. If you cannot, discard it instead. / You cannot take this card from the Temple unless you pay 1 fate. |
| Magic Lamp | 神灯 | Magic Object |  |  | 5 | 1 | The genie of the lamp is slave to no man for long; use your wishes wisely. Place 3 fate on the Magic Lamp when you draw it. After you roll, you may spend 1 fate from this card to change the result of 1 die to a result of your choice. When there is no more fate on this card immediately place 3 fate on the Magic Lamp and pass it to the character to your left. |
| Atlas of Al-Balkhi | 巴尔希地图集 | Magic Object |  |  | 5 | 1 | Al-Balkhi was the greatest cartographer the world has ever known; this atlas is his greatest work. During your turn you may spend 1 fate to move 1 Terrain Card and/or 1 fireland token from one space in your Region to any other space in your Region. |
| Flying Carpet | 飞毯（重印，`flying_carpet_x`） | Magic Object |  |  | 5 | 1 | If you roll a 6 for your move, you may teleport to any other space in this Region instead of moving normally. |
| Wand of Cinders | 余烬魔杖 | Magic Object |  |  | 5 | 1 | At the start of your turn you may burn 1 of your Spells to draw a Spell, if your Craft allows. |
| Eternal Talisman | 永恒护符 | Magic Object | Fireproof |  | 5 | 1 | You may only enter the Valley of Fire if you have one of the fabled Talismans. |

### J.3.5 物品 Object（10 张，8 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Seeds of Paradise | 乐园之种 | Object | Trinket |  | 5 | 1 | After moving, you may place a Woods Terrain Card on your space. Then place this card on the Forest. If you cannot, discard it instead. / You cannot take this card from the Forest unless you pay 1 fate. |
| Simurgh Feather | 西摩格之羽 | Object | Fireproof |  | 5 | 1 | Only gifted to those who aid the Simurgh in some vital task, the feather makes the one who holds it immune to all but the hottest of flames. / All of your cards gain Fireproof. |
| Taweez Amulet | 塔维兹护身符 | Object |  |  | 5 | 1 | Elementals will not attack you, though you may choose to attack them. / You may discard this card during your turn to remove all fireland tokens from your space. |
| Winter Oil | 寒冬之油 | Object | Trinket |  | 5 | 1 | At any time you may give all of your Objects Fireproof for the rest of the turn. Then place this card on the City. If you cannot, discard it instead. / You cannot take this card from the City unless you are visiting the Alchemist and you pay 1 gold. |
| Scimitar | 弯刀 | Object | Weapon |  | 5 | 2 | Add 1 to your Strength during battle. / If you roll a 6 on your attack roll you may add 2 to the result. |
| Ifrit Cloak | 伊夫利特斗篷 | Object |  |  | 5 | 1 | You do not lose life from fireland tokens. / If you lose a battle or psychic combat against an Enemy with "Ifrit" in its title you must discard this Object. |
| Ifrit Gold | 伊夫利特金币 | Object | Fireproof |  | 5 | 2 | These coins will never melt in a smelter’s furnace, making them impossible to counterfeit. / Exchange immediately for 3 gold and then place this card on the discard pile. |
| Dousing Rod | 探水杖 | Object | Trinket |  | 5 | 1 | During your turn you may remove 1 fireland token from your space. Then place this card on the Village. If you cannot, discard it instead. / You cannot take this card from the Village unless you are visiting the Mystic and you pay 1 gold. |

### J.3.6 随从 Follower（8 张，7 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Camel | 骆驼 | Follower |  |  | 5 | 2 | The Camel can carry an extra four Objects for you. If you lose the Camel, leave any surplus Objects of your choice in the space you are in. / You do not lose a life in the Desert. |
| Old Man of the Sea | 海老人 | Follower |  |  | 1 | 1 | You must take him as a Follower. At the start of your turn lose 1 Craft or 1 Strength and place it on this card. If you cannot, you must lose 1 life instead. You may discard him by visiting the Tavern. When you lose the Old Man of the Sea you gain all Craft and Strength on this card. |
| Devout Blacksmith | 虔诚铁匠 | Follower | Fireproof |  | 5 | 1 | This blacksmith can touch fire without being harmed. He happily offers his aid against the Ifrit. At the start of your turn you may either burn 1 of your Objects to take 1 Object from the discard pile; or burn 1 of your Magic Objects to take 1 Magic Object from the discard pile. |
| Bound Ifrit | 受缚伊夫利特 | Follower | Fireproof |  | 5 | 1 | You secure the services of a captured Ifrit. You may have the Bound Ifrit burn 1 Adventure card in your space before you encounter it. After you do so, it escapes 6 spaces counter-clockwise. |
| Loyal Vizier | 忠诚维齐尔 | Follower |  |  | 5 | 1 | No evil character may have the Loyal Vizier. / Add 1 to your Craft. / If you are about to lose your last life, you may lose 1 Craft instead. |
| Royal Masons | 皇家石匠 | Follower |  |  | 5 | 1 | When your turn ends you may either remove a Ruins Terrain Card from your space, or pay 1 gold to place a Graveyard or Chapel Terrain Card on your space. |
| Taleweaver | 说书人 | Follower |  |  | 5 | 1 | When you gain Taleweaver draw 3 cards from the bottom of any Adventure deck, look at them, and place them facedown on Taleweaver. At the start of any character's turn you may place 1 card on Taleweaver on top of the Adventure deck. When the last card on Taleweaver is removed pass this Follower to the character to your right. |

### J.3.7 地点 Place（7 张，7 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Sacrificial Altar | 献祭祭坛 | Place |  |  | 6 | 1 | You may burn one of your trophies to pray. If you do, roll 1 die and add up to 1 for each point of Strength or Craft the trophy has: / 1-3) Nothing happens / 4-5) Gain 1 fate or 1 life / 6-7) Gain 1 fate and 1 life / 8-9) Gain 2 fate and 2 lives / 10-11) Gain 3 fate and 3 lives / 12+) Gain 1 Strength and 1 Craft |
| City of the Ifrit | 伊夫利特之城 | Place | Fireproof |  | 6 | 1 | One of the Ifrit’s greatest cities has risen from the depths of the world and will stay here for the rest of the game. / Lose 1 life and then roll 1 die: / Burn 1 of your Objects / Burn 1 of your Followers / Burn 1 of your Spells / Gain 1 fate / Gain 1 Strength / Gain 1 Craft |
| The Grand Bazaar | 大集市 | Place |  |  | 6 | 1 | You may reveal the top 5 cards of the Adventure deck. Then, you may pay up to 5 gold. Encounter 1 revealed card for each gold you paid, in any order you wish. Discard any remaining cards. |
| Caves of Wonder | 奇迹洞窟 | Place |  |  | 1 | 1 | A magical place filled with wealth beyond imagining and danger beyond comprehension. / When encountered, draw 3 Adventure cards and add them to this space. |
| Wasteland | 荒原 | Place |  |  | 1 | 1 | War has devastated this space and its denizens have long since fled. / When encountered, discard all other faceup Adventure cards on this space and on each adjacent space. |
| Lava Pools | 熔岩池 | Place | Fireproof |  | 6 | 1 | Burning pockets of magma fill this space. Roll 1 die. If you roll above your Craft, burn 1 Object. If you roll above your Strength, burn 1 Follower. |
| House of Wisdom | 智慧宫 | Place |  |  | 6 | 1 | This library contains the knowledge of countless generations. / You may miss your next turn to either draw 1 Spell, if your Craft allows, or discard 1 Spell to gain 1 Craft. |

## J.4 法术（19 张，15 种）
| Spell | 中文名 | # | 施放时机 | Text [EN] |
|---|---|---|---|---|
| Burning Curiosity | 灼热好奇 | 1 | 在任意角色的回合开始时施放 | Cast at the beginning of any character's turn. Look at the top 5 cards of the Adventure deck. Burn 3 of those cards. Place all remaining cards back on top of the Adventure deck in any order. |
| Conflagration | 燎原大火 | 1 | 在你掷完移动骰之后、移动之前施放 | Cast after you have rolled for movement but before you move. Either burn 1 faceup Adventure Card in your Region, or burn 1 Follower or Object possessed by another character in your Region. |
| Crack the Earth | 裂地术 | 2 | 在你的回合开始时，对你所在区域内的任意一格施放 | Cast at the start of your turn on a space in your Region. Place a fireland token on that space. / All characters on that space must lose 1 life. |
| Curse of Flame | 烈焰诅咒 | 1 | 在另一名角色的回合开始时对其施放 | Cast on another character at the start of his turn. Until the end of his turn, burn all cards he draws and all Followers and Objects he gains. When he ends his movement place a fireland token on his space. |
| Desolation | 荒芜术 | 1 | 在你的回合开始时，对你所在区域内的任意一格施放 | Cast at the start of your turn on any space in your Region. You bring destruction upon that space, reducing it to dirt and rubble. / Place a Desert or Ruins Terrain Card on that space. |
| Disguise | 伪装术 | 1 | 随时施放 | Cast at any time. Until the end of this turn you may evade any creature or character and you may change your alignment at will. When the turn ends you return to your previous alignment. |
| Evil Eye | 邪眼 | 1 | 随时对你所在格的一名角色施放 | Cast at any time on a character in your space. He loses all his fate and misses 1 turn. |
| Extinguish | 灭火术 | 2 | 随时施放 | Cast at any time. Until the start of your next turn, all your cards gain Fireproof and you do not lose lives from fireland tokens. |
| Fiery Retribution | 烈火报复 | 1 | 在你于战斗或灵能战斗中落败时施放，即使你被杀死也可以 | Cast when you are defeated in battle or psychic combat, even if you are killed. Burn all your Spells, Objects and Followers. Burn the Enemy that defeated you. If you were defeated by a character, he must lose 2 lives and burn 1 Object and 1 Follower of your choice, and 1 Spell at random. |
| Restore the World | 复原世界 | 2 | 在你的回合开始时，对你所在区域内的任意一格施放 | Cast at the start of your turn on any space in your Region. Remove 1 Terrain Card and all fireland tokens from that space. |
| Spell Scorch | 焚咒术 | 1 | 按需施放 | Cast as required. Burn a Spell as it is being cast but before it takes effect, or force a character to burn 1 of his Spells at random. |
| Suleiman's Command | 苏莱曼之令 | 1 | 在你的回合开始时，对你所在区域内 1 个正面朝上的灵体或元素施放 | Cast at the start of your turn on a faceup Spirit or Elemental in your Region. Either discard that Enemy or move it to any other space (not in the Inner Region). |
| Terramorph | 地形变换 | 2 | 在你的回合开始时，对你所在区域内的任意一格施放 | Cast at the start of your turn on any space in your Region. Roll 1 die to see what that space transforms into: / Desert / Crags / Forest / Hills / Fields / Woods / Place the appropriate Terrain Card on that space. |
| Upheaval | 地壳隆起 | 1 | 在你的回合开始时，对你所在区域内的任意一格施放 | Cast at the start of your turn on any space in your Region. The earth shifts and heaves upward. / Place a Crags or Hills Terrain Card on that space. |
| Verdant Growth | 草木疯长 | 1 | 在你的回合开始时，对你所在区域内的任意一格施放 | Cast at the start of your turn on any space in your Region. The area bursts with trees, vines and underbrush. / Place a Forest or Woods Terrain Card on that space. |

## J.5 地形牌（19 张，10 种）
地形牌的数据文字与基础版图同名格一致（[EN] 地形牌页与基础版图格子文字逐条相同；礼拜堂 / 墓地的祈祷表序号在 [EN] 中丢失，按基础版图 1–4 / 5 / 6 恢复，[PL] 一致）。
| Terrain | 中文名 | id | 格子种类 | # | Text [EN] |
|---|---|---|---|---|---|
| Ruins | 废墟 | `terrain_ruins` | `ruins` | 3 | "Draw 2 Cards" / If there are any cards already in this space, draw only enough to take the total to two cards. |
| Desert | 沙漠 | `terrain_desert` | `desert` | 3 | "Lose 1 Life Then Draw 1 Card" / Do not draw a Card if there is already one in this space. |
| Woods | 树林 | `terrain_woods` | `woods` | 2 | "Draw 1 Card" / Do not draw a card if there is already one in this space. |
| Crags | 峭壁 | `terrain_crags` | `crags` | 2 | "Roll 1 Die" / Attacked by a Spirit with Craft 4 / Lost; lose your next turn / Lost; lose your next turn / Safe; no effect / Safe; no effect / A barbarian leads you out; gain 1 Strength |
| Forest | 森林 | `terrain_forest` | `forest` | 2 | "Roll 1 Die" / Attacked by a brigand with Strength 4 / Lost; lose your next turn / Lost; lose your next turn / Safe / Safe / A ranger guides you out; gain 1 Craft |
| Hills | 丘陵 | `terrain_hills` | `hills` | 2 | "Draw 1 Card" / Do not draw a card if there is already one in this space. |
| Fields | 田野 | `terrain_fields` | `fields` | 2 | "Draw 1 Card" / Do not draw a Card if there is already one in this space. |
| Plains | 平原 | `terrain_plains` | `plains` | 1 | "Draw 1 Card" / Do not draw a card if there is already one in this space. |
| Chapel | 礼拜堂 | `terrain_chapel` | `chapel` | 1 | "Based on Alignment" / Evil / Lose one life / Neutral / Heal up to your life value at the cost of one gold each / Good / Either heal up to your life value for free, or pray by rolling one die: / Ignored / Ignored / Ignored / Ignored / Gain 1 life / Gain 1 Spell |
| Graveyard | 墓地 | `terrain_graveyard` | `graveyard` | 1 | Based on Alignment / Good / Lose one life / Neutral / Replenish fate up to your fate value at the cost of one gold each / Evil / Either replenish fate up to your fate value for free, or pray by rolling one die: / Ignored / Ignored / Ignored / Ignored / Gain 1 fate / Gain 1 Spell |

## J.6 替代结局（3）与角色（4）
| Ending | Variant | Text [EN] |
|---|---|---|
| Spreading Flames（烈焰蔓延） | Hidden | While this Alternative Ending, the amount of fireland tokens in the game are not limited. If all the fireland tokens are taken, use other tokens or counters to represent additional fireland tokens. / When revealed, each character, starting with the character to your left and proceeding clockwise, must teleport to any space in the Outer or Middle Region that does not contain a character. Then, each character must place 1 fireland token on each space adjacent to him. / Characters cannot leave the Outer and Middle Regions for the rest of the game. / At the start of each character's turn, he must place 1 fireland token on his space. / Spaces can contain multiple fireland tokens. If a character ends his turn in a space with a fireland token, he must lose 1 life for each fireland token on his space, instead of losing just 1 life. / The last character alive wins the game! |
| A Hero Rises（英雄崛起） | Revealed | While this Alternative Ending is in play, the amount of fate in the game is not limited. If all the fate tokens provided by the game are taken, use other tokens or counters to represent additional fate. / Whenever a character defeats an Enemy or character in battle or psychic combat, he gains 1 fate, in addition to any other rewards. / Whenever a character loses a battle or psychic combat, he loses 1 fate, in addition to any other penalties. / If a character would replenish fate, and is already at or above his maximum fate, he gains 1 fate instead. / The first character to reach the Crown of Command with 13 or more fate wins the game! |
| Crown of Flame（烈焰王冠） | Hidden | When revealed, place a fireland token on your character sheet. This is the Crown of Flame. Then, each character in the Inner Region, starting with the character to your left and proceeding clockwise, must teleport to any space in the Outer or Middle Region that does not contain a character. Characters cannot enter the Inner Region for the rest of the game. / When the character with the Crown of Flame enters a space with another character he may end his movement and give the Crown of Flame to another character in his space. / At the start of his turn the character with the Crown of Flame must lose 1 life and burn 1 Follower, 1 Object, and 1 Spell, if able. / When a character with the Crown of Flame is killed, he must pass it to the character to his left. / The last character alive wins the game! |

三张结局都可以单独使用（[RB]），`FIRELANDS_ENDING_REQUIRES` 为空；但 Spreading Flames / Crown of Flame 要用到火域标记和焚毁规则（`FIRELANDS_ENDING_USES_TOKENS`），A Hero Rises 只用命运。`FIRELANDS_REVEALED_ONLY = ['end_a_hero_rises']`，`FIRELANDS_HIDDEN_ONLY = ['end_spreading_flames', 'end_crown_of_flame']`。

| Character | Start | Align | S | C | Life | Fate | Abilities [EN]（[RB] 样图一致） |
|---|---|---|---|---|---|---|---|
| Warlord 军阀（[PL] Pani Wojny，女性） | Ruins（o20） | Evil | 4 | 3 | 4 | 2 | ① When you encounter a Follower you may immediately conscript it. Take that Follower as a conscripted Follower, even if you normally could not take it. Ignore all the card text on your conscripted Followers and instead treat them as if they said "Add 1 to your Strength during battle". ② When you defeat another character in battle you may take one of his Followers as a conscripted Follower, in addition to the normal reward. ③ When you would lose a life you may discard one of your conscripted Followers to prevent the loss of that life. |
| Dervish 苦行僧 | Oasis（m10） | Good | 3 | 2 | 4 | 4 | ① You begin the game with a Sword and a Water Bottle from the Purchase deck. ② One Weapon you are carrying does not count towards your carrying capacity. ③ You may use two Weapons at the same time in battle. ④ When you defeat an Enemy in battle and take it as a trophy, you may immediately move a number of spaces equal to the defeated Enemy's Strength. You then encounter the space you land on. |
| Jin Blooded 镇尼血裔（[PL] Szlachetny Dżin） | City（o12） | Neutral | 2 | 4 | 4 | 4 | ① You begin the game with 2 Spells. ② At the start of your turn, you may discard 1 of your Spells to gain 1 fate. ③ When your turn ends, you may spend 1 fate to draw 1 Spell, if your Craft allows. ④ Whenever another character casts a Spell on you, your space or one of your cards, you may either gain 1 fate or spend 2 fate to bind that Spell. If you bind the Spell it has no effect and you may immediately cast it on a new target, ignoring Region and timing restrictions. If you do not use the Spell, it is discarded. |
| Nomad 游牧民（[PL] Nomadka，女性） | Any space in the Outer Region | Neutral | 3 | 3 | 4 | 3 | ① When you encounter a space not in the Inner Region, you may ignore all the printed text on that space and instead treat it as if it said "Draw 1 Card. Do not draw a card if there is already one in this space." ② When you encounter a Place card, you may choose to ignore it. ③ Instead of moving normally you may spend 1 fate to stay in your current space and encounter it. You cannot use this ability if you used it during your last turn. |

四人都是 1 金币。Dervish 开局拿购买牌 `p_sword`、`p_water_bottle`；Jin Blooded 开局 2 个法术。Nomad 的起始格不固定：数据 `start: 'o0'` 只是缺省值，`FIRELANDS_START_ANY = { nomad: 'outer' }` 表示可选外域任意一格。

## J.7 ⚠ 不确定点
1. **结局的 ★**：[EN] 页面没有星标；[RB] 结局样图的文本提取里，除开头“数量不受限制”的说明外，每条规则前都有图标占位（缩进），据此推断这些条目都带 ★（影响所有角色）。Crown of Flame 第一条“翻开时在你的角色卡上放火域标记”本身只涉及遭遇者，也随之标了 ★。需要实卡复核。
2. **Bound Ifrit**：“After you do so, it escapes 6 spaces counter-clockwise.”——随从逃走后是变成版图上的牌（留在逆时针 6 格处，可再被遭遇）还是离开游戏，卡面没说；[PL] 同样含糊。数据照译“逃脱，向逆时针方向移动 6 格”。
3. **Old Man of the Sea / Caves of Wonder / Wasteland 遭遇编号 1**：随从 / 地点却是遭遇编号 1（[EN] [PL] [RU] 一致），照录。
4. **Taleweaver**：“from the bottom of any Adventure deck”——多个冒险类牌堆（如林地 / 高地牌堆）时可任选；放回时“on top of the Adventure deck”只说冒险牌堆。数据照译。
5. **Nomad 起始格**：卡面“Any space in the Outer Region”，`CharacterDef.start` 只能写一个格子，暂记 `'o0'`（村庄）作缺省；真正的选择要引擎支持（`FIRELANDS_START_ANY`）。
6. **地形牌的 `type`**：没有专门的卡牌类型，记 `'place'`，靠 `deck: 'terrain'` 区分，没有遭遇编号。地形牌不是地点牌，不受“地点”相关效果影响（Brass Horseman、Nomad ② 只针对冒险牌中的地点）。
7. **Eternal Talisman**：文字与基础版护符相同（加防火）。它应算作“护符”（进入烈焰谷、术士任务等），引擎的 `hasTalisman` 需要认它；是否计入护符牌堆数量限制等细节未说明。
8. **Ifrit Gold**：防火，但它是“立即兑换后弃掉”的物品，防火只在它被翻出、未结算前被焚毁时有意义（如 Flame Rift 焚毁牌堆顶）。
9. **“Objects”的范围**：Ifrit Hoard “take any of the Objects revealed”、Devout Blacksmith 区分 Object / Magic Object。按 Talisman 惯例“Objects”含魔法物品，Blacksmith 例外地分开写；数据照译“物品”，引擎判定时 Ifrit Hoard 宜包含魔法物品（⚠）。
10. **中文名**：Ifrit = 伊夫利特；Djinn / Jin = 镇尼；Marid = 马里德；Fireland token = 火域标记；Burn = 焚毁；Fireproof = 防火；Terrain Card = 地形牌；Noble Ifrit = 贵族伊夫利特；Suleiman = 苏莱曼；Simurgh = 西摩格；Khamsin = 喀新风；Warlord 按 [EN] 译“军阀”（[PL] 卡为女性 Pani Wojny）。

## J.8 实现要点（需要引擎改动）
- **数据接入**：`src/data/index.ts` 加 `FIRELANDS_CARDS` / `FIRELANDS_CHARACTERS` 和 PACKS 条目；`'terrain'` 牌堆不洗进任何抽牌堆（供给堆，按种类取）。`kindOf` 的后缀正则加 `x`；客户端卡牌页过滤 `_x` 复本。
- **力量/技巧敌人**：`either: true` 的敌人允许遭遇者选战斗或灵能战斗（同时遭遇多个时一并选择）；战利品兑换时可算作力量或技巧（兑换 7 点规则两边都可用）。已有 `either` 支持（地狱犬 / 深渊领主）需确认覆盖“多个敌人一起选”和战利品两用。
- **焚毁 / 防火**：新增“被焚毁区”（移出游戏，Rise of the Phoenix 可洗回各自牌堆）；`burn(card)` 对防火牌无效；`burnTop(deck, n)`：翻 n 张，防火牌洗混放回顶，其余焚毁；“获得防火”的临时 / 持续状态（Simurgh Feather 持有、Extinguish 到下回合开始、Winter Oil 本回合物品）。焚毁敌人触发 Ifrit Shapeshifter 加命运标记。焚毁来源：Flame Rift、Magma Storm、Eruption、Ifrit Hoard、Ifrit Invader、Ifrit Sultan / Sultana / Sorceress、Cultist of Flame、City of the Ifrit、Lava Pools、Sacrificial Altar（焚毁战利品）、Inferno Spear / Firelands Scourge、Orb of Flames、Wand of Cinders、Devout Blacksmith、Bound Ifrit、Brass Bottle、Burning Curiosity、Conflagration、Curse of Flame、Fiery Retribution、Spell Scorch、Crown of Flame 结局。
- **火域标记**：`state.firelands: Record<spaceId, number>`；放置规则（每格 ≤1，内域 / 王冠不可放；总量 34，用完不能再放；Spreading Flames 下无上限可叠放）；**回合结束**结算：所在格有标记失 1 命（Spreading Flames：每个 1 命），Ifrit Cloak / Extinguish 免疫；“版图上 / 本区域的标记数”查询（Cultist of Flame、Ifrit Raider）；Ifrit Sheikh 的“离酋长最近的无标记格”（按版图步数距离，平局由角色选）；Eruption 的“场上没有标记时每名角色格各放 1 个”；移除 / 移动（Restoring Rains、Taweez Amulet、Dousing Rod、Marid Sultana 收集 4 个后离场、Ifrit Sultan 击败清区域、Restore the World、Atlas 移动）。
- **地形牌**：`state.terrain: Record<spaceId, terrainCardId>`；格子有地形牌时，名字 / 文字 / 抽牌数 / 遭遇效果全部改用 `FIRELANDS_TERRAIN_KIND` 对应的基础格种类（复用已有格子结算），原格引用（酒馆 6 到神殿、Tavern、Temple 相关牌、Ifrit Invasion 重掷、饰品“放到神殿 / 森林 / 城市 / 村庄”格、Nomad 起始等）若目标格被覆盖则忽略；地形牌堆供给与“没有时从版图移来”“覆盖时原卡回堆”；禁止格（内域、城市监狱 / 城镇广场）。移动：哨兵 / 威能之门被覆盖时自由通过（不打哨兵、不撬锁、不受术士拦截）；扩展版图连接格被覆盖不影响进出；扩展版图末格被覆盖时必须停下并遭遇地形牌。新角色放到版图时无视地形牌。Enchanted Map 的“同名格”按当前（含地形）名字判断。
- **贵族伊夫利特持续效果**（正面朝上在版图上时生效）：Sultan（同区域角色回合开始放标记或焚 1 张牌；击败清本区域标记）、Sultana（每名角色回合开始抽牌堆顶 1 张，非防火则焚毁）、Sheikh（任何人抽到 Ifrit 敌人时放标记）、Emir（其他正面朝上 Ifrit 敌人攻击骰 +1）、Shapeshifter（敌人被焚毁时加命运，按命运加攻击，没有命运时不能遭遇）、Sorceress（同区域施法前焚 1 个其他法术 + 法术牌堆顶 1 张）。Ifrit Raider（按区域标记数加攻击）也是持续计算。
- **移动 / 传送类**：Mirage（左边玩家掷骰并选方向移动你，遭遇落点）、Brass Horseman（下回合可传送到任意有正面朝上地点牌的格）、Enchanted Map（代替移动，传送到同名格）、Shamshir of Khamsin（每回合一次，内域外赢得战斗后移动 1 格并遭遇）、Dervish ④（击败敌人取战利品后移动等于其力量的格数并遭遇）、Nomad ③（花 1 命运原地遭遇，不能连续两回合）、Ifrit Envoy（付 1 金把他移到本区域另一名角色处，对方弃 1 随从）、Suleiman's Command（弃掉或移动灵体 / 元素）、Spreading Flames / Crown of Flame 的强制传送与区域限制（不能离开外 / 中域、不能进入内域）。
- **牌堆 / 牌区操作**：Ifrit Hoard（翻 5 拿物品，焚其余）、Grand Bazaar（翻 5，付至多 5 金逐张遭遇）、Caves of Wonder（抽 3 加入此格）、Wasteland（弃本格与相邻格其他正面朝上冒险牌）、Harbinger of Flame（把冒险弃牌堆里的防火牌洗混放回顶）、Taleweaver（从任意冒险牌堆底抽 3 张存在随从上，任意角色回合开始可放 1 张到牌堆顶，用完传给右边玩家）、Orb of Flames（多抽 1 张再焚 1 张）、Burning Curiosity、Brass Bottle（封印灵体 / 元素，弃之施放法术弃牌堆顶的法术后焚毁）、Devout Blacksmith（焚物品换弃牌堆同类）、Magic Lamp（3 命运改骰，用完传给左边玩家并补 3）、Questing Prince（第一个弃魔法物品者得 4 金）、Djinn Sultan（6 选 1 愿望）。
- **随从 / 物品规则**：Camel（携带 +4、沙漠不失命）、Loyal Vizier（技巧 +1、邪恶不能拥有、最后 1 命改失 1 技巧）、Old Man of the Sea（强制收为随从；回合开始失 1 技巧或力量存到牌上，不能则失 1 命；在酒馆弃掉；失去时返还牌上全部属性）、Royal Masons（回合结束移除废墟地形或付 1 金放墓地 / 礼拜堂地形）、Taweez Amulet（元素不主动攻击你——可回避元素）、Ifrit Cloak（输给 Ifrit 敌人时弃掉）、Scimitar（攻击骰 6 再 +2）、Inferno Spear / Firelands Scourge（夺命时额外焚物品 / 随从）、Magic Shovel（失 1 命放丘陵 / 田野 / 平原地形）、Seeds of Paradise / Winter Oil / Dousing Rod / Suleiman's Seal（饰品：不占携带上限，用后放到指定格，按条件取回——需要“格子上的物品可被拿走但有代价”的状态）。Eternal Talisman 视为护符（`hasTalisman`）。
- **地点 / 事件**：City of the Ifrit（失 1 命后掷骰，1–3 焚物品 / 随从 / 法术）、Lava Pools（掷骰比技巧 / 力量）、Sacrificial Altar（焚战利品祈祷，骰 + 战利品点数，2–12+ 表）、House of Wisdom（失去下一回合换法术或技巧）、Temple / City in Flames（指定格放废墟与标记）、Ifrit Invasion（骰表 + 不在版图上重掷）、Rise of the Phoenix（3 选 1，含洗回被焚毁的牌）、Restoring Rains（区域内全员回 1 命）。
- **法术**：多张“在你的回合开始时对本区域任意一格施放”（选格目标）：Crack the Earth（放标记 + 该格角色失 1 命）、Desolation / Upheaval / Verdant Growth / Terramorph（放地形）、Restore the World（移除 1 张地形 + 全部标记）；Disguise（本回合可回避一切，可随意换阵营，回合结束复原）、Evil Eye（同格角色失去全部命运并失去 1 回合）、Curse of Flame（目标本回合抽到 / 获得的牌全焚、移动结束放标记）、Fiery Retribution（落败时施放，即使被杀；焚自己全部法术 / 物品 / 随从与击败你的敌人，或令击败你的角色失 2 命并焚 3 张）、Spell Scorch（在法术生效前焚毁，类似反制术；或随机焚 1 个法术）、Conflagration（移动骰后、移动前施放）。
- **角色**：Warlord（“被征召随从”标记：无视卡面、只算战斗力量 +1、可无视限制收下；击败角色时额外夺 1 随从为征召；失命时可弃 1 征召随从抵消）；Dervish（1 件武器不占携带、双持武器、战后移动）；Jin Blooded（回合开始弃法术换命运、回合结束花命运抽法术、被他人施法时获得命运或花 2 命运“约束”并改投新目标、无视区域与时机）；Nomad（区域外遭遇格子可改为“抽 1 张牌”；可忽略地点牌；原地遭遇；起始格自选外域）。
- **结局**：Spreading Flames（暗置；翻开时全员传送到外 / 中域无人格并在相邻格放标记；不能离开外 / 中域；每名角色回合开始在自己格放标记；标记可叠放、按数量失命；最后存活者胜——淘汰模式）；A Hero Rises（明置；命运无上限；战斗 / 灵能战斗胜 +1 命运、负 −1 命运；恢复命运时已满则 +1；带 13+ 命运进入王冠者胜）；Crown of Flame（暗置；遭遇者获得“烈焰王冠”；内域角色传送出去且不能再进内域；持冠者进入有角色的格可结束移动把冠交出；持冠者回合开始失 1 命并焚 1 随从 / 1 物品 / 1 法术；被杀时传给左边玩家；最后存活者胜）。后两张“最后存活者胜”需要引擎支持无王冠的胜利判定（玩家淘汰）。
- **美术**：`scripts/artgen/prompts-firelands.json` 收录 94 条提示词：新冒险牌 62 种 + 法术 15 + 地形牌 10 + 结局 3 + 角色 4；重印牌（`_x`）不出图。

---

# Part K — The Harbinger（先驱者，2015，小盒，无版图）

> 调研日期：2026-11-30。实现文件：`src/data/harbinger.ts`（pack `'harbinger'`）、`test/harbinger.test.ts`、美术提示词 `scripts/artgen/prompts-harbinger.json`。没有新版图；`src/data/index.ts` 尚未接入。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则单 The Harbinger（1j1ju.com PDF，4 页，文本提取） | 组件数量、先驱者人偶与先驱者卡、先驱者牌堆、力量 / 技巧敌人、预兆牌、诅咒关键字、地形牌、替代结局通用规则；规则单上的示例卡图给出了 Gates of Hell、Revelations、The Third Sign、Augury、Terra Shift、Sacred Offering、Chasm、Bog、Forbidden Tome、Horseman of War、End of Days、Harbinger、Possessed、Celestial 的官方英文 |
| [EN] | talismanwiki.com（经 Wayback Machine 存档）先驱者类目 100 页 | 47 种先驱者牌、5 种法术、32 张预兆、10 张地形、3 名角色、2 张结局、Harbinger 卡的文字和数值 |
| [PL] | wiki.magiaimiecz.eu（波兰语，Galakta 译本《Zwiastun》）117 页；论坛 forum.magiaimiecz.eu t=3482 逐张清单（75 / 32 / 10 / 10 / 3 / 1 / 2） | 张数、遭遇编号核对；补上 [EN] 缺页的 17 种先驱者牌；Armageddon Crown 的“与其他角色同在王冠”一条 |
| [RU] | Talisman Digital Edition 俄语 wiki 86 页 | 先驱者牌、角色、结局、地形与 [EN]/[PL] 核对；卡图文件名给出缺页牌的英文名（RiseoftheDead.png、ScavengingBeasts.png 等） |

**张数核对**：[RB] 组件表 = [PL] 清单——先驱者牌 75、预兆牌 32、法术 10、地形牌 10、角色 3、先驱者卡（Harbinger sheet）1、替代结局 2、角色人偶 3 + 先驱者人偶 1。**没有冒险牌。**
- 先驱者牌按类型：事件 21（17 种）、敌人 33（26 种）、陌生人 3、物品 1、魔法物品 8、随从 4、地点 5，共 64 种 / 75 张。
- 敌人：力量 / 技巧（遭遇编号 1）5、力量（2）14、技巧（3）14。子类型（张数）：恶魔 14、亡灵 6、灵体 3、动物 4、邪教徒 4、怪物 1、元素 1。
- 多张的牌：Skeleton 3、Doomsday Prophet 3、Revelations / Gates of Hell / Chaos Rift / The Stars Align / Swarm of Flies / Scavenging Beasts / Vengeful Ghosts 各 2；法术 5 种各 2 张。
- **[EN] 张数会重复计算**：talismanwiki 的 “Copies of this Card” 是全部扩展的合计，例如 Ruins 4 = 火焰之地 3 + 先驱者 1；[PL] 的 Runes 3 = 先驱者 1 + Ancient Beasts 2、Scavenging Beasts（Padlinożerne bestie）3 = 先驱者 2 + Cataclysm 1。数据只记先驱者的张数。逐种加总与 [PL] 清单 75 张一致。
- [EN] 100 页 = 47 种先驱者牌 + 5 法术 + 32 预兆 + 10 地形 + 3 角色 + 2 结局 + Harbinger 卡；缺的 17 种先驱者牌：The First–Seventh Sign、Revelations、Gates of Hell、Chaos Rift、Rain of Toads、Plague of Locusts、Falling Stars、Rising Waters、Hell on Earth、**Rise of the Dead**（事件，不是同名预兆套）、**Scavenging Beasts**（敌人）。其中 Revelations、Gates of Hell、The Third Sign 用 [RB] 卡图的官方英文，其余 14 种按 [PL] 翻译、[RU] 核对。

**重印牌**（id 加 `_v`）：只有地形牌 Ruins → `terrain_ruins_v`（= 火焰之地 `terrain_ruins`，中文名、文字都与主版图“废墟”格相同；`kindOf` 需要认 `_v`）。
**英文同名但不是重印**：Necropolis（圣池地点“亡者之城” vs 先驱者地形）、Destruction（基础版法术 vs 末日审判第六预兆）、Restless Dead（血月事件 vs 亡者崛起第一预兆）、The Stars Align（先驱者事件 vs 同名预兆套的预言）、Rise of the Dead（事件 vs 预兆套）、Armageddon（预言 vs 第七预兆）。预兆 id 一律加 `omen_` 前缀，地形加 `terrain_` 前缀。
**与版图格同名同文字的地形**：Ruins、Chasm、Runes（主版图）、Bog（林地版图）——`HARBINGER_TERRAIN_KIND`。

## K.1 组件 [RB]
1 张规则单；75 张先驱者牌；32 张预兆牌（4 套）；10 张法术；10 张地形牌；3 张角色卡和人偶；1 张先驱者卡（Harbinger sheet）和 1 个先驱者人偶；2 张替代结局。卡牌带渡鸦（Harbinger Raven）符号。

## K.2 规则要点 [RB]
- **力量 / 技巧敌人**（Strength/Craft）：遭遇时可选择对**这些敌人全部**进行战斗或灵能战斗；作为战利品兑换时可算力量或技巧。数据 `either: true`、`str` = `craft`（`HARBINGER_STR_CRAFT`：四骑士 9、末日之兽 18，遭遇编号都是 1）。
- **先驱者人偶**：
  - 开局放在先驱者卡上（`HARBINGER_SHEET_ID`，数据里和预兆放在 `'omen'`）。
  - **移动**：不在内域的角色**抽到事件后**，把先驱者移到该角色所在格。每当**顶部预兆被弃掉**，在预兆牌堆下一张预兆结算完之后，把先驱者移回先驱者卡（离开版图）。
  - **改抽先驱者牌**：与先驱者在同一区域的角色被**版图格子**指示抽牌时，改抽先驱者牌。
  - **遭遇先驱者**：停在先驱者所在格的角色，不遭遇该格、也不遭遇该格的其他角色，而是：把先驱者移到内域以外的任意另一格，然后在**先驱者表**（`HARBINGER_CHART`）上掷 1 颗骰：1）末日将至，弃掉顶部预兆；2）抽 3 张先驱者牌加到你所在格，然后遭遇你所在格；3）在每个冒险牌堆顶各放 1 张先驱者牌；4）每名角色 +1 命运；5）本回合后可再进行一个回合；6）从预兆弃牌堆选 1 张放回预兆牌堆顶。
- **先驱者牌**：抽取过程中**不算冒险牌**，不受 Orb of Knowledge、女先知（Prophetess）能力等效果影响；一旦正面朝上放到格子上，就视为冒险牌。先驱者牌里的敌人被击败时**必须**作为战利品拿走。
- **预兆牌堆**：开局选 1 套预兆（`HARBINGER_OMEN_SETS`，4 套），正面朝上叠成牌堆：第七预兆在最下，依次往上，预言在最上；放在先驱者卡旁。
  - “弃掉顶部预兆”：把顶部预兆正面朝上放到预兆弃牌堆顶，然后结算**新翻出的**预兆的立即效果。预兆牌堆没有牌时，游戏结束，**所有角色都输**（The Apocrypha 持有者例外；Armageddon Crown 结局下王冠上的角色获胜）。
  - 把弃牌堆的预兆放回预兆牌堆顶时，结算被放回那张的立即效果。
  - 顶部预兆的**持续效果**一直生效，直到它被弃掉或不再是顶部。
- **诅咒关键字**（Cursed，数据【受诅咒】，`HARBINGER_CURSED` 13 张——先驱者牌里的全部物品 / 魔法物品 / 随从）：遭遇时必须拿取（即使已到携带上限），不能抛弃（ditch）。超过携带上限需要选择留下哪些物品时，必须尽量留下受诅咒的物品；只有受诅咒物品本身就超过上限时才可以不留其中一些。受诅咒的物品 / 随从可以照常被弃掉、偷走、卖掉。
- **地形牌**（`'terrain'`，与火焰之地共用 DeckId）：
  - 地形牌放在格子上时，该格的名字和文字被忽略，改用地形牌的名字和文字。效果提到的格子若已被地形牌覆盖，该效果被忽略（例：神殿上有 Chasm 时，酒馆掷出 6 “摆渡到神殿”无效）。只有明确移除地形牌的效果才能移除它。
  - 不能放在内域；不能放时忽略该效果。和城市扩展一起用时不能放在 Jail、Town Square。
  - 要放指定种类的地形而地形牌堆里没有时，选版图上一张该种地形移过去。放到已有地形的格子时，原地形牌放回地形牌堆。
  - **随机地形**：洗混地形牌堆，抽顶牌放置；牌堆空了时，改为把离自己最近的一张地形牌移到自己所在格（等距时自选）。
  - 放置新角色时无视地形牌。哨兵格有地形时，外域 ↔ 中域可以自由穿过（不用击败哨兵）；威能之门有地形时，中域 ↔ 内域可以自由穿过（不用撬锁 / 破门，有未完成术士任务也不会被术士拦下）。扩展版图的连接格有地形时照常进出扩展版图；地形放在扩展版图最后一格（如地牢宝藏室）时，进入该格必须停下并遭遇地形牌。
- **替代结局**：明置 / 暗置变体照旧（与其他扩展的结局混用）；王冠上的角色必须遭遇结局卡，不能施放谕令术、不能遭遇王冠上的其他角色（除非卡上另说）；内域生物与结局卡不受法术影响、不能被回避；有人到达王冠后被杀死的角色直接输掉；★ 条目影响所有角色。

## K.3 角色（3）
| Character | 中文名 | Start | Align | S | C | L | F | Abilities [EN] |
|---|---|---|---|---|---|---|---|---|
| Ascendant Divine | 飞升神祇 | Temple（`m12`） | Neutral | 3 | 3 | 4 | 3 | You begin the game with 4 Spells facedown on your character card. These Spells are your divine gifts. Your divine gifts do not count as Spells for the purpose of other effects and do not count against your Spell limit. / Whenever you gain Strength or Craft and have 4 or fewer divine gifts on your character card, take the top card of the Spell deck and add it to the divine gifts on your character card. / Once per round, you may cast one of your divine gifts as if it were a Spell, though it does not count as Spells for the purpose of other effects and does not count against the maximum number of Spells you may cast during a turn. / At the start of your turn, you may discard 1 of your divine gifts to draw 1 Spell. |
| Celestial | 天界使者 | Chapel（`o6`） | Good | 4 | *（= 当前命运，数据记 4） | 4 | 4 | You are always good. If any effect would change your alignment to neutral, ignore it. If any effect would change your alignment to evil, ignore it and lose 1 life. / Your Craft value is equal to your current fate. / After you roll the die to pray, you may ignore the result and replenish 1 fate instead. / Whenever you gain 1 or more lives, you may gain 1 fate. Whenever you heal 1 or more lives, you may replenish 1 fate. / When you attack an evil or neutral character, you may choose to make the attack psychic combat. You may not do this when you are attacked by another character. If you win, you must take 1 fate from the loser, instead of the normal reward. |
| Possessed | 附身者 | Graveyard（`o2`） | Evil | *（= 当前生命，数据记 5） | 2 | 5 | 2 | You are always evil. If any effect would change your alignment to neutral, ignore it. If any effect would change your alignment to good, ignore it and lose 1 life. / Your Strength value is equal to your current life. / Whenever you defeat an Enemy in battle, you may heal 1 life. / At the start of your turn, you may ravage 1 Stranger or Place in your space. If you do, discard that card and heal 1 life. [RB 卡图] |

`HARBINGER_STAT_FROM` 记“*”属性来源；`ASCENDANT_DIVINE_GIFTS = 4`。三人起始法术 `spells: 0`（神赐不算法术）。

## K.4 先驱者牌（75 张，64 种）
### K.4.1 事件 Event（21 张，17 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Revelations | 启示 | Event |  |  | 1 | 2 | [RB] The heavens open before you, revealing what is yet to come. Look at the top 4 cards of the Harbinger deck and place them on top of any Adventure deck in any order. Then discard this card. |
| Gates of Hell | 地狱之门 | Event |  |  | 1 | 2 | [RB] The gates of Hell have been flung open, releasing many horrors into the world. Draw 3 Harbinger cards and add them to this space. Then discard this card. |
| Chaos Rift | 混沌裂隙 | Event |  |  | 1 | 2 | [PL] The world is changing. All characters roll 1 die. Each character with the lowest result must place 1 random Terrain card on his space. Then discard this card. |
| The First Sign | 第一征兆 | Event |  |  | 1 | 1 | [PL] Fire and salt shall fall upon the earth, slaying the sinful. Each character must kill 1 of his Followers. Then discard the top Omen along with this card. |
| The Second Sign | 第二征兆 | Event |  |  | 1 | 1 | [PL] Flames from the heavens shall consume the riches of the greedy. Each character must discard 1 of his Objects. Then discard the top Omen along with this card. |
| The Third Sign | 第三征兆 | Event |  |  | 1 | 1 | [RB] Rivers and springs shall grow foul and bitter, making sick all who drink from them. Each character loses 1 life. Then discard the top Omen along with this card. |
| The Fourth Sign | 第四征兆 | Event |  |  | 1 | 1 | [PL] The moon and sun shall be darkened, destroying all magic. Each character discards all of his Spells. Then discard the top Omen along with this card. |
| The Fifth Sign | 第五征兆 | Event |  |  | 1 | 1 | [PL] The gates of the abyss shall open, releasing all misfortune upon the world. Each character loses all of his fate. Then discard the top Omen along with this card. |
| The Sixth Sign | 第六征兆 | Event |  |  | 1 | 1 | [PL] Demons shall be unleashed, and with them every sickness and plague. Each character loses 1 Strength or 1 Craft. Then discard the top Omen along with this card. |
| The Seventh Sign | 第七征兆 | Event |  |  | 1 | 1 | [PL] Thunder and lightning shall crumble the mountains and turn cities to rubble. Each character places 1 random Terrain card on his space. Then discard the top Omen along with this card. |
| Rain of Toads | 蛙雨 | Event |  |  | 1 | 1 | [PL] Toads fall from the sky, bringing a terrible curse. All characters roll 1 die. Each character with the lowest result is turned into a slimy Toad for 3 turns. Then place the "Bog" Terrain card on the space of one of the characters with the lowest result. Then the toads hop to the discard pile. |
| Plague of Locusts | 蝗灾 | Event |  |  | 1 | 1 | [PL] Locusts swarm across the kingdom, devouring everything. All characters roll 1 die. Each character with the lowest result must discard 1 Object or 1 Follower. Then place the "Barrens" Terrain card on the space of one of the characters with the lowest result. Then the locusts fly to the discard pile. |
| Falling Stars | 星落 | Event |  |  | 1 | 1 | [PL] Stars fall from the sky. All characters roll 1 die. Each character with the lowest result loses 1 life. Then place the "Crater" Terrain card on the space of one of the characters with the lowest result. Then the stars fade in the discard pile. |
| Rising Waters | 洪水滔天 | Event |  |  | 1 | 1 | [PL] A great flood engulfs the kingdom. All characters roll 1 die. Each character with the lowest result misses his next turn. Then place the "Floodland" Terrain card on the space of one of the characters with the lowest result. Then the waters flow to the discard pile. |
| Hell on Earth | 人间地狱 | Event |  |  | 1 | 1 | [PL] The corruption of Hell spreads across the world. All characters roll 1 die. Each character with the lowest result becomes evil. Then place the "Hellpits" Terrain card on the space of one of the characters with the lowest result. Then the infernal powers descend to the discard pile. |
| Rise of the Dead | 亡者崛起 | Event |  |  | 1 | 1 | [PL] The cursed lands have released the dead. Place the "Necropolis" Terrain card on the Graveyard. Then each character must place 1 of his trophies on the Necropolis, then discard this card. |
| The Stars Align | 星辰连珠 | Event |  |  | 1 | 2 | Signs are seen in the heavens and wise men and women scour the stars, searching for answers. Roll 1 die on the Harbinger chart and then discard this card. |

### K.4.2 敌人 Enemy（33 张，26 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Horseman of War | 战争骑士 | Enemy | Demon | S/C 9 | 1 | 1 | If you do not defeat the Horseman of War, each character without a Talisman must place 1 of his trophies on this space. He will remain here until killed. |
| Horseman of Disease | 疫病骑士 | Enemy | Demon | S/C 9 | 1 | 1 | If you do not defeat the Horseman of Disease, each character without a Talisman must lose 1 Strength or 1 Craft. He will remain here until killed. |
| Horseman of Famine | 饥荒骑士 | Enemy | Demon | S/C 9 | 1 | 1 | If you do not defeat the Horseman of Famine, each character without a Talisman must kill 1 of his Followers. She will remain here until killed. |
| Horseman of Death | 死亡骑士 | Enemy | Demon | S/C 9 | 1 | 1 | If you do not defeat the Horseman of Death, each character without a Talisman must lose 1 life. It will remain here until killed. |
| The Beast | 末日之兽 | Enemy | Demon | S/C 18 | 1 | 1 | The Beast of the Apocalypse has arisen. A character cannot enter the Crown of Command unless he pays 2 life. It will remain here until killed. |
| Skeleton | 骷髅 | Enemy | Undead | S 1 | 2 | 3 | While you have this card as a trophy, Spirits and Undead in battle or psychic combat with you add 1 to their attack roll. |
| Swarm of Flies | 蝇群 | Enemy | Animal | S 2 | 2 | 2 | A thick swarm of flies is bringing ruin to the land. While you have this card as a trophy, your carrying limit is reduced by 1. |
| Skeleton King | 骷髅王 | Enemy | Undead | S 3 | 2 | 1 | The Skeleton King rules over a kingdom of bones and decay. He adds 1 to his attack roll for each trophy point you have. He will remain here until killed. |
| Scavenging Beasts | 食腐兽群 | Enemy | Animal | S 3 | 2 | 2 | [PL] These hungry creatures smell the stench of death upon you. They will remain here until killed. When you defeat them, you must discard 1 of your other trophies. |
| Possessed Cultist | 附身邪教徒 | Enemy | Cultist | S 3 | 2 | 1 | The cultist is possessed by a great evil. He adds 1 to his attack roll for each Omen card in the discard pile. He will remain here until killed. |
| Putrid Zombie | 腐烂僵尸 | Enemy | Undead | S 3 | 2 | 1 | Not even the most stoic hero can stand the stench of this hideous creature. While you have this card as a trophy, you cannot have Followers. |
| Herald of War | 战争使者 | Enemy | Demon | S 4 | 2 | 1 | The Herald of War adds 2 to his attack roll if you roll a 4, 5, or 6 on any die while in battle with him. He will remain here until killed. |
| Nephilim | 拿非利人 | Enemy | Monster | S 5 | 2 | 1 | When you defeat the Nephilim, choose another character to gain 1 Strength and 1 Craft. The Nephilim will remain here until killed. |
| Bone Giant | 骸骨巨人 | Enemy | Undead | S 5 | 2 | 1 | If you defeat the Bone Giant, roll 1 die. If you roll a 4, 5, or 6, the attack counts as a stand-off instead. It will remain here until killed. |
| Demon of Pride | 傲慢恶魔 | Enemy | Demon | S 6 | 2 | 1 | When you defeat the Demon of Pride, change all of your Craft points into Strength points. It will remain here until killed. |
| Herald of Death | 死亡使者 | Enemy | Demon | C 2 | 3 | 1 | If you roll a 1, 2, or 3 on any die while in psychic combat with the Herald of Death, lose 1 life. It will remain here until killed. |
| Demon of Sloth | 懒惰恶魔 | Enemy | Demon | C 2 | 3 | 1 | While you have this card as a trophy, and roll a 1 for movement, your turn immediately ends. |
| Doomsday Prophet | 末日先知 | Enemy | Cultist | C 3 | 3 | 3 | Beware the liars and the false prophets. When you defeat this Enemy, roll 1 die. On a 1 or 2, discard the top Omen. She will remain here until killed. |
| Vengeful Ghosts | 复仇幽魂 | Enemy | Spirit | C 3 | 3 | 2 | Their death wails will never cease. While you have this card as a trophy, reduce the value of each of your trophies by 1. |
| Herald of Disease | 疫病使者 | Enemy | Demon | C 3 | 3 | 1 | If you roll a 1, 2, or 3 on any die while in psychic combat with the Herald of Disease, lose 1 Strength or 1 Craft. It will remain here until killed. |
| Herald of Famine | 饥荒使者 | Enemy | Demon | C 4 | 3 | 1 | If you roll a 4, 5, or 6 on any die while in psychic combat with the Herald of Famine, you must kill 1 of your Followers. She will remain here until killed. |
| Infernal Corruptor | 地狱腐化者 | Enemy | Demon | C 4 | 3 | 1 | If you defeat the Infernal Corruptor, choose another character. Then give that character 1 of your Followers at random. He will remain here until killed. |
| Crypt Horror | 墓穴恐魔 | Enemy | Spirit | C 4 | 3 | 1 | It carries a thousand years of doom and despair. When you defeat the Crypt Horror, lose all of your fate and discard all of your Spells. It will remain here until killed. |
| Essence Eater | 噬魂者 | Enemy | Demon | C 5 | 3 | 1 | It has collected the life essence of a thousand souls. When you defeat the Essence Eater, all other characters heal all of their lives. It will remain here until killed. |
| Insane Elemental | 疯狂元素 | Enemy | Elemental | C 5 | 3 | 1 | When you encounter the Insane Elemental, place 1 random Terrain card on your space. It will remain here until killed. |
| Demon of Gluttony | 暴食恶魔 | Enemy | Demon | C 6 | 3 | 1 | When you defeat the Demon of Gluttony, kill all of your Followers and gain 1 life for each Follower killed. It will remain here until killed. |

### K.4.3 陌生人 Stranger（3 张，3 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Crossroads Devil | 十字路口恶魔 | Stranger |  |  | 4 | 1 | This devil is looking to make a deal. To the first character that visits him and chooses to discard the top Omen he will grant two of the following wishes, before vanishing to the discard pile: Gain 1 Spell, gold, Strength, Craft, life, or fate; or teleport to any other space in this Region. |
| Heretic Angel | 异端天使 | Stranger |  |  | 4 | 1 | A renegade from Heaven seeks to meddle with fate. Roll 1 die: Discard the top Omen Lose 1 life or 1 fate Become evil Become good Gain 1 life and 1 fate Place the top Omen of the discard pile on top of the the top Omen stack and discard this card |
| Angelic Messenger | 天使信使 | Stranger |  |  | 4 | 1 | A servant of Heaven has come to aid you. You may either heal 2 lives or place 1 Omen of your choice in the discard pile on top of the Omen stack. If you choose to place an Omen on top of the Omen stack, the Angel then ascends to the discard pile. |

### K.4.4 物品 / 魔法物品 Object / Magic Object（9 张，9 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| The Apocrypha | 伪经 | Object | Cursed |  | 5 | 1 | When the top Omen is discarded, lose 1 life and either 1 Strength or 1 Craft. You win the game if the last Omen is discarded (instead of losing it). |
| Forbidden Tome | 禁忌典籍 | Magic Object | Cursed |  | 5 | 1 | Your life and fate values are reduced by 1 for each Spell you have. At the start of your turn, gain your full complement of Spells. |
| Flail of Blood | 鲜血连枷 | Magic Object | Cursed / Weapon |  | 5 | 1 | You must roll 2 dice in battle and add them together to determine your attack roll. If you roll doubles, you are automatically defeated. |
| Worldeater Box | 噬界之匣 | Magic Object | Cursed |  | 5 | 1 | When you roll a 1 for your move, place 1 random Terrain card on your space. You must then stay on your space and encounter it instead of moving normally. |
| Key to Hades | 冥府之钥 | Magic Object | Cursed |  | 5 | 1 | Your life value is increased by 2 for each character in the game. Whenever another character loses life, you lose 1 life. Whenever another character gains or heals life, you may heal 1 life. |
| Black Astrolabe | 黑色星盘 | Magic Object | Cursed |  | 5 | 1 | You may ignore the effects of any Omen card. The first time you draw an Event during your turn, roll on the Harbinger chart, subtracting 1 from your roll, to a minimum of 1. |
| Armour of Humility | 谦卑之甲 | Magic Object | Cursed / Armour |  | 5 | 1 | If you are defeated in battle and just lost a life, you may roll 1 die. If you roll a 3, 4, 5, or 6, the Armour protected you and you did not lose that life, though you still lost the battle. Whenever you win a battle, lose 1 life unless you pay 1 fate. |
| Cursed Talisman | 受诅咒的护符 | Magic Object | Cursed |  | 5 | 1 | You may only enter the Valley of Fire if you have one of the fabled Talismans. Add 3 to your result when rolling at the Mines and the Crypt. |
| Ancient Calendar | 古历 | Magic Object | Cursed |  | 5 | 1 | Whenever you draw an Event, you may move the Harbinger to any space with a character instead of moving the Harbinger normally. Whenever the top Omen is discarded, you must miss 1 turn. |

### K.4.5 随从 Follower（4 张，4 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| White Maiden | 白衣少女 | Follower | Cursed |  | 5 | 1 | Add 2 to your Craft. Whenever you take a Follower (not including the White Maiden), lose 1 life. |
| Black Squire | 黑衣侍从 | Follower | Cursed |  | 5 | 1 | Add 2 to your Strength. To take an Object you must pay 1 fate. |
| Witch Cat | 女巫之猫 | Follower | Cursed |  | 5 | 1 | At the start of your turn, you may replenish 1 fate. If you pay a fate to reroll a die and the roll is a 1, your are turned into a slimy little Toad for 3 turns. |
| Anathema Priest | 被逐教士 | Follower | Cursed |  | 5 | 1 | After rolling the die when praying, you may add up to 2 to the score. Whenever you visit the Chapel lose 1 fate. Whenever you visit the Graveyard lose 1 life. |

### K.4.6 地点 Place（5 张，5 种）
| Card | 中文名 | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|
| Stones of Time | 时光之石 | Place |  |  | 6 | 1 | The stones carry upon them the weight of both future and past. You may discard this card to place the top Omen of the discard pile on top of the Omen stack. If you do, shuffle the Harbinger discard pile back into the Harbinger deck. |
| Altar of Greed | 贪婪祭坛 | Place |  |  | 6 | 1 | When you visit the Altar you may lose 1 life to take 1 Object or all gold from another character. If you do, discard the top Omen along with the Altar of Greed. |
| Altar of Desire | 欲望祭坛 | Place |  |  | 6 | 1 | When you visit the Altar you may lose 1 life to take 1 Follower from another character. If you do, discard the top Omen along with the Altar of Desire. |
| Altar of Wrath | 愤怒祭坛 | Place |  |  | 6 | 1 | When you visit the Altar you may lose 1 life to force another character to lose 2 lives. If you do, discard the top Omen along with the Altar of Wrath. |
| Altar of Envy | 嫉妒祭坛 | Place |  |  | 6 | 1 | When you visit the Altar you may lose 1 life to force another character to lose 1 Strength or 1 Craft. If you do, gain 1 Strength or 1 Craft and discard the top Omen along with the Altar. |

## K.5 法术（10 张，5 种）
| Card | 中文名 | # | when | Text [EN] |
|---|---|---|---|---|
| Augury | 预卜术 | 2 | 在你的回合中随时对自己施放 | Cast on yourself at any time during your turn to look at the top 4 cards of any deck and then put them back on top of that deck in any order. |
| Dark Binding | 黑暗束缚 | 2 | 在另一名角色掷出移动骰之后、移动之前对其施放 | Cast on another character after he rolls for movement but before he moves. You choose in which direction that character moves and may end his movement at any time along that move. |
| Dispellation | 驱散术 | 2 | 在另一名角色施放法术时对其施放 | Cast on another character when he casts a Spell. Negate the effects of that Spell unless that character discards 1 of his Magic Objects. |
| Sacred Offering | 神圣献祭 | 2 | 在你的回合开始时对自己施放 | Cast on yourself at the start of your turn. Discard 1 of your Magic Objects or Followers to either heal all of your lives or replenish all of your fate. |
| Terra Shift | 地貌转移 | 2 | 对刚完成移动的角色施放 | Cast on a character who has just completed his move. Choose a space in that character's Region and move all Terrain and Adventure cards from the chosen space to that character's space. |

## K.6 预兆牌（32 张，4 套）
每套 8 张：预言（Prophecy，只有引言）+ 第一至第七预兆。`HARBINGER_OMEN_SETS` 的数组顺序就是叠好的牌堆从上到下。Text 列含卡面引言（数据里也照译在文字开头）。哪些句子是持续效果、哪些是翻开时的立即效果，卡面版式未核实，按措辞的判断见 K.10（⚠）。

### 亡者崛起（rise_of_the_dead）
| # | Card | 中文名 | id | Text [EN]（含引言） |
|---|---|---|---|---|
| 预言 | The Rise of the Dead | 预言：亡者崛起 | `omen_prophecy_rise_of_the_dead` | I see darkness. Death is all around me. I see the light of life extinguished, one flickering flame at a time. I see the gates of oblivion open and release the tormented souls of the damned. The living will surrender unto death and only the dead will rule. |
| 第一 | Restless Dead | 躁动的亡者 | `omen_restless_dead` | Dark spirits grow in strength and the walking dead cackle in the face of those who once vanquished them with ease. Spirits and Undead add 1 to their attack rolls. Increase the value of each Spirit and Undead trophy by 1. |
| 第二 | Burial Mounds | 坟冢 | `omen_burial_mounds` | Graves spring up across the land as undead creatures plague the countryside. Spirits and Undead add 1 to their attack rolls. Whenever a character defeats a Spirit or Undead, he may draw the top 5 cards of the Adventure deck and takes 1 Object of his choice. Discard the remaining cards. |
| 第三 | Open Graves | 洞开的坟墓 | `omen_open_graves` | A dark force gathers at the edge of the world, calling the restless dead to rise from their graves. Spirits and Undead add 1 to their attack rolls. Discard the top 10 cards of each Adventure deck. Then, starting with the character taking the current turn and moving clockwise, each character may take 1 Follower or Object of his choice from any discard pile. |
| 第四 | Spiteful Ghosts | 怨毒的鬼魂 | `omen_spiteful_ghosts` | The spirits of the dead grow angry and cruel. Spirits and Undead add 1 to their attack rolls. Whenever a character defeats a Spirit or Undead in battle or psychic combat, he must discard it instead of taking it as a trophy. |
| 第五 | The Dead Rise | 死者复起 | `omen_the_dead_rise` | The ground cracks open and enemies long since dead rise again to take their revenge on those who slew them. Spirits and Undead add 1 to their attack rolls. Whenever a character is instructed to draw Adventure cards, he must draw 1 additional card at random from the discard pile. |
| 第六 | Spreading Death | 蔓延的死亡 | `omen_spreading_death` | Whatever curse caused the dead to rise now seeks out the living. It is only a matter of days before the dead rule this world. Spirits and Undead add 2 to their attack rolls. Each character must ditch all of his Followers. All text on Strangers and Followers is ignored and they are instead treated as "Enemy-Undead" with an encounter number of 2 and a Strength of 3. |
| 第七 | Undead Hordes | 亡灵大军 | `omen_undead_hordes` | The living are few and scattered and the rampaging dead seek to devour every remaining spark of life. Treat all Enemies as "Enemy-Undead" and add 2 to their attack rolls. Discard all faceup Strangers and Followers in all Regions. Then take all Enemies in all discard piles, shuffle them, and place them on top of their respective decks. |

### 星辰连珠（stars_align）
| # | Card | 中文名 | id | Text [EN]（含引言） |
|---|---|---|---|---|
| 预言 | The Stars Align | 预言：星辰连珠 | `omen_prophecy_stars_align` | I. In the fourth age the Cerberus Star shall align with the constellation of the Crown and Sceptre. Magic will surge like a flood and even the simplest creature will be able to wield its power. II. The Cerberus Star will devour the constellation of the Crown and Sceptre. As the stars extinguish, so too shall magic fade from the world. III. Without magic, the world will wither and die. Every animal, every plant, every man and woman. So shall end the fourth age. |
| 第一 | The Conjunction | 合相 | `omen_the_conjunction` | A great conjunction of the stars causes magic to surge throughout the land. The Spell limit of each character is increased by 1. Each character gains 1 Spell, if his Craft allows. |
| 第二 | Mysterious Knowledge | 神秘知识 | `omen_mysterious_knowledge` | Arcane formulae appear fully formed in the minds of even the simplest folk. All the citizens of the land delight in the magic at their fingertips. The Spell limit of each character is increased by 1. Each character gains his full complement of Spells. |
| 第三 | Power Overwhelming | 力量满溢 | `omen_power_overwhelming` | The conjunction reaches its peak as magic permeates the land. Great marvels and even greater atrocities abound as the virtuous and the villainous make use of their newfound powers. The Spell limit of each character is increased by 2. After a character casts a Spell, he immediately gains 1 Spell, if his Craft allows. |
| 第四 | Arcane Feedback | 奥术反噬 | `omen_arcane_feedback` | The tides of magic begin to ebb and flow, making even the simplest incantation erratic and dangerous. The Spell limit of each character is increased by 2. Whenever a character casts a Spell, he must lose either 1 life or 1 fate. |
| 第五 | Burnt Away | 焚尽 | `omen_burnt_away` | The conjunction ends and the latent magical energies it brought ignite in an eldritch conflagration, bringing death and woe to all who practiced the arcane arts. The Spell limit of each character is increased by 1. Each character must lose 1 life for each of his Spells and then discard all of his Spells. |
| 第六 | Fleeting Magic | 消逝的魔法 | `omen_fleeting_magic` | Just as the prophets foretold, magic fades from the land. Few can command the arcane words and the relics of old lose much of their power. The Spell limit of each character is reduced by 1. Each character may only have 1 Magic Object. |
| 第七 | A World Without Magic | 没有魔法的世界 | `omen_world_without_magic` | Magic has faded completely from the world and now it is only a matter of time before every living thing withers and dies. Characters cannot gain Spells or have Magic Objects. Treat all spaces in the Inner Region, except for the Plain of Peril and the Crown of Command, as blank. Each character discards all of his Spells and Magic Objects. |

### 破碎世界（shattered_world）
| # | Card | 中文名 | id | Text [EN]（含引言） |
|---|---|---|---|---|
| 预言 | The Shattered World | 预言：破碎世界 | `omen_prophecy_shattered_world` | There is a legend among the tribes of the Highland, in which the world is a glacier, moving slowly down the mountain of time towards the ocean of rebirth. At first the world was cold and rigid, but as it descended it became fluid and quick, and life was exciting and wonderful. But like all glaciers, there will be a time where it will grow too warm. The surface ice will crack and great fissures will split the world into many pieces. It is said that some fragments will survive, floating in an endless sea for all eternity. |
| 第一 | Tear in the World | 世界的裂口 | `omen_tear_in_the_world` | The sky above you tears apart and you watch in horror as your homeland vanishes, replaced with strange and alien terrain. Each character must place a random Terrain card on his space. |
| 第二 | Cracks Appear | 裂痕显现 | `omen_cracks_appear` | The rifts in the sky spread outward and without warning landscapes shift and reality wavers. When a character rolls a 1 for his move, he places 1 random Terrain card on his space. He must then stay on his space and encounter it instead of moving normally. |
| 第三 | The Earth Quakes | 大地震动 | `omen_the_earth_quakes` | The strain of an ever-changing landscape causes a cataclysmic earthquake that spreads death and destruction through every region. Discard all faceup Adventure cards in all Regions. If a character is on a space with a faceup Adventure card, he loses 1 life for each card in his space discarded in this way. |
| 第四 | Broken Worlds | 破碎的世界 | `omen_broken_worlds` | The cracks in reality expand, leaving the world a strange and broken place. Whenever a character lands on a space with a Terrain card, he places 1 random Terrain card in the closest space which does not have a Terrain card. If 2 spaces are equally close, that character chooses. |
| 第五 | Civilization Falls | 文明陷落 | `omen_civilization_falls` | The bastions of civilization cannot survive the escalating destruction. Place 1 random Terrain card on the Tavern, the Village, the Graveyard, the Chapel, the City, the Temple and the Castle. |
| 第六 | Growing Chaos | 混沌加剧 | `omen_growing_chaos` | The strange new lands begin to tremble and crack. Few places are safe in this world. If a character ends his turn on a space with a Terrain card, he loses 1 life. |
| 第七 | Shards of the Old World | 旧世界的碎片 | `omen_shards_of_the_old_world` | Reality is lost to the chaos of an ever-shifting world. The occasional site of refuge is all that offers hope to the few scattered survivors. Replace the text of each space not in the Inner Region or containing a Terrain card with: "Lose 1 Life Then Draw 1 Card" Do not draw a card if there is already one in this space. |

### 末日审判（armageddon）
| # | Card | 中文名 | id | Text [EN]（含引言） |
|---|---|---|---|---|
| 预言 | Armageddon | 预言：末日审判 | `omen_prophecy_armageddon` | And I saw the gates of heaven open up before me and a being of righteous light descending. To him were granted the seven seals of divine judgment and then scales of cosmic balance. He raised the scales and I saw that evil weighed heavily upon them and knew that the time of judgment was at hand. |
| 第一 | Doom | 厄运 | `omen_doom` | The first seal was broken and the deafening sound of thunder drove hope away. Each character in the same Region as the Harbinger must lose 1 fate. Whenever a character defeats another character, he may replenish 1 fate. |
| 第二 | Plague | 瘟疫 | `omen_plague` | The second seal was broken and a creature came forth riding on a white horse, and given to him were all of the pestilences of the world. Each character in the same Region as the Harbinger must lose 1 life. Whenever a character defeats another character, he may heal 1 life. |
| 第三 | War | 战争 | `omen_war` | The third seal was broken and from the depths came a creature on a red horse, who brought with him war and slaughter. Discard all faceup Adventure cards in the same Region as the Harbinger and draw a Harbinger card to replace each discarded card. Whenever a character is defeated by another character, he must lose 1 life. |
| 第四 | Famine | 饥荒 | `omen_famine` | And behold, the fourth seal was broken and upon a black horse came a rider. She held a pair of balances in one hand and brought hunger to the world. Each character in the same Region as the Harbinger must lose either 1 Strength or 1 Craft. Whenever a character defeats another character, he may gain 1 Strength or 1 Craft. |
| 第五 | Death | 死亡 | `omen_death` | When the fifth seal was broken, a shrouded figure appeared on a pale horse and it brought death and suffering to the world. Each character in the same Region as the Harbinger must kill 1 Follower at random. Whenever a character is defeated by another character, he must kill 1 of his Followers. |
| 第六 | Destruction | 毁灭 | `omen_destruction` | When the sixth seal was broken, the riches of the world melted away and all that men held dear became like dust. Each character in the same Region as the Harbinger must discard 1 Object at random. Whenever a character is defeated by another character, he must discard 1 of his Objects. |
| 第七 | Armageddon | 末日审判 | `omen_armageddon` | When the seventh seal was broken, the sky rolled up like a scroll and stars fell from the heavens. The end was now upon the world and none would escape. Whenever a character is instructed to draw Adventure cards, he must draw Harbinger cards instead. |

## K.7 地形牌（10 张，10 种）
| Card | 中文名 | id | Text [EN] |
|---|---|---|---|
| Barrens | 不毛之地 | `terrain_barrens` | "Lose 1 Life" |
| Bog | 泥沼 | `terrain_bog` | "Draw 1 Card" Draw 1 card even if there are already any cards in this space. Subtract 1 from each of your die rolls while on this space, to a minimum of 1. |
| Chasm | 深渊 | `terrain_chasm` | Roll one die for yourself, and one for each of your Followers. If a 1 or 2 is rolled for yourself, lose 1 life. If a 1 or 2 is rolled for a Follower, it is killed. |
| Crater | 陨坑 | `terrain_crater` | "Roll 1 Die" Fruiless Search; lose 1 turn Still Hot; lose 1 life Still Hot; lose 1 life Valuable Ore; gain 1 gold Valuable Ore; gain 1 gold Strange Energies; gain 1 Strength or 1 Craft |
| Floodland | 泽国 | `terrain_floodland` | "Draw 1 Card and Ditch 1 Card" Draw one card even if there are already any cards in this space. Then ditch 1 of your Objects or Followers. |
| Hellpits | 地狱深坑 | `terrain_hellpits` | "Draw 2 Harbinger Cards" Draw two cards even if there are already any cards in this space. |
| Necropolis | 亡者之城 | `terrain_necropolis` | "Draw 3 Cards from the Discard Pile" Shuffle the discard pile and draw three cards from it. If there are any cards already in this space, draw only enough to take the total to three cards. |
| Rift | 裂隙 | `terrain_rift` | "Transform a Space" Choose another space in this Region. Place 1 random Terrain card on that space. |
| Ruins | 废墟 | `terrain_ruins_v` | "Draw 2 Cards" If there are any cards already in this space, draw only enough to take the total to two cards. |
| Runes | 符文 | `terrain_runes` | "Draw 1 Card" Do not draw a card if there is already one in this space. Any creatures that you fight here add 2 to their attack rolls. |
## K.8 替代结局（2）
| Ending | 中文名 | id | Variant | Text [EN] |
|---|---|---|---|---|
| Armageddon Crown | 末日王冠 | `end_armageddon_crown` | Standard（无明置 / 暗置图标，两种变体都可用） | In order to use this Alternative Ending, you must be playing with the rest of the Harbinger expansion. If a character is on the Crown of Command and no other characters are present, he must roll 1 die for the Armageddon Crown at the start of each of his turns: 1) Place 1 Omen of your choice in the discard pile on top of the Omen stack. 2-3) All characters lose 1 life. 4-6) Discard the top Omen. **[PL only] If at the start of his turn a character is on the Crown of Command together with another character, he must attack that character instead of rolling for the Armageddon Crown.** While a character is on the Crown of Command, when any character is instructed by a board space to draw Adventure cards, he must draw Harbinger cards instead. If the last Omen is discarded, all characters on the Crown of Command win the game! The last character alive wins the game! |
| End of Days | 末日 | `end_of_days` | Revealed | In order to use this Alternative Ending, you must be playing with the rest of the Harbinger expansion. At the start of the game, set aside the following Harbinger cards: The Beast, the Horseman of War, the Horseman of Disease, the Horseman of Famine, the Horseman of Death, the Herald of Disease, the Herald of War, the Herald of Famine and the Herald of Death. Place The Beast on the Crown of Command. Then shuffle the remaining cards together and place a random card faceup on each of the following spaces: the City, the Village, the Graveyard, the Chapel, the Warlock's Cave, the Temple, the Castle and the Portal of Power. The Beast cannot be killed, moved, or discarded except during battle or psychic combat. A character on the Crown of Command must fight The Beast in either battle or psychic combat. If a character is defeated by The Beast, he must discard the top Omen instead of losing a life. If a character kills The Beast, he wins the game! |

`HARBINGER_REVEALED_ONLY = ['end_of_days']`、`HARBINGER_HIDDEN_ONLY = []`、`HARBINGER_ENDING_REQUIRES` 两张都要 `['harbinger']`。辅助常量：`ARMAGEDDON_CROWN_CHART`（1–6 展开）、`END_OF_DAYS_BEAST`、`END_OF_DAYS_SET_ASIDE`（9 张）、`END_OF_DAYS_SPACES`（8 格：o12、o0、o2、o6、m8、m12、m15、m0）、`BEAST_CROWN_COST = 2`。

## K.9 ⚠ 不确定点
1. **14 种缺页先驱者牌按 [PL] 翻译**（七征兆除第三外、Chaos Rift、Rain of Toads、Plague of Locusts、Falling Stars、Rising Waters、Hell on Earth、Rise of the Dead、Scavenging Beasts）：效果与 [RU] 一致，措辞不是官方英文。Rise of the Dead、Scavenging Beasts 的英文名只来自 [RU] 卡图文件名。
2. **掷骰最低者事件**（Rain of Toads 等 5 张）：“放到其中一名点数最低的角色所在的格子”——由谁选择没有写，建议由抽到事件的玩家选（⚠ 推断，数据文字未加）。平手时“每名点数最低的角色”都承受效果。
3. **Armageddon Crown**：“与其他角色同在王冠时必须攻击该角色、不掷骰”一条只见于 [PL]（[EN]、[RU] 都没有，可能是 [EN] 页漏抄）；数据收录了这一条。“有角色在王冠上时改抽先驱者牌”是否带 ★ 图标未知（效果本身就作用于所有角色）。[EN] 的 Variant 写 “Standard”，按两种变体都可用处理。
4. **End of Days**：“末日之兽除战斗外不能被杀死、移动、弃掉”只在 [EN]/[PL]/[RU] 页面上，[RB] 示例卡图上没有这一句（可能是卡图截短）。数据收录。
5. **Possessed 第 4 条**：[RB] 卡图是 “ravage 1 Stranger or Place … discard that card and heal 1 life”（必定回 1 命），[EN]/[PL]/[RU] 是 “may discard … If you do, you may heal 1 life”。数据按 [RB]。Celestial 第 5 条 [RB] “When”、[EN] “Whenever”，效果相同。
6. **Forbidden Tome**：[RB] 卡图有 “to a minimum of 1”，[EN] 页漏了，[PL]/[RU] 有。数据按 [RB]。
7. **Doomsday Prophet**：[RU] 写力量 3；[EN]/[PL] 技巧 3、遭遇编号 3。数据按技巧。
8. **Skeleton / Swarm of Flies / Scavenging Beasts / Putrid Zombie** 等：[PL] 多了“会留在这里直到被杀死”，[EN] 没有（Skeleton、Swarm of Flies、Putrid Zombie、Vengeful Ghosts、Demon of Sloth）。数据按 [EN]；Scavenging Beasts 按 [PL]。
9. **Shards of the Old World**：[EN] “each space not in the Inner Region or containing a Terrain card” 有歧义；按 [PL] 理解为“内域以外、且没有地形牌的格子”。
10. **预兆的持续 / 立即效果划分**：卡面版式（两段文字是否有分隔）未核实；数据只照译文字，划分见 K.10。
11. **恶魔 / 亡灵子类型**：`CardSub` 还没有 `'demon'`、`'undead'`，数据暂不写 `sub`，记在 `HARBINGER_SUBTYPE`（18 种）；types.ts 加上后应迁移到 `sub` 并删除该表。“灵体和亡灵”（Spirits and Undead）是预兆里频繁出现的判断。
12. **Cursed Talisman**：“只有拥有一张传说中的护符才能进入烈焰谷”——它自身不是护符（[PL] 同）。矿坑 / 地穴掷骰 +3（[PL] “必须加 3”）是负面效果，照录。
13. **Key to Hades** “life value is increased by 2 for each character in the game”：是否计入持有者自己、死亡角色是否算，不明；按“当前游戏中的角色数”。
14. **地形牌与火焰之地混用**：两个扩展共用 `'terrain'` 牌堆；规则单没有说两套地形是否合并成一个牌堆（“随机地形牌”从哪里抽）。建议启用两者时合并洗混（⚠ 推断）。
15. **中文名**：Harbinger = 先驱者（与 DeckId 注释一致），Omen = 预兆，Prophecy = 预言，Sign = 征兆，Terrain = 地形牌，Cursed = 受诅咒，Herald = 使者，Horseman = 骑士，The Beast = 末日之兽，Undead = 亡灵，Demon = 恶魔，Doomsday Prophet = 末日先知（区别于血月角色“末日预言者” Doomsayer）。

## K.10 实现要点（需要引擎改动）
- **数据接入**：`src/data/index.ts` 加 `HARBINGER_CARDS` / `HARBINGER_CHARACTERS` 和 PACKS 条目；`'harbinger'` 是独立牌堆（洗混，有弃牌堆，Stones of Time 会把弃牌堆洗回）；`'omen'` 不洗——按选定的套组成固定顺序的牌堆 + 预兆弃牌堆，先驱者卡不进牌堆；`'terrain'` 是供给堆（随机抽 / 指定种类取）。`kindOf` 需要认 `_v`（`terrain_ruins_v` → `terrain_ruins`）。`types.ts` 的 `CardSub` 加 `'demon' | 'undead'`。
- **先驱者人偶状态** `state.harbinger: spaceId | null`（null = 在先驱者卡上）：
  - 内域以外的角色抽到事件后移到该角色格（Ancient Calendar 持有者抽到事件时可改移到任意有角色的格）。
  - 顶部预兆被弃掉 → 下一张预兆结算完后回到卡上。
  - 同区域角色被**版图格子**要求抽牌时改抽先驱者牌（只限版图格，Gates of Hell 等卡牌指令照常）。
  - 停在先驱者格：代替遭遇格子 / 角色，先把人偶移到内域以外任意格，再掷先驱者表（6 项：弃顶部预兆；抽 3 张先驱者牌到本格后遭遇本格；每个冒险牌堆顶放 1 张先驱者牌；全员 +1 命运；额外回合；从预兆弃牌堆选 1 张放回）。Black Astrolabe（回合内首次抽到事件掷表，−1）与 The Stars Align 也掷此表。
- **先驱者牌的特殊性**：抽取时不算冒险牌（不受 Orb of Knowledge、女先知等影响），落到格子后算冒险牌；先驱者敌人被击败必须拿作战利品；“在冒险牌堆顶放先驱者牌”（表 3、Revelations）要求冒险牌堆能混入异牌堆的牌（弃掉时回先驱者弃牌堆）。“每个冒险牌堆”= 冒险牌堆 + 启用的扩展区域牌堆（地下城 / 高地 / 林地 / 城市？⚠ 规则单没定义，建议包括所有区域冒险类牌堆）。
- **预兆牌堆**：`state.omens: { stack: string[]; discard: string[] }`。操作：弃顶部预兆（→ 结算新顶部的立即效果；先驱者回卡；The Apocrypha、Ancient Calendar 的触发；牌堆空 → 全员输，除非 The Apocrypha 持有者胜 / Armageddon Crown 王冠上的角色胜）；从预兆弃牌堆取指定或顶部那张放回（→ 结算其立即效果）。会动预兆的牌：七征兆、Altar ×4、Crossroads Devil、Doomsday Prophet（击败后 1–2）、Heretic Angel（1 / 6）、Angelic Messenger、Stones of Time、先驱者表 1 / 6、End of Days（被末日之兽击败）、Armageddon Crown 表。Possessed Cultist 按预兆弃牌堆张数加攻击；Black Astrolabe 持有者可无视预兆效果。
- **预兆效果**（按措辞判断：持续 = 顶部时一直生效；立即 = 成为顶部时结算一次）：
  - 亡者崛起：全套持续“灵体和亡灵攻击 +1”（第六、七 +2）；第一 灵体 / 亡灵战利品点数 +1（持续）；第二 击败灵体 / 亡灵时可看冒险牌堆顶 5 张拿 1 件物品（持续）；第三 每个冒险牌堆弃顶 10 张、从当前玩家起每人从任意弃牌堆拿 1 件物品或 1 名随从（立即）；第四 击败的灵体 / 亡灵必须弃掉不能作战利品（持续）；第五 抽冒险牌时额外从弃牌堆随机抽 1 张（持续）；第六 全员抛弃全部随从（立即）+ 陌生人 / 随从都视为遭遇编号 2、力量 3 的亡灵敌人（持续）；第七 所有敌人视为亡灵且 +2（持续）+ 弃掉所有正面朝上的陌生人和随从、把所有弃牌堆的敌人洗混放回各自牌堆顶（立即）。
  - 星辰连珠：法术上限 +1 / +1 / +2 / +2 / +1 / −1（持续）；第一 每人得 1 法术（立即）；第二 每人补满法术（立即）；第三 施法后立即补 1 个（持续）；第四 施法须失 1 命或 1 命运（持续）；第五 每有 1 法术失 1 命然后弃光法术（立即）；第六 每人至多 1 件魔法物品（持续，超出的要弃）；第七 不能获得法术、不能拥有魔法物品，内域除危难平原 / 谕令王冠外视为空白格（持续）+ 弃光法术和魔法物品（立即）。
  - 破碎世界：第一 每名角色在自己格放随机地形（立即）；第二 移动骰掷 1 → 在本格放随机地形并停留遭遇（持续）；第三 弃掉所有区域正面朝上的冒险牌，所在格每弃 1 张失 1 命（立即）；第四 停在有地形的格 → 在最近的无地形格放随机地形（持续）；第五 酒馆 / 村庄 / 墓地 / 礼拜堂 / 城市 / 神殿 / 城堡各放随机地形（立即，`CIVILIZATION_FALLS_SPACES`）；第六 回合结束在地形格失 1 命（持续）；第七 内域以外的无地形格文字替换为“失去 1 条生命，然后抽 1 张牌（已有则不抽）”（持续）。
  - 末日审判：第一至第六 立即效果作用于“与先驱者在同一区域”的角色（先驱者在卡上时无人受影响）：失 1 命运 / 失 1 命 / 弃掉该区域所有正面朝上的冒险牌并逐张换成先驱者牌 / 失 1 力量或技巧 / 随机杀 1 随从 / 随机弃 1 物品；持续效果都改写角色对角色战斗：胜者可回 1 命运 / 回 1 命 / 得 1 力量或技巧，败者额外失 1 命 / 杀 1 随从 / 弃 1 物品；第七 所有“抽冒险牌”改抽先驱者牌（持续）。
- **地形系统**：`state.terrain: Record<spaceId, cardId>`；格子名字 / 文字 / 抽牌数被地形覆盖（引擎查格子种类的地方都要先看地形：酒馆 6 摆渡到神殿等“去某格”的效果在该格有地形时作废）；不能放内域、城市 Jail / Town Square；指定种类缺货时从版图挪；随机地形缺货时挪最近一张到自己格；替换时旧地形回堆。哨兵 / 威能之门有地形 → 自由通过；扩展版图末格有地形 → 进入必须停下。地形效果：Barrens 失 1 命；Bog 必抽 1 张 + 在此格所有掷骰 −1（最低 1）；Chasm 为自己和随从各掷骰；Crater 掷骰表；Floodland 必抽 1 张 + 抛弃 1 物品或随从；Hellpits 必抽 2 张先驱者牌；Necropolis 从弃牌堆洗混补到 3 张；Rift 在本区域另一格放随机地形；Ruins 补到 2 张；Runes 抽 1（已有不抽）+ 生物攻击 +2。放地形的牌：Chaos Rift、七征兆第七、Rain of Toads / Plague of Locusts / Falling Stars / Rising Waters / Hell on Earth / Rise of the Dead（指定种类，`HARBINGER_EVENT_TERRAIN`；Rise of the Dead 放墓地 `RISE_OF_THE_DEAD_SPACE` 并让每人放 1 张战利品上去）、Insane Elemental、Worldeater Box / Cracks Appear（移动骰 1 → 放地形并原地遭遇）、Tear in the World、Broken Worlds、Civilization Falls、Rift。Terra Shift 把一格的地形牌和冒险牌整体移到目标角色格。
- **诅咒关键字**：受诅咒的物品 / 随从强制拿取（无视携带上限）、不能抛弃；超出携带上限时优先保留；可被弃掉 / 偷走 / 卖掉。物品效果：The Apocrypha（预兆被弃时失 1 命 + 1 力量或技巧；最后一张预兆被弃时持有者获胜）、Forbidden Tome（每有 1 法术生命值 / 命运值 −1，最低 1；回合开始补满法术）、Flail of Blood（战斗掷 2 骰相加，对子自动落败）、Worldeater Box、Key to Hades（生命值 +2×角色数；他人失命自己失 1；他人得 / 回命自己可回 1）、Black Astrolabe、Armour of Humility（战斗落败失命后 3–6 免伤；赢得战斗须付 1 命运否则失 1 命）、Cursed Talisman（只有持有真护符才能进烈焰谷；矿坑 / 地穴掷骰 +3）、Ancient Calendar（预兆被弃时失去 1 回合）、White Maiden（技巧 +2；收下其他随从时失 1 命）、Black Squire（力量 +2；拿物品要付 1 命运）、Witch Cat（回合开始可回 1 命运；花命运重掷掷出 1 变蟾蜍 3 回合）、Anathema Priest（祈祷 +0~2；拜访礼拜堂失 1 命运、墓地失 1 命）。
- **力量 / 技巧敌人**：遭遇时选战斗或灵能战斗（同时遭遇多个时“全部”同一种）；作为战利品兑换时可算力量或技巧。四骑士未被击败时对所有无护符角色生效（放 1 张战利品到此格 / 失 1 力量或技巧 / 杀 1 随从 / 失 1 命）；末日之兽进王冠要付 2 命。
- **敌人特殊效果**：Skeleton（作为战利品时灵体 / 亡灵对你攻击 +1）、Swarm of Flies（作为战利品时携带上限 −1）、Skeleton King（每点战利品 +1 攻击）、Scavenging Beasts（击败时弃 1 张其他战利品）、Possessed Cultist、Putrid Zombie（作为战利品时不能有随从）、Herald of War / Death / Disease / Famine（按你掷出的骰点触发：+2 攻击 / 失命 / 失属性 / 杀随从——“任意一颗骰”包括命运重掷）、Nephilim（击败后另一名角色 +1 力量 +1 技巧）、Bone Giant（击败后 4–6 改平局）、Demon of Pride（技巧全部转为力量）、Demon of Sloth（作为战利品时移动骰 1 → 回合结束）、Doomsday Prophet、Vengeful Ghosts（作为战利品时每张战利品点数 −1）、Infernal Corruptor（击败后把随机随从交给他人）、Crypt Horror（击败后失去全部命运和法术）、Essence Eater（击败后他人生命全满）、Insane Elemental（遭遇时放地形）、Demon of Gluttony（击败后杀光随从按数回命）。需要“战利品持有时的被动效果”和“战利品点数修正”（Restless Dead 预兆、Vengeful Ghosts）。
- **陌生人 / 地点**：Crossroads Devil（首个拜访者弃顶部预兆换 2 个愿望：法术 / 金币 / 力量 / 技巧 / 生命 / 命运 / 本区域传送，可重复？⚠ 按“two of the following”理解为两项不同）、Heretic Angel（6 项表）、Angelic Messenger、Stones of Time、四座祭坛（失 1 命对他人施加效果并弃顶部预兆和祭坛）。
- **事件**：七征兆（全员效果 + 弃顶部预兆）、Revelations（看先驱者牌堆顶 4 张放到任意冒险牌堆顶）、Gates of Hell（抽 3 张先驱者牌到本格）、掷骰最低者事件 ×5（全员掷骰比较，最低者受影响并放指定地形）、Chaos Rift（最低者各放随机地形）、Rise of the Dead、The Stars Align（掷先驱者表）。注意：抽到这些事件本身也会触发“先驱者移到该角色格”。
- **法术**：Augury（看任意牌堆顶 4 张重排）、Dark Binding（替他人选移动方向并可提前结束）、Dispellation（抵消他人法术，对方可弃 1 魔法物品保住）、Sacred Offering（弃魔法物品或随从，生命或命运全满）、Terra Shift。
- **角色**：
  - Ascendant Divine：4 张面朝下的“神赐”法术区（不算法术、不占上限），获得力量 / 技巧时若神赐 ≤4 再补 1 张；每轮一次把神赐当法术施放（不计每回合施法上限）；回合开始可弃 1 神赐抽 1 法术。
  - Celestial：阵营锁定善良（改中立忽略，改邪恶忽略并失 1 命）；技巧 = 当前命运（动态）；祈祷可改为回 1 命运；得命时可得 1 命运、回命时可回 1 命运；攻击邪恶 / 中立角色可选灵能战斗，胜则夺 1 命运代替奖励。
  - Possessed：阵营锁定邪恶；力量 = 当前生命（动态）；战斗击败敌人可回 1 命；回合开始可蹂躏本格 1 张陌生人或地点（弃掉并回 1 命）。
- **结局**：Armageddon Crown（独自在王冠时每回合开始掷表；同在王冠则攻击对方 [PL]；有人在王冠时全场改抽先驱者牌；最后一张预兆被弃 → 王冠上的角色获胜；最后存活者获胜）。End of Days（开局取出 9 张先驱者牌：末日之兽放王冠、其余 8 张随机放到 8 个格子；末日之兽 S/C 18、只能在战斗中被杀死 / 移动 / 弃掉；进入王冠须付 2 命；被它击败改为弃顶部预兆；杀死它获胜）。
- **美术**：`scripts/artgen/prompts-harbinger.json` 收录 111 张新卡（先驱者牌 64 种 + 法术 5 + 预兆 32 + 先驱者卡 + 地形 9）+ 3 名角色的提示词；重印牌（`terrain_ruins_v`）和结局卡不出图。

# Part L — The Dragon（龙，2011，大盒，内域覆盖板）

> 调研日期：2026-12-01。实现文件：`src/data/dragon.ts`（pack `'dragon'`）、`test/dragon.test.ts`。`src/data/index.ts` 尚未接入，引擎未实现。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则书 The Dragon（1j1ju.com PDF，20 页，文本提取） | 组件数量、龙标记 / 龙鳞 / 加冕 / 龙怒 / 沉睡 / 喷吐规则、覆盖板与龙之塔移动、与龙王对决、替代结局通用规则、可选规则 |
| [EN] | talismanwiki.com（经 Wayback Machine 存档）龙扩展类目 160 页 | 140 种龙牌、3 张龙主卡、3 张结局、6 名角色、龙之国度 8 种格子、龙之塔的危难平原与谕令王冠 |
| [PL] | wiki.magiaimiecz.eu（波兰语，Galakta 译本《Smoki》）；论坛 forum.magiaimiecz.eu t=3482 逐张清单（56 / 56 / 56 / 3 / 3 / 6，含每个牌堆逐张编号） | 张数、遭遇编号、数值核对；**龙之塔 14 格台阶（Schody1–14）的抽牌数和“被击败后退 1 格”只在 [PL]**；Dragon Slayers 的“平局则回合结束” |
| [RU] | Talisman Digital Edition 俄语 wiki（7 页） | Valley of Fire、Dracolich、Dragon Toad、Nether Drake、Holy Lance、Mist Dragon、Storm Dragon 核对 |
| [IMG] | FFG 宣传图 talismanisland.com/ffg-news/talisman-the-dragon-board.png；规则书第 12 页覆盖板缩略图 | 龙之国度格子顺序；龙之塔“Draw 1/2/3 Cards”格 |
| [DE] | Nomad Games《Talisman Digital Edition》在线手册（nomadgames.co.uk/talisman-digital-edition-manual-uk） | 龙之塔规则复述、FAQ（Gilded Dragon、Covetous Dragon 勘误）、“最后一格抽 3 张需护符”的数字版规则 |

**张数核对**：[RB] 组件表 = [PL] 清单——龙牌 168（瓦斯拉克斯 / 卡多鲁斯 / 格里利普斯各 56）、替代结局 3、龙主卡 3、龙标记 140（每位龙主 40 枚龙鳞、龙袭 Dragon Strike 6、龙怒 Dragon Rage 6、龙眠 Dragon Slumber 8）、王冠标记 1、沉睡标记 19、角色卡 6 + 人偶 6、双面覆盖板 1。**没有冒险牌和法术牌。**
- 按类型（张数）：瓦斯拉克斯 事件 6 / 龙 22 / 邪教徒 9 / 陌生人 3 / 魔法物品 7 / 随从 4 / 地点 5；卡多鲁斯 事件 6 / 龙 19 / 邪教徒 9 / 陌生人 5 / 物品 2 / 魔法物品 7 / 随从 4 / 地点 4；格里利普斯 事件 6 / 龙 21 / 邪教徒 9 / 陌生人 4 / 魔法物品 6 / 随从 4 / 地点 6。
- 每个牌堆都有 9 张邪教徒（瓦斯拉克斯 Zealot 4 / Warrior 3 / Warlord 2；卡多鲁斯 Acolyte 4 / Priestess 3 / Archpriest 2；格里利普斯 Shaman 4 / Druid 3 / Druidess 2）。
- 多张的牌：Castle / Village / Temple Raid、Red / Gold / Green Dragon、Dragon Whelp、Wyvern Fledgling、Copper Wyvern、Wyrmling 各 2。
- **两个牌堆共有的牌**：Dragon Sleep、Deadly Rivals 在瓦斯拉克斯、格里利普斯牌堆各 1 张（[EN] 写 2 张、列出两位龙主；[PL] 清单 V1 / V5、G12 / G22）。数据：瓦斯拉克斯用本名 id，格里利普斯加 `_g`（`DRAGON_SHARED`）。
- **[EN] 张数会重复计算**：Amphiptere / Cloud Dragon / Mountain Dragon / Wyvern 2 = 高地 1 + 龙 1；Bronze Dragon 2 = 地下城 1 + 龙 1；Miser Dragon 3 = 收割者 + 地下城 + 龙；Eastern Dragon 2 = 冰霜之地 + 龙；Holy Lance 2 = 基础版 + 龙；Tranquil Glade、Woodland Drake = 林地 + 龙；Zombie Dragon = 血月 + 龙；Dracolich = 龙 + Deep Realms；Dragon Toad、Mist Dragon、Nether Drake、Storm Dragon = 龙 + Nether Realm。数据只记龙的张数。

## L.1 组件 [RB]
1 本规则书；1 块双面覆盖板（龙之国度 Dragon Realm / 龙之塔 Dragon Tower）；168 张龙牌（三个牌堆，卡背红 / 金 / 绿）；3 张替代结局；3 张龙主卡（Draconic Lord）；140 个龙标记；1 个王冠标记（Crown token）；19 个沉睡标记（Sleep token）；6 张角色卡和人偶。卡牌带龙形扩展符号。

## L.2 规则要点 [RB]
- **开局**：选覆盖板的一面（首次推荐龙之国度），盖住主版图内域，使两块板上威能之门的门洞对齐。三张龙主卡面朝下洗混，随机翻 1 张放王冠标记（初始龙王），另两张也翻正；每张龙主卡放 5 个生命标记。三个龙牌堆分别洗混放在对应龙主卡旁。龙标记全部面朝下放成池；沉睡标记另成一池。
- **抽龙标记**：每名玩家回合开始时必须从池中随机抽 1 个龙标记并结算，然后照常进行回合。失去回合的那一轮不抽。
  - **龙袭**：立即再抽 2 个，按顺序结算；又抽到龙袭则继续加抽。结算后弃掉。
  - **龙怒**：遭受当前龙王的龙怒。弃掉。
  - **龙眠**：在任意区域中自选一条龙放 1 个沉睡标记；版图上没有龙则可放到任意敌人；也没有敌人则无效。弃掉。
  - **龙鳞**：放到匹配的龙主卡上。
  - 弃掉的龙标记（包括弃掉的龙鳞）移出游戏；池抽空时把所有移出的龙标记放回池中重新洗混。
- **加冕龙王**：龙主卡上第 3 枚龙鳞放上时，他立即成为新龙王，王冠标记移到他卡上。抽到的角色从龙王卡上拿 1 枚龙鳞放到**自己所在格**；该格已有龙鳞则放到逆时针方向下一个没有龙鳞的格子；本区域每格都有龙鳞则弃掉这枚龙鳞，角色改为遭受龙王的龙怒。龙王卡上另外 2 枚弃掉。**角色在内域时不放龙鳞**，3 枚全弃。已是龙王的龙主再次加冕：照常（可选规则“龙王之怒”另有效果）。
- **龙（Dragon）**：卡上类型栏写 “Dragon” 的敌人（数据 `sub: 'dragon'`）。只影响龙的效果不影响龙主和内域生物。
- **遭遇龙鳞**：停在有龙鳞的格子时，可选择遭遇该格、该格的角色或龙鳞；龙鳞与当前龙王匹配时**必须**遭遇龙鳞。遭遇龙鳞 = 从匹配的龙牌堆抽 1 张（即使格上已有牌），然后按正常规则结算格上所有牌（按遭遇编号，同编号敌人合并属性）；**格子文字全部无效**（所以可能不能在村庄买东西、在神殿祈祷）。哨兵有与龙王匹配的龙鳞时，不能从外域过桥到中域（反向可以）；威能之门有与龙王匹配的龙鳞时，不能进内域（出来可以）。
- **收取龙鳞**：杀死来自龙牌的敌人时，除战利品外还可以收取本格的龙鳞放到自己游戏区。龙鳞不是物品 / 法术 / 随从，不能被抛弃、偷走、卖掉、交易；角色死亡后由玩家的新角色继承。效果：(1) 遭遇敌人或龙主时，每枚与对手匹配的龙鳞攻击点数 +1（同时对多个敌人时对每个匹配的敌人分别算）；(2) 即将遭受某龙主的龙怒时，可弃 1 枚匹配的龙鳞取消。
- **龙怒**：瓦斯拉克斯弃 1 名随从、卡多鲁斯弃 1 件物品、格里利普斯弃 1 个法术；没有则失去 1 条生命。弃哪张由角色自选（除非另有说明）。
- **沉睡标记**：遭遇有沉睡标记的敌人时，它的力量和技巧各 −3（最低 1）。每个敌人最多 1 个。遭遇过的沉睡敌人在回合结束时把标记放回池（无论胜负）。杀死沉睡敌人仍按卡面全值算战利品。
- **喷吐（breath attack）**：在战斗 / 灵能战斗结算前发生；结算后仍要进行战斗（除非另说）。“即将战斗时”使用的法术 / 能力先于喷吐结算。回避了龙就不结算喷吐。
- **龙王的牌堆**：= 当前龙王对应的龙牌堆。龙牌堆抽空时把它的弃牌堆洗混成新牌堆。
- **影响冒险牌的能力**：只在龙牌抽出并放到版图上之后才适用（例：女先知不能对龙牌换牌；毁灭术可以对版图上的龙牌施放）。
- **内域（覆盖板）通用**：从威能之门进入（必须开门）；可以回头（每回合 1 格、无视格子文字、必须一直退回危难平原）；内域的生物、敌人、龙主不受任何法术影响、不能回避；只能在危难平原和烈焰谷遭遇其他角色；卡牌效果要求内域角色在本区域放龙鳞时改为弃掉。
- **龙之国度**：不掷骰，每回合沿格子上的箭头前进 1 格；完成格子指示才能前进；规则同主版图内域，只是格子换了且随龙主卡上的龙鳞总数变难。引用矿坑 / 地穴的效果也适用于龙石矿坑 / 龙骨地穴。
- **龙之塔**：不掷骰。回合开始时从龙王牌堆抽当前格指示的张数并遭遇（不是落地时抽；抽数与格上已有的牌无关）；遭遇龙牌照常结算，但生物不受法术影响、不能回避；可以照常用龙鳞。被击败或被要求失去回合时，不再遭遇本格剩下的牌。结算完后前进 1 格，本回合每杀死 1 个敌人再多前进 1 格。**在阶梯（stairway）被击败须后退 1 格**（即使也杀死了敌人）；平局照常前进。回合结束时弃掉龙之塔上的所有牌和标记。被迫顺 / 逆时针移动时沿 / 逆格上箭头。
- **与龙王对决**（谕令王冠）：进入时立即用力量或技巧攻击龙王；每击败一次移除他 1 条生命并立即再攻击；移除最后一条生命者获胜。平局或落败则回合结束、下回合开始再攻击；落败另遭受龙王的龙怒。角色被杀死且王冠上没有其他角色时，龙王恢复全部生命。王冠上的角色不移动、不能回头。有角色在王冠上时加冕照常放 / 弃龙鳞，但王冠标记不移动（龙王不变）。有角色到达王冠并对决后，任何被杀死的角色直接输掉（持续到游戏结束）。
- **替代结局**：可选；**不能与完整的龙扩展（覆盖板 + 龙王胜利条件）同时使用**（`DRAGON_FULL_EXCLUDES_ENDINGS`）。新角色和替代结局可以单独使用；龙牌和龙主卡也可以不用覆盖板（此时用主版图内域，龙王仍是胜利条件）。王冠上的角色必须遭遇结局卡，不能施放谕令术、不能遭遇王冠上的其他角色；★ 条目影响所有角色。
- **与其他扩展**：可与任何扩展同用；无论入口格上有什么龙标记 / 龙牌，角色都可以进入地牢、高地等扩展区域。
- **可选规则**：
  - **龙王之怒**（Wrath of the Dragon King）：已是龙王的龙主再次加冕时（在放龙鳞之前），每个有与龙王匹配龙鳞的格子：格上所有角色遭受龙怒；弃掉格上所有牌（龙鳞保留）。
  - **王冠挑战**（Challenge for the Crown）：龙之塔板放在主版图旁；先按主版图内域走到谕令王冠，进入时移到龙之塔的危难平原，只有到达龙之塔的谕令王冠才能对决龙王。让角色移到内域某格的效果都指主版图内域。建议同时用基础规则书的“起始奖励”“力量与技巧”快速规则。
  - **龙之孵化**（Dragon Spawn）：开局从先手开始，每名角色翻龙标记直到出现龙鳞（其他标记暂放一旁），掷骰把龙鳞放到起始格顺时针相应格数处（已有龙鳞则放逆时针下一个空格）；再抽一枚放到逆时针方向相应格数处。每人 2 枚，然后把翻开的其他标记洗回池中。

## L.3 龙主卡（3，`'draconic'`）[EN]
| Lord | 中文名 | card id | S | C | Lives | Dragon Rage [EN] |
|---|---|---|---|---|---|---|
| Varthrax | 瓦斯拉克斯 | `lord_varthrax` | 14 | 10 | 5 | Discard one of your Followers. If you do not have any Followers, lose one life instead. |
| Cadorus | 卡多鲁斯 | `lord_cadorus` | 12 | 12 | 5 | Discard one of your Objects. If you do not have any Objects, lose one life instead. |
| Grilipus | 格里利普斯 | `lord_grilipus` | 10 | 14 | 5 | Discard one of your Spells. If you do not have any Spells, lose one life instead. |

卡面规则（三张相同）：A character confronting X must choose whether to attack using Strength or Craft. Each time he defeats X he must remove one life from this card and immediately attack him again. If the character is defeated, in addition to losing a life, his turn ends and he must suffer the Dragon Rage effect. / If a character removes X's last life, he wins the game! If another character has already removed some of X's lives, then a character only needs to remove X's remaining lives to win the game.

数据：龙主卡是 `type: 'enemy'`、`either: true`、**没有** `sub: 'dragon'`（只影响龙的效果不影响龙主）、没有遭遇编号。`DRACONIC_LORDS` 汇总（`rageDiscards`、`deck`）。

## L.4 角色（6）
| Character | 中文名 | id | Start | Align | S | C | L | F | Abilities [EN] |
|---|---|---|---|---|---|---|---|---|---|
| Dragon Hunter | 猎龙人 | `dragon_hunter` | Ruins（`o20`） | Neutral | 3 | 3 | 4 | 2 | You begin the game with an Axe from the Purchase deck. / Instead of rolling a die for movement, you may move to the closest Dragon on another space in your Region. If two or more Dragons are an equal distance away, you choose which Dragon to move to. / Whenever you engage an Enemy in battle, you may make a deathblow. Roll two dice and add them together to determine your attack roll. If you make a deathblow and roll doubles, you are automatically defeated regardless of your attack score. |
| Fire Wizard | 火焰巫师 | `fire_wizard` | Sentinel（`o4`） | Neutral | 2 | 4 | 4 | 3 | At the start of your turn, you may gain 1 Spell, if your Craft allows. / You may hurl a pyroblast whenever you are about to engage in battle with a character or creature. Roll one die and add your Craft. If the score is higher than the character's Strength, he must lose one life. If the score is higher than the creature's Strength, it is killed. Enemies killed may not be taken as trophies. If the score is equal to or lower than the character or creature's Strength, the pyroblast has no effect and the battle is resolved normally except you may not roll a die for your attack roll. / You are not affected by a Dragon's breath attack. |
| Dragon Rider | 驭龙者 | `dragon_rider` | Forest（`o22`） | Good | 3 | 4 | 4 | 3 | Whenever you engage a Dragon in battle or psychic combat, add 3 to your attack roll. / If you defeat a Dragon, you may capture it and take it as a Follower instead of a trophy. You may only have one captured Dragon at a time. While you have a captured Dragon, you gain the following benefits: • After you roll the die for your move, you may add up to 3 to the score. • You may roll two dice in battle and psychic combat and use the higher attack roll to determine your attack score. |
| Conjurer | 戏法师 | `conjurer` | City（`o12`） | Good | 2 | 4 | 4 | 1 | You begin the game with 1 Spell. / During the game, you always have at least 1 Spell. (Gain a Spell each time you cast your last Spell). / You may conjure whenever you encounter a space with instructions to draw one or more Adventure Cards. If the space does not already have any Adventure Cards, you may move a faceup Adventure Card in the same Region to your space. You may only do this once per round. |
| Dragon Priestess | 龙之女祭司 | `dragon_priestess` | Temple（`m12`） | Evil | 2 | 4 | 4 | 5 | You begin the game with 2 Spells. / Whenever you encounter a Cultist, you may take it as a Follower instead of attacking it. / After rolling the die when praying, you may use all, none, or some of your Followers to perform a ritual. Each Follower used in the ritual adds 1 to your score. / Whenever you encounter a Dragon, you may offer a sacrifice instead of attacking it. To do so, discard one of your Followers, Objects, or Spells and roll two dice to pray with the same results as at the Temple. If you are enslaved, you must miss your next turn instead. / You are not affected by Dragon Rage. |
| Minotaur | 牛头人 | `minotaur` | Crags（`o8`） | Evil | 4 | 2 | 5 | 2 | Whenever you are about to engage in battle during your turn, you may stampede and add the result of your movement die to your Strength until the end of the battle. / You may not use any Armour. |

起始法术：戏法师 1、龙之女祭司 2，其余 0。猎龙人 `items: ['p_axe']`。

## L.5 龙牌（168 张，三个牌堆）
遭遇编号规律同基础版：事件 1、力量龙 / 瓦斯拉克斯邪教徒 2、技巧龙 / 格里利普斯邪教徒 3、陌生人 4、物品 / 随从 5、地点 6。例外：**卡多鲁斯的三种邪教徒和 Eastern Dragon 是 1**（力量 = 技巧，按角色较弱的属性强制战斗方式，`either: true`）；**Dragonspine Pass、Sacrificial Stone 两个地点印 1**（[EN]、[PL] 一致）。
文字取自 [EN]；`*(reprint)*` 是与已收录扩展同名同效的重印牌（id 加 `_g`，中文名 / 文字取自原牌），Dragon Sleep / Deadly Rivals 的格里利普斯份也加 `_g`。

### L.5.1 瓦斯拉克斯 Varthrax（红）牌堆（56 张，47 种）
| Card | 中文名 | id | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|---|
| Dragon Sleep | 龙之沉睡 | `dragon_sleep` | Event |  |  | 1 | 1 | Place a sleep token on all Dragons in every Region that do not already have a sleep token, then discard this card. |
| Deadly Rivals | 死敌 | `deadly_rivals` | Event |  |  | 1 | 1 | Choose 2 Dragons from any Regions and discard them, along with this card. If there are less than 2 Dragons on the board, discard this card without any effect. |
| Reign of Fire | 烈焰统治 | `reign_of_fire` | Event |  |  | 1 | 1 | Clockwise starting with yourself, all characters take 1 dragon scale from a Draconic Lord of his choice and place it on his space following the normal rules, until all dragon scales on each Draconic Lord has been placed on the board, then discard this card. |
| Fire Storm | 火焰风暴 | `fire_storm` | Event |  |  | 1 | 1 | Discard all cards on every space in this Region, then discard this card. If Varthrax is the Dragon King, this Event affects every Region. |
| Castle Raid | 突袭城堡 | `castle_raid` | Event |  |  | 1 | 2 | Draw 4 cards from the Dragon King’s deck and place them faceup on the Castle (discard any Events without resolving their effects), then discard this card. |
| Exalted Dragon | 崇高之龙 | `exalted_dragon` | Enemy | Dragon | S 7 | 2 | 1 | Add 1 to the Dragon's attack score for each dragon scale on every Draconic Lord Card. If you kill the Dragon, you may claim 1 dragon scale from each Draconic Lord Card. It will remain here until it is killed. |
| Brimstone Wyvern | 硫磺飞龙 | `brimstone_wyvern` | Enemy | Dragon | S 5 | 2 | 1 | A Brimstone Wyvern’s sulphurous stench permeates the scorch-marked landscape. It will remain here until it is killed. |
| Red Dragon | 红龙 | `red_dragon` | Enemy | Dragon | S 9 | 2 | 2 | If you are defeated, you do not lose a life. Instead, you must place 1 of your Followers on this card. If you kill the Dragon, you may take any Followers on this card then discard the rest. The Followers do not count towards the number of cards on this space. It will remain here until it is killed. |
| Two-Headed Dragon | 双头龙 | `two_headed_dragon` | Enemy | Dragon | S 7 | 2 | 1 | The Dragon rolls 2 dice and adds them together to determine its attack roll. It will remain here until it is killed. |
| Dragon Matriarch | 龙母 | `dragon_matriarch` | Enemy | Dragon | S 7 | 2 | 1 | Add 1 to the Dragon’s attack score for all other faceup Dragons in every Region. It will remain here until it is killed. |
| Dragon Whelp | 龙崽 | `dragon_whelp` | Enemy | Dragon | S 3 | 2 | 2 | If you attack and do not kill the Whelp, move this card to another Dragon of your choice. If there are no other Dragons on the board, it will flee to the discard pile instead. |
| Swordscale Dragon | 剑鳞龙 | `swordscale_dragon` | Enemy | Dragon | S 7 | 2 | 1 | If you kill the Dragon, you may take a Sword from the Purchase deck. It will remain here until it is killed. |
| Ruby Dragon | 红玉龙 | `ruby_dragon` | Enemy | Dragon | S 7 | 2 | 1 | The Dragon cannot be evaded. It will remain here until it is killed. |
| Amphiptere *(reprint)* | 翼蛇 | `amphiptere_g` | Enemy | Dragon | S 4 | 2 | 1 | Before you engage the Amphiptere in battle, it makes a breath attack; if you have any Armour you lose 1 life. It will remain here until it is killed. |
| Black Dragon | 黑龙 | `black_dragon` | Enemy | Dragon | S 7 | 2 | 1 | You may not use any Armour during battle unless it is a Magic Object. It will remain here until it is killed. |
| Ivory Dragon | 象牙龙 | `ivory_dragon` | Enemy | Dragon | S 7 | 2 | 1 | You may not use any Weapon during battle unless it is a Magic Object. It will remain here until it is killed. |
| Volcanic Dragon | 火山龙 | `volcanic_dragon` | Enemy | Dragon | S 8 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Craft you must discard all other cards on this space. It will remain here until it is killed. |
| Dragon Toad | 龙蟾 | `dragon_toad` | Enemy | Dragon | S 1 | 2 | 1 | If your attack roll is lower than the Dragon’s attack roll, you are turned into a Toad for 3 turns after the battle is resolved. It will remain here until it is killed. |
| Wyvern *(reprint)* | 双足飞龙 | `wyvern_g` | Enemy | Dragon | S 5 | 2 | 1 | This foul creature has made its lair here. It will remain here until it is killed. |
| Inferno Dragon | 炼狱龙 | `inferno_dragon` | Enemy | Dragon | S 7 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; each character in this space must roll 1 die. If a character's result is equal to or higher than his Craft he must lose 1 life. It will remain here until it is killed. |
| Hydra Dragon | 九头蛇龙 | `hydra_dragon` | Enemy | Dragon | S 7 | 2 | 1 | If you defeat the Dragon, the attack counts as a stand-off unless your attack score wins by 3 or more points. It will remain here until it is killed. |
| Mountain Dragon *(reprint)* | 山岳巨龙 | `mountain_dragon_g` | Enemy | Dragon | S 8 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Craft you lose 1 life. It will remain here until it is killed. |
| Cloud Dragon *(reprint)* | 云龙 | `cloud_dragon_g` | Enemy | Dragon | S 8 | 2 | 1 | A monstrous Cloud Dragon is terrorising this area. It will remain here until it is killed. |
| Storm Dragon | 风暴龙 | `storm_dragon` | Enemy | Dragon | S 8 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; if you have any Weapon or Armour you lose 1 life. It will remain here until it is killed. |
| Fire Drake | 火焰幼龙 | `fire_drake` | Enemy | Dragon | S 6 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Craft you lose 1 life. It will remain here until it is killed. |
| Varthrax Zealot | 瓦斯拉克斯狂信徒 | `varthrax_zealot` | Enemy | Cultist | S 2 | 2 | 4 | If Varthrax is the Dragon King, add 3 to the Cultist’s attack roll. He will remain here until he is killed. |
| Varthrax Warrior | 瓦斯拉克斯战士 | `varthrax_warrior` | Enemy | Cultist | S 3 | 2 | 3 | If Varthrax is the Dragon King, add 3 to the Cultist’s attack roll. He will remain here until he is killed. |
| Varthrax Warlord | 瓦斯拉克斯军阀 | `varthrax_warlord` | Enemy | Cultist | S 4 | 2 | 2 | If Varthrax is the Dragon King, add 3 to the Cultist’s attack roll. He will remain here until he is killed. |
| Dream Singer | 梦歌者 | `dream_singer` | Stranger |  |  | 4 | 1 | Place a total of 4 sleep tokens here when revealed. Once per visit you may take 1 sleep token from the Dream Singer and place it on an Enemy in any Region. When all 4 have been taken, the Dream Singer departs to the discard pile. |
| Dragon Speaker | 龙语者 | `dragon_speaker` | Stranger |  |  | 4 | 1 | The Dragon Speaker will remain here for the rest of the game. Draw the top 5 cards from the Dragon King’s deck and place them back on top of the deck in any order you wish. |
| Martial Artist | 武术大师 | `martial_artist` | Stranger |  |  | 4 | 1 | The Martial Artist will remain here for the rest of the game. You may discard any number of your dragon scales. Gain 1 Strength or Craft for each dragon scale you discard. |
| Banner of Valour | 勇武战旗 | `banner_of_valour` | Magic Object |  |  | 5 | 1 | Each of your Followers adds 1 to your Strength during battle. Any Follower that fights in your place adds 3 to his Strength. You must ditch the Banner if you do not have any Followers. |
| Holy Lance *(reprint)* | 圣枪 | `holy_lance_g` | Magic Object | Weapon |  | 5 | 1 | No evil character may have the Holy Lance. Add 1 to your Strength during battle. Add 3 to your Strength during battle against Dragons. |
| Dragon Talon | 龙爪 | `dragon_talon` | Magic Object | Weapon |  | 5 | 1 | Each dragon scale that matches your opponent adds 2 to your attack score instead of 1 during battle and psychic combat. |
| Exorcist's Blade | 驱魔者之刃 | `exorcists_blade` | Magic Object | Weapon |  | 5 | 1 | You may use your Strength instead of your Craft during psychic combat. |
| Dragon Helm | 龙盔 | `dragon_helm` | Magic Object | Armour |  | 5 | 1 | Add 1 to your Strength during battle. You are not affected by a Dragon’s breath attack. |
| Dragon Bane | 屠龙刃 | `dragon_bane` | Magic Object | Weapon |  | 5 | 1 | Double your Strength value during battle against Dragons. If you are defeated by a Dragon, you must ditch the Dragon Bane. |
| Dragonscale Shirt | 龙鳞衫 | `dragonscale_shirt` | Magic Object | Armour |  | 5 | 1 | You are not affected by a Dragon’s breath attack. If you are defeated in battle or psychic combat, you may discard one of your dragon scales. If you choose to do so, the attack is considered a stand-off instead. |
| Battle Seeker | 求战者 | `battle_seeker` | Follower |  |  | 5 | 1 | If you move into a space that has one or more Enemies, you may end your move there, instead of moving the full distance as indicated by the die roll. |
| Dragon Stalkers | 猎龙追踪者 | `dragon_stalkers` | Follower |  |  | 5 | 1 | If you defeat a Dragon during your turn, you may take an extra turn. You may only do this once per round. |
| Wyrm Slayer | 屠龙勇士 | `wyrm_slayer` | Follower |  |  | 5 | 1 | Add 2 to your Strength during battle. While the Wyrm Slayer is your Follower, you cannot evade Dragons. |
| Firelands Envoy | 火焰之地使者 | `firelands_envoy` | Follower |  |  | 5 | 1 | Whenever you encounter a dragon scale, you may draw a Dragon Card from any deck instead of matching the dragon scale on your space. |
| Great Portal | 巨门 | `great_portal` | Place |  |  | 6 | 1 | The Portal will remain here for the rest of the game. Roll 1 die. You may add your Strength, Craft and 1 to the score for each dragon scale you have: 2-7) Lose 1 life and miss your next turn 8-14) Miss your next turn 15-21) Move to the Plain of Peril 22+) Move to the Crown of Command |
| Dragonspine Pass | 龙脊隘口 | `dragonspine_pass` | Place |  |  | 1 | 1 | Dragonspine Pass will remain here for the rest of the game. Roll 1 die. If the result is equal to or higher than the number of Dragons in this Region, you may teleport to any other space in this Region. If it is lower, you must move a Dragon of your choice in this Region to this space. |
| Dragon Hatchery | 龙巢 | `dragon_hatchery` | Place |  |  | 6 | 1 | The Hatchery will remain here for the rest of the game. Take the top 3 cards from the Dragon King's deck without looking at them or changing their order, and place them on top of the Adventure deck. If Varthrax is the Dragon King, take 6 cards from his deck instead of only 3 cards. |
| Temple of Varthrax | 瓦斯拉克斯神庙 | `temple_of_varthrax` | Place |  |  | 6 | 1 | The Temple will remain here for the rest of the game. The Dragon Cultists demand an offering; discard 1 of your Followers. If you have none, lose 1 life instead. |
| Varthrax War Council | 瓦斯拉克斯战争议会 | `varthrax_war_council` | Place |  |  | 6 | 1 | The War Council will remain here for the rest of the game. You may discard one of your Followers to claim one dragon scale from any Draconic Lord Card. If you do not discard a Follower, you must draw a dragon token instead. |

### L.5.2 卡多鲁斯 Cadorus（金）牌堆（56 张，46 种）
| Card | 中文名 | id | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|---|
| Dragon Rage | 龙怒 | `dragon_rage` | Event |  |  | 1 | 1 | You suffer the Dragon Rage of the Dragon King, then discard this card. If Cadorus is the Dragon King, all characters suffer his Dragon Rage. |
| Village Raid | 突袭村庄 | `village_raid` | Event |  |  | 1 | 2 | Draw 4 cards from the Dragon King’s deck and place them faceup on the Village (discard any Events without resolving their effects), then discard this card. |
| Fiery Onslaught | 烈焰猛攻 | `fiery_onslaught` | Event |  |  | 1 | 1 | Take the top 5 cards from the Dragon King’s deck without looking at them or changing their order, and place them on top of the Adventure deck, then discard this card. If Cadorus is the Dragon King, take 10 cards from his deck instead of only 5 cards. |
| Dragon Dawn | 群龙苏醒 | `dragon_dawn` | Event |  |  | 1 | 1 | Discard sleep tokens on all Dragons in every Region, then discard this card. |
| Surprise Attack | 突然袭击 | `surprise_attack` | Event |  |  | 1 | 1 | A Dragon grabs you and drops you to the ground! Roll 1 die and move that many spaces counter-clockwise, then lose 1 life. The Dragon then flies off to the discard pile. |
| Dragon's Lair | 龙穴 | `dragons_lair` | Enemy | Dragon | S 7 | 2 | 1 | If you kill the Dragon you may loot its lair: Draw the top 5 cards from the Cadorus deck and take 1 Object of your choice, then discard the remaining cards. It will remain here until it is killed. |
| Wyvern Fledgling | 雏飞龙 | `wyvern_fledgling` | Enemy | Dragon | S 3 | 2 | 2 | If you attack and do not kill the Fledgling, move this card to another Dragon of your choice. If there are no other Dragons on the board, it will flee to the discard pile instead. |
| Desert Drake | 沙漠幼龙 | `desert_drake` | Enemy | Dragon | S 6 | 2 | 1 | It will remain here until it is killed. If you are defeated, in addition to losing 1 life, the Dragon drops you in the Desert space of your choice. |
| Amber Dragon | 琥珀龙 | `amber_dragon` | Enemy | Dragon | S 7 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength you must miss your next turn. It will remain here until it is killed. |
| Eastern Dragon *(reprint)* | 东方龙 | `eastern_dragon_g` | Enemy | Dragon | S 6 / C 6 | 1 | 1 | If your Strength is lower than your Craft, you must fight in battle. Otherwise you must fight in psychic combat. If you are defeated, in addition to losing 1 life, you must ditch 1 Magic Object at random. It will remain here until it is killed. |
| Topaz Dragon | 黄玉龙 | `topaz_dragon` | Enemy | Dragon | C 7 | 3 | 1 | The Dragon cannot be evaded. It will remain here until it is killed. |
| Gold Dragon | 金龙 | `gold_dragon` | Enemy | Dragon | C 9 | 3 | 2 | If you are defeated, you do not lose a life. Instead, you must place all of your gold on this card. If you kill the Dragon, you may take any gold on this card then discard the rest. It will remain here until it is killed. |
| Copper Wyvern | 铜飞龙 | `copper_wyvern` | Enemy | Dragon | C 5 | 3 | 2 | A Copper Wyvern is attacking everything in this area. It will remain here until it is killed. |
| Bronze Dragon *(reprint)* | 青铜龙 | `bronze_dragon_g` | Enemy | Dragon | S 8 | 2 | 1 | A mighty Bronze Dragon has made its lair in this area. It will remain here until it is killed. |
| Covetous Dragon | 贪婪之龙 | `covetous_dragon` | Enemy | Dragon | C 7 | 3 | 1 | If you are defeated, you do not lose a life. Instead, you must place one of your Objects on this card. If you kill the Dragon, you may take any Objects on this card then discard the rest. The Objects do not count towards the number of cards on this space. It will remain here until it is killed. |
| Frost Drake | 霜龙 | `frost_drake_dragon` | Enemy | Dragon | S 6 | 2 | 1 | Before you engage the Dragon in battle, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength you must miss your next turn. It will remain here until it is killed. |
| Gilded Dragon | 镀金龙 | `gilded_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Craft you are automatically defeated. It will remain here until it is killed.（FAQ 勘误：原印 battle） |
| Ethereal Drake | 灵体幼龙 | `ethereal_drake` | Enemy | Dragon | C 6 | 3 | 1 | If you defeat the Dragon, roll 1 die. If you roll a 1 or 2, the attack counts as a stand-off. It will remain here until it is killed. |
| Ancient Dragon | 远古巨龙 | `ancient_dragon` | Enemy | Dragon | S 10 | 2 | 1 | If you are defeated, in addition to losing 1 life, you suffer the Dragon Rage of the Dragon King. It will remain here until it is killed. |
| Miser Dragon *(reprint)* | 守财龙 | `miser_dragon_g` | Enemy | Dragon | S 8 | 2 | 1 | If you kill the Dragon, roll 1 die and gain that much gold. It will remain here until it is killed. |
| Radiant Dragon | 光辉龙 | `radiant_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Craft, you must discard all of your fate. It will remain here until it is killed. |
| Cadorus Priestess | 卡多鲁斯女祭司 | `cadorus_priestess` | Enemy | Cultist | S 3 / C 3 | 1 | 3 | If your Strength is lower than your Craft, you must fight in battle. Otherwise you must fight in psychic combat. If Cadorus is the Dragon King, add 3 to the Cultist’s attack roll. She will remain here until she is killed. |
| Cadorus Archpriest | 卡多鲁斯大祭司 | `cadorus_archpriest` | Enemy | Cultist | S 4 / C 4 | 1 | 2 | If your Strength is lower than your Craft, you must fight in battle. Otherwise you must fight in psychic combat. If Cadorus is the Dragon King, add 3 to the Cultist’s attack roll. He will remain here until he is killed. |
| Cadorus Acolyte | 卡多鲁斯侍僧 | `cadorus_acolyte` | Enemy | Cultist | S 2 / C 2 | 1 | 4 | If your Strength is lower than your Craft, you must fight in battle. Otherwise you must fight in psychic combat. If Cadorus is the Dragon King, add 3 to the Cultist’s attack roll. She will remain here until she is killed. |
| Shrine Priest | 神龛祭司 | `shrine_priest` | Stranger |  |  | 4 | 1 | The Shrine Priest will remain here for the rest of the game. You must choose to either kill one of your Followers or lose a life. If you kill a Follower, you become evil. If you have a Follower and choose to lose a life instead, you become good. |
| Dragonwing Flyer | 龙翼飞行者 | `dragonwing_flyer` | Stranger |  |  | 4 | 1 | The Dragonwing Flyer will remain here for the rest of the game. On your next turn, instead of rolling the die for your move, you may teleport to any other space that has a dragon scale or faceup Dragon Card in any Region. |
| Dragonfire Warlock | 龙火术士 | `dragonfire_warlock` | Stranger |  |  | 4 | 1 | The first character to visit the Warlock and discard one of his dragon scales gains a Talisman. The Warlock departs to the discard pile once the Talisman has been collected. |
| Dragon Spirits | 龙魂 | `dragon_spirits` | Stranger |  |  | 4 | 1 | Once per visit, you may either take a dragon scale in this Region and place it on this card, or take a dragon scale on this card and place it on any space in this Region that does not already have a dragon scale. The Dragon Spirits fade to the discard pile if 4 dragon scales are placed on this card. |
| Faerie Dragon | 妖精龙 | `faerie_dragon` | Stranger |  |  | 4 | 1 | The Faerie Dragon will grant one of the following wishes of your choice, then vanish to the discard pile: Gain one Spell, gold, Strength, Craft, life, or fate; or teleport to any space in this Region. |
| Dragon Tears | 龙泪 | `dragon_tears` | Object |  |  | 5 | 1 | If you visit the Alchemist in the City, you may discard the Dragon Tears to gain 5 gold. |
| Dragon Eggs | 龙蛋 | `dragon_eggs` | Object |  |  | 5 | 1 | You may discard the Dragon Eggs at the Warlock's Cave to gain a Talisman. If you are defeated by a Dragon, you must ditch the Dragon Eggs. |
| Wyvern Staff | 飞龙法杖 | `wyvern_staff` | Magic Object |  |  | 5 | 1 | You may enslave 1 Dragon you encounter instead of attacking it in battle (place it on this card). You may discard the Staff and the enslaved Dragon to add its Strength to yours until the end of the turn. |
| Dragon Amulet | 龙纹护身符 | `dragon_amulet` | Magic Object |  |  | 5 | 1 | All of your dragon scales are considered to match your opponent during battle and psychic combat. |
| Golden Gauntlet | 黄金护手 | `golden_gauntlet` | Magic Object |  |  | 5 | 1 | Add 2 to your Strength. |
| Dragon Bracelet | 龙镯 | `dragon_bracelet` | Magic Object |  |  | 5 | 1 | As long as you have the Dragon Bracelet, you count as having a total of 7 Strength (even if your Strength is actually higher). You cannot count any bonuses to your Strength from other Objects, Followers, Spells, or special abilities. |
| Magic Tankard | 魔法酒杯 | `magic_tankard` | Magic Object |  |  | 5 | 1 | Whenever you visit the Tavern, you may heal up to your life value before you roll the die. You do not lose a life in the Desert. |
| Hand of Midas | 迈达斯之手 | `hand_of_midas` | Magic Object |  |  | 5 | 1 | The Hand of Midas can convert any number of Objects and Followers you have into gold. Discard the chosen Objects and Followers and gain 1 gold for each. You cannot reverse the procedure. |
| Crown of Domination | 支配王冠 | `crown_of_domination` | Magic Object |  |  | 5 | 1 | You may enslave 1 Dragon you encounter instead of attacking it in psychic combat (place it on this card). You may discard the Crown and the enslaved Dragon to add its Craft to yours until the end of the turn. |
| Hoard Thief | 宝藏窃贼 | `hoard_thief` | Follower |  |  | 5 | 1 | Whenever you encounter an Enemy you may gain 2 gold. You may only do this once per turn. |
| Treasure Hunter *(reprint)* | 寻宝人 | `treasure_hunter_g` | Follower |  |  | 5 | 1 | If you move into a space that has one or more Objects, you may end your move there, instead of moving the full distance as indicated by the die roll. The Treasure Hunter departs to the discard pile if you lose a battle or psychic combat. |
| Dragon Rider | 驭龙骑手 | `dragon_rider_follower` | Follower |  |  | 5 | 1 | Instead of rolling the die for your move, you may discard one of your dragon scales to teleport to any space in the same Region. |
| Luck Dragon | 幸运龙 | `luck_dragon` | Follower |  |  | 5 | 1 | At the start of your turn, you may replenish 1 fate. You may discard the Dragon at any time to replenish fate up to your fate value. |
| Dragon Roost | 龙栖地 | `dragon_roost` | Place |  |  | 6 | 1 | The Roost will remain here for the rest of the game. Draw 1 dragon token. If you draw a dragon scale, place it on any space in this Region that does not already have a dragon scale. Otherwise resolve the dragon token normally. |
| Cadorus Conclave | 卡多鲁斯秘会 | `cadorus_conclave` | Place |  |  | 6 | 1 | The Conclave will remain here for the rest of the game. You may discard one of your Objects to claim one dragon scale from any Draconic Lord Card. If you do not discard an Object, you must draw a dragon token instead. |
| Treasure Hoard | 宝藏堆 | `treasure_hoard` | Place |  |  | 6 | 1 | Place a total of 8 gold here when revealed. Once per visit, you may take 2 gold from the Hoard. When all 8 gold have been taken, the Treasure Hoard is exhausted to the discard pile. |
| Shrine of Cadorus | 卡多鲁斯神龛 | `shrine_of_cadorus` | Place |  |  | 6 | 1 | The Shrine will remain here for the rest of the game. The Dragon Cultists demand an offering; discard all of your gold. If you have none, lose 1 life instead. |

### L.5.3 格里利普斯 Grilipus（绿）牌堆（56 张，47 种）
| Card | 中文名 | id | Type | Sub | Stat | Enc | # | Text [EN] |
|---|---|---|---|---|---|---|---|---|
| Temple Raid | 突袭神殿 | `temple_raid` | Event |  |  | 1 | 2 | Draw 4 cards from the Dragon King’s deck and place them faceup on the Temple (discard any Events without resolving their effects), then discard this card. |
| Dragon Sleep *(reprint)* | 龙之沉睡 | `dragon_sleep_g` | Event |  |  | 1 | 1 | Place a sleep token on all Dragons in every Region that do not already have a sleep token, then discard this card. |
| Deadly Rivals *(reprint)* | 死敌 | `deadly_rivals_g` | Event |  |  | 1 | 1 | Choose 2 Dragons from any Regions and discard them, along with this card. If there are less than 2 Dragons on the board, discard this card without any effect. |
| Dragon Fury | 龙之狂暴 | `dragon_fury` | Event |  |  | 1 | 1 | For 2 rounds, characters draw 2 dragon tokens at the start of their turns instead of only 1 dragon token, then discard this card. |
| Dragon Decree | 龙之敕令 | `dragon_decree` | Event |  |  | 1 | 1 | Draw and place 1 card from the Dragon King's deck faceup on each space in this Region that has a dragon scale (discard any Events without resolving their effect), then discard this card. If Grilipus is the Dragon King, this Event affects every Region. |
| Green Dragon | 绿龙 | `green_dragon` | Enemy | Dragon | C 9 | 3 | 2 | If you are defeated, you do not lose a life. Instead, you must place all of your Spells on this card. If you kill the Dragon, you may take any Spells on this card, if your Craft allows, then discard the rest. The Spells do not count towards the number of cards on this space. It will remain here until it is killed. |
| Zombie Dragon *(reprint)* | 僵尸龙 | `zombie_dragon_g` | Enemy | Dragon | C 8 | 3 | 1 | A dreadful Zombie Dragon is terrorising this area. It will remain here until it is killed. |
| Shadow Dragon | 暗影龙 | `shadow_dragon` | Enemy | Dragon | C 8 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength, you must subtract the result from your attack score. It will remain here until it is killed. |
| Dracolich | 龙巫妖 | `dracolich` | Enemy | Dragon | C 10 | 3 | 1 | If you are defeated, in addition to losing 1 life, place 1 life counter on this card. If the Dracolich is defeated and has any life counters, it is not killed and it loses 1 life counter instead. It will remain here until it is killed. |
| Vampiric Dragon | 吸血龙 | `vampiric_dragon` | Enemy | Dragon | C 9 | 3 | 1 | If you are defeated, in addition to losing 1 life, the Dragon will kill 1 of your Followers at random. If you have none, you lose 1 additional life instead. It will remain here until it is killed. |
| Wyrmling | 小龙 | `wyrmling` | Enemy | Dragon | C 3 | 3 | 2 | If you attack and do not kill the Wyrmling, move this card to another Dragon of your choice. If there are no other Dragons on the board, it will flee to the discard pile instead. |
| Arboreal Dragon | 树龙 | `arboreal_dragon` | Enemy | Dragon | C 7 | 3 | 1 | If you kill the Dragon, you may gain your full complement of Spells, according to your current Craft. It will remain here until it is killed. |
| Mist Dragon | 雾龙 | `mist_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, roll 2 dice. You must use the lowest result for your attack roll and the Dragon uses the highest result for its attack roll. It will remain here until it is killed. |
| Vapour Dragon | 水汽龙 | `vapour_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength you must miss your next turn. It will remain here until it is killed. |
| Woodland Drake *(reprint)* | 林地幼龙 | `woodland_drake_g` | Enemy | Dragon | C 6 | 3 | 1 | If the Dragon is encountered in the Woods, add 3 to its attack roll. It will remain here until it is killed. |
| Emerald Dragon | 翡翠龙 | `emerald_dragon` | Enemy | Dragon | C 7 | 3 | 1 | The Dragon cannot be evaded. It will remain here until it is killed. |
| Spectral Dragon | 幽灵龙 | `spectral_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength, you must discard all of your Spells. It will remain here until it is killed. |
| Slumbering Dragon | 沉睡之龙 | `slumbering_dragon` | Enemy | Dragon | C 9 | 3 | 1 | Place a sleep token on the Dragon when revealed. It will remain here until it is killed. |
| Venomous Dragon | 毒龙 | `venomous_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength you lose 2 additional life if you are defeated. It will remain here until it is killed. |
| Nether Drake | 冥界幼龙 | `nether_drake` | Enemy | Dragon | C 6 | 3 | 1 | If you pay a fate to reroll your attack roll and you roll a lower result, you are killed. It will remain here until it is killed. |
| Amethyst Dragon | 紫晶龙 | `amethyst_dragon` | Enemy | Dragon | C 8 | 3 | 1 | A powerful Amethyst Dragon uses its vast arcane skill to dominate this region. It will remain here until it is killed. |
| Plague Dragon | 瘟疫龙 | `plague_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength you lose 1 Strength. It will remain here until it is killed. |
| Carrion Drake | 食腐幼龙 | `carrion_drake` | Enemy | Dragon | C 6 | 3 | 1 | If you are defeated, you do not lose a life. Instead, you must discard all of your trophies. It will remain here until it is killed. |
| Swamp Dragon | 沼泽龙 | `swamp_dragon` | Enemy | Dragon | C 7 | 3 | 1 | Before you engage the Dragon in psychic combat, it makes a breath attack; roll 1 die. If the result is equal to or higher than your Strength, you must move 1 space next turn instead of moving normally. It will remain here until it is killed. |
| Grilipus Druid | 格里利普斯德鲁伊 | `grilipus_druid` | Enemy | Cultist | C 3 | 3 | 3 | If Grilipus is the Dragon King, add 3 to the Cultist’s attack roll. He will remain here until he is killed. |
| Grilipus Druidess | 格里利普斯女德鲁伊 | `grilipus_druidess` | Enemy | Cultist | C 4 | 3 | 2 | If Grilipus is the Dragon King, add 3 to the Cultist’s attack roll. She will remain here until she is killed. |
| Grilipus Shaman | 格里利普斯萨满 | `grilipus_shaman` | Enemy | Cultist | C 2 | 3 | 4 | If Grilipus is the Dragon King, add 3 to the Cultist’s attack roll. He will remain here until he is killed. |
| Celestial Dragon | 天界龙 | `celestial_dragon` | Stranger |  |  | 4 | 1 | You may either heal up to your life value or replenish fate up to your fate value. The Dragon then flies off to the discard pile. |
| Sprite Dragon | 精怪龙 | `sprite_dragon` | Stranger |  |  | 4 | 1 | Draw 4 Spells and place them on this card faceup when revealed. Once per visit, you may take a Spell of your choice from this card, if your Craft allows. When all 4 Spells have been taken, the Dragon flies off to the discard pile. The Spells do not count towards the number of cards on this space. |
| Spell Caller | 唤法者 | `spell_caller` | Stranger |  |  | 4 | 1 | The Spell Caller will remain here for the rest of the game. You may take the top Spell from the discard pile, if your Craft allows. You cannot cast the Spell during the same round that you took it from the discard pile. |
| St. George | 圣乔治 | `st_george` | Stranger |  |  | 4 | 1 | You may move St. George to any space with a Dragon Card. You must then choose 1 Dragon Card on that space and discard it. |
| Dragonskull Wand | 龙颅魔杖 | `dragonskull_wand` | Magic Object |  |  | 5 | 1 | You may discard one of your dragon scales to gain your full complement of Spells, according to your current Craft. |
| Dragonfire Skull | 龙火颅骨 | `dragonfire_skull` | Magic Object |  |  | 5 | 1 | If you engage a character or creature in battle or psychic combat, you may discard the Skull after you make your attack roll to automatically win the battle or psychic combat regardless of your attack score. |
| Psionic Wand | 灵能魔杖 | `psionic_wand` | Magic Object | Weapon |  | 5 | 1 | You may use your Craft instead of your Strength during battle. |
| Dragon Charm | 龙形挂饰 | `dragon_charm` | Magic Object |  |  | 5 | 1 | When you have just completed your move, you may move one dragon scale in the same Region to your space. You may only do this once per round. You may discard one of your dragon scales to evade any Dragons until the end of the turn. |
| Wand of Terror | 恐惧魔杖 | `wand_of_terror` | Magic Object |  |  | 5 | 1 | You may use the Wand when you are about to engage an Enemy in battle or psychic combat. Roll 2 dice. If the score is equal to or higher than the Enemy's Strength or Craft, move the Enemy to any other space in this Region. If it is lower, resolve the attack normally. |
| Dragon Lore | 龙之学识 | `dragon_lore` | Magic Object |  |  | 5 | 1 | Whenever you draw Dragon Cards, you may discard one card of your choice that you do not wish to encounter and draw one more card from the same deck to replace it, which you must encounter. If you are defeated by a Cultist, you must ditch the Dragon Lore. |
| Woodland Elf | 林地精灵 | `woodland_elf` | Follower |  |  | 5 | 1 | Instead of rolling the die for your move, you may teleport to the Woods in any Region. |
| Verdant Witch | 翠绿女巫 | `verdant_witch` | Follower |  |  | 5 | 1 | Whenever you draw Spells, you may draw one more card than required. You must then discard one Spell that you do not wish to keep. |
| Dragonet | 龙仔 | `dragonet` | Follower |  |  | 5 | 1 | Add your Craft value to your Strength during battle with Dragons. |
| Mystic Dragon | 秘法龙 | `mystic_dragon` | Follower |  |  | 5 | 1 | At the start of your turn, you may gain 1 Spell, if your Craft allows. |
| Grilipus Coven | 格里利普斯女巫集会 | `grilipus_coven` | Place |  |  | 6 | 1 | The Coven will remain here for the rest of the game. You may discard one of your Spells to claim one dragon scale from any Draconic Lord Card. If you do not discard a Spell, you must draw a dragon token instead. |
| Dragonspire | 龙之尖塔 | `dragonspire` | Place |  |  | 6 | 1 | The Dragonspire will remain here for the rest of the game. Roll 1 die. You may add 1 to the score for each dragon scale in this Region and for each dragon scale you have: 2-7) Suffer the Dragon Rage of the Dragon King 8-14) Draw 1 dragon token 15-21) Move to the Plain of Peril 22+) Move to the Crown of Command |
| Tranquil Glade *(reprint)* | 宁静空地 | `tranquil_glade_g` | Place |  |  | 6 | 1 | The Glade will remain here for the rest of the game. You may miss your next turn to heal life up to your life value. |
| Verdant Altar | 翠绿祭坛 | `verdant_altar` | Place |  |  | 6 | 1 | The Altar will remain here for the rest of the game. Roll 2 dice and pray here with the same results as at the Temple. If you are enslaved, you must miss your next turn instead. If Grilipus is the Dragon King, you may add up to 3 to the score. |
| Cave of Bones | 白骨洞穴 | `cave_of_bones` | Place |  |  | 6 | 1 | The Cave will remain here for the rest of the game. Draw 1 dragon token. If you draw a dragon scale that matches the Dragon King, you may immediately claim it. Otherwise resolve the dragon token normally. |
| Sacrificial Stone | 献祭石 | `sacrificial_stone` | Place |  |  | 1 | 1 | The Stone will remain here for the rest of the game. Draw 1 card from the from the Adventure deck and place it on this space. If you draw a Dragon, you are killed. Otherwise encounter the card normally. |

## L.6 替代结局（3）
| Ending | 中文名 | id | Variant | Text [EN] |
|---|---|---|---|---|
| Dragon King | 龙王 | `end_dragon_king` | Standard（两种变体都可用） | Strength 12, Craft 12, Life 5. A character on the Crown of Command must roll one die for the Dragon King during each of his turns: 1-2) Discard a Talisman. If you do not have a Talisman to discard, you are killed instead. 3-4) Clockwise starting with yourself, all characters must attack the Dragon King using Strength or Craft. Each time the Dragon King is defeated, remove one of his lives. 5-6) Attack the Dragon King using Strength or Craft. Each time you defeat the Dragon King, remove one of his lives and immediately attack him again. If you have a stand-off or are defeated, your turn ends. / If a character removes the Dragon King's last life, he wins the game! / Characters on the Crown of Command cannot encounter each other; they must roll one die for the Dragon King instead. / If there are no characters on the Crown of Command, the Dragon King heals all his lives. |
| Domain of Dragons | 群龙领域 | `end_domain_of_dragons` | Revealed | At the start of the game, draw one Draconic Lord Card at random and place it faceup on the Crown of Command; this is the Dragon King for the game. / Whenever a character draws an Enemy with Strength, immediately take the top card from the Varthrax deck and place it on top of the Adventure deck of the character's Region. / Whenever a character draws an Object, … Cadorus deck … / Whenever a character draws an Enemy with Craft, … Grilipus deck … / Whenever a character kills an Enemy from a Dragon Card, he may claim a matching dragon scale from the pool of dragon tokens. / Whenever a character is instructed to draw a dragon token, he suffers the Dragon Rage of the Dragon King instead. / A character on the Crown of Command must confront the Dragon King. If a character removes the Dragon King's last life, he wins the game! |
| Dragon Slayers | 屠龙者 | `end_dragon_slayers` | Revealed | At the start of the game, place the Draconic Lords Cards faceup next to the board. Instead of placing life counters on the Draconic Lords, place five dragon scales on each card. / During each of his turns, a character on the Crown of Command must choose a Draconic Lord to attack using Strength or Craft. Each time he defeats a Draconic Lord he must take one dragon scale from the Draconic Lord's card, place it in his play area, and then either attack a Draconic Lord or move to the Portal of Power. If the character is defeated, in addition to losing a life, his turn ends and he must suffer the Dragon Rage effect. **[PL only] In case of a stand-off, his turn ends.** / When all five dragon scales have been taken from a Draconic Lord, his card is removed from the game. When all Draconic Lords have been removed from the game, the character with the most dragon scales in his play area wins the game! If two or more characters tie for the most dragon scales, they share the win. / Draconic Lords do not heal even if there are no characters on the Crown of Command. |

`DRAGON_REVEALED_ONLY = ['end_domain_of_dragons', 'end_dragon_slayers']`、`DRAGON_HIDDEN_ONLY = []`（[EN] Variant 栏；[PL] 同：Jawne / Standardowe Zakończenie）。`DRAGON_ENDING_USES` 记各结局要用的组件（龙主卡 / 龙牌堆 / 龙鳞池）；`DRAGON_KING_ENDING_STATS = { str: 12, craft: 12, lives: 5 }`（数据不把属性写进 CardDef，免得被当成敌人）。

## L.7 覆盖板 A：龙之国度（Dragon Realm）[EN][PL][IMG]
布局与主版图内域相同（[RB]：“similar layout to the Inner Region”）。[IMG] 宣传图上的环形顺序：危难平原 → 龙石矿坑 → 吸血龙 → 龙巢 → 烈焰谷 → 九头蛇龙 → 贪婪之龙 → 龙骨地穴 → 危难平原，中央谕令王冠——与主版图内域逐格同位，所以 `DRAGON_REALM_SPACES` 直接用主版图 id（坐标也照抄），`DRAGON_REALM_PATHS` = `INNER_PATHS`。
| id | 对应主版图格 | Space | 中文名 | kind | Text [EN] |
|---|---|---|---|---|---|
| `i0` | Plain of Peril | Plain of Peril | 危难平原 | `plain_of_peril`（同主版图） | "Stop Here" Move only one space per turn. |
| `i1` | Mines | Dragonstone Mines | 龙石矿坑 | `dr_mines` | Roll 3 dice and add 1 to the score for each dragon scale on every Draconic Lord Card. Then subtract your **Strength** from the total and move directly to: 0) Dragonstone Mines 1) Plain of Peril 2-3) Portal of Power 4-5) Temple 6+) Chapel |
| `i2` | Vampire's Tower | Vampiric Dragon | 吸血龙 | `dr_vampire` | Roll 1 die and add 1 to the score for each dragon scale on every Draconic Lord Card to determine how many lives the Dragon takes. You may kill any number of Followers to avoid this loss of life. Each Follower you kill prevents the loss of 1 life. 1-2) Lose 1 life 3-4) Lose 2 lives 5-6) Lose 3 lives 7-8) Lose 4 lives 9-10) Lose 5 lives 11+) Lose 6 lives |
| `i3` | Pits | Dragon Hatchery | 龙巢 | `dr_hatchery` | Roll 1 die and fight that many Hatchlings each one-by-one until either you are defeated or you defeat all of the Hatchlings. Each Hatchling has a Craft of 4 and adds 1 to its attack score for each dragon scale on every Draconic Lord Card. You cannot move on until all Hatchlings are defeated. |
| `i4` | Valley of Fire | Valley of Fire | 烈焰谷 | `valley_of_fire`（同主版图） | "You Must Have a Talisman to Enter" You can only enter if you have a Talisman. If you do not have one, you must turn back. The Crown of Command can only be reached from this space. |
| `i5` | Werewolf Den | Hydra Dragon | 九头蛇龙 | `dr_hydra` | Roll 2 dice for yourself and add 1 to the score for each dragon scale on every Draconic Lord Card to determine the Dragon's Strength, then fight it. If you are defeated, lose 1 life and fight the same Dragon again on your next turn. You cannot move on until you have defeated the Dragon. |
| `i6` | Death | Covetous Dragon | 贪婪之龙 | `dr_covetous` | Roll 2 dice for yourself and 2 dice for the Dragon. If your score is equal to or lower, discard 1 gold and roll again for yourself and the Dragon next turn. If you do not have any gold, lose 1 life instead.（FAQ 1.1 勘误） If your score is higher, you may move on your next turn. |
| `i7` | Crypt | Dragonbone Crypt | 龙骨地穴 | `dr_crypt` | Roll 3 dice and add 1 to the score for each dragon scale on every Draconic Lord Card. Then subtract your **Craft** from the total and move directly to: 0) Dragonbone Crypt 1) Plain of Peril 2-3) Portal of Power 4-5) Cursed Glade 6+) Graveyard |
| `crown` | Crown of Command | Crown of Command | 谕令王冠 | `dr_crown` | "Confront the Dragon King!" |

注意：龙石矿坑减**力量**、龙骨地穴减**技巧**，与主版图（矿坑减技巧、地穴减力量）相反，目的地也不同（神殿 / 礼拜堂、诅咒林地 / 墓地）。`DRAGON_REALM_ALIAS = { dr_mines: 'mines', dr_crypt: 'crypt' }`（引用矿坑 / 地穴的效果也适用）；`DRAGON_REALM_SCALING` 列出按龙鳞总数加成的 5 格；`DRAGON_HATCHLING_CRAFT = 4`。

## L.8 覆盖板 B：龙之塔（Dragon Tower）[EN][PL][IMG]
单一螺旋路径：危难平原 → 14 格台阶 → 谕令王冠（`DRAGON_TOWER_SPACES`，id `dt0`–`dt14` + `crown`）。抽牌数和“阶梯”取自 [PL] 的 Równiny Grozy (Smocza Wieża) 与 Schody1–14 页；[IMG] 上可辨认的 “Draw 3 Cards / Draw 2 Cards / Draw 1 Card / Draw 2 Cards” 与之一致。
| id | Space | 抽牌 | 阶梯 | Text |
|---|---|---|---|---|
| `dt0` | Plain of Peril（危难平原） | 1 | | [EN] "Draw 1 Card" Move one space per turn plus an additional space for each Enemy you kill. |
| `dt1` | 阶梯 | 2 | ✓ | Draw 2 cards. If you are defeated, move back 1 space.（[PL] Wylosuj 2 karty / Jeśli zostaniesz pokonany, cofnij się o 1 obszar.） |
| `dt2` | 塔层 | 1 | | Draw 1 card. |
| `dt3` | 阶梯 | 2 | ✓ | 同 dt1 |
| `dt4` | 塔层 | 1 | | Draw 1 card. |
| `dt5` | 阶梯 | 2 | ✓ | 同 dt1 |
| `dt6` | 塔层 | 3 | | Draw 3 cards. |
| `dt7` | 阶梯 | 2 | ✓ | 同 dt1 |
| `dt8` | 塔层 | 3 | | Draw 3 cards. |
| `dt9` | 阶梯 | 2 | ✓ | 同 dt1 |
| `dt10` | 塔层 | 3 | | Draw 3 cards. |
| `dt11` | 阶梯 | 4 | ✓ | Draw 4 cards. If you are defeated, move back 1 space. |
| `dt12` | 塔层 | 3 | | Draw 3 cards. |
| `dt13` | 阶梯 | 4 | ✓ | 同 dt11 |
| `dt14` | 塔层 | 3 | | Draw 3 cards.（[DE]：进入谕令王冠需持有护符，见 L.9） |
| `crown` | Crown of Command（谕令王冠） | — | | "Confront the Dragon King!" |

## L.9 ⚠ 不确定点
1. **龙之塔格子**：只有 [PL] 逐格列出（页名 Schody1–14 没有说明是否就是版图顺序，按编号排）；[EN] 只有危难平原和谕令王冠两页。英文版图上台阶格只印 “Draw N Card(s)” 和一行说明，没有格名，数据里的“阶梯 / 塔层”（en `Stairway` / `Landing`）是为 UI 起的名字。阶梯格的英文原文未见，按 [RB]（“defeated on a stairway … move one space back towards the Portal of Power as indicated on the space’s instructions”）和 [PL] 翻译。
2. **龙之塔进王冠是否需要护符**：[DE] 手册写“谕令王冠只能从烈焰谷或龙之塔最后一个抽 3 张的格进入，且需持有护符”；[RB] 和 [PL] 格子文字都没有提护符，FFG 设计师访谈也只说“fight their way forward”。数据不加护符要求（`DRAGON_TOWER_SPACES` 文字照 [PL]），引擎可作为数字版选项。
3. **龙之国度的箭头**：[RB] 说“沿格子上的箭头前进 1 格”，但宣传图分辨率不够看清箭头方向；按主版图内域（危难平原两条路都通向烈焰谷）处理（`DRAGON_REALM_PATHS = INNER_PATHS`）。
4. **龙之国度格子位置**：按 [IMG] 宣传图（斜放、低分辨率）读出环形顺序，与主版图内域逐格对应；若实物左右镜像，只影响两条路线的标签，不影响规则。
5. **Dragon Hatchery 格**：“fight … Hatchlings … Craft of 4” 没写是战斗还是灵能战斗；按技巧值推断为灵能战斗（数据文字写“交战”）。
6. **Dragon Slayers**：“平局则回合结束”只见于 [PL]，数据收录；落败遭受的“龙怒效果”按被攻击龙主的龙怒。
7. **Covetous Dragon 格**：数据含 FAQ 1.1 勘误（没有金币时失去 1 条生命）。**Gilded Dragon**：数据按 FAQ 勘误为“灵能战斗之前”喷吐。
8. **Miser Dragon**：龙牌版文字没有收割者 / 地下城版的引言，效果相同；按重印处理（`miser_dragon_g`），文字按龙牌版翻译。
9. **Frost Drake**：龙牌版（S6、喷吐使人失去下一回合）与冰霜之地 / 高地版（S7、无喷吐）同名不同效，id `frost_drake_dragon`，中文名都叫“霜龙”。
10. **Dragon Rider**：随从牌与角色同名（[PL] 也同名 Smocza amazonka），随从中文名改为“驭龙骑手”、id `dragon_rider_follower`，角色“驭龙者” `dragon_rider`。
11. **Venomous Dragon**：“you lose 2 additional life if you are defeated”——喷吐判定在战斗前，额外失命只在随后落败时发生（[PL] 同）。
12. **Sacrificial Stone / Dragonspine Pass 遭遇编号 1**：地点通常是 6，但 [EN]、[PL] 都写 1，照录。
13. **两个牌堆共有的牌**（Dragon Sleep、Deadly Rivals）：[EN] 页写 “2 copies” 并列两位龙主，按 [PL] 清单拆成两个牌堆各 1 张。
14. **中文名**：Draconic Lord = 龙主，Dragon King = 龙王，dragon scale = 龙鳞，dragon token = 龙标记，Dragon Strike / Rage / Slumber = 龙袭 / 龙怒 / 龙眠，Sleep token = 沉睡标记，breath attack = 喷吐（沿用高地 Amphiptere 的译法），Cultist = 邪教徒，Drake = 幼龙（沿用林地 Woodland Drake），Wyvern = 飞龙，Dragon Realm = 龙之国度，Dragon Tower = 龙之塔，Dragonstone Mines = 龙石矿坑，Dragonbone Crypt = 龙骨地穴。

## L.10 实现要点（需要引擎改动）
- **数据接入**：`src/data/index.ts` 加 `DRAGON_CARDS` / `DRAGON_CHARACTERS` 和 PACKS 条目；`types.ts` 已加 DeckId `'varthrax' | 'cadorus' | 'grilipus' | 'draconic'`（龙主卡不洗、不抽）。**`kindOf()` 要把 `_g` 加进重印后缀**（`amphiptere_g` → `amphiptere`、`dragon_sleep_g` → `dragon_sleep` 等 14 张）。启用龙扩展时三个龙牌堆独立洗混、各有弃牌堆；龙牌敌人被击败时可作战利品，其他龙牌弃到各自弃牌堆。
- **状态**：`state.dragon = { king: LordId; lordScales: Record<LordId, number>; lordLives: Record<LordId, number>; pool: Token[]; removed: Token[]; spaceScales: Record<spaceId, LordId>; sleep: Set<cardInstId>; overlay: 'realm' | 'tower' | null }`；玩家 `scales: Record<LordId, number>`（死亡后由新角色继承）。
- **回合开始抽龙标记**（`DRAGON_TOKENS`、`DRAGON_TOKEN_TEXT`）：龙袭链式加抽；龙眠放沉睡标记（龙优先，其次任意敌人）；龙鳞上龙主卡，满 `SCALES_TO_CROWN` 加冕：王冠标记移动（有人在王冠上则不移动）、抽者所在格放 1 枚（已有则逆时针下一个空格，全满则弃并受龙怒；在内域则全弃）。龙之狂暴（Dragon Fury）：2 轮内每人抽 2 个。失去回合的那一轮不抽。
- **遭遇龙鳞**：移动结束时多一个选项（与龙王匹配时强制）；抽对应龙牌堆 1 张 → 按编号结算格上所有牌、无视格子文字。哨兵 / 威能之门的单向封锁。火焰之地使者可改从任意龙牌堆抽；龙之学识可换牌。杀死龙牌敌人可收取本格龙鳞。
- **战斗**：匹配龙鳞 +1 / 张（多敌时逐敌累加；龙爪 +2；龙纹护身符使全部龙鳞视为匹配）；沉睡 −3（最低 1，回合结束回池）；喷吐（`DRAGON_BREATH` 16 种）在战斗前结算，龙盔 / 龙鳞衫 / 火焰巫师免疫，回避则跳过；邪教徒在对应龙主是龙王时 +3（`DRAGON_CULTIST_LORD`）；龙王强化牌 `DRAGON_KING_BOOST`。龙主 / 内域生物不算“龙”。
- **龙怒**：按龙王 `rageDiscards` 弃牌，否则失 1 命；可弃匹配龙鳞取消；龙之女祭司免疫。
- **特殊敌人**：Red / Gold / Green / Covetous Dragon 把随从 / 金币 / 法术 / 物品放在牌上（不计格上牌数，击杀可取回）；Dracolich 生命标记；Wyrmling / Whelp / Fledgling 没被杀死就移到另一条龙（没有则弃）；Hydra Dragon 领先 3 才算胜；Ethereal Drake 1–2 改平局；Two-Headed 掷 2 骰；Mist Dragon 双骰取低 / 取高；Nether Drake 命运重掷更低即死；Exalted / Matriarch 按龙鳞 / 龙数加攻；Black / Ivory Dragon 禁用非魔法盔甲 / 武器；Ruby / Topaz / Emerald 不能回避；Carrion Drake 落败弃光战利品；Desert Drake 落败丢到沙漠；Ancient Dragon 落败另受龙怒；Dragon Toad 变蟾蜍；Swordscale / Dragon's Lair / Exalted 击杀奖励；Slumbering Dragon 揭示时沉睡。
- **物品 / 随从**：Wyvern Staff / Crown of Domination 奴役龙（放牌上，之后弃掉加其力量 / 技巧）；Dragon Bracelet 力量固定 7；Hand of Midas；Dragon Bane（对龙力量翻倍）、Dragonet（对龙加技巧）；Banner of Valour；Exorcist's Blade / Psionic Wand 换属性；Dragonfire Skull 自动获胜；Wand of Terror 移走敌人；Dragon Charm 拉龙鳞 / 弃龙鳞回避龙；Dragonskull Wand 弃龙鳞补满法术；Dragonscale Shirt 弃龙鳞改平局；Dragon Eggs / Dragon Tears 兑换；Magic Tankard；Battle Seeker / Treasure Hunter 中途停下；Dragon Stalkers 额外回合；Wyrm Slayer 不能回避龙；Dragon Rider（随从）弃龙鳞传送；Woodland Elf 传送树林；Verdant Witch 多抽法术；Luck Dragon / Mystic Dragon 回合开始。
- **陌生人 / 地点 / 事件**：Dream Singer（4 沉睡标记）、Sprite Dragon（4 法术）、Treasure Hoard（8 金币）见 `DRAGON_ON_REVEAL`；Dragon Spirits（龙鳞存取，满 4 离去）；Dragonwing Flyer、Faerie Dragon、St. George、Dragon Speaker、Martial Artist、Spell Caller、Shrine Priest、Dragonfire Warlock；三座“议会”（弃随从 / 物品 / 法术换龙鳞，否则抽龙标记）；两座神庙 / 神龛（索要随从 / 全部金币）；Great Portal / Dragonspire 掷骰表（可直达危难平原 / 谕令王冠）；Dragonspine Pass；Dragon Roost / Cave of Bones 抽龙标记；Dragon Hatchery / Fiery Onslaught 把龙牌塞进冒险牌堆顶；Sacrificial Stone；Verdant Altar；Tranquil Glade。事件：三种 Raid（龙王牌堆 4 张放到城堡 / 村庄 / 神殿，事件弃掉）、Dragon Decree、Fire Storm、Reign of Fire、Deadly Rivals、Dragon Sleep / Dragon Dawn、Dragon Rage、Surprise Attack（逆时针移动 1d6 格后失 1 命）。
- **覆盖板**：龙之国度把 `SPACE['i0'..'i7','crown']` 换成 `DRAGON_REALM_SPACES`（同 id），按 kind 实现新格（龙鳞总数 = 三张龙主卡上龙鳞之和）；龙之塔需要独立的路径与“回合开始抽牌、结算后按击杀数前进、阶梯落败后退、回合结束清空”的流程。两种覆盖板都把谕令王冠换成“与龙王对决”（`DRAGON_KING_RULES`），有人对决后死亡即出局。
- **角色**：猎龙人（移动到最近的龙、致命一击双骰）；火焰巫师（回合开始得法术、炎爆、免疫喷吐）；驭龙者（对龙 +3、俘获龙当随从：移动骰 +0–3、双骰取高）；戏法师（始终至少 1 法术、把同区域冒险牌挪到本格）；龙之女祭司（收邪教徒为随从、随从加祈祷点数、对龙献祭、免疫龙怒）；牛头人（冲撞：移动骰点数加力量、不能用盔甲）。

# Part M — The Cataclysm（大灾变，2016，大盒，整块替换主版图）

> 调研日期：2026-12-01。实现文件：`src/data/cataclysm.ts`（pack `'cataclysm'`）、`test/cataclysm.test.ts`。只做了数据层；`src/data/index.ts`、引擎、客户端都尚未接入。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | 官方 R4 规则书 The Cataclysm（1j1ju.com PDF，8 页，文本提取） | 组件表、新版图规则（居民、遗物、内域改动）、地形牌、替代结局、饰品、护符牌堆；卡图给出约 30 张牌的官方英文（Hidden Power、Lost Knowledge、Ancient Vault、Salvage、Healer's Kit、三种护符、Market Day 等） |
| [EN] | talismanwiki.com（Wayback 存档）63 页 + 类目页 `Adventure Card (Cataclysm Expansion)`（41 页） | 约 55 张牌的英文文字；**冒险牌 / 遗物牌的划分** |
| [PL] | wiki.magiaimiecz.eu（Galakta 官方波兰语译本《Kataklizm》）182 页 | **唯一完整的来源**：全部卡牌、全部 49 格版图文字、张数、遭遇编号；类目 “Talia Pozostałości”（遗物牌堆 23 种）、“Karty Talizmanów”（护符 6）、“Talia Ekwipunku (Kataklizm)”（购买 12 种）、居民特质（Rodzaj obszaru） |
| [RU] | Talisman Digital Edition 俄语 wiki 44 页 | 交叉核对；类目 “Карта Пережитка / Карта Талисмана”；Haversack、Healer's Kit 页上有官方英文 |
| [IMG] | BGG 照片 pic2977701（版图，倒着拍）+ `board_layout_from_photo.txt` | 版图格子顺序、四角、哨兵桥位置 |

**张数核对**：[RB] 组件表 = [PL] 类目逐张加总——冒险 47、遗物 25、居民 40、法术 10、购买 24、护符 6、术士任务 6、地形 10、替代结局 4、角色 5（人偶 5）、大灾变版图 1 块。
- 冒险牌 41 种 / 47 张：事件 11（8 种）、敌人 17（14 种）、陌生人 5、物品 2、随从 6、地点 6。多张：Chance Meeting、Dead Magic、Scavenging、Ashfield Looters、Blightwood Slaver、Rusthill Marauders 各 2。
- 遗物牌 23 种 / 25 张：事件 3、敌人 4、物品 9（Salvage 3）、魔法物品 4、地点 5。
- 冒险 / 遗物的划分：[EN] 冒险牌类目 41 页（含多张正好 47）与 [PL] 遗物类目 23 页（+ Salvage 3 张 = 25）互补、无重叠，合计正好是 [PL] 全部 72 张非居民冒险类牌。
- 护符牌堆 6 张 = [PL]/[RU] 的护符类目：Talisman of Power / Wisdom / Protection / Censure、Spellbound Talisman、**False Talisman**；**Ageless Talisman 是遗物牌**（不是护符牌堆）。
- 购买牌 12 种 × 2：Greatsword、Bow、Spiked Shield、Map、Shovel、Whetstone、Personal Journal、Healer's Kit、Haversack、Psychic Crystal、Crystal Sceptre、Scroll。[RU] 写 Scroll 1 张、Spiked Shield “2（5 в …）”是笔误；按 12 × 2 = 24。
- **[EN]/[PL] 张数会重复计算**其他扩展的同名牌（Giant Fly、Scavenging Beasts 3 = 先驱者 2 + 大灾变 1、Rune Gate 12、Psychic Crystal 6 等），数据只记大灾变的张数。

## M.1 组件 [RB]
1 块大灾变主版图（替换基础版图）；47 张冒险牌；25 张遗物牌（Remnant）；40 张居民牌（Denizen）；10 张法术；24 张购买牌；6 张护符牌；6 张术士任务牌；10 张地形牌；4 张替代结局；5 张角色卡和人偶。卡牌带大灾变图标。

## M.2 规则要点 [RB]
- **开局**（追加到基础开局）：1）用大灾变版图替换基础版图；2）洗遗物牌堆，每个遗物符号面朝下放 1 张（废墟 2 张），**其余遗物牌放回盒中**；3）洗居民牌堆放在版图旁；4）6 张护符牌洗成面朝下的护符牌堆；5）术士任务洗成牌堆；6）把“永恒王冠”放在谕令王冠上（也可以改为随机抽 1 张其他替代结局）。
- **居民（Denizen）**：版图上的城市、酒馆、村庄、墓地、礼拜堂、城堡格（`CATACLYSM_DENIZEN_SPACES`）和地形牌“定居点”指示“抽居民”：抽 1 张居民加到格子上，再拜访格子上的 1 名居民。
  - 拜访 = 结算卡面文字；没有特殊说明的编号列表掷 1 颗骰。无法结算也算拜访过（例：没钱没伤时拜访医生什么也不发生）。
  - 拜访后，居民**特质与所在格子名字相符**则留下，否则弃掉；“任意（Any）”永不弃掉；没有特质的总是弃掉（`CATACLYSM_DENIZEN_TRAITS`、`CATACLYSM_TRAIT_SPACE`）。
  - 居民不是冒险牌，不计入格上牌数；只有格子或卡牌指示时才能拜访。
  - 卡牌 / 规则让你“拜访某格的某人”（如 Hag 让你拜访村庄的神秘人）时，可以改为拜访同名的居民，不管它在哪一格。
  - 卡牌让你“按某格（城市、酒馆、礼拜堂……）的结果掷 1 颗骰”时，改为选择并拜访该格上的 1 名居民；该格没有居民则无事发生（例：Carnival 的酒馆表）。
  - 地形牌放到有居民的格子 → 该格居民全部弃掉；有居民的格子上的地形牌被移除 → 该格居民也全部弃掉。
- **遗物（Remnant）**：面朝下的遗物不是冒险牌、不计入格上牌数。角色停在有面朝下遗物的格子时，**在决定遭遇格子还是遭遇角色之前**先把它翻开；翻开后视为冒险牌。弃掉时进冒险弃牌堆，冒险弃牌堆洗回时一起洗进冒险牌堆；游戏结束后放回遗物牌堆。
- **牌的去留**（大灾变冒险牌不印默认去留）：事件结算后弃掉；敌人留到被击败；陌生人遭遇后留下（除非另有说明）；物品 / 随从留到被拿走；地点遭遇后留下（除非另有说明）。
- **内域改动**（规则书第 6 页；其余内域移动 / 遭遇规则照旧）：
  - 危难平原：必须停下；回合中若此格有其他角色，不能遭遇此格，必须在战斗中攻击其中一人，胜者必须拿 1 条生命作为奖励。
  - 巫妖（原死神）：掷 1 颗骰失去等量生命，每弃 1 名随从少失 1 条。
  - 冰霜尖塔（原吸血鬼之塔）：掷 1 颗骰，失去等量生命，或留在此格下一回合再遭遇。
  - 变异者巢穴（原狼人巢穴）：每次遭遇掷 3 颗骰决定变异者力量，击败前不能前进。
  - 深坑：雪兽力量 = 战斗者的力量（含全部加成），击败前不能前进。
  - 谕令王冠：默认胜利条件见“永恒王冠”结局卡。
- **地形牌**（与火焰之地 / 先驱者同规则，大灾变规则书重复了一遍）：覆盖格子名字和文字；提到被覆盖的格子的效果作废（例：威能之门上有修道院时，地穴掷出 3 的“移到威能之门”无效）；只有明确移除地形的效果才能移除；不能放内域、城市的 Jail / Town Square；缺货时挪版图上同种的一张；放在已有地形的格子时旧地形回堆；放新角色时无视地形。哨兵格有地形 → 外域到中域自由通过；威能之门有地形 → 中域到内域自由通过（不用撬锁 / 破门，有未完成术士任务也不会被术士拦下）。扩展版图的连接格有地形照常进出；放在扩展版图最后一格（如地牢宝藏室）时进入必须停下并遭遇地形。
- **替代结局**：明置 / 暗置变体与其他扩展的结局混用；王冠上的角色必须遭遇结局卡；内域生物与结局卡不受法术影响、不能回避；有人到达王冠后被杀死的角色直接输；★ 条目影响所有角色。
- **饰品（Trinket）**：物品关键字，不计入携带上限，可照常抛弃 / 弃掉 / 偷走 / 卖掉（数据【饰品】，`CATACLYSM_TRINKETS` 11 种）。
- **护符牌**：护符是面朝下的牌堆；“获得护符”= 抽护符牌堆顶的牌。弃掉的护符进护符弃牌堆；牌堆空了把弃牌堆洗成新牌堆。
- **部分使用**：没有特别说明时，新角色和替代结局可以不用大灾变版图和其他新牌单独使用。

## M.3 大灾变版图（49 格）[PL][IMG][RB]
**对齐方式**：BGG 照片是倒着拍的（版图文字上下颠倒）。转 180° 后，外域四角是 左上村庄、右上礼拜堂、右下城市、左下酒馆，中域四角是 左上威能之门、右上诅咒林地、右下术士洞穴、左下神殿——与 `board.ts` 的基础版图完全一致。因此大灾变格子**直接沿用基础 id**：外域 `o0`（左上村庄）起顺时针、中域 `m0`（威能之门）起顺时针、内域 `i0`（危难平原）起顺时针，坐标 gx/gy 也相同；pack 为 `'cataclysm'`，作为“替换版图”使用（与龙之国度覆盖板沿用 i0–crown 同理）。
- **外域 24 格与基础版图逐格同名**（Fields 6、Plains 4、Woods 3、Hills 2、Ruins、Forest、Crags、Sentinel、City、Tavern、Village、Graveyard、Chapel），文字变了的是：五个城镇格（改抽居民；墓地善良者先失 1 命，礼拜堂邪恶者先失 1 命）、森林、峭壁、哨兵（力量 8 或技巧 8）。
- **中域**与基础版图有 4 格不同：`m1` 黑骑士 → **城堡**（黑骑士变成角色 / 居民）；`m3` 丘陵 → **树林**；`m13` 树林 → **沙漠**；`m15` 城堡 → **丘陵**。照片上哨兵塔跨过风暴河落在中域上排第 4 格（树林），所以**哨兵桥 = o4 ↔ m3（树林）**，id 与基础 `BRIDGE` 相同。
- **威能之门** `m0`、危难平原 `i0`、烈焰谷 `i4` 的 id 不变；矿坑 `i1` / 地穴 `i7` 文字与基础版图完全相同（6 及以上分别到酒馆 / 城市）。
- 文字与基础版图逐字相同的格子沿用基础 kind（fields、plains、woods、hills、ruins、hidden_valley、mines、valley_of_fire、crypt），其余都是 `cx_` 新 kind；`CATACLYSM_KIND_BASE` 把同名的新 kind 映射回基础 kind（效果按名字提到“城市”“神殿”“威能之门”时用），`CATACLYSM_REPLACED_KIND` 记换了名字的三格（冰霜尖塔 / 变异者巢穴 / 巫妖 ← 吸血鬼之塔 / 狼人巢穴 / 死神，名字不同，提到原格子的效果不适用）。
- `CATACLYSM_FROM_BASE`：基础格 id → 大灾变同名格 id（m15 城堡 → m1；m3 丘陵 → m15；m13 树林 → m3；m1 黑骑士、i2、i5、i6 → null）。基础 / 其他扩展角色的起始格、写死格子 id 的常量（如先驱者 `CIVILIZATION_FALLS_SPACES` 里的城堡 m15）在大灾变版图上要过一遍这张表。
- 抽居民的格子 `CATACLYSM_DENIZEN_SPACES` = o0 村庄、o2 墓地、o6 礼拜堂、o12 城市、o18 酒馆、m1 城堡。
- **遗物符号**：⚠ 照片分辨率看不清，规则书只说“废墟放 2 张”。数据 `CATACLYSM_REMNANT_SPACES` 是推测：外域 / 中域所有普通“抽 1 张牌”地形格（田野 6、平原 4、树林 3+1、丘陵 2+1）各 1 + 废墟 2 = **19 张**（≤ 25 − 5，保证拾荒者开局还能从遗物牌堆拿 5 张）；`CATACLYSM_REMNANT_SPACES_VERIFIED = false`。

### M.3.1 格子一览（`CATACLYSM_SPACES`）
| id | Space | 中文名 | kind | draw | 文字（数据） |
|---|---|---|---|---|---|
| o0 | Village | 村庄 | `cx_village` |  | 拜访村庄：抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。 |
| o1 | Fields | 田野 | `fields` | 1 | （同基础版图） |
| o2 | Graveyard | 墓地 | `cx_graveyard` |  | 拜访墓地：若你是善良阵营，失去 1 条生命。抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。 |
| o3 | Woods | 树林 | `woods` | 1 | （同基础版图） |
| o4 | Sentinel | 哨兵 | `cx_sentinel` | 1 | 抽 1 张牌。若此格已有牌，则不抽。 / 若你要渡河前往中域，则不抽牌，而是必须先击败哨兵（力量 8 或技巧 8）。从中域渡河返回时无须与哨兵战斗。 |
| o5 | Hills | 丘陵 | `hills` | 1 | （同基础版图） |
| o6 | Chapel | 礼拜堂 | `cx_chapel` |  | 拜访礼拜堂：若你是邪恶阵营，失去 1 条生命。抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。 |
| o7 | Fields | 田野 | `fields` | 1 | （同基础版图） |
| o8 | Crags | 峭壁 | `cx_crags` |  | 掷 1 颗骰。1–2）迷路：弃掉 1 件物品，或失去下一回合；3–4）安全；5–6）遭到技巧 6 的食腐者攻击，若你击败它们，获得 1 点力量。 |
| o9 | Plains | 平原 | `plains` | 1 | （同基础版图） |
| o10 | Woods | 树林 | `woods` | 1 | （同基础版图） |
| o11 | Fields | 田野 | `fields` | 1 | （同基础版图） |
| o12 | City | 城市 | `cx_city` |  | 拜访城市：抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。 |
| o13 | Fields | 田野 | `fields` | 1 | （同基础版图） |
| o14 | Hills | 丘陵 | `hills` | 1 | （同基础版图） |
| o15 | Plains | 平原 | `plains` | 1 | （同基础版图） |
| o16 | Woods | 树林 | `woods` | 1 | （同基础版图） |
| o17 | Plains | 平原 | `plains` | 1 | （同基础版图） |
| o18 | Tavern | 酒馆 | `cx_tavern` |  | 拜访酒馆：抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。 |
| o19 | Fields | 田野 | `fields` | 1 | （同基础版图） |
| o20 | Ruins | 废墟 | `ruins` | 2 | （同基础版图） |
| o21 | Plains | 平原 | `plains` | 1 | （同基础版图） |
| o22 | Forest | 森林 | `cx_forest` |  | 掷 1 颗骰。1–2）迷路：弃掉 1 名随从，或失去下一回合；3–4）安全；5–6）遭到力量 6 的荒木林狂信徒攻击，若你击败他们，获得 1 点技巧。 |
| o23 | Fields | 田野 | `fields` | 1 | （同基础版图） |
| m0 | Portal of Power | 威能之门 | `cx_portal` | 1 | 抽 1 张牌。若此格已有牌，或你要穿越前往危难平原，则不抽。 / 你可以用力量破门或用技巧撬锁：选择所用的属性并掷 2 颗骰，若你有未完成的术士任务，点数 +2。若总点数小于或等于该属性，你可以移动到危难平原；若大于该属性，威能之门仍然紧闭，你失去 1 点该属性。 |
| m1 | Castle | 城堡 | `cx_castle` |  | 拜访城堡：抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。 |
| m2 | Hidden Valley | 隐秘山谷 | `hidden_valley` | 3 | （同基础版图） |
| m3 | Woods | 树林 | `woods` | 1 | （同基础版图） |
| m4 | Cursed Glade | 诅咒林地 | `cx_cursed_glade` | 2 | 抽 2 张牌。若此格已有牌，只需补足到 2 张。 / 在此格，你不能使用物品、随从或法术。 |
| m5 | Runes | 符文 | `cx_runes` | 2 | 抽 2 张牌。若此格已有牌，只需补足到 2 张。 / 你在此格与之战斗的任何生物，攻击骰点数 +2。 |
| m6 | Chasm | 深渊 | `cx_chasm` |  | 弃掉你的 1 件物品或 1 名随从。 |
| m7 | Runes | 符文 | `cx_runes` | 2 | 抽 2 张牌。若此格已有牌，只需补足到 2 张。 / 你在此格与之战斗的任何生物，攻击骰点数 +2。 |
| m8 | Warlock's Cave | 术士洞穴 | `cx_warlock` |  | 你可以抽 1 张术士任务牌。完成任务后，术士会立即将你传送回此处，并给你一张护符（若还有剩余）作为奖励。若你已有术士任务，可以弃掉它，改抽 1 张新任务。你同时只能有 1 张术士任务。 |
| m9 | Desert | 沙漠 | `cx_desert` | 2 | 失去 1 条生命，然后抽 2 张牌。若此格已有牌，只需补足到 2 张。 |
| m10 | Oasis | 绿洲 | `cx_oasis` | 1 | 恢复 1 条生命，然后抽 1 张牌。若此格已有牌，则不抽。 |
| m11 | Desert | 沙漠 | `cx_desert` | 2 | 失去 1 条生命，然后抽 2 张牌。若此格已有牌，只需补足到 2 张。 |
| m12 | Temple | 神殿 | `cx_temple` |  | 祈祷：掷 2 颗骰。 / 2）失去 2 条生命；3）失去 1 条生命；4）失去 1 名随从；5）失去 1 件物品；6）恢复 1 点命运；7）恢复 1 条生命；8）获得 1 点技巧；9）获得 1 点力量；10）获得 1 个法术；11）获得 2 点命运；12）获得 2 条生命。 |
| m13 | Desert | 沙漠 | `cx_desert` | 2 | 失去 1 条生命，然后抽 2 张牌。若此格已有牌，只需补足到 2 张。 |
| m14 | Runes | 符文 | `cx_runes` | 2 | 抽 2 张牌。若此格已有牌，只需补足到 2 张。 / 你在此格与之战斗的任何生物，攻击骰点数 +2。 |
| m15 | Hills | 丘陵 | `hills` | 1 | （同基础版图） |
| i0 | Plain of Peril | 危难平原 | `cx_plain_of_peril` |  | 在此停下。在你的回合，若此格有其他角色，你不能遭遇此格，而是必须在战斗中攻击其中 1 名角色。胜者必须夺走对方 1 条生命作为奖励。 |
| i1 | Mines | 矿坑 | `mines` |  | （同基础版图） |
| i2 | Frozen Spire | 冰霜尖塔 | `cx_frozen_spire` |  | 刺骨严寒：掷 1 颗骰，失去等量的生命；或者不失去生命，改为留在此格，在你的下一回合再次遭遇此格。 |
| i3 | Pits | 深坑 | `cx_pits` |  | 与雪兽战斗：雪兽的力量等于你的力量（含所有加成）。若你落败，失去 1 条生命，并在下一回合再次与同一只雪兽战斗。击败雪兽之前你不能继续前进。 |
| i4 | Valley of Fire | 烈焰谷 | `valley_of_fire` |  | （同基础版图） |
| i5 | Mutant's Den | 变异者巢穴 | `cx_mutants_den` |  | 与变异者战斗：每次遭遇时掷 3 颗骰决定变异者的力量。若你落败，失去 1 条生命，并在下一回合再次与它战斗（重新掷 3 颗骰决定它的力量）。击败变异者之前你不能继续前进。 |
| i6 | Lich | 巫妖 | `cx_lich` |  | 致命代价：掷 1 颗骰，失去等量的生命。你可以弃掉任意名随从，每弃掉 1 名随从少失去 1 条生命。 |
| i7 | Crypt | 地穴 | `crypt` |  | （同基础版图） |
| crown | Crown of Command | 谕令王冠 | `cx_crown` |  | 结算替代结局卡（使用大灾变版图时默认是“永恒王冠”）。 |

## M.4 角色（5）[EN][RB]
| Character | 中文名 | id | Start | Align | S | C | L | F | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| Arcane Scion | 奥术后裔 | `arcane_scion` | City（`o12`） | Neutral | 2 | 4 | 4 | 2 | 开局 2 法术 |
| Barbarian | 野蛮人 | `barbarian` | Crags（`o8`） | Neutral | 4 | 1 | 5 | 2 | 开局巨剑 `p_greatsword`；不能有法术 |
| Black Knight | 黑骑士 | `black_knight` | Castle（`m1`） | Evil | 4 | 2 | 4 | 2 | 开局尖刺盾 `p_spiked_shield` |
| Mutant | 变异者 | `mutant` | Forest（`o22`） | Evil | 2 | 2 | 5 | 3 | `MUTANT_START_BONUS`、`MUTANT_MUTATION_TABLE` |
| Scavenger | 拾荒者 | `scavenger` | Ruins（`o20`） | Neutral | 3 | 3 | 4 | 3 | 开局 5 张遗物进冒险弃牌堆 |

能力原文见 [EN]（全部 5 人都有 talismanwiki 页，Mutant / Black Knight 另有 [RB] 卡图）；数据 `abilities` 逐条翻译。

## M.5 冒险牌（47 张，41 种）
来源列：RB = 规则书卡图，EN = talismanwiki，PL ⚠ = 只有波兰语（按波兰语翻译）。

| Card | 中文名 | id | 类型 | 子类型 | 数值 | Enc | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|---|---|---|---|
| Apocalypse Storm | 天启风暴 | `apocalypse_storm` | 事件 |  |  | 1 | 1 | EN | 天启的余孽仍在威胁这个世界。弃掉每个有角色的区域（内域除外）中所有正面朝上的冒险牌、地形牌和居民。 |
| Chance Meeting | 不期而遇 | `chance_meeting` | 事件 |  |  | 1 | 2 | PL ⚠ | 你在路上遇到一张熟悉的面孔。抽 1 张居民牌并拜访它。然后把这名居民移到酒馆、村庄、墓地、礼拜堂、城市或城堡。 |
| Dead Magic | 魔法凋零 | `dead_magic` | 事件 |  |  | 1 | 2 | PL ⚠ | 很久以前，大灾变把魔法撕成了碎片，至今仍未完全修复。在接下来的 3 轮中，角色不能施放法术，也不能使用魔法物品。 |
| Divine Blessings | 神圣赐福 | `divine_blessings` | 事件 |  |  | 1 | 1 | RB | 神圣的力量从天界照耀下来，赐福于值得之人。获得 1 点力量或 1 点技巧。然后选择另一名角色获得 1 点力量和 1 点技巧。 |
| Market Day | 集市日 | `market_day_cataclysm` | 事件 |  |  | 1 | 1 | RB | 今天是全境的集市日！从你开始按顺时针方向，所有角色可以按以下价格购买现有物品：卷轴 1 金币、背囊 1 金币、铲子 2 金币、水晶权杖 3 金币、医疗包 1 金币、磨刀石 2 金币、地图 2 金币。 |
| Rebirth | 重生 | `rebirth` | 事件 |  |  | 1 | 1 | RB | 神秘的光芒从天而降，所到之处世界得以复苏。每名角色将生命恢复至生命值，并将命运补满至命运值。 |
| Rebuilding | 重建 | `rebuilding` | 事件 |  |  | 1 | 1 | PL ⚠ | 从你开始按顺时针方向，每名角色可以支付 1 金币，在自己所在的格子放 1 张地形牌：定居点、修道院、尸骨场、前哨站或大道。 |
| Scavenging | 拾荒 | `scavenging` | 事件 |  |  | 1 | 2 | PL ⚠ | 弃掉任意一个冒险牌堆顶的 5 张牌。然后拿走该牌堆弃牌堆最上面的 1 件物品。 |
| Abomination Wraith | 憎恶怨灵 | `abomination_wraith` | 敌人 | spirit | C 0 | 3 | 1 | EN | 上千亡魂的聚合体，渴望吞噬更多亡者。憎恶怨灵掷 3 颗骰，以点数之和作为攻击骰点数。若你击败它，获得 2 点技巧，而不是把它作为战利品。 |
| Aeon Demon | 永劫恶魔 | `aeon_demon` | 敌人 | demon | C 7 | 3 | 1 | EN | 它存在于时间的夹缝之中，随它邪恶的意志篡改事件。若你击败永劫恶魔，可以从弃牌堆中选择 1 张事件并遭遇它。 |
| Ancient Lich | 远古巫妖 | `ancient_lich` | 敌人 | undead | C 10 | 3 | 1 | EN | 抽到远古巫妖时，它会扭曲魔法的织锦。每名角色必须弃掉自己的全部法术。弃掉 1 个法术的角色失去 1 条生命；弃掉 2 个法术的角色失去 1 点技巧；弃掉 3 个或更多法术的角色变成蟾蜍 3 回合。 |
| Ashfield Looters | 灰烬原掠夺者 | `ashfield_looters` | 敌人 | outlaw | C 4 | 3 | 2 | EN | 抽到掠夺者时，把它们放到绿洲。然后把你的 1 件物品放到绿洲。 |
| Blightwood Rabble | 荒木林暴民 | `blightwood_rabble` | 敌人 | cultist | C 5 | 3 | 1 | EN | 抽到暴民时，把它们放到森林。然后每名角色必须把自己的 1 名随从放到森林。此格每有 1 名随从，暴民的攻击点数 +1。若你被暴民击败，必须抛弃 1 名随从。 |
| Blightwood Slaver | 荒木林奴隶贩子 | `blightwood_slaver` | 敌人 | cultist | S 4 | 2 | 2 | EN | 抽到奴隶贩子时，把他放到森林。然后把你的 1 名随从，或任意区域中 1 张正面朝上的陌生人，放到森林。 |
| Blightwood Terror | 荒木林恐魔 | `blightwood_terror` | 敌人 | monster | S 0 | 2 | 1 | EN | 这个可怖的变异怪物掷 3 颗骰，以点数之和作为攻击骰点数。若你击败它，获得 2 点力量，而不是把它作为战利品。 |
| Ironscale Dragon | 铁鳞龙 | `ironscale_dragon` | 敌人 | dragon | S 7 | 2 | 1 | EN | 这条龙熬过了大灾变，不会轻易倒在你的剑下。若你击败这条龙，为它掷 1 颗骰：掷出 4、5 或 6，此次攻击改为视为平局；掷出 1、2 或 3，你可以从购买牌堆拿 1 件盔甲。 |
| Junk Golem | 废料魔像 | `junk_golem` | 敌人 | construct | S 0 | 2 | 1 | PL ⚠ | 这个魔像的力量等于所有角色持有的物品总数。若你击败它，从另一名角色那里拿走 1 件你选择的物品，而不是把它作为战利品。 |
| Mongrel Sprite | 杂种精灵 | `mongrel_sprite` | 敌人 | fae | C 2 | 3 | 1 | EN | 许多妖精逃往其他世界躲避天启，留下来的少数则沦为昔日自我的可悲影子。遭遇精灵时，你可以支付 1 金币回避它；若这样做，获得 1 点命运。 |
| Queen of Ashes | 灰烬女王 | `queen_of_ashes` | 敌人 | outlaw | S 5 | 2 | 1 | PL ⚠ | 抽到女王时，把她放到绿洲。然后每名角色必须把自己的 1 件物品放到绿洲。此格每有 1 件物品，女王的攻击点数 +1。若你被灰烬女王击败，必须抛弃 1 件物品。 |
| Rusthill Marauders | 锈丘劫掠者 | `rusthill_marauders` | 敌人 | outlaw | S 4 | 2 | 2 | PL ⚠ | 抽到劫掠者时，弃掉任意区域中 1 张正面朝上的地点。 |
| Undying Horde | 不灭尸群 | `undying_horde` | 敌人 | undead | S 5 | 2 | 1 | PL ⚠ | 抽到不灭尸群时，每名角色必须把自己所有力量战利品放到这一格。 |
| Void Demon | 虚空恶魔 | `void_demon` | 敌人 | demon | S/C 5 | 1 | 1 | PL ⚠ | 若你的力量低于你的技巧，你必须与虚空恶魔战斗；否则必须与它进行灵能战斗。若它击败你，你失去 1 点力量或 1 点技巧，并把失去的属性标记放到此牌上。若你击败虚空恶魔，可以获得此牌上的所有标记，而不是把它作为战利品。 |
| Astral Spirit | 星界幽魂 | `astral_spirit` | 陌生人 |  |  | 4 | 1 | EN | 早已逝去之人的回响，获得了新的生命。遭遇星界幽魂时，你可以从任意弃牌堆中选择 1 张陌生人放到此格；若这样做，弃掉星界幽魂。 |
| Brakwater Traders | 咸水镇商队 | `brakwater_traders` | 陌生人 |  |  | 4 | 1 | EN | 在商队顺时针移动 4 格之前，你可以按以下价格购买现有物品：水壶 1 金币、医疗包 2 金币、背囊 2 金币、灵能水晶 2 金币、地图 3 金币、铲子 3 金币、私人日志 3 金币、水晶权杖 3 金币。 |
| Fugitive Demon | 逃亡恶魔 | `fugitive_demon` | 陌生人 |  |  | 4 | 1 | PL ⚠ | 你遇到一个堕落的恶魔，自旧世界终结以来它一直躲避着天界的追捕。你可以弃掉 1 点命运获得 1 条生命，或失去 1 条生命获得 1 点命运。 |
| Junk Dealer | 废品商人 | `junk_dealer` | 陌生人 |  |  | 4 | 1 | PL ⚠ | 拜访废品商人时，你可以随机弃掉你的 1 件物品，从购买牌堆拿 1 件你选择的物品。然后废品商人顺时针移动 4 格。 |
| Order of Josephine | 圣约瑟芬修会 | `order_of_josephine` | 陌生人 |  |  | 4 | 1 | PL ⚠ | 修会尊奉这位早已逝去的圣徒，延续她重建世界的使命。你可以恢复至多 2 条生命；若这样做，你选择的另一名角色获得 1 条生命。 |
| Broken Relic | 残破圣物 | `broken_relic` | 物品 |  |  | 5 | 1 | EN | 【饰品】你感觉到其中潜藏着力量。当任何角色从冒险牌堆抽到物品时，你可以弃掉此圣物，拿走那件物品。 |
| Personal Invitation | 私人请柬 | `personal_invitation` | 物品 |  |  | 5 | 1 | PL ⚠ | 【饰品】你抽居民牌时，可以弃掉其中 1 张你选择的牌，改抽 1 张新的（新抽的必须保留）。 |
| Barrowtown Hunter | 坟丘镇猎人 | `barrowtown_hunter` | 随从 |  |  | 5 | 1 | EN | 坟丘镇的居民发誓要涤清世间的邪恶。你可以不掷骰移动，改为移动到你所在区域内任意一个有正面朝上敌人的格子。 |
| Brakwater Diver | 咸水镇潜水者 | `brakwater_diver` | 随从 |  |  | 5 | 1 | PL ⚠ | 当你渡过风暴河时，可以掷 1 颗骰：掷出 1，弃掉潜水者；掷出 5 或 6，你可以拿走冒险弃牌堆最上面的 1 件物品。 |
| Deadlands Survivor | 死地幸存者 | `deadlands_survivor` | 随从 |  |  | 5 | 1 | PL ⚠ | 你在沙漠中不会失去生命。你在峭壁或森林掷骰时，可以把点数 +1。 |
| Havenville Recruiter | 天佑镇征募官 | `havenville_recruiter` | 随从 |  |  | 5 | 1 | PL ⚠ | 天佑镇欢迎所有人。若你的回合开始时冒险弃牌堆最上面是随从，你可以拿走它；若这样做，把你的 1 名随从交给另一名角色。 |
| Rotsnout Dog | 腐鼻犬 | `rotsnout_dog` | 随从 |  |  | 5 | 1 | PL ⚠ | 若你的回合开始时冒险弃牌堆最上面是敌人，你可以把它作为战利品拿走；若这样做，弃掉你的 1 张战利品。 |
| Trashtown Thief | 垃圾镇窃贼 | `trashtown_thief` | 随从 |  |  | 5 | 1 | PL ⚠ | 若你的回合开始时冒险弃牌堆最上面是物品，你可以拿走它；若这样做，抛弃你的 1 件物品。 |
| Ashfield Hideout | 灰烬原藏身处 | `ashfield_hideout` | 地点 |  |  | 6 | 1 | EN | 掷 1 颗骰。若点数大于你的力量，获得 1 点力量并弃掉 1 件物品；若点数小于或等于你的力量，获得 2 金币并弃掉此牌。 |
| Astral Rift | 星界裂隙 | `astral_rift` | 地点 |  |  | 6 | 1 | EN | 创造之力从裂隙中倾泻而出，重建昔日之物。遭遇星界裂隙时，你可以从任意弃牌堆中选择 1 张地点加到此格；若这样做，弃掉此牌。 |
| Blightwood Shrine | 荒木林神龛 | `blightwood_shrine` | 地点 |  |  | 6 | 1 | EN | 一处散发恶臭的变异巢穴。掷 1 颗骰。若点数大于你的技巧，获得 1 点技巧并弃掉 1 名随从；若点数小于或等于你的技巧，获得 1 个法术并弃掉此牌。 |
| Havenville | 天佑镇 | `havenville` | 地点 |  |  | 6 | 1 | PL ⚠ | 抽到此牌时，在你所在的格子放地形牌“定居点”。然后把冒险弃牌堆中的所有随从放到此牌上。角色拜访天佑镇时，可以从此牌上拿走 1 名随从。此牌上的随从都被拿走后，天佑镇消失，置入弃牌堆。 |
| Meeting Place | 聚会所 | `meeting_place` | 地点 |  |  | 6 | 1 | PL ⚠ | 抽 4 张居民牌放到此牌上。拜访聚会所时，拜访此牌上的 1 名居民。此牌上没有居民时，弃掉此牌。 |
| Trashtown | 垃圾镇 | `trashtown` | 地点 |  |  | 6 | 1 | PL ⚠ | 抽到此牌时，在你所在的格子放地形牌“定居点”。然后把冒险弃牌堆中的所有物品放到此牌上。角色拜访垃圾镇时，可以从此牌上拿走 1 件物品。此牌上的物品都被拿走后，垃圾镇崩塌，置入弃牌堆。 |

## M.6 遗物牌（25 张，23 种，`'remnant'`）
| Card | 中文名 | id | 类型 | 子类型 | 数值 | Enc | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|---|---|---|---|
| Ancient Vault | 远古宝库 | `ancient_vault` | 事件 |  |  | 1 | 1 | RB/EN | 翻开冒险牌堆顶的 10 张牌。拿走其中所有物品，弃掉其余的牌。若没有翻到任何物品，改为获得 3 金币。 |
| Hidden Power | 潜藏之力 | `hidden_power` | 事件 |  |  | 1 | 1 | RB | 你在探索往昔的废墟时，突然被一股神秘而强大的力量笼罩。获得 2 点力量或 2 点技巧。 |
| Lost Knowledge | 失落的知识 | `lost_knowledge` | 事件 |  |  | 1 | 1 | RB | 你发现了一座古老的图书馆，里面满是失落年代的学识。掷 1 颗骰：（1）失去 1 点技巧（2）失去 1 回合（3–4）获得 1 个法术（5–6）获得 1 点技巧。 |
| Demon of Decay | 腐朽恶魔 | `demon_of_decay` | 敌人 | demon | S 3 | 2 | 1 | PL ⚠ | 这个恶魔触碰到的一切都开始腐烂朽坏。遭遇腐朽恶魔时，你必须弃掉你的 1 件物品。 |
| Ravenous Wraith | 饕餮怨灵 | `ravenous_wraith` | 敌人 | spirit | C 3 | 3 | 1 | PL ⚠ | 这个永远饥饿的幽灵不停地想要填满它扭曲之心的空洞。遭遇饕餮怨灵时，你必须弃掉你的 1 名随从。 |
| Giant Fly | 巨蝇 | `giant_fly_k` | 敌人 | animal | S 2 | 2 | 1 | PL ⚠ | 垃圾的恶臭引来了这只恶心的大苍蝇。 |
| Scavenging Beasts | 食腐兽群 | `scavenging_beasts_k` | 敌人 | animal | S 3 | 2 | 1 | EN | 这些饥饿的生物嗅到了你身上的死亡气息。当你击败它们，必须弃掉你的 1 张战利品。 |
| Rusty Boomstick | 锈火铳 | `rusty_boomstick` | 物品 |  |  | 5 | 1 | PL ⚠ | 在战斗中掷骰之后，你可以弃掉你的 1 件物品（包括此物品），把你的攻击点数 +2。 |
| Treasure Map | 藏宝图 | `treasure_map_cataclysm` | 物品 |  |  | 5 | 1 | PL ⚠ | 【饰品】每当你抽到物品，在此牌上放 1 金币。你可以随时弃掉此牌，拿走此牌上的全部金币。 |
| Salvage | 废料 | `salvage` | 物品 |  |  | 5 | 3 | RB | 【饰品】你拜访居民时，可以弃掉此牌获得 1 金币。 |
| Treasure Chest | 宝箱 | `treasure_chest_cataclysm` | 物品 |  |  | 5 | 1 | PL ⚠ | 掷 1 颗骰打开宝箱：（1–2）陷阱！失去 1 条生命（3–4）宝藏！获得 2 金币（5–6）远古遗物！拿走弃牌堆最上面的 1 件物品，或获得 1 张护符。宝箱打开后碎裂，置入弃牌堆。若你持有藏宝图，可以把点数 +1、+2 或 +3。 |
| Broken Weapon | 破损武器 | `broken_weapon` | 物品 |  |  | 5 | 1 | EN | 若你拜访城市、村庄或城堡，可以支付 1 金币并弃掉此牌，从购买牌堆拿 1 件任意武器。 |
| Broken Armour | 破损盔甲 | `broken_armour_remnant` | 物品 |  |  | 5 | 1 | EN | 若你拜访城市、村庄或城堡，可以支付 1 金币并弃掉此牌，从购买牌堆拿 1 件任意盔甲。 |
| Steam Wagon | 蒸汽车 | `steam_wagon` | 物品 |  |  | 5 | 1 | PL ⚠ | 此物品不计入你的携带上限。你可以重掷你的移动骰（必须接受新的结果）。 |
| Orb of Time | 时间宝珠 | `orb_of_time` | 魔法物品 |  |  | 5 | 1 | PL ⚠ | 【饰品】抽到此牌时，在上面放 3 个命运标记。每轮一次，在你的回合开始时，你可以花费此牌上的 1 个命运标记，连续进行两个回合（而不是一个），然后才轮到下一名玩家。此牌上没有命运标记时，重新放上 3 个命运标记，并把此牌交给你左边的玩家。 |
| Cataclysm Blade | 大灾变之刃 | `cataclysm_blade` | 魔法物品 | weapon |  | 5 | 1 | PL ⚠ | 传说这是终结了世界的武器之一。在任何战斗中掷骰之前，你可以抛弃大灾变之刃，把你的攻击点数 +5。 |
| Ageless Talisman | 不朽护符 | `ageless_talisman` | 魔法物品 |  |  | 5 | 1 | EN | 只有持有传说中的护符，你才能进入烈焰谷。当有角色在谕令王冠上时，你的力量和技巧各 +5。 |
| Mysterious Elixir | 神秘药剂 | `mysterious_elixir` | 魔法物品 |  |  | 5 | 1 | PL ⚠ | 【饰品】弃掉此药剂，掷 1 颗骰：（1）失去 1 点力量（2）失去 1 条生命（3–4）获得 1 条生命（5–6）获得 1 点力量。 |
| Haunted Castle | 闹鬼城堡 | `haunted_castle` | 地点 |  |  | 6 | 1 | PL ⚠ | 掷 2 颗骰：（2–3）恶灵！弃掉你的 1 件物品或 1 名随从，并弃掉此牌（4–5）噩梦，失去 1 回合（6–8）军械库，从购买牌堆拿 1 件武器（9）训练场，获得 1 点力量（10–11）宝库，获得 4 金币（12）闹鬼地穴，获得 2 点力量和 1 张护符，然后弃掉此牌。 |
| Rune Gate | 符文门 | `rune_gate_k` | 地点 |  |  | 6 | 1 | EN | 在你的下一回合，你可以不进行正常移动，改为传送到任意另一张正面朝上的符文门或符文格。符文门使用一次后消失，置入弃牌堆。 |
| Toxic Spring | 毒泉 | `toxic_spring` | 地点 |  |  | 6 | 1 | PL ⚠ | 翻开毒泉时，在上面放 2 个力量标记和 2 个技巧标记。拜访毒泉时，你可以饮用泉水并失去 1 条生命，获得 1 点力量或 1 点技巧（从此牌上拿走相应的标记）。4 个标记都被拿走后，毒泉干涸，置入弃牌堆。 |
| Broken Spire | 倾颓法塔 | `broken_spire` | 地点 |  |  | 6 | 1 | EN | 掷 2 颗骰：（2–3）诅咒！你变成蟾蜍 3 回合，然后弃掉此牌（4–5）时间陷阱！失去 1 回合（6–7）发霉的卷轴，获得 1 个法术（8–9）古怪的药水，获得 1 点技巧（10–11）法术书，获得 2 个法术（12）巫师的实验室，获得 2 点技巧和 1 个法术，然后弃掉此牌。 |
| Ruined City | 废墟之城 | `ruined_city` | 地点 |  |  | 6 | 1 | PL ⚠ | 你发现了一座大灾变之前的城市，半沉在沼泽之中。掷 2 颗骰搜索它：（2–3）城市沉入水下！失去 2 条生命，然后弃掉此牌（4–7）你穿过空荡荡的街道（8–9）你找到一处藏匿点，获得 2 金币（10–12）古董店，从购买牌堆拿 1 件你选择的物品，然后弃掉此牌。 |

## M.7 居民牌（40 张，`'denizen'`，id 前缀 `dz_`）
特质统计（[PL] Rodzaj obszaru）：城市 23、村庄 14、酒馆 10、礼拜堂 9、墓地 8、城堡 7、任意 3（Alchemist、Boatman、Wagoner）、无 2（Faerie Caravan、Wanderer）。

| Denizen | 中文名 | id | 特质 | 来源 | 文字（数据，去掉特质行） |
|---|---|---|---|---|---|
| Alchemist | 炼金术士 | `dz_alchemist` | any | EN | 你可以弃掉任意件物品，每弃掉 1 件获得 1 金币。若炼金术士要被弃掉，改为把他洗回居民牌堆。 |
| Auctioneer | 拍卖师 | `dz_auctioneer` | city | PL ⚠ | 每名角色秘密地拿出任意数量的金币（拿出的金币花掉），然后所有玩家同时亮出各自拿出了多少。拿出金币最多的每名角色可以从购买牌堆拿 1 张自选的牌。若没有角色拿出金币，你可以从购买牌堆拿 1 张自选的牌，然后弃掉此牌。 |
| Bard | 吟游诗人 | `dz_bard` | city, tavern, village | EN | （1）他实在太迷人了，你随机抛弃你的 1 名随从（2）他的音乐难听极了，向任意方向移动 1 格（3）多么美妙的歌声！（4–5）他的音乐鼓舞人心，每名角色可以接受 1 张术士任务（6）他原来是一位半神，赐予你一张护符：从护符牌堆中拿 1 张你选择的护符，然后弃掉此牌。 |
| Barmaid | 女侍 | `dz_barmaid` | city, tavern, village | RB/EN | （1）喝得烂醉，倒在角落里，失去 1 回合（2）给她小费，失去 1 金币（3）玩得很开心！（4–5）丰盛的一餐，获得 1 条生命（6）奇怪的酒，获得 1 点力量或 1 点技巧。拜访女侍后，你可以支付 1 金币再拜访她一次。 |
| Master Builder | 建筑大师 | `dz_master_builder` | castle, city, village | PL ⚠ | 你可以付给建筑大师任意数量的金币。每付 2 金币，在本区域内任意一格放 1 张地形牌：定居点、前哨站、修道院或大道。 |
| Mayor | 镇长 | `dz_mayor` | city, village | PL ⚠ | （1）你被逮捕了，失去下一回合（2–3）你被无视了（4）他向你悬赏：你可以弃掉 1 张战利品，获得等同于该敌人力量或技巧的金币（5）他派卫兵对付你的对手：你可以付给他 1 金币，把另一名角色移回其起始格（6）他想把你引荐给他的王室表亲：你的下一次移动是前往城堡。 |
| Black Knight | 黑骑士 | `dz_black_knight` | castle | EN | 你可以支付 1 金币，选择 1 名角色失去 1 条生命。若你不这样做，你失去 1 条生命。若黑骑士要被弃掉，改为把黑骑士移到城堡。 |
| Enchantress | 女魔法师 | `dz_enchantress` | city | PL ⚠ | （1）变成蟾蜍 3 回合（2）失去 1 点力量（3）失去 1 点技巧（4）获得 1 点技巧（5）获得 1 点力量（6）获得 1 个法术。若女魔法师要被弃掉，改为把女魔法师移到城市。 |
| Doctor | 医生 | `dz_doctor` | castle, city | PL ⚠ | 每支付 1 金币恢复 1 条生命，至多恢复 2 条。 |
| Farmer | 农夫 | `dz_farmer` | tavern, village | RB/EN | （1）他说服你去农场帮忙：移动到你选择的一处田野，并失去 2 回合（2）农夫攻击你，力量 3（3）你们愉快地聊了聊天气（4–5）他愿以 1 金币卖给你他最好的农产品；若你接受，恢复 1 条生命（6）你打赌赢走了他唯一的骡子：从购买牌堆拿 1 头骡子，然后弃掉此牌。 |
| Gravedigger | 掘墓人 | `dz_gravedigger` | graveyard | EN | 依阵营而定。 / 邪恶：你可以支付 1 金币，把弃牌堆最上面的敌人作为战利品拿走。 / 中立：你可以弃掉任意张战利品，每弃掉 1 张获得 1 金币。 / 善良：弃掉你的 1 张战利品。 |
| Inquisitor | 审判官 | `dz_inquisitor` | city, chapel | PL ⚠ | 依阵营而定。 / 善良：恢复 1 条生命，或掷 1 颗骰祈祷：1）失去 1 条生命；2–4）不予理睬；5–6）选择 1 名邪恶角色失去 1 条生命。 / 中立：变为善良阵营，或失去 1 条生命。 / 邪恶：失去 2 条生命。 |
| Captain of the Guard | 卫队长 | `dz_captain_of_the_guard` | castle, city | EN | （1）他看你不顺眼，把你关进牢里：失去下一回合（2）他派人护送你回家：回到你的起始格（3）走开，公民（4–5）他派卫兵巡逻乡间：弃掉本区域的所有敌人（6）宵禁：每名角色必须支付 1 金币，否则回到自己的起始格。 |
| Faerie Caravan | 妖精商队 | `dz_faerie_caravan` | — | PL ⚠ | 从你开始按顺时针方向，每名角色必须把自己的 1 件物品、1 名随从或 1 个法术交给右边的角色（若能）。然后每名角色必须把 1 条生命、1 点命运或 1 金币交给右边的角色。 |
| Gambler | 赌徒 | `dz_gambler` | city, tavern | RB | （1）赌注超过了你的本钱：把你的 1 件物品放到此牌上（2）拿到一手烂牌：失去 1 金币（3）不输不赢（4–5）拿到一手好牌：获得 1 金币（6）同花大顺！获得 3 金币并拿走此牌上的所有物品，然后弃掉此牌。拜访赌徒后，你可以支付 1 金币再拜访他一次。 |
| Blacksmith | 铁匠 | `dz_blacksmith` | castle, city, village | EN | 你可以按以下价格购买任意件物品：头盔 1 金币、剑 1 金币、磨刀石 1 金币、斧头 2 金币、盾牌 2 金币、铲子 2 金币、弓 3 金币、尖刺盾 3 金币、盔甲 4 金币、巨剑 4 金币。 |
| Royal Emissary | 王室女使 | `dz_royal_emissary` | castle, city | PL ⚠ | （1）她的贴身卫兵攻击你，力量 5（2）她要求献礼：失去 1 金币或 1 回合（3）你不值得她关注（4–5）她接见了你：获得 1 金币或 1 个法术（6）她邀请你去她的宫廷：从居民牌堆中选择 1 名居民，放到此格并拜访他；拜访这名居民时若要掷骰，点数 +2。 |
| Gold Lender | 放贷人 | `dz_gold_lender` | city | EN | （1）他坚称你欠他钱：失去你的全部金币，或失去 1 条生命（2）你被迫填了一大堆表格，申请还是被驳回了：失去 1 回合（3）他不理你（4–5）他批准了你的申请：获得 1 金币（6）他觉得你值得投资：获得 3 金币。 |
| Village Mystic | 神秘人 | `dz_village_mystic` | village | PL ⚠ | （1）变为邪恶阵营（2–3）不予理睬（4）变为善良阵营（5）获得 1 点技巧（6）获得 1 个法术。若神秘人要被弃掉，改为把神秘人移到村庄。 |
| Dark Being | 黑暗存在 | `dz_dark_being` | city, graveyard | PL ⚠ | 依阵营而定。 / 邪恶：将命运补满至你的命运值，或掷 1 颗骰祈祷：1）所有角色各失去 1 点命运；2–3）不予理睬；4–5）获得 1 点命运；6）从其他每名角色那里各拿走 1 点命运。 / 中立：选择另一名角色失去 1 点命运。 / 善良：每名善良角色失去全部命运。 |
| Sage | 贤者 | `dz_sage` | city, chapel, graveyard | PL ⚠ | 你可以支付 1 金币，选择 1 名角色，把他的阵营改为你选择的阵营。 |
| Gravetender | 守墓人 | `dz_gravetender` | graveyard | PL ⚠ | 依阵营而定。 / 邪恶：将命运补满至你的命运值，或掷 1 颗骰祈祷：1–4）不予理睬；5）获得 1 点命运；6）获得 1 个法术。 / 中立：每支付 1 金币补充 1 点命运，至多补满至你的命运值。 / 善良：失去 1 条生命。 / 若守墓人要被弃掉，改为把守墓人移到墓地。 |
| Enlightened Monk | 开悟僧侣 | `dz_enlightened_monk` | chapel, village | PL ⚠ | 依阵营而定。 / 善良：将生命恢复至你的生命值，或掷 1 颗骰祈祷：1）失去 1 点技巧；2–3）不予理睬；4–5）获得 1 个法术；6）获得 1 点技巧。 / 中立：恢复 1 条生命。 / 邪恶：失去 1 点技巧。 |
| Wanderer | 流浪者 | `dz_wanderer` | — | PL ⚠ | （1）和她说话会带来厄运：所有角色各失去 1 点命运（2）她给你指错了路：你的下一回合只能移动 1 格（3）她给你讲了一个难以置信的旅行故事（4–5）她愿以 1 金币卖给你 1 张地图；若你付钱，从购买牌堆拿 1 张地图（6）她决定不再旅行，把行囊送给你：从购买牌堆拿 1 个背囊和 1 个水壶。 |
| Boatman | 船夫 | `dz_boatman` | any | EN | （1）他原来是死神：失去 1 条生命或杀死你的 1 名随从，然后弃掉此牌（2）你帮他舀出船里的水：失去 1 回合（3）你们愉快地聊了聊钓鱼（4–5）他愿把你摆渡到村庄、酒馆或城市，作为你的下一次移动（6）他愿把你摆渡到礼拜堂、墓地或城堡，作为你的下一次移动。被船夫摆渡到某格后，把船夫移到你所在的格子。 |
| Cult Leader | 教团首领 | `dz_cult_leader` | graveyard, village | PL ⚠ | 依阵营而定。 / 邪恶：恢复 1 点命运，或掷 1 颗骰祈祷（你可以弃掉 1 名随从，把点数 +2）：1）失去 1 条生命；2–3）不予理睬；4–5）获得 1 点命运；6）获得 1 个法术；7 及以上）失去 1 条生命，并获得 1 点力量或 1 点技巧。 / 中立：弃掉 1 名随从，或变为邪恶阵营。 / 善良：弃掉你的全部随从，或变为邪恶阵营。 |
| Shopkeeper | 店主 | `dz_shopkeeper` | city | PL ⚠ | 你可以按以下价格购买任意件物品：磨刀石 1 金币、水壶 1 金币、医疗包 1 金币、卷轴 1 金币、背囊 2 金币、头盔 2 金币、地图 2 金币、铲子 2 金币、骡子 3 金币、灵能水晶 3 金币、私人日志 3 金币、水晶权杖 3 金币。 |
| Old Wizard | 老巫师 | `dz_old_wizard` | city, tavern | PL ⚠ | （1）你无端打扰了他，他把你变成蟾蜍 3 回合（2）他认为你不配使用魔法：弃掉你的 1 个法术或 1 件魔法物品（3）你没有打扰他（4–5）他愿把你传送到本区域内任意一格，作为你的下一次移动（6）他与你分享学识：从购买牌堆拿 1 个卷轴或 1 本私人日志。 |
| Chapelwarden | 礼拜堂守护者 | `dz_chapelwarden` | chapel | PL ⚠ | 依阵营而定。 / 善良：将生命恢复至你的生命值，或掷 1 颗骰祈祷：1–5）获得 1 条生命；6）获得 1 个法术。 / 中立：每支付 1 金币恢复 1 条生命，至多恢复至你的生命值。 / 邪恶：失去 1 条生命。 / 若礼拜堂守护者要被弃掉，改为把礼拜堂守护者移到礼拜堂。 |
| Swindler | 骗子 | `dz_swindler` | city, tavern, village | PL ⚠ | （1–2）他狠狠骗了你一把：随机弃掉你的 1 件物品或 1 名随从（3–4）你识破了他的骗局（5）你比骗子更狡猾：从购买牌堆拿 1 件你选择的物品（6）你把骗子交给了官府：他被流放（弃掉此牌），你获得 1 张护符作为奖赏。 |
| Apprentice Healer | 见习治疗师 | `dz_apprentice_healer` | chapel, village | EN | （1）治疗师搞砸了，失去 1 条生命（2）治疗师说你的伤势远超她的能力（3–5）恢复 1 条生命（6）趁她转过身，你可以偷走她的药品：若这样做，从购买牌堆拿 1 个医疗包，然后弃掉此牌。拜访见习治疗师后，你可以支付 1 金币再拜访她一次。 |
| Wagoner | 车夫 | `dz_wagoner` | any | PL ⚠ | 车夫愿以 1 金币载你一程。若你接受，在你的下一回合掷 3 颗骰决定移动，你可以移动不超过点数之和的任意格数。载过你之后，把车夫移到城市、酒馆、村庄、墓地、礼拜堂或城堡。 |
| Fortune Teller | 算命师 | `dz_fortune_teller` | tavern, village | PL ⚠ | （1）她对你下了诅咒：失去你的全部命运（2）她预言了你可怕的未来：在你的下一回合，你的所有掷骰点数 -1（最低为 1）（3）她预言你会遇到一个好人（4–5）她让你左右未来：查看冒险牌堆顶的 4 张牌，以任意顺序放回（6）她看到了你光明的未来：获得 2 点命运。 |
| Master Healer | 治疗大师 | `dz_master_healer` | city, chapel, village | PL ⚠ | 每支付 1 金币恢复 1 条生命，至多恢复至你的生命值。你也可以按医疗包 1 金币的价格，从购买牌堆购买 1 个医疗包。 |
| Itinerant Priest | 游方祭司 | `dz_itinerant_priest` | city, chapel, graveyard | PL ⚠ | 依阵营而定。 / 善良：恢复 1 条生命。 / 中立：你可以变为善良或邪恶阵营。 / 邪恶：恢复 1 点命运。 |
| Corrupt Chaplain | 堕落牧师 | `dz_corrupt_chaplain` | chapel, graveyard | PL ⚠ | 依阵营而定。 / 善良：支付 1 金币恢复 1 条生命，或掷 1 颗骰祈祷：1）变为邪恶阵营；2–4）不予理睬；5–6）恢复 1 条生命。 / 中立：支付 1 金币恢复 1 条生命。 / 邪恶：恢复 1 条生命。 |
| Famous Brawler | 知名斗士 | `dz_famous_brawler` | city, tavern | EN | 如果你请他喝一杯，斗士很乐意指点你几招。你可以付给他 1 金币，掷 1 颗骰并加上你的力量：（1–5）他的左勾拳真狠！失去 1 条生命（6–8）他教了你一两招：获得 1 点命运（9–12）打成平手：获得 1 点力量（13 及以上）你成为新的冠军！其他每名角色必须交给你 1 件物品或 1 名随从，然后弃掉此牌。 |
| Monster Hunter | 怪物猎人 | `dz_monster_hunter` | castle, city, tavern | PL ⚠ | 你可以支付 2 金币，把本区域内任意一张正面朝上的敌人作为战利品拿走。 |
| Temple Priest | 神殿祭司 | `dz_temple_priest` | chapel, graveyard | PL ⚠ | 掷 2 颗骰祈祷：2）失去 2 条生命；3）失去 1 条生命；4）弃掉 1 名随从；5）弃掉 1 件物品；6）恢复 1 点命运；7）恢复 1 条生命；8）获得 1 点技巧；9）获得 1 点力量；10）获得 1 个法术；11）获得 2 点命运；12）获得 2 条生命。 |
| Beggar | 乞丐 | `dz_beggar` | city, tavern, village | EN | 若你有金币，失去 1 金币；若你没有金币，获得 1 金币。 |

## M.8 法术（10 张，8 种）
| Card | 中文名 | id | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|
| Arcane Construction | 奥术营造 | `arcane_construction` | 1 | RB/EN | 对你所在区域内某名角色刚结束移动的格子施放。在该格放 1 张地形牌：定居点、前哨站、大道、修道院或尸骨场。 |
| Astral Journey | 星界之旅 | `astral_journey` | 1 | EN | 在你的回合开始时对自己施放。你的回合立即结束，你获得 1 点力量和 1 点技巧。 |
| Blink | 闪现 | `blink_spell` | 2 | RB/EN | 在某名角色完成移动后，对任意一名角色施放。将该角色向任意方向传送 1 格。 |
| Curse of Rust | 锈蚀诅咒 | `curse_of_rust` | 1 | EN | 在你完成移动后，对你所在格的 1 名角色施放。该角色为他的每件物品各掷 1 颗骰：掷出 1、2 或 3，弃掉那件物品。 |
| Death Pact | 死亡契约 | `death_pact` | 1 | EN | 在你即将失去任意条生命时对自己施放。选择另一名角色代替你失去这么多生命。然后你失去 1 点力量和 1 点技巧。 |
| Miser's Grasp | 守财奴之握 | `misers_grasp` | 1 | EN | 当另一名角色试图从你那里拿走物品或随从时，对他施放。抵消该效果，并从该角色那里拿走 1 件物品或 1 名随从。 |
| Mutation | 变异术 | `mutation` | 2 | RB/EN | 随时对自己施放。直到回合结束，你的力量或技巧 +5。 |
| Reclamation | 回收 | `reclamation` | 1 | EN | 在任意一名角色即将抽冒险牌时对其施放。从冒险弃牌堆拿 1 张牌，放到冒险牌堆顶。 |

## M.9 购买牌（24 张）、护符牌（6）、术士任务（6）、地形牌（10）、替代结局（4）
### 购买牌（12 种 × 2，`p_` 前缀；`CATACLYSM_PURCHASE_SAME_AS` 记已收录的同效牌）
| Card | 中文名 | id | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|
| Greatsword | 巨剑 | `p_greatsword` | 2 | =原牌 | 战斗中你的力量 +2。 |
| Bow | 弓 | `p_bow` | 2 | =原牌 | 战斗开始时，你可以掷 1 颗骰，把点数加到你的攻击点数上。每场战斗只能这样做一次。每次使用弓，你须弃掉 1 金币或弃掉这把弓。 |
| Spiked Shield | 尖刺盾 | `p_spiked_shield` | 2 | PL ⚠ | 当另一名角色在战斗中攻击你时，该角色失去 1 条生命。若你在战斗中落败并要失去生命，掷 1 颗骰：掷出 5 或 6，你不失去这条生命。 |
| Map | 地图 | `p_map` | 2 | =原牌 | 在矿坑中掷骰后，将点数 -2。 |
| Shovel | 铲子 | `p_shovel` | 2 | =原牌 | 在地穴中掷骰后，将点数 -2。 |
| Whetstone | 磨刀石 | `p_whetstone` | 2 | EN | 【饰品】若你在战斗中使用武器，你的力量 +1。 |
| Personal Journal | 私人日志 | `p_personal_journal` | 2 | EN | 【饰品】当你用战利品兑换力量或技巧时，所需的点数减 1。 |
| Healer's Kit | 医疗包 | `p_healers_kit` | 2 | RB | 【饰品】当你失去 1 条或更多生命时，可以掷 1 颗骰：掷出 6，防止这次失去的全部生命；掷出 1，弃掉此牌。 |
| Haversack | 背囊 | `p_haversack` | 2 | RU-EN | 【饰品】你可以额外携带 1 件物品。若你失去背囊，须将多出的物品（由你选择）留在你所在的格子上。当你须抛弃、弃掉或以其他方式失去另一件物品时，可以弃掉背囊来取消该效果。 |
| Psychic Crystal | 灵能水晶 | `p_psychic_crystal` | 2 | RB | 灵能战斗中你的技巧 +1。 |
| Crystal Sceptre | 水晶权杖 | `p_crystal_sceptre` | 2 | =原牌 | 你攻击另一名角色时，可以选择进行灵能战斗。被其他角色攻击时不能这样做。 |
| Scroll | 卷轴 | `p_scroll` | 2 | RB | 【饰品】你可以随时弃掉卷轴，获得 1 个法术（若技巧允许）。 |

### 护符牌（`CATACLYSM_TALISMANS`）
| Card | 中文名 | id | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|
| Talisman of Power | 力量护符 | `talisman_of_power` | 1 | RB | 只有持有传说中的护符，你才能进入烈焰谷。你在中域或内域时，力量 +2。 |
| Talisman of Wisdom | 智慧护符 | `talisman_of_wisdom` | 1 | PL ⚠ | 只有持有传说中的护符，你才能进入烈焰谷。你在中域或内域时，技巧 +2。 |
| Talisman of Protection | 守护护符 | `talisman_of_protection` | 1 | PL ⚠ | 只有持有传说中的护符，你才能进入烈焰谷。你在内域时，每回合至多失去 1 条生命。 |
| Talisman of Censure | 谴责护符 | `talisman_of_censure` | 1 | RB | 只有持有传说中的护符，你才能进入烈焰谷。其他角色穿过威能之门时，必须额外掷 2 颗骰。 |
| Spellbound Talisman | 咒缚护符 | `spellbound_talisman` | 1 | RB | 只有持有传说中的护符，你才能进入烈焰谷。你在内域时，除谕令术外，法术对你无效。 |
| False Talisman | 伪护符 | `false_talisman` | 1 | PL ⚠ | 这张护符受到了诅咒！你必须拿取它。在获得另一张护符之前，你不能进入烈焰谷。获得另一张护符后，你可以弃掉伪护符。 |

### 术士任务（id 前缀 `q_cx_`；`CATACLYSM_QUEST_TRIGGER`）
| Card | 中文名 | id | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|
| Witness the Strange | 见识奇观 | `q_cx_witness_strange` | 1 | RB | “你还年轻，对这世界的道理所知甚少。等你亲眼见过真正的奇观再回来找我吧。”任务：每当你遭遇事件，在此牌上放 1 个命运标记。若此牌上有 2 个或更多命运标记，你可以在回合结束时完成此任务。 |
| Champion of the People | 人民的捍卫者 | `q_cx_champion_of_the_people` | 1 | RB | “若你想成为真正的英雄，就必须赢得你所守护之人的心。去见见他们，和他们交谈，证明你配做他们的捍卫者。”任务：每当你拜访陌生人或遭遇居民，在此牌上放 1 个命运标记。若此牌上有 2 个或更多命运标记，你可以在回合结束时完成此任务。 |
| Face Thy Rivals | 直面劲敌 | `q_cx_face_thy_rivals` | 1 | RB | “只有挑战你最强大的对手，才能证明你配得上我所守护的宝藏。”任务：每当你攻击另一名角色，在此牌上放 1 个命运标记。若此牌上有 2 个或更多命运标记，你可以在回合结束时完成此任务。 |
| Hunt Them Down | 猎杀邪物 | `q_cx_hunt_them_down` | 1 | PL ⚠ | “种种可怖之物在世间横行。追踪它们、与之交战，你就能得到你等待已久的东西。”任务：每当你在任何战斗中攻击敌人，在此牌上放 1 个命运标记。若此牌上有 2 个或更多命运标记，你可以在回合结束时完成此任务。 |
| Travel the World | 周游世界 | `q_cx_travel_the_world` | 1 | PL ⚠ | “见识如此之少的人，我怎能慷慨地奖赏他？去吧，等你有故事可讲了再回来。”任务：每当你拜访地点，在此牌上放 1 个命运标记。若此牌上有 2 个或更多命运标记，你可以在回合结束时完成此任务。 |
| Unveil Treasures | 发掘宝藏 | `q_cx_unveil_treasures` | 1 | PL ⚠ | “在时间的尘埃之下，埋藏着你所寻找的东西。去翻遍每一寸土地，直到你找到黄金的光芒。”任务：每当你抽到物品，在此牌上放 1 个命运标记。若此牌上有 2 个或更多命运标记，你可以在回合结束时完成此任务。 |

### 地形牌（`CATACLYSM_TERRAIN`）
| Card | 中文名 | id | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|
| Settlement | 定居点 | `terrain_settlement` | 2 | EN | 拜访定居点：抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。 |
| Outpost | 前哨站 | `terrain_outpost` | 2 | RB/EN | 抽 2 张牌。若此格已有牌，只需补足到 2 张。 / 你在此格与任何生物战斗时，你的攻击骰点数 +2。 |
| Highway | 大道 | `terrain_highway` | 4 | EN | 抽 1 张牌。若此格已有牌，则不抽。 / 你在此格掷移动骰时，可以把点数 +1 或 -1（最低为 1）。 |
| Monastery | 修道院 | `terrain_monastery` | 1 | RB/EN | 依阵营而定。 / 善良：获得 1 点命运。 / 邪恶：失去 1 条生命。 / 中立：你可以支付 1 金币，获得 1 点命运。 |
| Bonefield | 尸骨场 | `terrain_bonefield` | 1 | RB/EN | 依阵营而定。 / 邪恶：获得 1 条生命。 / 善良：失去 1 条生命。 / 中立：你可以支付 1 金币，获得 1 条生命。 |

### 替代结局
| Card | 中文名 | id | # | 来源 | 文字（数据） |
|---|---|---|---|---|---|
| The Eternal Crown | 永恒王冠 | `end_eternal_crown` | 1 | RB/EN | 若角色在谕令王冠上且没有其他角色在场，他必须在自己每个回合开始时施放谕令术：掷 1 颗骰，（1）失去 1 条生命（2）所有角色失去 1 条生命（3–5）其他所有角色失去 1 条生命（6）生命最少的其他所有角色被杀死。若角色在谕令王冠上且有其他角色在场，他必须遭遇该角色，而不是施放谕令术。 |
| Cult of the Damned | 诅咒教团 | `end_cult_of_the_damned` | 1 | RB/EN | ★翻开此牌时，在城市、酒馆、森林、村庄、墓地和礼拜堂各放 1 张居民牌。然后把居民牌堆移出游戏（本局不能再抽新的居民牌）。然后最先到达谕令王冠的角色可以传送到内域以外的任意一格。★本局剩余时间，每名居民都视为力量 4、遭遇编号 2 的邪教徒敌人冒险牌，忽略其原本的文字。居民被杀死时移出游戏，不能作为战利品。★在每名角色的回合开始时，他必须把等同于玩家人数的邪教徒各向危难平原移动 1 格。邪教徒从哨兵格进入中域，从威能之门进入内域。★若有邪教徒到达危难平原，游戏结束，所有角色都输了。★若版图上没有邪教徒了，所有角色都获胜！ |
| Lands of Wonder | 奇迹之地 | `end_lands_of_wonder` | 1 | RB/EN | ★角色遭遇指示抽 1 张或更多冒险牌的格子、抽完规定数量的牌之后，再额外抽 1 张牌加到他所在的格子。★每回合一次，角色遭遇敌人、物品或地点之后，可以掷 2 颗骰：若点数小于或等于他的力量，他拿走那张牌，面朝下放在自己的游戏区，而不是照常保留、弃掉或留在格子上。★每回合一次，角色遭遇事件、陌生人或随从之后，可以掷 2 颗骰：若点数小于或等于他的技巧，他拿走那张牌，面朝下放在自己的游戏区，而不是照常保留、弃掉或留在格子上。★第一个带着 12 张或更多面朝下的牌到达谕令王冠的角色赢得游戏！ |
| The One Talisman | 唯一护符 | `end_one_talisman` | 1 | EN | 开局时，从护符牌堆拿 1 张普通护符放到此牌上，它就是唯一护符。然后把其余所有护符牌放回盒中。每当角色要获得护符时，改为拿取唯一护符：若唯一护符在另一名角色那里，从该角色处拿走；若它正面朝上放在某个格子上，从该格拿走。持有唯一护符的角色力量和技巧各 +2。唯一护符要被弃掉或以其他方式移出游戏时，改为把它抛弃。第一个持有唯一护符到达谕令王冠的角色赢得游戏！ |

`CATACLYSM_DEFAULT_ENDING = 'end_eternal_crown'`（Standard，没有明置 / 暗置图标）、`CATACLYSM_REVEALED_ONLY = [end_lands_of_wonder, end_one_talisman]`、`CATACLYSM_HIDDEN_ONLY = [end_cult_of_the_damned]`、`CATACLYSM_ENDING_USES`（诅咒教团需要居民牌堆，唯一护符需要护符牌堆）。

## M.10 ⚠ 不确定点
1. **遗物符号位置**（见 M.3）：推测值，需要实物或高清版图核对；规则书唯一确定的是废墟 2 个。
2. **69 种牌只有 [PL] 文字**（表中“PL ⚠”）：冒险牌 Chance Meeting、Dead Magic、Rebuilding、Scavenging、Junk Golem、Queen of Ashes、Rusthill Marauders、Undying Horde、Void Demon、Fugitive Demon、Junk Dealer、Order of Josephine、Personal Invitation、Brakwater Diver、Deadlands Survivor、Havenville Recruiter、Rotsnout Dog、Trashtown Thief、Havenville、Meeting Place、Trashtown；遗物 Demon of Decay、Ravenous Wraith、Giant Fly、Rusty Boomstick、Treasure Map、Treasure Chest、Steam Wagon、Orb of Time、Cataclysm Blade、Mysterious Elixir、Haunted Castle、Toxic Spring、Ruined City；居民 26 种（Auctioneer、Master Builder、Mayor、Enchantress、Doctor、Inquisitor、Faerie Caravan、Royal Emissary、Village Mystic、Dark Being、Sage、Gravetender、Enlightened Monk、Wanderer、Cult Leader、Shopkeeper、Old Wizard、Chapelwarden、Swindler、Wagoner、Fortune Teller、Master Healer、Itinerant Priest、Corrupt Chaplain、Monster Hunter、Temple Priest）；购买牌 Spiked Shield；护符 Talisman of Wisdom / Protection、False Talisman；任务 Hunt Them Down、Travel the World、Unveil Treasures；版图格子 Crags、Portal of Power、Warlock's Cave、Cursed Glade、Chasm、Desert、Oasis、Temple、Castle 及五个城镇格（Castle / Forest 有 [EN] 页，Cursed Glade / Desert / Oasis 照片标题可辨认）。效果与 [RU]（有页的）一致，措辞不是官方英文。
3. **英文名只来自 talismanwiki 页面名列表**（没有正文）：Wanderer（Podróżniczka）、Village Mystic（Mistyk，规则书正文提到 “Village Mystic”）、Itinerant Priest、Gravetender、Chapelwarden、Dark Being、Master Builder、Corrupt Chaplain、Rusty Boomstick（Grzmiący Kij）、Unveil Treasures（Odkryj skarby）等——按 [PL] 卡名与页面名一一对应推断。峭壁 5–6 的敌人（PL “trupojady”，技巧 6）英文名未知，暂译“食腐者”。
4. **威能之门“有未完成的术士任务 +2”**：只见于 [PL] 格子文字；规则书只提到“有未完成术士任务时会被术士拦下”（来自收割者的任务规则）。数据按 [PL]（`CATACLYSM_PORTAL_QUEST_PENALTY`）。
5. **护符牌堆是否混入基础版 4 张护符**：规则书说“把 Talisman 卡洗成护符牌堆”；The One Talisman 说“从护符牌堆拿 1 张**普通**护符”。可能指 6 张里的 5 张“传说中的护符”（非伪护符），也可能暗示基础 4 张也洗进去。建议：用大灾变时护符牌堆 = 大灾变 6 张（基础护符牌堆不用），唯一护符从中选 1 张非伪护符；⚠ 推断。
6. **遭遇编号**：Astral Rift（地点）[EN]/[PL] 都写 1，Astral Spirit（陌生人）[PL] 写 1、[EN] 写 4、Ironscale Dragon（力量 7）[PL] 写 3、[EN] 写 2——数据按类型通例取 6 / 4 / 2。Ageless Talisman [RU] 写 1（[RU] 遗物页是复制粘贴的残页），按 [EN] 5。
7. **Orb of Time 是否为饰品**：[PL] 类目 “Drobiazg (Kataklizm)” 收了它，页面正文没印 Drobiazg；数据按饰品。Steam Wagon 不是饰品，但卡面写“不计入携带上限”。
8. **Ancient Lich**：[EN] “discards 3 Spells → 蟾蜍”，[PL]/[RU] “3 张或更多”；数据按后者（弃 4 张以上时 [EN] 没有效果，显然是漏写）。
9. **Market Day**：[RB] 卡图 7 种商品（含 Crystal Sceptre 3G、Whetstone 2G），[PL] 页只列 5 种；数据按 [RB]。
10. **Scavenging Beasts 重印**：先驱者版写“其他战利品”并有“留在这里”，大灾变版 [EN] 写 “1 of your trophies”；按同效重印处理（`scavenging_beasts_k`），文字按大灾变卡面（不能与先驱者文字逐字相同，否则先驱者测试会把它当作未标记的重印）。
11. **替代结局的星号**：Cult of the Damned、Lands of Wonder 的每条在 [RB] 卡图上都有图标（按 ★ 处理）；The One Talisman 没有卡图，[EN] 页没有标记，数据不加 ★。
12. **Cult of the Damned 的“森林”**：放居民的格子是 City、Tavern、**Forest**、Village、Graveyard、Chapel（不是城堡），[EN]/[PL]/[RB] 一致，照录。邪教徒向危难平原移动的路径（外域沿哪个方向走到哨兵）卡面没说，建议走最短路径（⚠ 推断）。
13. **Black Knight 角色的“威吓”**：“停在有其他角色的格子或其他角色停在你的格子时”，与遭遇角色是否同时发生没说；按额外可选效果处理。
14. **中文名**：Denizen = 居民，Remnant = 遗物，Trinket = 饰品，Settlement = 定居点，Outpost = 前哨站，Highway = 大道，Monastery = 修道院，Bonefield = 尸骨场，Frozen Spire = 冰霜尖塔，Mutant's Den = 变异者巢穴，Lich = 巫妖，Snowbeast = 雪兽，Blightwood = 荒木林，Ashfield = 灰烬原，Brakwater = 咸水镇，Havenville = 天佑镇，Trashtown = 垃圾镇，Barrowtown = 坟丘镇，Rusthill = 锈丘。

## M.11 实现要点（需要引擎改动）
- **数据接入**：`src/data/index.ts` 加 `CATACLYSM_CARDS` / `CATACLYSM_CHARACTERS` 和 PACKS 条目。新 DeckId `'remnant'`（不洗进任何牌堆，开局按 `CATACLYSM_REMNANT_SPACES` 面朝下摆放，其余回盒；拾荒者开局再拿 5 张进冒险弃牌堆）、`'denizen'`（独立牌堆 + 弃牌堆；Alchemist 洗回）；新 CardType `'denizen'`。`kindOf()`（src/engine/stats.ts）要把 **`_k`** 加进重印后缀（giant_fly_k、scavenging_beasts_k、rune_gate_k）。`CardSub` 若加 `'demon' | 'undead' | 'outlaw'`，把 `CATACLYSM_SUBTYPE`（和先驱者的 `HARBINGER_SUBTYPE`）迁到 `sub`。
- **换版图**：开局选“大灾变版图”时，`SPACE` 里 o0–crown 改用 `CATACLYSM_SPACES`（同 id）。`BRIDGE`、`PORTAL`、`PLAIN`、`VALLEY`、木筏正对面表都不变；角色起始格和写死格子 id 的常量经 `CATACLYSM_FROM_BASE` 转换（黑骑士格已不存在 → 相关效果作废）。引擎按 kind 判断的地方：`cx_` kind 先查 `CATACLYSM_KIND_BASE` 当作同名基础格（例如“传送到神殿”“威能之门”判定、酒馆 6 摆渡、矿坑 / 地穴目的地）。默认结局强制 `CATACLYSM_DEFAULT_ENDING`（大灾变版图的王冠没有谕令术，`CATACLYSM_CROWN_USES_ENDING`）。
- **格子效果**：城镇格（抽居民 + 拜访；墓地 / 礼拜堂先按阵营失命）；森林 / 峭壁新表（迷路时“弃 1 随从 / 物品或失去下一回合”二选一；5–6 打力量 6 / 技巧 6 的敌人，胜得 1 技巧 / 力量）；哨兵 = 力量 / 技巧 8 敌人（`CATACLYSM_SENTINEL`，玩家选战斗或灵能战斗）；威能之门有未完成任务 +2、谴责护符持有者以外的人多掷 2 颗骰（3 或 4 颗骰之和与属性比较）；诅咒林地禁用物品 / 随从 / 法术（不止魔法物品）；深渊弃 1 物品或随从；沙漠失 1 命 + 补到 2 张；绿洲回 1 命 + 补到 1 张；术士洞穴改为抽任务卡（可弃旧换新、同时 1 张）；神殿新 2d6 表（没有获得护符的结果）；内域五格见 M.2。
- **居民系统**：`state.denizens: Record<spaceId, cardId[]>` + 居民牌堆 / 弃牌堆。拜访流程：抽 1 加到格子 → 选 1 拜访 → 结算 → 按特质（`CATACLYSM_DENIZEN_TRAITS` vs 所在格子名字，`'any'` 永留，`[]` 必弃）决定留 / 弃；`CATACLYSM_DENIZEN_HOME`（要弃时移到指定格 / 洗回）、`CATACLYSM_DENIZEN_REVISIT`（付 1 金币再拜访）、`CATACLYSM_DENIZEN_MOVES`（船夫 / 车夫拜访后移动）。地形放上 / 移除时清空该格居民；Apocalypse Storm 也弃居民。商店类（铁匠、店主、治疗大师、咸水镇商队、集市日）价目在 `CATACLYSM_SHOP_PRICES`。“按某格的掷骰结果”类旧牌改为拜访该格居民；“拜访某格的某人”可拜访同名居民（神秘人 `dz_village_mystic`、医生、女魔法师、铁匠……）。其他需要代码的居民：拍卖（秘密出价）、建筑大师（每 2 金放地形）、镇长（战利品换金、遣返他人、去城堡）、王室女使（搜居民牌堆、+2）、算命师（看冒险牌堆顶 4 张、下回合 −1）、妖精商队（向右传递）、掘墓人 / 守墓人 / 教团首领等按阵营。
- **遗物**：角色停在有面朝下遗物的格子，先翻开（翻开即视为冒险牌，参与本格遭遇顺序）再决定遭遇格子或角色；遗物弃到冒险弃牌堆；Scavenger 能力。
- **饰品**：`CATACLYSM_TRINKETS` 不占携带上限（Steam Wagon 也不占）；Haversack +1 上限且可弃掉抵消一次失去物品；Healer's Kit（失命时掷 6 免伤、1 弃掉）。
- **护符牌堆**：`'talisman'` 牌堆在大灾变时换成 `CATACLYSM_TALISMANS`（面朝下、弃牌堆洗回）；`hasTalisman()` 要认这 5 张“传说中的护符”和 Ageless Talisman，但**不认伪护符**（伪护符必须拿取、获得别的护符后才可弃掉）。各护符效果：力量 / 智慧（中域、内域 +2）、守护（内域每回合至多失 1 命）、谴责（他人过威能之门 +2 骰）、咒缚（内域免疫法术，谕令术除外）、不朽（有人在王冠时 +5 / +5）。Bard 6 / Swindler 6 / Haunted Castle 12 / Treasure Chest 5–6 给护符。
- **术士任务**：`'quest'` 牌堆在大灾变时用 6 张新任务（命运标记计数制，`CATACLYSM_QUEST_TRIGGER`，≥ `CATACLYSM_QUEST_TOKENS` 后回合结束可完成 → 传送回术士洞穴得护符）；Bard 4–5 让所有角色可接任务。
- **地形牌**：与火焰之地 / 先驱者共用 `'terrain'`；新地形：定居点（抽居民，`CATACLYSM_DENIZEN_TERRAIN`）、前哨站（补到 2 张、自己攻击 +2）、大道（移动骰 ±1）、修道院 / 尸骨场（按阵营）。放地形的牌见 `CATACLYSM_PLACES_TERRAIN`。
- **敌人特殊效果**：抽到时放到绿洲 / 森林并让玩家放物品 / 随从过去（`CATACLYSM_PLACED_ON_DRAW`；Queen of Ashes / Blightwood Rabble 按格上物品 / 随从数 +攻击，击败你时抛弃 1 件）；3 颗骰攻击的 Blightwood Terror / Abomination Wraith（`CATACLYSM_THREE_DICE`，胜得 2 属性不作战利品）；Ancient Lich（抽到时全员弃法术按张数受罚）；Aeon Demon（击败后从弃牌堆选 1 事件遭遇）；Void Demon（按较弱属性强制战斗方式，属性标记存放 / 取回）；Junk Golem（力量 = 全场物品数，胜则拿别人 1 物品）；Ironscale Dragon（击败后掷骰 4–6 改平局，1–3 拿盔甲）；Mongrel Sprite（付 1 金回避得 1 命运）；Undying Horde（全员把力量战利品放到格子上）；Rusthill Marauders（弃 1 张地点）；Demon of Decay / Ravenous Wraith（遭遇时弃物品 / 随从）。
- **其他牌**：Dead Magic（3 轮禁法术 / 魔法物品）；Ancient Vault；Chance Meeting；Orb of Time（额外回合、轮流传递）；Toxic Spring（属性标记池）；Trashtown / Havenville（收弃牌堆物品 / 随从 + 放定居点）；Meeting Place（4 名居民）；Rotsnout Dog / Trashtown Thief / Havenville Recruiter（回合开始从冒险弃牌堆顶拿牌）；Brakwater Diver（渡河掷骰）；Barrowtown Hunter（移动到本区域有敌人的格）；Broken Weapon / Armour（在城市 / 村庄 / 城堡付 1 金换购买牌堆武器 / 盔甲）；Broken Relic（截取别人抽到的物品）；Personal Invitation（重抽居民）；Treasure Map（抽到物品时攒金）。法术：Death Pact（转嫁失命）、Miser's Grasp（反抢）、Curse of Rust、Blink、Astral Journey、Arcane Construction、Reclamation、Mutation。
- **角色**：
  - Arcane Scion（城市，2 法术）：停在角色格可偷看法术并拿 1 法术或魔法物品；任何人获得技巧时自己可得 1 法术；掷骰后弃 1 法术 / 魔法物品 ±1（每次掷骰一次）。
  - Barbarian（峭壁，开局巨剑）：不能有法术、法术无效（谕令术除外，`CATACLYSM_NO_SPELLS`）；灵能战斗落败失命时 4–6 免伤；拜访峭壁可改为回 1 命或 1 命运。
  - Black Knight（城堡 m1，开局尖刺盾）：与其他角色同格时可威吓（付 1 金或失 1 命）；拜访城堡可改为回满生命（大灾变城堡是居民格，这一条代替抽居民）。
  - Mutant（森林）：开局掷骰加成（`MUTANT_START_BONUS`）；回合开始生命 ≥2 可失 1 命变异（`MUTANT_MUTATION_TABLE`，2d6）；变蟾蜍时可改为失 1 命。
  - Scavenger（废墟）：开局 5 张遗物进冒险弃牌堆；携带无上限；所有物品视为遭遇编号 1；回合结束可藏 1 件物品（不可被夺）；移动骰 1 可改为拾荒（拿冒险弃牌堆顶的物品并结束回合）。
- **结局**：永恒王冠（独自在王冠每回合掷谕令术表 `ETERNAL_CROWN_CHART`，有他人则遭遇角色）；诅咒教团（暗置：6 格放居民后移走居民牌堆，居民全变力量 4 邪教徒 `CULT_CULTIST`，每回合按玩家数推进邪教徒，到危难平原全员输，清光全员赢——合作结局）；奇迹之地（明置：抽牌格多抽 1 张；每回合一次 2d6 ≤ 力量 / 技巧可把遭遇的牌面朝下收走；带 `LANDS_OF_WONDER_GOAL` 张到王冠获胜）；唯一护符（明置：只留 1 张护符，谁获得护符都改为夺取它，+2 / +2，带着到王冠获胜；需要护符牌堆 `CATACLYSM_ENDING_USES`）。
- **美术**：版图需要大灾变版图扫描（现有 playmat 里没有，见 docs/expansions.md）；新卡约 150 张（冒险 41 + 遗物 20 + 居民 40 + 法术 8 + 新购买牌 3 + 护符 6 + 任务 6 + 地形 5 + 角色 5），重印牌不出图。

# Part N — The Nether Realm / The Deep Realms / 促销卡（Promo）

> 调研日期：2026-12-01。实现文件：`src/data/nether_realm.ts`（pack `'nether_realm'`）、`src/data/deep_realms.ts`（pack `'deep_realms'`）、`src/data/promo.ts`（pack `'promo'`）；测试 `test/nether_realm.test.ts`、`test/deep_realms.test.ts`、`test/promo.test.ts`。`src/data/index.ts` 尚未接入，引擎未实现。

**来源**
| 标记 | 来源 | 用途 |
|---|---|---|
| [RB] | Nether Realm POD 规则单（1j1ju.com PDF，4 页）；**Lost Realms 规则单**（Pegasus 2019 合订本，4 页，`talisman-research/rulebooks_pdf/lost_realms/rulebook.pdf`，文本提取 + 页面渲染） | 组件、冥界牌堆用法、3 张冥界结局卡图全文、深渊国度 6 格全文、摆放图（第 3 页）、移动 / 统治者 / 陷阱规则、6 张深渊卡图（Jinx、Falling Slab、Turncoat、Rat Pack、Sphinx of Khayu、Turing's Enigma） |
| [EN] | talismanwiki.com（Wayback 存档）：冥界 23 页、深渊 6 页、促销 2 页 | 英文卡面文字 |
| [PL] | wiki.magiaimiecz.eu（Galakta 官方波兰语译本）：《Puszka Pandory》39 页、《Krainy Odmętów》44 页、《Karty promocyjne》2 页 | 张数、遭遇编号、数值；**EN 缺页牌的唯一官方文字** |
| [RU] | Talisman Digital Edition 俄语 wiki（39 + 44 + 4 页） | 牌堆归属（Карта Моста / Туннеля）、卡图文件名（英文名）、交叉核对 |
| [5e] | 本文 Part B 记录的 5 版 Reaper Classic 英文原文 | Instructor、Doppelganger |
| [IMG] | 本项目 `art-src/board/city.png`、`dungeon.png` 扫描 | 深渊国度与城市 / 地下城相邻格的判读 |

## N.1 The Nether Realm：组件 [RB]
36 张冥界牌（Nether Card，卡背带冥界符号）、3 张替代结局卡。没有角色、版图、法术。张数 = [PL] 清单（39 页 = 36 + 3，每种 1 张）= [RU] 39 页。

## N.2 冥界：规则要点 [RB]
- **冥界牌堆**只在使用本扩展三张替代结局之一时洗混、面朝下放在版图旁（`NETHER_DECK_NEEDS_ENDING`）。适用于冒险牌的能力和效果，在冥界牌被抽出并放上版图后同样适用于它。
- **替代结局通用规则**（与其他扩展相同）：开局随机取 1 张结局正面朝上放在谕令王冠；王冠上的角色必须遭遇结局卡、不能施放谕令术、不能遭遇其他角色（除非卡上另有说明）；内域生物和结局卡不受法术影响、不能回避；王冠上的角色不能移动；有人抵达王冠后，任何被杀死的角色直接出局。**带星标（★）的条目影响所有角色**，不论身处哪个区域。
- **三张结局**（`NETHER_ENDING_RULES`）：
  - **潘多拉魔盒**（标准）：第一个抵达王冠的角色封闭入口（之后试图进入的角色被抛到危难平原），全场此后不能恢复 / 获得生命；他拿 6 × 场上角色数 张冥界牌叠在面前，每回合从顶上拿 6 张逐张对其他任意角色使用（如同对方刚抽到）。其他角色全死 → 他获胜；牌叠用完仍有人活着 → 他被杀死，所有存活者共享胜利。
  - **试炼长廊**（明置）：开局内域每格 1 张、王冠 2 张面朝下冥界牌。进入内域的角色在遭遇每格前先遭遇格上的牌；未能成功遭遇则回合立即结束、下回合重来（可折返，折返途中无视冥界牌，[PL] 补充“包括危难平原上那张”）；成功后补 1 张面朝下的新牌。第一个闯过（成功遭遇王冠上的牌，[PL]）并抵达王冠者获胜。
  - **狩猎**（明置）：开局把结局卡和冥界牌堆放在版图旁。每次抽冒险牌时可弃掉其中 1 张改抽 1 张冥界牌（必须遭遇）；被击败的冥界敌人被兑换或弃掉时不进弃牌堆，而是面朝下留在游戏区；角色死亡也保留（面朝下的和战利品）。第一个持有 4 个或更多被击败冥界敌人并抵达王冠者获胜。

## N.3 冥界牌（36 张，36 种）
类型：事件 6、随从 2、敌人 28（龙 8、灵体 8、怪物 8、构装体 3、邪教徒 1）。“= 原牌”是与已收录扩展同名同效的重印，id 加 `_n`，中文名 / 文字 / 数值照抄原牌（`NETHER_REPRINTS`，13 张）。

| English | 中文名 | id | 类型 | 数值 | 编号 | 张数 | 文字来源 |
|---|---|---|---|---|---|---|---|
| Aerochanter | 风咒师 | `aerochanter` | Event |  | 1 | 1 | [EN] |
| Hydrochanter | 水咒师 | `hydrochanter` | Event |  | 1 | 1 | [PL]⚠ |
| Pyrochanter | 火咒师 | `pyrochanter` | Event |  | 1 | 1 | [PL]⚠ |
| Necrochanter | 死咒师 | `necrochanter` | Event |  | 1 | 1 | [PL]⚠ |
| Goblin Baby | 哥布林婴儿 | `goblin_baby` | Event |  | 1 | 1 | [PL]⚠ |
| Fate Bound | 命运既定 | `fate_bound_n` = `fate_bound` | Event |  | 1 | 1 | 原牌 |
| Nether Bane | 冥界祸灵 | `nether_bane` | Follower |  | 1 | 1 | [PL]⚠ |
| Deathstalker | 死亡追猎者 | `deathstalker_n` = `deathstalker` | Follower |  | 1 | 1 | 原牌 |
| Arcane Dragon | 奥术龙 | `arcane_dragon` | Enemy – Dragon | C 8 | 3 | 1 | [EN] |
| Nether Wyrm | 冥界巨龙 | `nether_wyrm` | Enemy – Dragon | C 5 | 3 | 1 | [EN] |
| Temple Drake | 神庙幼龙 | `temple_drake` | Enemy – Dragon | S 9 | 2 | 1 | [EN] |
| Wrathborn Wyvern | 怒生飞龙 | `wrathborn_wyvern` | Enemy – Dragon | S 5 | 2 | 1 | [EN] |
| Mist Dragon | 雾龙 | `mist_dragon_n` = `mist_dragon` | Enemy – Dragon | C 7 | 3 | 1 | 原牌 |
| Nether Drake | 冥界幼龙 | `nether_drake_n` = `nether_drake` | Enemy – Dragon | C 6 | 3 | 1 | 原牌 |
| Dragon Toad | 龙蟾 | `dragon_toad_n` = `dragon_toad` | Enemy – Dragon | S 1 | 2 | 1 | 原牌 |
| Storm Dragon | 风暴龙 | `storm_dragon_n` = `storm_dragon` | Enemy – Dragon | S 8 | 2 | 1 | 原牌 |
| Boukha | 布卡 | `boukha` | Enemy – Spirit | C 8 | 3 | 1 | [EN] |
| Glimmer | 微光魅影 | `glimmer` | Enemy – Spirit | C 6 | 3 | 1 | [PL]⚠ |
| Nether Torment | 冥界苦魂 | `nether_torment` | Enemy – Spirit | C 5 | 3 | 1 | [PL]⚠ |
| Titan Wraith | 泰坦亡灵 | `titan_wraith` | Enemy – Spirit | C 13 | 3 | 1 | [PL]⚠ |
| Changeling | 换生灵 | `changeling` | Enemy – Spirit | C ? | 3 | 1 | [PL]⚠ |
| Sepulchre Spectre | 墓窟怨灵 | `sepulchre_spectre_n` = `sepulchre_spectre` | Enemy – Spirit | C 1 | 3 | 1 | 原牌 |
| Nightmare | 梦魇 | `nightmare_n` = `nightmare` | Enemy – Spirit | C ? | 3 | 1 | 原牌 |
| Dark Fey | 黑暗妖精 | `dark_fey_n` = `dark_fey` | Enemy – Spirit | C 2 | 3 | 1 | 原牌 |
| Atlas Ogre | 擎天食人魔 | `atlas_ogre` | Enemy – Monster | S 12 | 2 | 1 | [EN] |
| Blink | 闪袭怪 | `blink` | Enemy – Monster | S 5 | 2 | 1 | [EN] |
| Crail | 克雷尔 | `crail` | Enemy – Monster | S 7 | 2 | 1 | [PL]⚠ |
| Mist Giant | 雾巨人 | `mist_giant` | Enemy – Monster | S 8 | 2 | 1 | [PL]⚠ |
| Nether Blight | 冥界疫魔 | `nether_blight` | Enemy – Monster | S 6 | 2 | 1 | [PL]⚠ |
| Polymorph | 变形怪 | `polymorph` | Enemy – Monster | S ? | 2 | 1 | [PL]⚠ |
| Basilisk | 蛇怪 | `basilisk_n` = `basilisk` | Enemy – Monster | S 2 | 2 | 1 | 原牌 |
| Mimic | 拟形怪 | `mimic_n` = `mimic` | Enemy – Monster | S ? | 2 | 1 | 原牌 |
| Poldhu | 波尔杜 | `poldhu` | Enemy – Construct | S 9 | 2 | 1 | [PL]⚠ |
| Nether Golem | 冥界魔像 | `nether_golem` | Enemy – Construct | C ?（≥1） | 3 | 1 | [PL]⚠ |
| Flesh Golem | 血肉魔像 | `flesh_golem_n` = `flesh_golem` | Enemy – Construct | S ?（≥1） | 2 | 1 | 原牌 |
| Wrathborn Witch | 怒生女巫 | `wrathborn_witch_n` = `wrathborn_witch` | Enemy – Cultist | C 4 | 3 | 1 | 原牌 |

- 掷骰定形态（`NETHER_FORMS`）：Changeling 1–2 巫魔 C11 / 3–4 沼泽怨鬼 C9 / 5–6 附身幽影 C7（[PL] Wiedźmowy demon / Bagienny potępieniec / Widmo opętania，[RU] Проклятый демон / Болотный фантом / Пугающий призрак，英文原名未见）；Polymorph 1–2 山丘巨人 S10 / 3–4 冰霜食人魔 S8 / 5–6 哥布林蛮兵 S6。
- 战斗钩子提示见 `NETHER_COMBAT_HOOKS`；数值不固定的敌人见 `NETHER_VARIABLE_STAT`；喷吐龙 `NETHER_BREATH`（Arcane Dragon、Nether Wyrm、Storm Dragon）。

## N.4 冥界替代结局（3）
| Ending | 中文名 | id | Variant | 要点 |
|---|---|---|---|---|
| Pandora's Box | 潘多拉魔盒 | `end_pandoras_box` | Standard | 见 N.2；文字 [EN] = [RB] = [PL] |
| The Gauntlet | 试炼长廊 | `end_the_gauntlet` | Revealed | [EN] 页缺获胜句，按 [RB] 卡图补“The first character to survive The Gauntlet and reach the Crown of Command wins the game!” |
| The Hunt | 狩猎 | `end_the_hunt` | Revealed | [RB] 卡图多一句“At the start of the game, place this card at the side of the board with the Nether deck.”、缺“死亡也保留”；[EN] 缺获胜句；数据合并三者 |

`NETHER_REVEALED_ONLY = ['end_the_gauntlet', 'end_the_hunt']`、`NETHER_HIDDEN_ONLY = []`。

## N.5 The Deep Realms：组件 [RB]
2 张国度卡（Realm Card：亡灵领主领域 Wraith Lord's Domain、鼠后巢穴 Rat Queen's Lair，共 6 格）、20 张桥牌（Bridge）、20 张隧道牌（Tunnel）。卡牌带深渊符号（提灯）。**必须同时使用城市和地下城扩展**（`DEEP_REALMS_REQUIRES`）。

**张数核对（21 / 19 → 20 / 20）**：覆盖统计按 [RU] 分类计数时把巨鼠（Giant Rat）两张都算进了桥牌堆。[RU] 巨鼠页同时属于 “Карта Моста” 和 “Карта Туннеля”，[PL] 写 “2 w Krainy Odmętów”，拆成桥、隧道各 1 张后正好 20 / 20（其余牌的牌堆归属唯一）。吊闸（Portcullis）隧道 2 张。

## N.6 深渊国度：规则要点 [RB]
- **开局**：在城市、地下城之后摆：两张国度卡放在地下城与城市版图之间（亡灵领主领域靠地下城、鼠后巢穴靠城市）；桥牌堆面朝下放在骷髅通道与鼠道之间；隧道牌堆放在国度卡旁；王座厅放 3 张随机宝藏牌、鼠巢放军械库和魔法商行各 2 张随机牌，都正面朝上（`DEEP_REALMS_LOOT`）。
- **区域**：两个国度各算一个独立区域（谕令术、法术、“按区域”的效果都如此）→ RegionId `'rat_lair'`、`'wraith_domain'`。国度里不能遭遇其他角色，只能按格子指示行动。地形牌、法术牌、各种标记（火域标记、龙鳞、角色标记等）不能放到国度格上，忽略这类效果。
- **国度加成**：鼠后巢穴里遭遇的、名字带 “Rat” 的敌人战斗时力量 +1（中文名都带“鼠”，`isRatEnemy`）；亡灵领主领域里遭遇的灵体灵能战斗时技巧 +1（`DEEP_REALMS_BONUS`）。
- **进入**：从城市相邻格沿箭头移入鼠道或旧下水道；从地下城相邻格沿箭头移入骷髅通道或地下墓穴。进入国度后立即结束移动。
- **移动**：在国度里，每回合掷移动骰之前必须选择 **逃离（Escape）** 或 **继续深入（Press On）**：
  - 逃离：照常掷骰，逆箭头直接移入相邻区域（城市 / 地下城）并按该区域规则走完点数（`DEEP_REALMS_ESCAPE_TO`）。规则单示例：酒馆女侍在骷髅通道逃离，掷骰后走进地下城（先到相邻的隧道格再继续）。
  - 继续深入：不掷骰，按格子执行（`DEEP_REALMS_PRESS_ON`）。
- **鼠道 / 骷髅通道（桥）**：遭遇时从桥牌堆抽 2 张正面朝上放到此格（即使已有牌）；回合结束把格上所有牌洗回桥牌堆。继续深入 = 过桥到对面一格（鼠道 ↔ 骷髅通道）。
- **旧下水道 / 地下墓穴（隧道）**：进入时立即拿隧道牌堆顶 3 张面朝下叠在面前。继续深入且还有牌 → 翻开并遭遇最上面一张；没牌了 → 沿箭头前进到鼠巢 / 王座厅。有牌时不能遭遇此格上的冒险牌；遭遇并移除最后一张后，回合结束前遭遇此格上的所有牌。逃离或以其他方式离开此格时弃掉剩余隧道牌。
- **鼠巢**：不能拿格上的物品，改为与鼠后战斗（不能回避；随从、法术、物品不能代战）。鼠后力量 3，鼠巢上每有 1 件物品 +1。胜：从剩余物品中任拿 1 件，然后传送到外域任意格。败：除失命外随机抛弃 1 件物品。平局或落败：移到城市的老鼠路（c11），回合结束。
- **王座厅**：不能拿格上的宝藏牌，改为与亡灵领主灵能战斗（同上限制）。技巧 4，每张宝藏牌 +1。胜：任拿 1 张宝藏牌后传送到外域任意格。败：除失命外失去 1 点技巧，并从宝藏牌堆随机拿 1 张正面朝上放到王座厅。平局或落败：移到地下城的黑暗大厅（d14），回合结束。
- **桥牌 / 隧道牌**：适用于冒险牌的能力和效果，在被抽出并放上版图后同样适用。被弃掉时洗回各自的牌堆（`DEEP_REALMS_RESHUFFLE_ON_DISCARD`）。
- **陷阱（Trap）**：卡面效果上方印 “Trap” 关键字。不能用特殊能力或效果无视 / 避开遭遇陷阱，除非该能力明确写了对陷阱有效。数据：文字前加 `【陷阱】`（`TRAP`），列表 `DEEP_REALMS_TRAPS`（6 种 7 张）；对陷阱有效的只有陷阱匠、骨钥匙（`DEEP_REALMS_TRAP_IGNORE`）。

## N.7 深渊国度：格子与连接
| id | English | 中文名 | 区域 | 格子文字 [RB] | 网格 gx,gy |
|---|---|---|---|---|---|
| `x1` | Rat Run | 鼠道 | `rat_lair` | Draw 2 Cards: Draw 2 cards from the Bridge deck, even if there are already any cards on this space. At the end of your turn, shuffle all cards on this space into the Bridge deck. | 2,0（占 2 列） |
| `x2` | Old Sewers | 旧下水道 | `rat_lair` | Search The Tunnels: Take the top 3 Tunnel cards and put them in a stack in front of you. Encounter the top card of your stack each turn until you have no cards remaining. / Rats add 1 to their Strength | 3,1 |
| `x3` | Rat's Nest | 鼠巢 | `rat_lair` | Fight the Rat Queen: You must fight the verminous Rat Queen in battle. She has a Strength of 3 and adds 1 for each Object on this space. / Rats add 1 to their Strength | 2,1 |
| `x4` | Skull Passage | 骷髅通道 | `wraith_domain` | 同鼠道 | 0,0（占 2 列） |
| `x5` | Catacombs | 地下墓穴 | `wraith_domain` | 同旧下水道 / Spirits add 1 to their Craft | 0,1 |
| `x6` | Throne Room | 王座厅 | `wraith_domain` | Fight the Wraith Lord: You must fight the Wraith Lord in psychic combat. He has a Craft of 4 and adds 1 for each Treasure card on this space. / Spirits add 1 to their Craft | 1,1 |

“Rats / Spirits add 1”是印在国度卡下排的横幅（[PL] 只出现在旧下水道 / 鼠巢、地下墓穴 / 王座厅页），规则对整个国度生效。网格是专用标签页的 4 × 2（`DEEP_REALMS_GRID`、`DEEP_REALMS_SPAN`），按实物摆放：左卡亡灵领主领域、右卡鼠后巢穴，上排是两张卡的桥格，桥牌堆在两格之间。

**与城市 / 地下城的连接**（`DEEP_REALMS_LINKS`，反查 `DEEP_REALMS_ENTRANCES`）[RB][IMG] ⚠：
| 国度格 | 相邻格 | 判读依据 |
|---|---|---|
| 鼠道 `x1` | 城市 北侧小巷 `c15` | 摆放图：鼠后巢穴卡右侧是城市版图下臂的左缘（底部可见 Rogues' Guild “Visit the Rogue Chaplain…” 文字框）；左缘自上而下是北侧小巷、盗贼巷、无赖公会 |
| 旧下水道 `x2` | 城市 盗贼巷 `c14` | 同上，下排 |
| 骷髅通道 `x4` | 地下城 隧道 `d8` | 摆放图：亡灵领主领域卡左侧是地下城横臂的右缘（可见 “CAVERN” 与 “…CHAMBER” 文字框）；右缘自上而下是隧道 d8、洞窟 d9、宝藏室 d29 |
| 地下墓穴 `x5` | 地下城 洞窟 `d9` | 同上，下排；移动示例 B 点（从骷髅通道逃离后往下走进 “C…” 格）与 d8 → d9 一致 |

## N.8 桥牌（20 张，19 种）
| English | 中文名 | id | 类型 | 数值 | 编号 | 张数 | 文字来源 |
|---|---|---|---|---|---|---|---|
| Falling Slab | 坠石 | `falling_slab` | Event |  | 1 | 1 | [RB] |
| Turncoat | 叛徒 | `turncoat` | Event |  | 1 | 1 | [RB] |
| The Geminax | 双子魔 | `geminax` | Event |  | 1 | 1 | [PL]⚠ |
| Akbar's Revenge | 阿克巴的复仇 | `akbars_revenge` | Place |  | 6 | 1 | [EN] |
| Jinx | 扫把星 | `jinx` | Follower |  | 1 | 1 | [RB] |
| Trapsmith | 陷阱匠 | `trapsmith` | Follower |  | 5 | 1 | [PL]⚠ |
| Dragon Wraith | 龙亡灵 | `dragon_wraith` | Enemy – Dragon | C 7 | 3 | 1 | [EN] |
| Zombie Knight | 僵尸骑士 | `zombie_knight` | Enemy – Undead* | S 4 | 2 | 1 | [PL]⚠ |
| Vampire Bats | 吸血蝠群 | `vampire_bats_bridge` | Enemy – Animal | C 2 | 3 | 1 | 同 `vampire_bats` [PL]⚠ |
| Crawling Slime | 爬行软泥 | `crawling_slime_bridge` | Enemy – Elemental | S 6 | 2 | 1 | 同 `crawling_slime` [PL]⚠ |
| City Rat | 城市鼠 | `city_rat_e` = `city_rat` | Enemy – Animal | S 1 | 2 | 1 | 原牌 [PL] |
| Giant Rat | 巨鼠 | `giant_rat_e` = `giant_rat` | Enemy – Animal | S 3 | 2 | 1 | 原牌 [PL] |
| Sneakthief | 潜行贼 | `sneakthief_e` = `sneakthief` | Enemy – Cultist | C 3 | 3 | 1 | 原牌 [PL] |
| Cave Troll | 洞穴巨魔 | `cave_troll_e` = `cave_troll` | Enemy – Monster | S 6 | 2 | 1 | 原牌 [PL] |
| Wraith | 亡灵 | `wraith_e` = `wraith` | Enemy – Spirit | C 5 | 3 | 1 | 原牌 [PL] |
| Shadowsoul | 影魂 | `shadowsoul_e` = `shadowsoul` | Enemy – Spirit | C 1 | 3 | 1 | [EN] |
| Broken Sword | 断剑 | `broken_sword_e` = `broken_sword` | Object |  | 5 | 1 | 原牌 [PL] |
| Chest | 箱子 | `chest_e` = `chest` | Object |  | 5 | 1 | 原牌 [PL] |
| Tome of Ages | 万古之书 | `tome_of_ages` | Magic Object |  | 5 | 1 | [PL]⚠ |
| Pharaoh's Crown | 法老之冠 | `pharaohs_crown_e` = `pharaohs_crown` | Magic Object |  | 5 | 1 | [EN] |

## N.9 隧道牌（20 张，19 种）
| English | 中文名 | id | 类型 | 数值 | 编号 | 张数 | 文字来源 |
|---|---|---|---|---|---|---|---|
| Sphinx of Khayu | 卡尤的斯芬克斯 | `sphinx_of_khayu` | Event |  | 1 | 1 | [RB] |
| Turing's Enigma | 图灵之谜 | `turings_enigma` | Event |  | 1 | 1 | [RB] |
| Portcullis | 吊闸 | `portcullis` | Event |  | 1 | 2 | [PL]⚠ |
| Sliding Walls | 移墙 | `sliding_walls_tunnel` | Event |  | 1 | 1 | 同 `sliding_walls` [PL]⚠ |
| Rat Pack | 鼠群 | `rat_pack` | Enemy – Animal | S ? | 2 | 1 | [RB] |
| Plague Rat | 瘟疫鼠 | `plague_rat` | Enemy – Animal | S 5 | 2 | 1 | [PL]⚠ |
| Void Minotaur | 虚空牛头人 | `void_minotaur` | Enemy – Monster | S 5 | 2 | 1 | [PL]⚠ |
| Will o' the Wisps | 鬼火 | `will_o_the_wisps` | Enemy – Spirit | C ? | 3 | 1 | [PL]⚠ |
| Harbinger Wraith | 先驱亡灵 | `harbinger_wraith` | Enemy – Spirit | C 6 | 3 | 1 | [PL]⚠ |
| Rage Demon | 狂怒恶魔 | `rage_demon` | Enemy – Demon* | C 3 | 3 | 1 | [PL]⚠ |
| Giant Rat | 巨鼠 | `giant_rat_u` = `giant_rat` | Enemy – Animal | S 3 | 2 | 1 | 原牌 [PL] |
| Living Statue | 活雕像 | `living_statue_u` = `living_statue` | Enemy – Construct | S 5 | 2 | 1 | 原牌 [PL] |
| Tomb Warden | 墓穴守卫 | `tomb_warden_u` = `tomb_warden` | Enemy – Spirit | C 7 | 3 | 1 | 原牌 [PL] |
| Feral Pet | 野化宠物 | `feral_pet_u` = `feral_pet` | Enemy – Animal | S 3 | 2 | 1 | 原牌 [PL] |
| Crypt Wyvern | 墓穴飞龙 | `crypt_wyvern_u` = `crypt_wyvern` | Enemy – Dragon | C 5 | 3 | 1 | [EN] |
| Dracolich | 龙巫妖 | `dracolich_u` = `dracolich` | Enemy – Dragon | C 10 | 3 | 1 | [EN] |
| Skeleton Key | 骨钥匙 | `skeleton_key` | Object |  | 5 | 1 | [PL]⚠ |
| Horn of Dread | 恐惧号角 | `horn_of_dread` | Magic Object |  | 5 | 1 | [PL]⚠ |
| Stygian Talisman | 冥河护符 | `stygian_talisman` | Magic Object |  | 5 | 1 | [PL]⚠ |

`*` 子类型 Undead / Demon 不在 `CardSub` 里，数据不写 `sub`，记在 `DEEP_REALMS_SUBTYPE`（与先驱者 `HARBINGER_SUBTYPE` 同法）。“= 原牌”是重印：桥牌堆加 `_e`、隧道牌堆加 `_u`（`DEEP_REALMS_REPRINTS`，15 张）；“同 `x`”是同名同文但子类型 / 关键字不同的变体（`DEEP_REALMS_VARIANTS`）。掷 2 颗骰定属性的敌人见 `DEEP_REALMS_VARIABLE`。

## N.10 促销卡（Promo）
Instructor、Doppelganger 是 The Reaper 的预购赠卡（冒险牌，R4 收割者 90 张不含它们，见 Part B）；Crown of Command、Danse Macabre 是 FFG 官网发布的可打印替代结局卡（都是标准结局，`PROMO_REVEALED_ONLY = PROMO_HIDDEN_ONLY = []`）。

| English | 中文名 | id | 类型 | 数值 | 编号 | 张数 | 文字来源 |
|---|---|---|---|---|---|---|---|
| Instructor | 教官 | `instructor` | Stranger |  | 4 | 1 | [5e] |
| Doppelganger | 二重身 | `doppelganger` | Enemy – Monster | S ? | 2 | 1 | [5e] |
| Crown of Command | 谕令王冠 | `end_crown_of_command` | Event |  |  | 1 | [EN] |
| Danse Macabre | 死亡之舞 | `end_danse_macabre` | Event |  |  | 1 | [EN] |

- **Crown of Command**：王冠上独自一人时每回合开始必须施放谕令术（1–3 无效，4–6 其他所有角色各失 1 命）；有其他角色在场时改为遭遇那名角色。即基础游戏胜利条件的结局卡版本。
- **Danse Macabre**：任何角色在死神表上掷骰都 −1（最低 1）；王冠上独自一人时必须派死神拜访任意区域的任意角色；有其他角色在场时回合开始必须攻击那名角色。需要收割者的死神（`PROMO_ENDING_REQUIRES`）。

## N.11 ⚠ 不确定点
1. **只有 [PL] / [RU] 文字的牌**：冥界 17 种（Hydro- / Pyro- / Necrochanter、Goblin Baby、Nether Bane、Glimmer、Nether Torment、Titan Wraith、Changeling、Crail、Mist Giant、Nether Blight、Polymorph、Poldhu、Nether Golem，以及 Mimic、Nightmare 两张重印按 [PL] 核对为同文）；深渊 16 种（Geminax、Trapsmith、Zombie Knight、Vampire Bats、Crawling Slime、Tome of Ages、Portcullis、Sliding Walls、Plague Rat、Void Minotaur、Will o' the Wisps、Harbinger Wraith、Rage Demon、Skeleton Key、Horn of Dread、Stygian Talisman）。英文名取自 [RU] 卡图文件名（Crail.png、TheGeminax.png、WillotheWisps.png 等）；**Crail** [PL] 作 Krail，**The Geminax** 是否带 “The” 未见卡面。
2. **Nether Blight / Nether Torment**：“攻击骰低于对方即死”——[PL] 写 rzut ataku（攻击骰），[RU] 对 Blight 写 показатель атаки（攻击点数），数据按 [PL] 用攻击骰。
3. **Polymorph**：[RU] 页头写“力量 12”，与形态表矛盾，按 [PL] 的掷骰表（数据 `str: 0`）。
4. **Skeleton Key**：陷阱一句 [PL] 作“支付 1 金币”，[RU] 作“花费 1 点命运”，数据按 [PL]（官方译本），与陷阱匠相同。
5. **Horn of Dread**：[PL] 掷骰表 6–11 都是“对方失去 1 条生命”，[RU] 为 6–8 失 1、9–11 失 2；数据按 [PL]。
6. **Jinx 遭遇编号**：[RB] 卡图与 [PL] 都是 1，[RU] 写 5；数据 1。
7. **深渊的子类型**：Vampire Bats（桥）[PL] / [RU] 都是 Animal（地下城版是 Spirit）、Crawling Slime（桥）是 Elemental（地下城版是 Monster），文字相同，按变体处理；Zombie Knight = Undead、Rage Demon = Demon。
8. **Sliding Walls（隧道）**：[PL] 单独成页、带陷阱关键字和“随后弃掉此牌”，[RU] 与地下城版共页；按变体 `sliding_walls_tunnel`。
9. **Stygian Talisman**：第一句是护符卡面原文，推断它本身算作护符（`DEEP_REALMS_COUNTS_AS_TALISMAN`），规则单没有明说。
10. **国度与城市 / 地下城的相邻格**：规则单只说“从城市 / 地下城相邻格沿箭头进入”，具体格子靠第 3 页摆放图（分辨率有限）和本项目版图扫描判读（N.7）。若实物两张国度卡与版图的对齐行不同，只需改 `DEEP_REALMS_LINKS`。
11. **“名字带 Rat 的敌人”是否包括鼠后本人**：鼠后不是敌人卡，数据不给她加国度加成；亡灵领主同理不算灵体。
12. **结局星标**：规则单文本提取里条目前的缩进（图标占位）推断——试炼长廊除“须用冥界牌堆”“开局放牌”两句外都是星标，狩猎全部星标，潘多拉魔盒没有；Danse Macabre 第一句（死神表 −1）按文意标星。
13. **Danse Macabre 的来源**：Part B 曾记“5 版 Reaper Classic 独有”，此处按促销覆盖表记为 FFG 官网可打印结局，[EN] 页面分类也是 “FFG Promo Card”。
14. **中文名**：Nether = 冥界（沿用龙扩展 Nether Drake 冥界幼龙）；Deep Realms = 深渊国度；Bridge / Tunnel = 桥牌 / 隧道牌；Escape / Press On = 逃离 / 继续深入；Trap = 陷阱；Wraith = 亡灵（沿用基础版）、Wraith Lord = 亡灵领主；Rat Queen = 鼠后。

## N.12 实现要点（需要引擎改动）
- **数据接入**：`index.ts` 加 `NETHER_CARDS`、`DEEP_REALMS_CARDS`、`PROMO_CARDS`、`DEEP_REALMS_SPACES` 与 PACKS 条目；`types.ts` 已加 DeckId `'nether' | 'bridge' | 'tunnel'`、RegionId `'rat_lair' | 'wraith_domain'`。**`kindOf()` 要把 `_n`、`_e`、`_u` 加进重印后缀**（冥界 13 张、深渊 15 张）。促销冒险牌在启用收割者（或单独开关）时并入冒险牌堆。
- **冥界**：只在冥界结局被选中时建冥界牌堆（独立弃牌堆）。狩猎：抽冒险牌后的“换 1 张”选择、冥界敌人面朝下计数（死亡保留）、带 4 个进王冠获胜。试炼长廊：内域每格 / 王冠放面朝下冥界牌，进格先遭遇牌，失败结束回合并锁定（可折返、折返无视），成功补牌；王冠 2 张都过才算闯过。潘多拉魔盒：王冠封闭（弹回 i0）、全场禁疗、王冠角色每回合用 6 张冥界牌“发牌”给其他角色（由王冠玩家选目标）、牌叠用完则王冠角色死亡其余共胜。
- **冥界敌人钩子**（`NETHER_COMBAT_HOOKS`）：命运加攻、不掷攻击骰、攻击骰更低即死、双骰取低 / 取高、禁用随从 / 物品 / 法术、怒生（低于属性加 1 骰）、献祭随从、命运重掷更低即死、变蟾蜍；掷骰定形态（`NETHER_FORMS`）；冥界魔像技巧 = 全场命运总数、击杀恢复命运；冥界祸灵随从（敌人 +4、你失命后转给左手玩家）；咒师事件按区域群伤。
- **深渊国度版图**：新标签页（4 × 2 网格）；城市 c15 / c14、地下城 d8 / d9 的移动多一个“沿箭头进入国度”的分支（花 1 步并立即停下）；国度内回合开始先选逃离 / 继续深入；逃离时从 `DEEP_REALMS_LINKS` 格开始走完骰点（城市按街道方向规则、地下城可前后走）。
- **状态**：`player.tunnelStack: CardInst[]`（离开格子时弃回隧道牌堆）；桥格回合结束把格上牌洗回桥牌堆；鼠巢 / 王座厅的战利品堆（开局 `DEEP_REALMS_LOOT`，鼠后 / 领主属性随堆大小变化，落败时抛弃的物品 / 新放的宝藏留在格上）。
- **统治者战斗**：不能回避、不能代战；胜 → 任拿 1 件 + 传送外域任意格；败 / 平 → 移到 c11 / d14 并结束回合（败另有惩罚）。
- **国度加成与限制**：`DEEP_REALMS_BONUS`（`isRatEnemy` / 灵体）；国度内不遭遇角色；不能放地形牌 / 标记；谕令术等按区域的效果把两国度当独立区域。
- **陷阱**：陷阱不能被“无视遭遇 / 回避”类能力跳过（如回避、“可以不遭遇”类效果），只有 `DEEP_REALMS_TRAP_IGNORE`（付 1 金币弃掉）；斯芬克斯失败后下回合继续深入须再答；吊闸把 2 张隧道牌塞到叠底；阿克巴的复仇无护符则失命并下回合强制逃离。
- **深渊其他牌**：鼠群 / 鬼火掷 2 骰定属性；虚空牛头人力量标记累加；瘟疫鼠额外失命；僵尸骑士可收为一次性随从；龙亡灵禁盔甲武器法术命运；先驱亡灵弃光命运和法术；狂怒恶魔 2 骰攻击；双子魔掷骰表；扫把星（重掷同点即死，占卜师可弃）；万古之书（命运抵消失去回合、王冠上每轮可连续 2 回合）；恐惧号角（遭遇角色时掷 2 骰）；冥河护符（算护符，王冠上禁他人回血）；骨钥匙（威能之门只掷 1 骰）。
- **促销**：教官留格、每 3 金币换 1 点力量 / 技巧并失去 1 回合；二重身同拟形怪（`PROMO_VARIABLE_STAT`）；两张结局的王冠流程（谕令术 / 派死神，死神表 −1）。
