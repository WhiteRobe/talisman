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
