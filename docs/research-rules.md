# Talisman 魔法师 修订第四版 (Revised 4th Edition, FFG 2008) 规则调研：仅基础游戏

> 这份文档是网页复刻引擎的规则依据。英文专有名词与中文并列，引号里的英文是棋盘或卡牌原文。
> 可信度标记：**[官方]** 出自 FFG 官方规则书或 FAQ v1.1；**[棋盘原文]** 出自棋盘文字转录（见来源 S4）；**[Wiki]** 出自 talismanwiki.com（存档）；**[推断]** 是本文根据几何关系或规则推出来的；**[不确定]** 需要再核对。

---

## 0. 来源

| 编号 | 来源 | 说明 |
|---|---|---|
| S1 | FFG Talisman Revised 4th Edition Rulebook（镜像：https://cdn.1j1ju.com/medias/6b/ae/41-talisman-revised-4th-edition-rulebook.pdf ，官方原址 https://images-cdn.fantasyflightgames.com/ffg_content/Talisman/Talisman%20Rules2.pdf ） | 24 页官方规则书，已全文提取 |
| S2 | FFG Talisman Revised 4th Edition FAQ & Errata v1.1（2011-11-28）https://images-cdn.fantasyflightgames.com/filer_public/27/ff/27ff9a68-fd15-437a-9082-e4e664a5f1ff/talisman_faq_1-1.pdf （通过 web.archive.org 取得） | 官方 FAQ，基础游戏部分已全部采纳 |
| S3 | Universal Head 规则摘要 v2.1 https://www.orderofgamers.com/downloads/Talisman_v2.1.pdf | 第三方规则摘要，用来交叉核对 |
| S4 | FFG 论坛帖 “Board layout from a totally blind player”（https://ffg-forum-archive.entropicdreams.com/topic/77903-... ）附带的 Google 表格（7×7 网格，逐格抄录棋盘文字）https://docs.google.com/spreadsheets/d/1yl7UoCxPcLtl1M9Jt0TQEtAHKre1qEHUfcXnQDG-XJA | **棋盘布局和格子原文的主要来源** |
| S5 | talismanwiki.com（原站已打不开，经 web.archive.org 访问）：各格子页、14 张角色页、Toad、Purchase Card 页、部分冒险卡页 | 角色数值和能力原文 |
| S6 | 粉丝地图 talisman_map_v3.pdf https://static1.squarespace.com/static/59b345e82994caee6bd4c397/t/5e571e7508d89501a5d4a890/1582767736332/talisman_map_v3.pdf | 格子文字转述，用来交叉核对 |
| S7 | Nomad Games 5 版开发日志 https://nomadgames.co.uk/blog/talisman-5-digital-dev-blog-rules ；GameGrin 5 版评测 https://www.gamegrin.com/reviews/talisman-digital-5th-edition-review/ | 第 5 版差异 |

---

## 1. 组件清单 (Components) [官方 S1]

| 组件 | 数量 | 备注 |
|---|---|---|
| 游戏版图 Game Board | 1 | 分外 (Outer)、中 (Middle)、内 (Inner) 三个区域 |
| 冒险卡 Adventure Cards | 104 | 正面朝下洗混成冒险牌堆 |
| 法术卡 Spell Cards | 24 | 正面朝下洗混成法术牌堆，持有时对他人保密 |
| 力量标记 Strength Counters（红色锥） | 40 | 8 个大（=5 点）+ 32 个小（=1 点） |
| 技巧标记 Craft Counters（蓝色锥） | 40 | 8 大 + 32 小 |
| 生命标记 Life Counters（绿色锥） | 40 | 8 大 + 32 小 |
| 命运标记 Fate Tokens | 36 | 正反两面在基础游戏里没有区别 |
| 购买卡 Purchase Cards | 28 | 正面朝上放置。组成：Armour×4、Axe×4、Helmet×4、Mule×4、Raft×1、Shield×4、Sword×3、Water Bottle×4 **[不确定：这份分解来自第三方内容清单，加总正好 28；Wiki 统计的份数把冒险牌堆里的同名卡也算进去了]** |
| 护身符卡 Talisman Cards | 4 | 正面朝上放置。普通 Talisman 是没有其他效果的魔法物品 (Magic Object)，唯一作用是允许进入火焰谷 (Valley of Fire) [Wiki] |
| 角色卡 Character Cards | 14 | 见第 5 节 |
| 塑料角色模型 | 14 | |
| 蟾蜍卡 Toad Cards | 4 | |
| 蟾蜍模型 | 4 | |
| 阵营卡 Alignment Cards | 4 | 一面善良、一面邪恶，用来表示阵营和角色卡印刷的不同 |
| 金币 Gold Coins | 30 | |
| 六面骰 | 6 | **骰面上的 Talisman 符号代表 “1”** |

**资源有限 (Limited Resources) [官方]**：所有资源以实物组件数量为上限。比如力量标记用完了，就不能再获得力量，直到有标记回到公共库存。（网页版可以选择照做，也可以做成可配置项。）

### 1.1 购买卡文字 [Wiki]
- **Sword** (Object, Weapon)：“Add 1 to your Strength during battle.”
- **Axe** (Object, Weapon)：“Add 1 to your Strength during battle. You may build a Raft when you are in the Woods or the Forest.”
- **Helmet** (Object, Armour)：战斗失败并刚失去 1 点生命时掷 1 骰，**6** 则抵消这次失血（战斗仍算失败）。
- **Shield** (Object, Armour)：同上，**5–6** 抵消。
- **Armour** (Object, Armour)：同上，**4–6** 抵消。
- **Water Bottle** (Object)：“You do not lose a life in the Desert.”
- **Mule** (Follower)：多携带 4 个物品；失去骡子时，把超出上限的物品（自选）留在当前格。
- **Raft** (Object)：“On your next turn, instead of your normal move, you may choose to cross the River to a space directly opposite the one you are in. Whether you cross or not, place the Raft on the discard pile, as it cannot be carried with you.”（FAQ：木筏占携带上限，作为物品保留到下回合开始。）
- 购买卡和 Talisman 卡不进弃牌堆，用完或丢弃后放回各自牌堆，供他人再次获取。某种卡没有剩余时就暂时买不到 [官方]。

### 1.2 冒险卡遭遇编号 (Encounter Number) [Wiki 抽样 + 官方 FAQ]
每张冒险卡右下角都有遭遇编号，**数字小的先结算**；编号相同时按抽到的顺序结算（UH 摘要补充：必要时按字母序）。基础游戏实测：

| 卡类型 | 编号 | 抽样 |
|---|---|---|
| Event 事件 | 1 | Imp、Market Day |
| Enemy（Animal / Monster / Dragon，以力量攻击） | 2 | Bear、Dragon |
| Enemy – Spirit（以技巧攻击） | 3 | Ghost、Spectre |
| Stranger 陌生人 | 4 | Hermit、Witch |
| Object / Magic Object / Follower | 5 | Bag of Gold、Maiden、各购买卡 |
| Place 地点 | 6 | Cave |

（所以 “Events→Enemies→Strangers→Objects/Followers→Places” 的顺序就是由编号决定的，基础游戏里 Spirit 晚于力量型敌人。）

### 1.3 冒险牌堆和法术牌堆构成 [不确定：仅供参考]
- 法术牌堆（24 张）参考清单：Acquisition、Alchemy、Counterspell×2、Destroy Magic、Destruction×2、Divination、Healing×2、Hex、Immobility×2、Invisibility、Mesmerism、Nullify、Preservation、Psionic Blast×2、Random×2、Teleport×2、Temporal Warp。来源是 talismanisland 的旧版（2 版）内容清单。这些法术名都出现在 R4 规则书和 FAQ 里，但每种的份数没有用 R4 资料核实过。
- 冒险牌堆（104 张）需要另做卡牌调研。已知 R4 的情况：Bag of Gold 有 8 张；Poltergeist 和 Hag 在 R4 里是 “必须带走的随从” (FAQ)；Talisman 也能从冒险牌堆抽到 [官方]。

---

