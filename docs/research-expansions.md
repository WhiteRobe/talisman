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
| [FFG] | [FFG 论坛存档](https://ffg-forum-archive.entropicdreams.com/topic/2908-reaper-card-list/page/2/)（Reaper Card List 等帖） | 卡名、力量/技巧值 |

**可信度约定**：文字列末尾不标注的就是 [TW] 原文。标 [5e] 的是 5 版措辞，效果可以照用，逐字复刻前要再核对。**⚠ = 没有找到原文或数值，是转述或推断，实现前必须复核。**

**主要缺口（⚠ 汇总）**
1. Dungeon 牌堆约 20 张冷门卡**缺原文**：Battle Hulk、Black Elf、Blight Haunt、Bloodroot、Bronze Dragon、Colossal Ogre、Crawling Slime、Gate Keeper、Giant Beetle、Giant Worm、Gnoll、Goblin Tunneler、Phantom Hound、Rune Dancer、Servant of Darkness、Soulbinder、Tinker Imp、Vampire Bats、Vampire Prince、Nightmare（Dungeon 版），以及 Blood Stone、Book of Diablerie、Chest、Crystal of Power、Gauntlet of Might、Oath of Vengeance、Shield of Faith、Spell Ring、Torch。
2. **Dungeon 版图格子顺序**只能部分还原（见 C.2）。Guard Room、Cell、Kitchen、Torture Chamber、Corridor、Cavern、Tunnel、Dungeon Entrance 的格子原文只有转述。
3. Reaper 的 12 张 Warlock Quest 卡：只拿到 5 版的风味文字。任务要求就是卡名本身，奖励由规则决定（见 B.3），不影响实现。
4. 本会话的 WebSearch 额度（200 次）已经用完。等额度恢复后，用 `talismanwiki "卡名"` 逐张补搜。最好的办法是拿到卡牌扫描图或 Digital Edition 游戏内文字。

---

# Part A — 全部 R4 扩展概览

| # | 扩展 | 年份 | 类型 | 新角色 | 新牌堆 / 组件（官方数量） | 新版图及连接方式 | 替代结局 | 关键新机制 |
|---|---|---|---|---|---|---|---|---|
| 1 | **The Reaper** | 2008 | 小盒（卡牌加 1 个死神人偶） | 4：Dark Cultist、Knight、Merchant、Sage | 90 Adventure、26 Spell、12 Warlock Quest、4 Character、1 Grim Reaper 卡及人偶 | 无 | **无**。5 版 Reaper Classic 新增了 “Danse Macabre”，那是数字版独有 | Grim Reaper（掷出 1 点移动时移动死神）；Warlock Quest 卡（自选任务） |
| 2 | **The Dungeon** | 2009 | 大盒，角落版图 | 5：Amazon、Gladiator、Gypsy（5 版改名 Fortune Teller）、Philosopher、Swashbuckler | 128 Dungeon、20 Spell、10 Adventure、10 Treasure、5 Character | Dungeon 板，接在主版图 **Ruins** 格（外区）。从 Ruins 直接走进 Dungeon Entrance | 无结局卡。规则书的替代规则里有 “Winner Takes All”（5 版做成了结局卡） | 单线路径加箭头；Lord of Darkness（S12/C12）；Treasure 卡；可从 Treasure Chamber 直达 Crown |
| 3 | **The Frostmarch** | 2009 | 小盒 | 4：Leprechaun、Necromancer、Ogre Chieftain、Warlock | 84 Adventure、20 Spell、24 Warlock Quest、3 Alternative Ending、4 Character | 无 | 3 张：Ice Queen、Crown and Sceptre、Warlock Quests ⚠（名称来自检索） | **首个带替代结局的扩展**，分 Revealed（明置）/Hidden（暗置）两种用法；Warlock Quest 改为抽顶牌（可混入 Reaper 的任务） |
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

数量核对：edwebb 与波兰版逐张清单完全一致——Event 7 + Enemy 80 + Stranger 5 + Follower 6 + Object/Magic Object 25 + Place 5 = **128**。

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
| Giant Beetle | 巨甲虫 | 2 | Animal | 2 | ⚠ S 6? | ⚠ 原文缺。论坛转述：杀死你 1 个 Follower，没有 Follower 则失去 1 生命。 |
| Giant Rat | 巨鼠 | 2 | Animal | 3 | S 3 | A Giant Rat lurks in this area. It will remain here until it is killed. |
| Giant Worm | 巨虫 | 2 | Animal | 2 | ⚠ S 5? | ⚠ 原文缺 |
| Umbra Spider | 暗影蛛 | 2 | Animal | 2 | S 4 | An Umbra Spider is infesting this area. It will remain here until it is killed. |
| Bronze Dragon | 青铜龙 | 2 | Dragon | 1 | ⚠ S 8? | ⚠ 原文缺 |
| Miser Dragon | 守财龙 | 2 | Dragon | 1 | S 8 | 同 Reaper 版（B.5.2） |
| Battle Hulk | 战争巨像 | 2 | Construct | 2 | S 10 | ⚠ 原文缺。论坛说它可以随时被 Evade。 |
| Gate Smasher | 破门者 | 2 | Construct | 1 | S 6 | If you do not kill the Gate Smasher, roll 1 die for each faceup Adventure Card in this Region. On a roll of 1 or 2 the Adventure Card is crushed to the discard pile. It will remain here until it is killed. |
| Grinder | 碾磨者 | 2 | Construct | 2 | S 4 | A mindless Grinder is running amok in this area. It will remain here until it is killed. |
| Living Statue | 活雕像 | 2 | Construct | 2 | S 5 | A Living Statue thunders into this area. If you defeat the Living Statue, the attack counts as a stand-off unless you defeat it with a Weapon that is a Magic Object. It will remain here until it is killed. |
| Black Elf | 黑暗精灵 | 2? | Monster | 2 | ⚠ C 3? | ⚠ 原文缺。论坛说它是第一个用技巧战斗的 Monster。 |
| Bloodroot | 血根 | 2 | Monster | 1 | ⚠ ? | ⚠ 原文缺 |
| Cave Goblin | 洞穴哥布林 | 2 | Monster | 3 | S 2 | A foul Cave Goblin is rummaging through this area. It will remain here until it is killed. |
| Cave Troll | 洞穴巨魔 | 2 | Monster | 2 | S 6 | 同 Reaper 版 |
| Colossal Ogre | 巨型食人魔 | 2 | Monster | 1 | ⚠ ? | ⚠ 原文缺（ed 拼作 “Collosal”） |
| Crawling Slime | 爬行软泥 | 2 | Monster | 2 | ⚠ S 6? | ⚠ 原文缺。2 版同名卡：战斗时有武器就必须使用。 |
| Gargoyle | 石像鬼 | 2 | Monster | 1 | S 5 | 同 Reaper 版 |
| Gnoll | 豺狼人 | 2 | Monster | 3 | ⚠ S 3? | ⚠ 原文缺。评测说它和 Hobgoblin 功能相同。 |
| Goblin Ambusher | 哥布林伏兵 | 2 | Monster | 1 | S 2 | A sinister Goblin Ambusher is preparing traps throughout this area. If you are defeated, in addition to losing 1 life, you fall into a pit trap and land on the Dungeon Entrance. It will remain here until it is killed. |
| Goblin King | 哥布林王 | 2 | Monster | 1 | S 5 | An unruly Goblin King has established his throne in this area. Add 1 to the Goblin King's Strength during battle for all other faceup Enemy cards that have the word "Goblin" or "Hobgoblin" in their title, in all Regions. It will remain here until it is killed. |
| Goblin Marauders | 哥布林掠夺队 | 2 | Monster | 3（S 5、S 7、S 9 各 1） | S 5/7/9 | Goblin Marauders are overwhelming this area. They will remain here until they are killed. |
| Goblin Sniper | 哥布林狙击手 | 2 | Monster | 2 | S 2 | A Goblin Sniper is lurking in the darkness. Roll 1 die. If the result is higher than your Craft, you cannot roll a die for your attack roll. It will remain here until it is killed. |
| Goblin Trapsmith | 哥布林陷阱匠 | 2 | Monster | 1 | S 1 | 同 Reaper 版 |
| Goblin Tunneler | 哥布林掘洞者 | 2 | Monster | 2 | ⚠ ? | ⚠ 原文缺 |
| Hobgoblin | 大地精 | 2 | Monster | 1 | S 3 | 同基础版（推断地牢版是重印） |
| Kobold Brute | 狗头人蛮兵 | 2 | Monster | 2 | S 4 | A hostile Kobold Brute is patrolling this area. It will remain here until it is killed. |
| Mimic | 拟形怪 | 2 | Monster | 1 | **S ?** | The Mimic always has the same total Strength as its opponent, including any bonuses. If you kill it, gain 1 Strength, but you must discard it instead of taking it as a trophy. It will remain here until it is killed. |
| Dark Acolyte | 黑暗侍僧 | 3 | Cultist | 2 | C 2 | A Dark Acolyte is performing an evil ritual in this area. He will remain here until he is killed. |
| Servant of Darkness | 黑暗仆从 | 3 | Cultist | 2 | ⚠ ? | ⚠ 原文缺 |
| Soulbinder | 缚魂者 | 3 | Cultist | 2 | ⚠ ? | ⚠ 原文缺 |
| Vassal of Darkness | 黑暗附庸 | 3 | Cultist | 2 | **C 3/6/9** | The Vassal of Darkness has a Craft of 3 if you are evil, a Craft of 6 if you are neutral, or a Craft of 9 if you are good. If you kill it, gain 1 Craft, but you must discard it instead of taking it as a trophy. It will remain here until it is killed. |
| Blight Haunt | 疫病怨灵 | 3 | Spirit | 2 | ⚠ ? | ⚠ 原文缺。检索提示抽到后要掷骰决定放在哪一格（类似 Ghost）。 |
| Crypt Keeper | 守墓人 | 3 | Spirit | 1 | C 5 | If you kill the Crypt Keeper you may search his tomb for treasure. Draw the top 5 **Dungeon** Cards and take 1 Object of your choice. Discard the remaining cards. It will remain here until it is killed. |
| Death Knight | 死亡骑士 | 3 | Spirit | 2 | C 8 | A baneful Death Knight is challenging everyone in this area. It will remain here until it is killed. |
| Gate Keeper | 守门者 | 3 | Spirit | 1 | ⚠ C 10? | ⚠ 原文缺。有一局记录写击败它后传送到了 Temple。 |
| Lesser Demon | 次级恶魔 | 3 | Spirit | 1 | C 7 | 同 Reaper 版 |
| Nightmare（Dungeon 版） | 梦魇 | 3 | Spirit | 2 | ⚠ C 6? | ⚠ 和 Reaper 的 “C ?” 版**不是同一张**（波兰版的译名也不同，是 “Ognisty rumak”）。评测说是 2 版地城 Nightmare 的重印。 |
| Phantom Hound | 幽灵猎犬 | 3 | Spirit | 2 | ⚠ C 4? | ⚠ 原文缺 |
| Rune Dancer | 符文舞者 | 3 | Spirit | 2 | ⚠ ? | ⚠ 原文缺。效果和 fate 有关。 |
| Shadow | 暗影 | 3 | Spirit | 1 | C 2 | 同基础版（重印） |
| Shadow Stalker | 暗影潜猎者 | 3 | Spirit | 2 | C 5 | A Shadow Stalker is silently hunting for prey in this area. It will remain here until it is killed. |
| Spirit of Vengeance | 复仇之魂 | 3 | Spirit | 1 | ⚠ ? | If you are defeated, in addition to losing 1 life, you must take the Spirit of Vengeance as a Follower. While it is your Follower, whenever you land on a character, you must attack him. If you win, you may force him to take the Spirit of Vengeance instead of your normal reward. [ST]（⚠ 开头可能缺一句风味文字） |
| Tinker Imp | 捣蛋小鬼 | 3 | Spirit | 2 | ⚠ C 4? | ⚠ 原文缺。FAQ：心灵战斗前让你弃掉 1 件随机 Object。 |
| Tomb Warden | 墓穴守卫 | 3 | Spirit | 2 | C 7 | A dire Tomb Warden is guarding the resting place of his lord. If you kill it, gain a Talisman or 3 gold, but you must discard it instead of taking it as a trophy. It will remain here until it is killed. |
| Vampire Bats | 吸血蝠群 | 3 | Spirit | 3 | ⚠ ? | ⚠ 原文缺。和 Blood Moon 版不同。 |
| Vampire Prince | 吸血鬼亲王 | 3 | Spirit | 1 | C 9 | ⚠ 原文缺。参考 Blood Moon 版：“If you are defeated, in addition to your losing 1 life, he will kill 1 of your Followers at random. If you have none, you lose 1 additional life instead.” |

张数核对：Animal 9 + Dragon 2 + Construct 7 + Monster 29 + Cultist 8 + Spirit 25 = 80。

⚠ 带问号的遭遇编号是按类型规律推断的：Monster/Animal/Dragon/Construct 记 2，Spirit/Cultist 记 3。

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
| Faithful Hound | 忠犬 | 5 | 1 | The Hound may fight in your place with a Strength of 3. If the Hound wins, the creature is killed or the opposing character must lose 1 life. If the Hound loses, it is killed and your turn immediately ends. Enemies killed may be taken as trophies. |
| Holy Avenger | 圣复仇者 | 5? | 1 | No evil character may have the Holy Avenger. Whenever you land on an evil character you must attack him and add 3 to your attack roll. If you win, gain 1 Strength and 1 Craft in addition to your normal reward. The Holy Avenger then ascends to the discard pile. [ST] |
| Hunchback | 驼背人 | 5? | 1 | During movement, you may move any number of spaces up to your die roll, instead of moving the full distance as indicated by the die roll. You must discard the Hunchback when you exit the Dungeon. [ST] |
| Miner | 矿工 | 5 | 1 | The Miner can carry an extra four Objects for you if you pay him 1 gold. If you do not pay him, he wanders off to the discard pile. If you lose the Miner, leave any surplus Objects of your choice in the space you are in.（⚠ 只在拿到他时付一次，还是之后要反复付，卡面没说清） |
| Tunnel Fighter | 隧道斗士 | 5 | 1 | Add 1 to your Strength during battle. Add 3 to your Strength instead of 1 during battles in the Dungeon. |
| Wise Man | 智者 | 5? | 1 | Add 1 to your Craft. The Wise Man will join another character if he encounters you, unless you evade the character. [ST] |

### C.3.5 物品 / 魔法物品（25 张）
| 英文名 | 中文名 | enc | 类型 | 张数 | 原文 |
|---|---|---|---|---|---|
| Casket | 宝匣 | 5 | Object | 1 | 同 Reaper 版 |
| Chest | 箱子 | 5 | Object | 1 | ⚠ 原文缺 |
| Oath of Vengeance | 复仇誓约 | 5 | Object | 1 | ⚠ 原文缺 |
| Three Bags of Gold | 三袋金币 | 5 | Object | 1 | Exchange immediately for 3 gold and then place this card on the discard pile. |
| Torch | 火把 | 5 | Object | 2 | ⚠ 转述：在地牢内移动时掷 2 骰选 1。FAQ：Hall of Darkness 的掷骰不能用。 |
| Two Bags of Gold | 两袋金币 | 5 | Object | 3 | 同基础版 |
| Weighted Dice | 灌铅骰 | 5 | Object | 1 | You may use the Weighted Dice before you roll the die for your move or attack roll. You choose which result on the die to use instead of rolling it. The Weighted Dice then roll off to the discard pile. |
| Amulet of Speed | 迅捷护符 | 5 | Magic Object | 1 | Whenever you roll a 1 for your move, you may reroll the die. If you roll a 6 for your move, you may discard the Amulet of Speed and teleport to any other space in the same Region. |
| Anointed Robe | 圣油长袍 | 5 | Magic Object | 1 | No evil character may have the Anointed Robe. Whenever you use Armour and roll a die to prevent the loss of life, you may add 1 to the score. After rolling the die when praying, you may add 1 to the score. |
| Blood Stone | 血石 | 5 | Magic Object | 1 | ⚠ 原文缺，可能与 fate 有关 |
| Book of Diablerie | 魔道之书 | 5 | Magic Object | 1 | ⚠ 转述：弃 1 个 Follower 换 1 张 Spell。可能还有 +2 Craft 或阵营限制，未证实。 |
| Crystal of Power | 力量水晶 | 5 | Magic Object | 1 | ⚠ 原文缺，推测是技巧加成 |
| Elixir of Rage | 狂怒药剂 | 5 | Magic Object | 1 | You may drink the Elixir of Rage at any time. When you do, roll 1 die: 1-2) Poison, lose 1 life. 3-6) Add 3 to your Strength until the end of the turn. The empty vessel is then placed on the discard pile. [5e] |
| Elixir of Wrath | 盛怒药剂 | 5 | Magic Object | 1 | 同上，3-6) Add 3 to your Craft until the end of the turn. [5e] |
| Gauntlet of Might | 力量护手 | 5 | Magic Object | 1 | ⚠ 转述：战斗中 +2 力量，不算 Weapon。 |
| Goblin Slayer | 屠哥布林者 | 5 | Magic Object (Weapon) | 1 | Add 1 to your Strength during battle. Add 3 to your Strength instead of 1 in battle against Enemy cards that have the word "Goblin" or "Hobgoblin" in their title. |
| Gold Seeker | 寻金器 | 5 | Magic Object | 1 | Whenever you exchange any Bag of Gold card, you gain 2 additional gold. You may discard the Gold Seeker at the Ruins to gain 3 gold. |
| Scroll of Exile | 放逐卷轴 | 5 | Magic Object | 1 | The Scroll may be used against any Enemy you are about to encounter. Instead of encountering the Enemy, it is exiled to the discard pile, along with this card. [ST] |
| Shield of Faith | 信仰之盾 | 5 | Magic Object | 1 | ⚠ 转述：肉搏和心灵战失败时，掷 5–6 可免失生命；没有 Armour 关键字。 |
| Soul Drinker | 饮魂剑 | 5 | Magic Object (Weapon) | 1 | No good character may have the Soul Drinker. You may roll 2 dice in battle and choose which result to use for your attack roll. If you roll doubles, the Soul Drinker will kill one of your Followers at random and melt to the discard pile. |
| Spell Ring | 法术指环 | 5 | Magic Object | 1 | ⚠ 原文缺。FAQ 说法术由指环施放，推测法术挂在指环上，而不在角色身上。 |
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