## 2. 开局 (Game Setup) [官方 S1]
1. 摆好版图。冒险卡和法术卡分别洗混、正面朝下；Talisman 卡和购买卡正面朝上放在一旁。
2. 角色卡洗混，每人随机发 1 张（可选规则：每人发 3 张选 1，没选的放回盒子，之后角色死亡时可以再抽到）。
3. 角色模型放到角色卡上写的起始格 (start space)。
4. 每人拿取等于生命值 (life value) 的生命标记、等于命运值 (fate value) 的命运标记，**另加 1 金币**。
5. 开局带法术的角色从法术牌堆抽相应数量（保密）；开局带物品的角色从购买牌堆拿取。
6. 蟾蜍卡、阵营卡放在手边。
7. 游戏拥有者先手，之后**顺时针**轮流。

可选加速规则 [官方，第 21 页]：
- 战利品兑换门槛从 7 降到 6 或 5；
- 开局每人额外获得 1 点力量或技巧（自选）；
- Talisman Bloodbath：只留 1 张 Talisman 卡，死了直接出局；
- Command Spell 放宽：5 人局 3–6 成功，6 人局 2–6 成功，7 人以上自动成功；
- Sudden Death：第一个到达 Crown of Command 的人获胜；或者约定时间结束时计分，计 力量标记+技巧标记+金币+法术+随从+物品 中超过开局数量的部分，最高者胜。
- Inherited Items 继承物品：死者的物品、金币、随从先放一边，由他的新角色继承，新角色不要的放在新角色起始格。启用时杀死他人的角色不能拿死者的东西。
- Evading Unfriendly Individuals：可以回避卡牌或格子上 “不友好的个体”（如 Black Knight、Hag、Witch），内区格子除外（Vampire's Tower、Werewolf Den、Death、Pits 不能回避）。

---

## 3. 角色属性基础规则 [官方 S1]

### 3.1 力量 (Strength) / 技巧 (Craft)
- 当前力量 = 角色卡印刷的力量值 + 力量标记 + 此刻可用的随从、魔法物品、物品加成。技巧同理。
- **标记只记录游戏中获得的点数**，物品和随从的加成不发标记，需要时临时加上。
- **力量和技巧永远不会低于角色卡印刷值**。所以 “失去 1 力量” 只会移除标记，没有标记就没有效果。
- 规则书没有规定力量或技巧的上限，只受标记数量限制（各 40）。
- 例：Warrior 力量 4、2 个标记、Magic Belt +1、Unicorn +1，平时力量为 8；战斗中加 Sword +1 为 9；在 Cursed Glade 上物品和魔法物品都不计，只剩 7（随从仍然有效）。

### 3.2 生命 (Lives)
- 起始生命 = 生命值。
- **治疗 (heal)** 不能超过生命值；**获得生命 (gain lives)** 可以超过生命值。
- 生命降到 0 即**立即死亡**（处理见 4.9）。
- FAQ：最后一点生命被扣掉时不能施放 Healing 自救，必须至少剩 1 点生命才能治疗或获得生命。

### 3.3 命运 (Fate)
- 起始命运 = 命运值。
- **每次掷骰可以支付 1 个命运重掷其中 1 颗骰子**，限以下三种情况：① 自己的移动骰；② 自己的攻击骰；③ 卡牌或格子指示的掷骰。
- 重掷后必须接受新结果，同一颗骰子不能再付命运重掷。
- 一次掷多颗骰子时（如 Death 格），也只能付 1 个命运重掷其中 1 颗。
- 不能重掷生物的攻击骰，也不能重掷其他玩家的骰子。
- **恢复 (replenish) 命运** 不能超过命运值；**获得 (gain) 命运** 可以超过。
- 命运用光没有其他惩罚。

### 3.4 金币 (Gold)
- 开局 1 金币。价格写作 “3G”。付给非角色的钱进公共库存，从非角色处获得的钱从库存拿。
- 金币不算物品，不占携带上限。
- 要求失去金币而身上没有时，无效果。

### 3.5 物品 (Objects / Magic Objects)
- Objects 和 Magic Objects 都算 “物品”，正面朝上放在角色卡下。
- **携带上限 4 个物品**（有 Mule 时每头多 4 个）。超出时立即选择要留下的，其余正面朝上放在所在格。
- **Weapon 关键词**：一次攻击只能用 1 件武器（Warrior 例外，可用 2 件）。
- **Armour 关键词**：一次攻击只能用 1 件护甲。
- “拥有” 和 “使用” 是两回事：可以拥有不能使用的卡（例如 Monk 可以带着 Holy Lance 去卖或交任务）；卡上写明某类角色不能拥有的（如 Runesword：善良角色不能拥有），就不能拿取。
- 不能拿取自己不允许拥有的卡（例如不能拥有随从的角色不能用 Mesmerism 抢随从）。

### 3.6 随从 (Followers)
- 数量不限，正面朝上放置。
- 被杀（如 Chasm、Vampire's Tower）或被弃的随从进冒险弃牌堆。
- FAQ：写明 “必须带走” 的随从（Poltergeist、Hag）不能主动丢弃，只能用其他方法摆脱（比如走 Chasm）。
- FAQ：通过能力变成随从的卡（如 Minstrel 魅惑的动物、Ghoul 复活的敌人）只对拥有者算随从：不能主动丢弃，别人也不能把它们当随从来针对（Mesmerism 无效）；被迫离开时（变蟾蜍、死亡等）直接弃掉。

### 3.7 丢弃 (Ditching)
- 随时可以把随从或物品正面朝上丢在所在格，**同一回合内不能再捡回来**。
- 可以借丢弃来 “填满” 抽牌格，从而少抽牌（见 4.3）。FAQ：在 Ruins 抽完第一张后也可以丢东西，以免抽第二张。

### 3.8 法术 (Spells)
- 能持有的法术数量由**当前技巧总值**决定：

| 技巧 | 1 | 2 | 3 | 4 | 5 | 6+ |
|---|---|---|---|---|---|---|
| 法术上限 | 0 | 0 | 1 | 2 | 2 | 3 |

- 任何时候超过上限，都要立即把多余的法术弃到法术弃牌堆（玩家自选，不能施放）。没有超限时不能主动弃法术，只能施放掉。
- 获得的法术从法术牌堆顶抽；牌堆抽空时把弃牌洗成新牌堆。
- 施放是可选的，时机按每张卡上的说明。施放完毕、效果结束后进弃牌堆。
- 作用于角色的法术对全图任意区域都有效；**作用于生物的法术对内区的生物无效**。
- **自己回合内最多施放的数量 = 回合开始时持有的法术数**；**别人回合内最多施放 1 个**。Command Spell 不受这两条限制。
- FAQ：法术必须有合法目标才能施放，不能为了弃掉而空放。

### 3.9 阵营 (Alignment)
- 分 Good / Neutral / Evil 三种。阵营改变时拿一张阵营卡，用对应面表示；回到角色卡原阵营时弃掉阵营卡。
- **任何角色（包括 Druid）每回合最多改变一次阵营。**
- 改变阵营后，持有新阵营不允许持有的卡（如 Holy Grail、Runesword）要立即丢在所在格。
- 阵营在基础版图上的作用：Chapel、Graveyard 的结果按阵营区分（见第 6 节）；Village Mystic 可以让你变善或变恶；Sorceress 的 beguile 成功率取决于目标阵营；还有许多冒险卡（陌生人等）按阵营给出不同结果。

### 3.10 战利品 (Trophies)
- 杀死敌人 (Enemy) 后可以把这张卡留作战利品。
- **在自己回合结束时**可以兑换：力量型敌人（Animal / Monster / Dragon）的力量值每累计 7 点换 1 个力量标记；Spirit 的技巧值每累计 7 点换 1 个技巧标记。超出 7 的倍数的余数作废。兑换掉的卡进冒险弃牌堆。
- 只有 Enemy 卡能做战利品。格子或事件里出现的生物（如 Forest 的强盗、Sentinel、Pit Fiend、Werewolf）没有卡可留 **[推断]**。
- FAQ：Fireball 杀死的敌人也可以当战利品。

### 3.11 蟾蜍 (Toads) [官方 + Wiki 蟾蜍卡原文]
- “Turn into a Toad for 3 turns”：换上蟾蜍模型，把蟾蜍卡盖在角色卡上。**第 3 个回合结束时**恢复原形。
- **蟾蜍卡原文 [Wiki]**：“Leave all your Objects, Followers, and gold on the space where you were turned into a Toad.”（所有物品、随从、金币留在变身的格子上。）
- 力量 1、技巧 1，之前积累的标记不起作用；做蟾蜍期间的力量和技巧增减，恢复后全部消失，原来的标记恢复生效。
- 仍然保有并可以获得战利品，但蟾蜍期间兑换得到的力量或技巧在恢复后会失去。
- 移动不掷骰，**每回合只走 1 格**。
- 不能获得或施放法术，原有的法术卡保留，恢复后才能用。
- 生命和命运沿用原角色的（增减都算数），可以正常使用命运。
- 照常遭遇所落的格子。
- 没有任何特殊能力。
- 已经是蟾蜍又被变成蟾蜍时，从第二次变身起重新算 3 回合。
- FAQ：蟾蜍不能施放 Command Spell。FAQ：在 Temple 被奴役的蟾蜍照样掷骰脱身，成功后移动 1 格。

### 3.12 失去回合 (Losing a Turn)
- 导致失去回合的指示会**立即结束当前回合**。如果此时还有其他卡没遭遇，这就算作那次被跳过的回合；如果没有其他卡了，就改为**跳过下一回合**。

### 3.13 黄金规则 (Golden Rules)
1. 特殊能力或卡牌效果与基本规则冲突时，以能力或效果为准。
2. “不能 (cannot)” 优先于 “能 (can)”：禁止类效果压过其他能力。例：某生物不允许使用武器时，Warrior 的双武器能力也无效。
3. 天然骰值和修正值：效果提到骰子结果时，只看骰面数字，不算加减值（例：Troll 移动骰天然 4、+2 修正到 6，不能再生）。
4. 资源有限（见第 1 节）。
5. FAQ：多个效果同时触发时，由当前回合玩家决定顺序。

---

## 4. 回合流程 (The Game Turn)

每个回合分两部分，顺序固定：**1. 移动 (Movement)**，**2. 遭遇 (Encounters)**。结束后轮到左手边玩家（顺时针）。

（规则书第 24 页流程图）回合开始：需要在移动前施放的法术现在施放 → 移动 → 格子里有其他角色吗？有的话决定遭遇其中一人还是遭遇格子 → 遭遇角色：战斗、灵能战斗或特殊能力 → 回合结束；遭遇格子：是抽牌格吗？是 → 补足卡牌 → 按卡牌遭遇规则处理 → 若被移到别的格子，到新格继续遭遇 → 敌人全部击杀或回避了吗？是则拿取物品、随从、金币 → 回合结束；不是抽牌格 → 先处理格子上的牌面朝上卡（敌人须先击杀或回避）→ 执行格子指示 → ……

### 4.1 外区和中区的移动 [官方]
- 掷 1 颗骰子，**必须走满点数**，方向顺时针或逆时针自选。
- **移动途中不能折返**，唯一例外是在外区和中区之间跨区时（见 4.2）。
- 即使起始格有卡或有角色也**必须移动**。
- 所 “落” 的格子指移动结束的格子，或者因遭遇或效果被移到的格子。
- 可以替代掷骰的效果（FAQ 区分两种措辞）：
  - “Instead of rolling the die for movement”：只有在按正常规则本来要掷骰时才能用（例：带着 Poltergeist、每回合固定走 1 格时就不能用 Teleport）。
  - “Instead of moving normally”：只要角色能移动就能用（例：内区里可以用 Cloak of Feathers 传送到 Crown of Command）。
  - 不能移动、或需要检定能否移动的情况（如在 Temple 被奴役），这两种效果都不能用；Crown of Command 上的角色不移动，也不能用。
- FAQ：即使 Sentinel 格或 Portal of Power 格上有卡，也可以穿过（除非那张卡另有说明，如 Barrier 法术、Cerberus）。只有正好停在这两格时，才遭遇格上的卡。

### 4.2 外区与中区之间：风暴河 (Storm River) [官方]
跨越风暴河有三种方式：**Sentinel 桥**、**木筏 (Raft)**、遭遇效果。

**Sentinel 桥**
- 桥连接外区的 **Sentinel** 格和正对面中区的 **Hills** 格（见第 6 节坐标：O4 ↔ M3）。
- 只有移动点数足够让你过桥并进入对岸区域，才能双向过桥。按规则书范例，从 Sentinel 走到对岸 Hills 算 1 步：Sorceress 在 Graveyard 掷 6，顺时针 Woods(1) → Sentinel(2) → 过桥到 Hills(3) → 在中区转为逆时针 Hidden Valley(4) → Black Knight(5) → Portal of Power(6)，停在 Portal of Power。
- **每次从外区试图过桥进入中区，Sentinel 都会攻击**（力量 9 的战斗）：
  - 击败或回避 Sentinel：必须继续移动，进入中区后可以任选方向走完剩余点数；
  - 被击败：失去 1 生命（可以用物品或法术抵消），回合在 Sentinel 格立即结束；
  - 平手：不失去生命，但回合同样在 Sentinel 格立即结束。
- 以下情况 Sentinel 不攻击：在外区经过 Sentinel 格但不过桥的；从中区过桥回外区的；移动正好停在 Sentinel 格的（这种情况按 “Draw 1 Card” 格遭遇）。
- 跨区进入新区域时**可以改变移动方向**。

**木筏 (Raft)**
- 自己造或在遭遇中获得。
- **造木筏**：回合开始时位于 **Woods 或 Forest** 且持有 **Axe** 的角色，可以宣布这次移动用来造木筏：不移动，改为从购买牌堆拿一张 Raft（有剩余的话）。
- 获得木筏后，**下一回合开始时**可以过河，到 “正对面” 的任意一个格子，这就是该回合的移动（不掷骰）。
- 木筏不能留下，也不能带到以后用；不管用没用，用完或放弃后都放回冒险弃牌堆或购买牌堆。FAQ：Thief 可以偷别人的木筏，下回合开始时代替正常移动使用。
- “正对面” 的格子对应见 6.5 **[推断]**。

### 4.3 遭遇（外区和中区）[官方 + FAQ]
- 只在**落下的格子**上发生遭遇，**不能遭遇移动起点的格子**。只在自己回合遭遇，除非另有说明。
- 必须二选一：**遭遇该格中你选的一名角色**，或者**遭遇格子本身**。

**遭遇另一名角色**
- 可以选择**攻击**（战斗；有能力的角色可以改用灵能战斗），或者对其**使用一项特殊能力**（如 Thief 偷窃、Sorceress beguile）。FAQ：两者只能选一个，能力失败后也不能再攻击。
- 杀死对方后，可以拿走对方任意的物品、随从、金币，剩下的留在格上。
- 选择遭遇角色，就不能拜访该格的陌生人或地点，也不能拿该格的物品、随从、金币。FAQ：也不会受格子指示影响（例：遭遇 Desert 上的角色就不失血；Cursed Glade 的限制也不生效）。

**遭遇格子：抽牌格 (Draw Cards spaces)**
- 抽的一定是冒险卡，从牌堆顶抽。
- 格上**已有任何种类的卡**（冒险卡、购买卡、法术卡等）时，只抽到补足格子标示的张数为止。“Draw 1 Card” 格上已经有卡就不抽。
- 如果一个结算效果让你把卡放到另一个格子（如 Hermit、Ghost 掷骰决定位置），**先处理这类卡**，它们不影响抽到它的角色（FAQ：除非刚好落在你所在的格子，这时当回合就要遭遇）。
- 没有遭遇编号的卡（如 Hex 法术）最先结算。

**FAQ 官方遭遇顺序**（遭遇格子时）：
1. 抽牌格先按格子指示抽牌；
2. 结算格上没有遭遇编号的卡（如 Hex）；
3. 结算 Event（持续多回合的 Event 留在格上作提示，仍算格上的一张卡；再次遭遇时持续时间不重置）；
4. 结算遭遇编号为 1 的敌人：全部击杀或回避才能继续，否则回合结束；
5. 编号为 2 的敌人：同上；
6. 编号为 3 的敌人：同上；
7. 拜访所有 Stranger；
8. 可以拿取金币、随从、物品；
9. 拜访所有 Place；
10. 不是抽牌格时，最后执行格子本身的指示。

- 遭遇中途被移到其他格子时，到新格继续一次新的遭遇。**例外**：在战斗或灵能战斗中被击败并被迫移动的，不遭遇新格，回合立即结束。
- 范例 [官方]：Dwarf 在 Hidden Valley 抽到 Imp (Event)、Bear (Enemy)、Bag of Gold。Imp 编号最小先结算，把 Dwarf 传到 Ruins；Bear 和金币留在 Hidden Valley（成为下一位访客 3 张中的 2 张）；Dwarf 在 Ruins 继续新的遭遇。

**遭遇格子：其他格子**
- 格上的敌人必须先击杀或回避，然后拜访陌生人或地点、拿取物品，**再按格子指示执行**。

### 4.4 卡牌类型的处理 [官方]
- **Event**：照卡执行，导致失去回合的按 3.12 处理。
- **Enemy – Animal / Dragon / Monster**：以战斗攻击遭遇者，被杀后可作力量战利品；**击败角色的敌人留在格上**。
- **Enemy – Spirit**：以灵能战斗攻击，被杀后可作技巧战利品；击败角色后留在格上。
- **Stranger**：照卡执行，有些按阵营给出不同结果。
- **Objects / Magic Objects / Followers**：格上的敌人全部击杀或回避后，可以拿进自己的区域（受携带上限限制）。
- **Place**：照卡执行，有的需要掷骰，有的每次到访都有奖励。
- 卡牌术语：“Enemy” 指卡型框里写着 Enemy 的冒险卡；“creature 生物” 指任何以力量或技巧攻击的遭遇对象（不含角色），可以来自 Enemy、Event、Stranger、Place、法术或版图格子。
- 遭遇结束后格上剩下的卡**留在格上、正面朝上**。

### 4.5 中区与内区之间：力量之门 (Portal of Power) [官方 + 棋盘原文]
- Portal of Power 格（中区）连接 Plain of Peril 格（内区）。**进入内区只有这一条路**。
- **只有移动点数足够越过 Portal，才能尝试开门**。每次通过都要重新开门，以前通过过不算数。
- **棋盘原文**：“Draw 1 Card. Do not draw a card if there is already one in this space. If you are crossing to the Plain of Peril, do not draw a card. Instead, you must first use Craft to pick the lock or Strength to force it. Choose which ability you are using and roll two dice. If the total is equal or less than your chosen ability, move to the Plain of Peril. If it is higher, remain here and lose one from the ability.”
  - 也就是：选用力量（破门）或技巧（撬锁），掷 2 骰，总和 ≤ 所选属性则成功，**回合在 Plain of Peril 结束**；总和 > 所选属性则失败，**回合在 Portal 格立即结束**，所选属性 −1（不能低于印刷值，没有标记就无效 **[推断]**）。
  - Dwarf 选技巧开门时只掷 1 骰。
- **接了 Warlock 任务且还没完成的角色不能开门。**
- 从内区回中区不需要开门：从 Plain of Peril 走到 Portal of Power 格，这就是该回合的全部移动。
- 正好停在 Portal 格时按 “Draw 1 Card” 遭遇。

### 4.6 内区的移动和遭遇 [官方]
- **内区不掷骰**，每回合只走 1 格。
- 每一格的遭遇指示都必须完成，才能继续向 Crown of Command 前进（如 Werewolf 必须打败，Pits 的恶魔要全部打败，Dice with Death 必须赢）。
- **回头 (Turning Back)**：在内区可以随时宣布回头，朝 Plain of Peril 返回。仍然每回合 1 格，但**忽略沿途所有格子的指示**。宣布后不能改主意，必须一路回到 Plain of Peril；到了之后行动自由（可以再前进，也可以经 Portal 离开）。
- 内区**不抽冒险卡**，遭遇内容就是格子上写的。
- **内区的生物不受任何法术影响，也不能被回避**（内区只能回避其他角色）。
- 内区只有 **Plain of Peril、Valley of Fire、Crown of Command** 三格可以遭遇其他角色。前两格按外区和中区的角色遭遇规则处理；Crown of Command 上**必须**遭遇其他角色。
- **Valley of Fire 只有持有 Talisman 的角色才能进入**，没有的必须回头。FAQ：哪怕只是要遭遇 Valley of Fire 上的角色，也得先有 Talisman 才能进；Destroy Magic 生效时，持 Talisman 者仍然可以进入。
- Crown of Command 只能从 Valley of Fire 进入。
- 内区路线 [推断，依据 S4 网格]：Plain of Peril 和 Valley of Fire 位于内环对角，两边各一条路，都是 3 格中间格 + 终点：
  - 顺时针：Plain of Peril → Mines → Vampire's Tower → Pits → Valley of Fire → Crown of Command
  - 逆时针：Plain of Peril → Crypt → Death (Dice with Death) → Werewolf Den → Valley of Fire → Crown of Command
  - （规则书只写了 “朝 Crown 前进 / 回头朝 Plain of Peril”；两条路线、自选方向是根据网格推出的，Mines 和 Crypt 的结果表里都含 “1) Plain of Peril”，与此相符。）
- FAQ：Misdirection 可以对内区角色施放（不能对 Crown 上或正在回头的角色），施法者可以让对方前进 1 格，或后退 1 格（后退不算回头，也不遭遇该格）。

### 4.7 Crown of Command 和 Command Spell [官方 + FAQ]
- 到达 Crown of Command 的角色**不再移动**，停在那里；**不能回头**。
- 有角色到达时格上已有其他角色，必须遭遇他（攻击或使用特殊能力都可以，FAQ）。两人以上同在 Crown 时，他们的回合**只能遭遇另一名在 Crown 上的角色**。
- **独自在 Crown 上的角色每回合必须对所有其他角色施放一次 Command Spell**：掷 1 骰，**1–3 无效，4–6 所有其他角色各失去 1 生命**。
- 被 Command Spell 杀死的玩家**输掉游戏**，不能再开新角色。
- **一旦有任何角色到达过 Crown of Command，此后死亡的角色一律出局**，即使那名角色后来离开了 Crown 也一样。
- Command Spell 不受法术持有上限和每回合施放数限制，技巧低于 3 也能施放（FAQ）；蟾蜍不能施放；Destroy Magic 生效时不能施放；Counterspell 只能在掷骰之前施放来抵消它。Crown 上的角色可以施放 Temporal Warp（FAQ）。
- FAQ：独自在 Crown 上时可以拿取格上的金币、物品、随从，格上的卡按正常遭遇规则处理。
- **胜利条件**：**场上剩下的最后一名角色获胜**（UH 摘要原话；规则书目标是 “用 Command Spell 迫使其他角色出局”）。

### 4.8 战斗 (Battles) [官方]
**何时发生**：① 遭遇敌人（Monster、Dragon、Animal）或任何标有力量的生物；② 你选择攻击另一名角色（除非你有能力改用灵能战斗）。

**角色对生物的战斗步骤**：
1. **回避 (Evade)**：先宣布是否回避；不回避就开打。
2. **施法**：要施放的法术和影响力量或技巧的效果都必须在掷攻击骰前处理。
3. **角色攻击骰**：掷 1 骰，攻击分 (attack score) = 骰值 + 力量 + 其他修正（只能用 1 件武器）。
4. **生物攻击骰**：由另一名玩家替生物掷 1 骰，加上生物的力量。**此时角色可以付 1 命运重掷自己的攻击骰。**
5. **比较**：角色分高则生物被杀；生物分高则角色被击败，失去 1 生命（物品、法术或能力可能抵消）；分数相同为**平手 (stand-off)**。**被击败或平手时，回合立即结束。**

**平手**：双方都不受伤，回合立即结束；下回合角色离开该格，不必再次遭遇那个对手（除非另有说明）。

**多个敌人**：同一格上有多个以力量攻击、**遭遇编号相同**的敌人时，它们合为一体：力量相加，只掷 1 次攻击骰。FAQ：只针对单个生物的法术、能力、效果只作用于其中一个（由角色选）；会把战斗变成平手或直接判角色失败的敌人效果作用于整场战斗（例：Cave Troll 再生把整场变成平手，两张卡都不能做战利品）。

**角色对角色的战斗**：
1. 被攻击方可以先回避；没回避或回避失败就开打。
2. 双方都可以在掷骰前施法。
3. 双方各掷攻击骰。两人都掷完后，**攻击方先决定是否付命运重掷**，然后防守方决定。攻击方放弃后，不能因防守方的决定而反悔。
4. 比较攻击分，高者胜，相同为平手。
5. **领取奖励**：胜者三选一：让败者失去 1 生命（可被物品或法术抵消），或拿走败者 1 件物品，或拿走败者 1 金币。如果这 1 点生命让败者死亡，胜者可以拿走败者任意的物品、随从、金币，剩下的留在格上。然后回合结束。
- FAQ：“替你作战的卡”（如 Summon Stormcrow）对角色作战：它赢了你照常领奖；它输了对方不能领奖；双方都用替身时都不能领奖。对生物作战：它赢了照常得战利品；它输了你不失血也不受其他影响，但回合照样结束。

**范例** [官方]：Wizard（力量 2 + 1 标记，技巧 5，Sword，Psionic Blast）在 Fields 遇到 Giant（力量 6）。他施放 Psionic Blast，把技巧值 5 加到力量上，战斗力量 = 5+2+1+1(Sword) = 9。Giant 掷 6 得 12，Wizard 掷 3 得 12，平手；Wizard 付命运重掷得 5，14 > 12，杀死 Giant 并留作战利品。

### 4.9 灵能战斗 (Psychic Combat) [官方]
- 何时发生：① 被 Enemy – Spirit 或任何标有技巧的生物攻击；② 有能力的角色（Wizard、Sorceress、Ghoul）攻击其他角色时选择灵能战斗（**被攻击时不能选择**）。
- 结算方式和战斗完全相同，区别只有两点：① 用技巧代替力量；② **物品不能抵消生命损失**（Armour、Helmet、Shield 无效）。

### 4.10 回避 (Evading) [官方]
- 通过某些手段（如 Immobility、Invisibility 法术；Elf 在 Woods、Dwarf 在 Hills 的能力）回避生物或角色后，回避者和对方之间**互不影响**。
- 内区只能回避角色，内区格子上的生物不能回避。
- 可以回避的遭遇：① 任何攻击你的东西；② 任何试图攻击你或对你使用特殊能力的角色；③ Event、Place、Stranger 卡带出来的生物（如 Cave 卡里的 Dragon）。
- FAQ：选择不攻击（如 Minstrel 不打动物）**不算回避**，格上有没击杀也没回避的敌人时，不能拿物品。

### 4.11 死亡 (Losing All Lives) [官方]
- 生命归零立即死亡：物品、魔法物品、随从、金币放在死亡的格子上；力量和技巧标记、命运退回库存；法术卡进法术弃牌堆；其他卡（包括战利品）和标记进各自的弃牌堆或库存；角色卡和模型移出游戏。
- 如果**还没有任何角色到达过 Crown of Command**，该玩家**下一回合**可以随机抽一张未使用的角色卡重新开始（按开局步骤 5–10）；否则出局。
- FAQ：死亡时进行中的 Warlock 任务作废。

---

## 5. 十四个基础角色 [Wiki S5，规则书和 FAQ 交叉核对]

所有角色开局都有 1 金币。下表 “法术” 指开局抽取的法术数。

| 角色 | 力量 Str | 技巧 Craft | 生命 Life | 命运 Fate | 阵营 | 起始格 | 开局法术 |
|---|---|---|---|---|---|---|---|
| Assassin 刺客 | 3 | 3 | 4 | 3 | Evil | City | 0 |
| Druid 德鲁伊 | 2 | 4 | 4 | 4 | Neutral | Forest | 1 |
| Dwarf 矮人 | 3 | 3 | 5 | 5 | Neutral | Crags | 0 |
| Elf 精灵 | 3 | 4 | 4 | 3 | Good | Forest | 0 |
| Ghoul 食尸鬼 | 2 | 4 | 4 | 4 | Evil | Graveyard | 0 |
| Minstrel 吟游诗人 | 2 | 4 | 4 | 5 | Good | Tavern | 0 |
| Monk 武僧 | 2 | 3 | 4 | 5 | Good | Village | 0 |
| Priest 牧师 | 2 | 4 | 4 | 5 | Good | Chapel | 1 |
| Prophetess 女先知 | 2 | 4 | 4 | 2 | Good | Chapel | 1 |
| Sorceress 女巫师 | 2 | 4 | 4 | 3 | Evil | Graveyard | 1 |
| Thief 盗贼 | 3 | 3 | 4 | 2 | Neutral | City | 0 |
| Troll 巨魔 | 6 | 1 | 6 | 1 | Neutral | Crags | 0 |
| Warrior 战士 | 4 | 2 | 5 | 1 | Neutral | Tavern | 0 |
| Wizard 巫师 | 2 | 5 | 4 | 3 | Evil | Graveyard | 2 |

基础游戏里没有开局自带物品的角色。

### 能力原文

**Assassin**（City，Evil）
- “You may assassinate when you attack a character or creature. You cannot assassinate when you are attacked by another character. When you assassinate, battle takes place as normal except that your victim may not roll a die to add to his Strength. If you win, you must force the loser to lose 1 life; you cannot take an Object or gold instead.”
- “You may not assassinate while at the Crown of Command.”
- FAQ：暗杀对任何生物都可用，不管是新抽的还是格上已有的；同时对战多个敌人时也可以用。
- 实现说明：暗杀时对方不掷攻击骰，攻击分 = 对方力量。

**Druid**（Forest，Neutral）
- “You begin the game with one Spell.”
- “You may change your alignment at will. At any given time though, you can only be of one alignment. For example, if you are carrying the Runesword and you wish to pray at the Chapel, you must ditch the Runesword.”
- “Whenever you land on the Woods, you may gain your full complement of Spells, according to your current Craft.”
- 仍受 “每回合最多改变一次阵营” 限制。FAQ：抽到影响阵营的 Event 时可以立刻改阵营来获利；落在 Woods 时可以在结算任何遭遇之前先补满法术。

**Dwarf**（Crags，Neutral）
- “You need not roll the die in the Crags or the Chasm unless you wish to. If you choose to roll, you must accept the result.”
- “You may evade creatures and characters in the Hills.”
- “After rolling the die in the Cave, you may add 1 to the score.”（Cave 是冒险卡 Place。）
- “You need only roll 1 die if you attempt to open the Portal of Power by Craft.”
- “You need only roll 2 dice in the Mines.”
- “You are unaffected by the Maze.”（Maze 是冒险卡。）

**Elf**（Forest，Good）
- “You need not roll the die in the Forest unless you wish to. If you choose to roll, you must accept the result.”
- “You may evade creatures and characters in the Woods.”
- “If you are on the Woods, instead of rolling the die for your move, you may move to any other Woods in the same Region.”（外区有 3 个 Woods，中区有 1 个 Woods，所以中区这一条实际上用不上 **[推断]**。）

**Ghoul**（Graveyard，Evil）
- “When you attack another character, you may choose to make the attack psychic combat. You may not do this when you are attacked by another character.”
- “Whenever you defeat a character in psychic combat, if you choose to take one of his lives, add it to your own.”
- “When you kill an Enemy in battle, you may raise it from the dead and keep it as a Follower instead of a trophy. You may have one of your raised Followers add its Strength to yours for one battle, after which it disintegrates to the discard pile. You may only use one raised Follower per battle.”

**Minstrel**（Tavern，Good）
- “Animals and Dragons will not attack you, although you may choose to attack them.”
- “If you do not attack an Animal, you may attempt to charm it. To do so, roll 1 die: if you roll higher than the Animal's Strength, it joins you as a Follower and adds its Strength to yours in battle. You may only use one charmed Animal per battle.”
- “You may take the Maiden and Princess from a character you land on.”
- FAQ：魅惑失败时动物不攻击，Minstrel 也不能再攻击它；不攻击动物或龙不算回避，格上有它们时不能拿物品。

**Monk**（Village，Good）
- “Your inner belief allows you to add your Craft value to your Strength during battle.”（加的是技巧**值**，即印刷值 3，**[不确定]** 是否包括标记；原文 “Craft value” 在规则书语境里指印刷值。）FAQ：可以和 Psionic Blast 叠加。
- “After rolling the die when praying, you may add 1 to the score.”
- “You may not use any Weapon or Armour during battle.”

**Priest**（Chapel，Good）
- “You begin the game with one Spell.”
- “After rolling the die when praying, you may add 1 to the score.”
- “You may choose to automatically destroy any Spirits without resorting to psychic combat. When you destroy a Spirit in this manner, you may not keep the Enemy as a trophy but you may gain one Spell.”
- “You may not use any Weapon during battle.”

**Prophetess**（Chapel，Good）
- “You begin the game with one Spell.”
- “During the game, you always have at least one Spell. (Gain a Spell each time you cast your last Spell).”
- “Whenever you have to draw Adventure Cards, you may discard one card of your choice that you do not wish to encounter and draw one more card to replace it, which you must encounter.”
- “At any time during the game, you may look at the Spell Cards held by other characters.”

**Sorceress**（Graveyard，Evil）
- “You begin the game with one Spell.”
- “When you attack another character, you may choose to make the attack psychic combat. You may not do this when you are attacked by another character.”
- “You may attempt to beguile a character that you land on, allowing you to take one gold or Object of your choice. To do so, roll one die: you must roll a 6 to beguile a good character; 5 or 6 for a neutral character; or a 4, 5, or 6 for an evil character.”
- “You may take any one Follower, except the Maiden, Unicorn, or Princess from a character that you land on.”
- FAQ：beguile 算作本次的 “使用能力”，不能同时攻击，失败后也不能再攻击。

**Thief**（City，Neutral）
- “You may take one gold or Object of your choice from a character that you land on.”
- “Whenever you visit the Market, Market Day, or Village you may take one card of your choice from the Purchase deck for free.”

**Troll**（Crags，Neutral）
- “You need not roll the die in the Crags unless you wish to. If you choose to roll, you must accept the result.”
- “Whenever you roll a 6 for your move, you may regenerate instead of moving. If you choose to regenerate, heal one life and your turn immediately ends.”（只看天然骰值。）

**Warrior**（Tavern，Neutral）
- “You may roll two dice in battle and use the higher attack roll to determine your attack score.”
- “You may use two Weapons at the same time.”

**Wizard**（Graveyard，Evil）
- “You begin the game with two Spells.”
- “During the game, you always have at least one Spell. (Gain a Spell each time you cast your last Spell)”
- “When you attack another character, you may choose to make the attack psychic combat. You may not do this when you are attacked by another character.”
- FAQ：同时持有 Wand 也只保底 1 个法术。

---

## 6. 版图：每一格

### 6.1 布局（7×7 网格，来源 S4，已与规则书范例核对）
三个同心环：外区 7×7 外圈 24 格，中区 5×5 环 16 格，内区 3×3 环 8 格，中央为 Crown of Command。列 A–G 从左到右，行 1–7 从上到下（S4 作者说明 “Village 为 A1、City 为 G7”）。

```
      A          B              C               D                E                 F               G
1  Village    Fields         Graveyard       Woods            Sentinel          Hills           Chapel
2  Fields     PortalOfPower  Black Knight    Hidden Valley    Hills(M)          Cursed Glade    Fields
3  Forest     Castle         Plain of Peril  Mines            Vampire's Tower   Runes           Crags
4  Plains     Runes          Crypt           CROWN OF COMMAND Pits              Chasm           Plains
5  Ruins      Woods(M)       Death           Werewolf Den     Valley of Fire    Runes           Woods
6  Fields     Temple         Desert          Oasis            Desert            Warlock's Cave  Fields
7  Tavern     Plains         Woods           Plains           Hills             Fields          City
```

核对：① 规则书范例 “Graveyard 掷 6 → Sentinel → Hills → 逆时针 → 落在 Portal of Power” 与网格完全吻合（C1→D1→E1→E2→D2→C2→B2）；② 外区的四个角是四座建筑 Village、Chapel、City、Tavern；③ Tavern (A7) 的船夫送你去 Temple (B6)，两格在对角上相邻；④ Mines 和 Crypt 结果表里的 Plain of Peril、Portal of Power、Warlock's Cave、Tavern、City 都是地图上真实的格子。
**[不确定]**：实体版图不是严格的方格，但环上的相邻顺序是可靠的（FFG 论坛另一位用户独立给出的顺时针序列与此一致）。

### 6.2 外区 (Outer Region) 24 格：顺时针序列
索引 O0–O23，从 Village 开始顺时针（向右沿顶边，再沿右边向下……）：

| 索引 | 格子 | 坐标 | 索引 | 格子 | 坐标 |
|---|---|---|---|---|---|
| O0 | Village 村庄 | A1（角） | O12 | City 城市 | G7（角） |
| O1 | Fields 田野 | B1 | O13 | Fields | F7 |
| O2 | Graveyard 墓地 | C1 | O14 | Hills 丘陵 | E7 |
| O3 | Woods 树林 | D1 | O15 | Plains 平原 | D7 |
| O4 | Sentinel 哨兵 | E1（桥 ↔ M3） | O16 | Woods | C7 |
| O5 | Hills | F1 | O17 | Plains | B7 |
| O6 | Chapel 礼拜堂 | G1（角） | O18 | Tavern 酒馆 | A7（角） |
| O7 | Fields | G2 | O19 | Fields | A6 |
| O8 | Crags 峭壁 | G3 | O20 | Ruins 遗迹 | A5 |
| O9 | Plains | G4 | O21 | Plains | A4 |
| O10 | Woods | G5 | O22 | Forest 森林 | A3 |
| O11 | Fields | G6 | O23 | Fields | A2 |

统计：Fields×6、Plains×4、Woods×3、Hills×2，加上 Village、Graveyard、Sentinel、Chapel、Crags、City、Tavern、Ruins、Forest 各 1，共 24。

### 6.3 中区 (Middle Region) 16 格：顺时针序列
索引 M0–M15，从 Portal of Power (B2) 开始顺时针：

| 索引 | 格子 | 坐标 | 索引 | 格子 | 坐标 |
|---|---|---|---|---|---|
| M0 | Portal of Power 力量之门 | B2（角，↔ I0） | M8 | Warlock's Cave 术士洞穴 | F6（角） |
| M1 | Black Knight 黑骑士 | C2 | M9 | Desert 沙漠 | E6 |
| M2 | Hidden Valley 隐秘山谷 | D2 | M10 | Oasis 绿洲 | D6 |
| M3 | Hills（桥 ↔ O4 Sentinel） | E2 | M11 | Desert | C6 |
| M4 | Cursed Glade 诅咒林地 | F2（角） | M12 | Temple 神殿 | B6（角） |
| M5 | Runes 符文 | F3 | M13 | Woods | B5 |
| M6 | Chasm 深渊 | F4 | M14 | Runes | B4 |
| M7 | Runes | F5 | M15 | Castle 城堡 | B3 |

统计：Runes×3、Desert×2，加上 Portal of Power、Black Knight、Hidden Valley、Hills、Cursed Glade、Chasm、Warlock's Cave、Oasis、Temple、Woods、Castle 各 1，共 16。

### 6.4 内区 (Inner Region) 8 格 + 中心
索引 I0–I7，从 Plain of Peril (C3) 开始顺时针：

| 索引 | 格子 | 坐标 |
|---|---|---|
| I0 | Plain of Peril 危险平原（↔ M0 Portal） | C3 |
| I1 | Mines 矿坑 | D3 |
| I2 | Vampire's Tower 吸血鬼塔 | E3 |
| I3 | Pits 深坑 | E4 |
| I4 | Valley of Fire 火焰谷（→ Crown） | E5 |
| I5 | Werewolf Den 狼人巢穴 | D5 |
| I6 | Death（Dice with Death 与死神掷骰） | C5 |
| I7 | Crypt 地穴 | C4 |
| 中心 | Crown of Command 统御王冠 | D4 |

### 6.5 木筏 “正对面” 对照 [推断，依据网格相邻关系]
外区边上的格子对应向内相邻的中区格；外区四角对应对角的中区角格。中区角格对应 2–3 个外区格，“任选其一”。

| 外区 | → 中区 | 外区 | → 中区 |
|---|---|---|---|
| O0 Village（角） | M0 Portal | O12 City（角） | M8 Warlock's Cave |
| O1 Fields | M0 Portal | O13 Fields | M8 Warlock's Cave |
| O2 Graveyard | M1 Black Knight | O14 Hills | M9 Desert |
| O3 Woods | M2 Hidden Valley | O15 Plains | M10 Oasis |
| O4 Sentinel | M3 Hills | O16 Woods | M11 Desert |
| O5 Hills | M4 Cursed Glade | O17 Plains | M12 Temple |
| O6 Chapel（角） | M4 Cursed Glade | O18 Tavern（角） | M12 Temple |
| O7 Fields | M4 Cursed Glade | O19 Fields | M12 Temple |
| O8 Crags | M5 Runes | O20 Ruins | M13 Woods |
| O9 Plains | M6 Chasm | O21 Plains | M14 Runes |
| O10 Woods | M7 Runes | O22 Forest | M15 Castle |
| O11 Fields | M8 Warlock's Cave | O23 Fields | M0 Portal |

能造木筏的格子（Woods、Forest）：O3→M2、O10→M7、O16→M11、O22 Forest→M15、M13 Woods(中)→O20 Ruins。对角对应（角格之间）是否算 “正对面” **[不确定]**，建议做成可配置。

### 6.6 每格原文和效果
（引号内是棋盘原文 [S4]；其余是说明、FAQ 和实现备注。）

#### 外区

**Village 村庄（O0）**
> “Visit the Blacksmith, Healer or Mystic.
> Blacksmith (Purchase any, if available): Helmet (2G), Sword (2G), Axe (3G), Shield (3G), Armour (4G).
> Healer: Heal up to your life value at the cost of one gold each.
> Mystic (Roll 1 die): 1) Become evil. 2-3) Ignored. 4) Become Good. 5) Gain 1 Craft. 6) Gain 1 Spell.”
- 三选一。FAQ：只能选你能完成的选项（Blacksmith 要买得起，Healer 要缺血且付至少 1G），都完成不了就必须去 Mystic。
- Thief 在 Village 可以从购买牌堆免费拿 1 张。

**Fields 田野（O1、O7、O11、O13、O19、O23）**
> “Draw 1 Card. Do not draw a card if there is already one in this space.”

**Graveyard 墓地（O2）**
> “Based on alignment.
> Good: Lose one life.
> Neutral: Replenish fate up to your fate value at the cost of one gold each.
> Evil: Either replenish fate up to your fate value for free, or pray by rolling one die. 1-4) Ignored. 5) Gain 1 fate. 6) Gain 1 Spell.”

**Woods 树林（O3、O10、O16；中区 M13）**
> “Draw 1 Card. Do not draw a card if there is already one in this space.”
- 可以造木筏（持 Axe，回合开始时）；Elf 在这里可以回避，还能在同区 Woods 之间瞬移；Druid 落在这里可以补满法术。

**Sentinel 哨兵（O4）**
> “Draw 1 card. Do not draw a card if there is already one in this space. If you are crossing to the Middle Region, do not draw a card. Instead, you must first defeat the Sentinel with Strength 9. Do not fight the Sentinel when crossing from the Middle Region.”
- 详见 4.2。Sentinel 是力量 9 的生物（可以被法术影响、可以被回避，因为它在外区）。

**Hills 丘陵（O5、O14；中区 M3）**
> “Draw 1 Card. Do not draw a card if there is already one in this space.”
- Dwarf 在这里可以回避。

**Chapel 礼拜堂（O6）**
> “Based on alignment.
> Evil: Lose one life.
> Neutral: Heal up to your life value at the cost of one gold each.
> Good: Either heal up to your life value for free, or pray by rolling one die. 1-4) Ignored. 5) Gain 1 life. 6) Gain 1 Spell.”
- Monk 和 Priest 祈祷时结果可以 +1。

**Crags 峭壁（O8）**
> “Roll 1 die. 1) Attacked by a spirit with Craft 4. 2-3) Lost; lose your next turn. 4-5) Safe. 6) A barbarian leads you out; gain 1 Strength.”
- Dwarf、Troll 可以不掷（不掷 = 无事发生）。结果 1 是技巧 4 的灵能战斗。

**Plains 平原（O9、O15、O17、O21）**
> “Draw 1 Card. Do not draw a card if there is already one in this space.”

**City 城市（O12）**
> “Visit the Doctor, Alchemist or Enchantress.
> Doctor: Heal up to two lives at the cost of one gold each.
> Alchemist: Discard any number of Objects you have and gain one gold for each.
> Enchantress (Roll 1 die): 1) Turn into a Toad. 2) Lose 1 Strength. 3) Lose 1 Craft. 4) Gain 1 Craft. 5) Gain 1 Strength. 6) Gain 1 Spell.”
- FAQ：Doctor 必须至少花 1G 且确实缺血；Alchemist 必须至少卖 1 件物品；两者都做不到时必须去 Enchantress。

**Tavern 酒馆（O18）**
> “Roll 1 die.
> 1) Get drunk and collapse in a corner; miss 1 turn.
> 2) Get tipsy and fight a farmer with Strength 3.
> 3) Gamble and lose 1 gold.
> 4) Gamble and win 1 gold.
> 5) A wizard offers to teleport you to any other space in this Region as your next move.
> 6) A boatman offers to ferry you to the Temple as your next move.”
- FAQ：掷到 3 但没钱时无惩罚；掷到 5 后即使要跳过下一回合，下一次能移动时仍然可以传送（传送目标为外区任意其他格）。结果 6 在下一回合代替移动，直接到中区的 Temple。
- 实现备注：5 和 6 是 “下回合的移动” 选项，到时可以选择接受或放弃 **[推断：原文是 “offers”]**。

**Ruins 遗迹（O20）**
> “Draw 2 Cards. If there are already any cards in this space, draw only enough to take the total to two cards.”

**Forest 森林（O22）**
> “Roll 1 die. 1) Attacked by a brigand with Strength 4. 2-3) Lost; lose your next turn. 4-5) Safe. 6) A ranger guides you out; gain 1 Craft.”
- Elf 可以不掷。可以造木筏。

#### 中区

**Portal of Power 力量之门（M0）**：原文见 4.5。

**Black Knight 黑骑士（M1）**
> “Suffer one penalty. Either pay one gold (discard) or lose one life.”
- 没钱就只能失去生命 **[推断]**。

**Hidden Valley 隐秘山谷（M2）**
> “Draw 3 Cards. If there are already any cards in this space, draw only enough to take the total to three cards.”

**Hills（M3）**：同外区 Hills，Draw 1 Card；桥连 Sentinel。

**Cursed Glade 诅咒林地（M4）**
> “Draw 1 Card. Do not draw a card if there is already one in this space. Strength and Craft derived from any Objects and Magic Objects do not count on this space, nor may you use Magic Objects or cast Spells.”
- 只在遭遇该格时生效（FAQ）。技巧下降后法术超限要立即弃掉（规则书例：Wizard 失去 Solomon's Crown 的 +2，法术从 3 个降到 2 个）；离开后恢复。随从的加成仍然计算。

**Runes 符文（M5、M7、M14）**
> “Draw 1 Card. Do not draw a card if there is already one in this space. Any creatures that you fight here adds 2 to their attack rolls.”

**Chasm 深渊（M6）**
> “Roll one die for yourself, and one for each of your Followers. If a 1 or 2 is rolled for yourself, lose 1 life. If a 1 or 2 is rolled for a Follower, it is killed.”
- Dwarf 可以不掷。也是摆脱 “必须带走的随从” 的途径（FAQ）。

**Warlock's Cave 术士洞穴（M8）**
> “You may roll 1 die to accept a quest.
> 1) Take 1 life from another character.
> 2) Kill 1 Enemy.
> 3) Deliver (discard) 1 Follower.
> 4) Deliver (discard) 1 Magic Object.
> 5) Deliver (discard) 3 Gold.
> 6) Deliver (discard) 2 Gold.
> When you complete the quest, the Warlock immediately teleports you back here and gives you a Talisman, if available, as your reward.”
- 规则书第 17 页：接不接任务自由，接了就掷骰随机决定；同一时间只能有一个任务；完成后再到这里可以接新任务（重新掷骰）；**能完成时必须立即完成**；**任务未完成前不能开 Portal of Power**。
- FAQ：完成后被传送回来领 Talisman，回合就此结束，不能再接任务或遭遇格子和角色；任务期间从别处得到 Talisman，仍然要完成任务；Blizzard 生效时照样传送；死亡则任务作废。
- 实现备注：1) 要在战斗中击败一名角色并让他失去 1 生命（被护甲抵消的不算 **[推断]**）；2) 要在接任务之后杀死一个 Enemy；3)–6) 交付时直接弃掉，交付 “能完成就立即完成”，所以接任务时身上已经有合适的物品或金币，就当场完成 **[推断]**。

**Desert 沙漠（M9、M11）**
> “Lose 1 life then draw 1 card. Do not draw a card if there is already one in this space.”
- 有 Water Bottle 就不失血。遭遇角色而不遭遇格子时不失血（FAQ）。

**Oasis 绿洲（M10）**
> “Draw 2 Cards. If there are already any cards in this space, draw only enough to take the total to two cards.”

**Temple 神殿（M12）**
> “Pray: Roll 2 dice.
> 2) Lose 2 lives. 3) Lose 1 life. 4) Lose 1 Follower. 5) Enslaved; stay here until you roll a 4, 5, or a 6 for your move. 6) Gain 1 Strength. 7) Gain 1 Craft. 8-9) Gain 1 Spell. 10) Gain a Talisman. 11) Gain 2 fate. 12) Gain 2 lives.”
- Monk 和 Priest 可以 +1。FAQ：掷到 10 但不想要 Talisman 时，把它正面朝上留在格上（没有剩余 Talisman 时无效）。被奴役期间每回合掷移动骰，4–6 才能脱身并按点数移动 **[推断]**；被奴役时不能用任何替代移动效果（FAQ）。
- Temple 是否必须祈祷：原文是 “Pray: Roll 2 dice.”，按 “必须执行格子指示” 处理，即遭遇格子就必须祈祷 **[推断]**。

**Woods（M13）**：同外区 Woods。

**Castle 城堡（M15）**
> “Royal Doctor. Heal up to your life value at the cost of one gold each. If you have the Prince or Princess, heal up to two lives for free.”
- FAQ：可以先用 Prince 或 Princess 免费治疗 2 点，同一回合再把随从换成 3 金币（随从卡上的效果）。

#### 内区

**Plain of Peril 危险平原（I0）**
> “Stop here. Move only one space per turn.”
- 通过 Portal 后回合在这里结束。这里可以遭遇其他角色。

**Mines 矿坑（I1）**
> “Roll 3 dice. Subtract your Craft from the total and move directly to: 0) Mines. 1) Plain of Peril. 2-3) Portal of Power. 4-5) Warlock's Cave. 6+) Tavern.”
- 规则书：进入这一格就要掷骰，立即移到对应格，这算作该角色的移动；结果是 Mines 本身的，下回合可以离开（继续前进）。
- Dwarf 只掷 2 骰。结果 ≤0 按 0 处理 **[推断]**。被送到外区或中区后，按 FAQ “遭遇中被移到其他格就在新格继续遭遇” 处理 **[推断]**。

**Vampire's Tower 吸血鬼塔（I2）**
> “Suffer blood loss. Roll one die to determine how many lives the Vampire takes. You may discard any number of Followers to avoid the loss of life. Each Follower you discard prevents the loss of one life. 1-2) Lose 1 life. 3-4) Lose 2 lives. 5-6) Lose 3 lives.”
- 执行完，下回合即可前进 **[推断]**。

**Pits 深坑（I3）**
> “Fight the Pitfiends. Roll one die and fight that many Pitfiends with Strength 4 each one-by-one until either you are defeated or you defeat all of the Pitfiends. You may move on the turn after all Pitfiends are defeated.”
- 规则书：每次落在这里都重新掷骰决定数量，逐个战斗，直到被击败或全部打完，然后回合结束；被击败时下回合继续打剩下的（或者回头）。FAQ：每个 Pit Fiend 是独立的一场战斗（Psionic Blast 只对一场有效）。平手也会让本回合结束 **[推断]**。

**Valley of Fire 火焰谷（I4）**
> “You must have a Talisman to enter. You can only enter if you have a Talisman. If you do not have one, you must turn back. The Crown of Command can only be reached from this space.”

**Werewolf Den 狼人巢穴（I5）**
> “Fight the Werewolf: Roll two dice for the Werewolf's Strength, then fight it. If you lose, lose one life and you fight the same Werewolf again on your next turn. You cannot move on until you have defeated the Werewolf.”
- 每名角色面对各自的狼人；力量在落到这一格时用 2 骰决定，之后不变，直到你离开（规则书例：力量 8 的狼人第二回合仍然是 8）。平手同样留在原地，下回合再战 **[推断]**。

**Death 死神（I6）**
> “Dice with Death. Roll two dice for yourself and two dice for Death. If the scores are equal: Dice with Death on your next turn. If your score is lower: Lose one life and Dice with Death again on your next turn. If your score is higher: You may move on your next turn.”
- 命运只能重掷自己 2 颗骰中的 1 颗，不能重掷死神的骰子。

**Crypt 地穴（I7）**
> “Roll 3 dice. Subtract your Strength from the total and move directly to: 0) Crypt. 1) Plain of Peril. 2-3) Portal of Power. 4-5) Warlock's Cave. 6+) City.”
- 同 Mines，只是减力量，6+ 送到 City。

**Crown of Command 统御王冠（中心）**
> “See the rules.”（版图上没有文字。）详见 4.7。

---

## 7. 其他结束方式 (Alternative Endings)
- **基础游戏没有 “其他结束方式” 卡。** Alternative Ending 卡来自扩展（FAQ 提到 Warlock Quest、Hand of Doom 等，都属于扩展内容），基础版不实现。
- 基础游戏的结束方式只有一种：Crown of Command 上的 Command Spell 淘汰其他角色，**最后剩下的角色获胜**。
- 规则书第 21 页的可选规则可以改变结束方式：Sudden Death（先到 Crown 者胜，或者限时计分）、Talisman Bloodbath、Command Spell 放宽（见第 2 节）。

---

## 8. 待核对事项汇总
1. 购买牌堆 28 张的具体构成（第 1 节），以及冒险牌堆 104 张、法术牌堆 24 张的完整清单和份数，需要另做卡牌调研。
2. 木筏 “正对面” 的精确对应，特别是角格（6.5）。
3. 内区两条路线、可自选方向（4.6）：由网格推断，规则书没有明写。
4. Mines 和 Crypt 结果 ≤0 的处理；被送到新格后是否遭遇新格（推断为要遭遇）。
5. Monk 的 “Craft value” 是否包括技巧标记（倾向：只算印刷值）。
6. Tavern 结果 5 和 6、Temple 被奴役的具体执行细节。
7. Warlock 任务 1)、2) 的完成判定。
8. 规则书没有规定力量和技巧的上限，只受标记总数（各 40）限制。

---

## 9. 第 5 版（Avalon Hill，2024）主要差异（简述）[S7，二手资料，未直接查阅 5 版规则书]
- **结束方式**：取消 Command Spell。角色在 Crown of Command 挑战 **Elder Dragon**（长老龙），击败它即获胜。
- **阵营**：开局时由玩家自选阵营。
- **命运**：仍然可以重掷；新增：掷完移动骰后可以付 1 命运无视结果，改为向任意方向移动至多 6 格，到一个没有其他角色的格子。两名角色交战后，**败者获得 1 命运**。
- **战利品**：不再是 7 点换 1，改为兑换的点数必须 ≥ 当前对应属性值（例：力量 4 需要 4 点以上的战利品换 +1）。
- **Talisman**：不占携带上限（类似饰品），最多持有 1 个，不能主动丢在版图上。
- **Warlock**：任务期间从别处得到 Talisman，任务就结束，不会被传送回洞穴；术士只在手上有 Talisman 可给时才把你传回去。
- **蟾蜍**：持续时间从 3 回合改为 1 回合，蟾蜍不能使用命运。
- **死亡**：不再随机换新角色从起始格重来。按 Nomad 的说法，角色在 Village 复活并保留全部装备，下一回合用每点 1 金币买回生命（不超过起始生命值）；GameGrin 的说法是 “带着全部装备复活，生命取决于持有的金币”。
- **版图**：Crags 不再让你失去回合；抽牌格改用 +1/+2 图标；中心改为 Elder Dragon 对决；其他格子也有调整（来源没有列全）。
- **骰子**：Talisman 符号改为代表 6（4 版代表 1）。
- **角色**：多名经典角色的数值和能力重新平衡。卡牌尺寸改变，不兼容 4 版扩展。
