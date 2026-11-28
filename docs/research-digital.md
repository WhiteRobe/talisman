# Talisman（圣符国度）数字化调研

> 调研日期：2026-11-28。用途：非商业网页复刻（Revised 4th Edition，下称 4RE）。
> 标注说明：【已验证】= 本次用 curl -sI / 抓取确认可达；【来源】= 搜索结果给出的说法；【推测】= 根据经验整理，未找到出处。

---

## 1. 现有数字化实现

### 1.1 Nomad Games：Talisman: Digital Edition（2014，后改名 Digital Classic Edition，Steam appid 247000）
- 规则基于 4RE，支持单机对 AI、在线多人、热座，有大量 DLC 扩展。
- **版图**：3D 俯视整张版图，镜头可以缩放、旋转。角色以立体模型显示。
- **移动方向**：先自动掷骰，然后把顺时针和逆时针两个可达格**同时高亮**，玩家点击目标格即可。点了之后才进入遭遇阶段。如果格子里有其他角色，会先让你选「遭遇格子」还是「攻击角色」。
- **战斗骰**：双方骰子以 3D 物理骰形式滚动，结算面板显示「骰点 + 力量/智慧 + 加值」。每次掷骰后都会弹出命运点（Fate）重掷询问，并给其他玩家留出打断时机，比如施法、反制法术。评测普遍抱怨这一环节太慢。
- **卡牌揭示**：抽到的冒险牌放大翻到屏幕中央，看清后再缩到格子上。
- **口碑**：UI 被大量吐槽，主要是点击不准、延迟高、等其他玩家的时间长（[Metacritic 用户评论](https://www.metacritic.com/game/talisman-digital-edition/user-reviews/)、[TheXboxHub](https://www.thexboxhub.com/talisman-digital-edition-review/)）。官方后来加了「加速其他玩家 / 加速 UI / 跳过回合」选项。[TechRaptor](https://techraptor.net/gaming/article/talisman-digital-edition-review-claim-crown-command) 认为 **House Rules 选项是最好的功能**，包括限时游戏、Race to the Crown、Bloodbath 等。
- **AI（Steam 讨论区）**：
  - 用的是**目标系统**，分短期目标和长期目标：先把属性刷到能过威能之门（Portal of Power）的门槛，再冲王冠（[讨论](https://steamcommunity.com/app/247000/discussions/0/496879865898225014/)）。
  - 维护仇恨列表（hatelist），选目标时参考阵营、持有物品和对手强度，往往盯着最强的人类玩家。
  - Talisman 的价值和「离冲王冠还差多少属性」挂钩。
  - 常见缺陷：冲王冠太保守（属性 15+ 还在刷 50 回合）；爱去女巫、Enchantress 那里赌；能选物理或魔法战斗时选反；自己跑进 Dungeon 等高危区送死；乱用重掷。打开 Bloodbath 后 AI 才算有点挑战（[AI Improvement Roundtable](https://steamcommunity.com/app/247000/discussions/0/558749191513955136/)、[AI fails at basic thinking](https://steamcommunity.com/app/247000/discussions/0/3658515990053510252/)）。
  - **对本项目的启示**：AI 用「属性阈值 → 拿 Talisman → 冲内域」的分阶段目标机；高危格做 EV（期望值）评估；PvP 目标按威胁度（离王冠的距离 × 属性）排序。

### 1.2 Talisman: Prologue / Talisman: Origins（Nomad，单人战役）
- Origins 有 4 个战役共 20 章，是任务驱动的单人游戏，部分章节会缩短对局。被批评的地方：教程过长、手机上卡牌字太小又不能缩放、有 bug、一个人玩久了乏味（[Pixelated Cardboard](https://www.pixelatedcardboard.com/talisman-origins-review/)、[GuruGamer](https://gurugamer.com/reviews/talisman-origins-review-nomad-games-ambitious-board-game-remake-4713)）。
- **启示**：单人模式加「章节目标 + 回合上限」，比纯粹和 AI 赛跑更有意思。卡牌要能点开大图。
- 另有《圣符国度：数字第5版》（Talisman: Digital 5th Edition，2025 年 12 月上 Xbox 和 PC，支持 Play Anywhere）（[来源](https://niubi.wiki/2025/12/24/46565/)）。

### 1.3 ZX Spectrum《Talisman》（1985，SLUG / Games Workshop）
- 基于第 2 版规则，用二维像素版图、键盘菜单操作。【推测】方向选择大概是菜单里选「左/右」，没找到详细资料（[Wikipedia](https://en.wikipedia.org/wiki/Talisman_(video_game))）。

### 1.4 Tabletop Simulator 模组
- 大部分 Steam Workshop 页面已经**因版权被下架**。【已验证】2863433698 返回 404。仍在搜索结果里出现的有：
  - [2863433698](https://steamcommunity.com/sharedfiles/filedetails/?id=2863433698) Full + 100 Expansions，无脚本，已 404
  - [3021335481](https://steamcommunity.com/sharedfiles/filedetails/?id=3021335481) PHOENIX 版，含全部官方扩展和规则书
  - [878979138](https://steamcommunity.com/sharedfiles/filedetails/?id=878979138) LordSerion 版，有座位按钮，可一键重置生命、力量、智慧
  - [1809165574](https://steamcommunity.com/sharedfiles/filedetails/?id=1809165574) ENG/HUN 版，版图是整块**扫描**图
  - [2541703922](https://steamcommunity.com/sharedfiles/filedetails/?id=2541703922) 高清版图和角色卡，但作者提醒主版图经 AI 放大，文字会失真
  - KaneZet 的 **Talisman Rogue**：把 4RE 改成单人 roguelike
- TTS 的 UX 是完全手动的：拖模型、手动翻牌、物理骰子。脚本版只额外提供计数器和自动 setup。
- 资产链接：TTS 模组的 JSON 存档（`~/Documents/My Games/Tabletop Simulator/Mods/Workshop/<id>.json`）里，`ImageURL` / `FaceURL` / `BackURL` 字段通常指向 `steamusercontent-a.akamaihd.net/ugc/...` 或 imgur。要拿到这些链接，必须先在本机订阅模组。【推测】对应模组被下架后，这些链接多数仍能访问，但版权风险很高。

### 1.5 开源项目
| 项目 | 语言 | 说明 |
|---|---|---|
| [rhianor1975/projects](https://github.com/rhianor1975/projects)（Talisman 子目录）【已验证 200】 | C + ncurses | 第 2 版规则，所有扩展，三种可选规则（6 种替代结局、Henchmen、Chaos Bloodbath）。三层版图画成 7×7 网格的外圈：24+16+8+1=49。AI「在版图上做规划而不做搜索」，即目标驱动。支持 `--watch` 观看 AI 对战、带种子的无头自动对局回放、运行时检查规则不变量。MIT 许可。**最值得参考。** |
| [tomasvalettini/Talisman](https://github.com/tomasvalettini/Talisman) | C++/Qt 4.8 | 老项目，规模小 |
| [lordjancso/talisman-server](https://github.com/lordjancso/talisman-server) | PHP/Symfony | 2015 年的服务端 API 克隆 |
| [JesusPhish/TalismanTracker](https://github.com/JesusPhish/TalismanTracker) | Android | 属性记录工具 |
| [talisman-dict.github.io](https://github.com/topics/talisman) | JS | 法英卡牌对照字典，可参考卡牌数据结构 |
- **boardgame.io**：没有找到 Talisman 移植。boardgame.io 是 MIT 许可，自带 phases、turn order、bot（MCTS）和 lobby，适合本项目（[repo](https://github.com/boardgameio/boardgame.io)）。

### 1.6 UX 建议汇总
1. 移动：掷骰后把两个方向的目标格高亮，旁边显示格子名和效果摘要，点一下确认。有「可选择移动距离」的能力时（如精灵在森林间跳转），把所有合法格都高亮。
2. 战斗：用 2D 骰子动画，0.5 秒左右。结算公式一行写清楚。命运重掷用一个按钮，带倒计时。AI 回合默认跳过打断询问。
3. 卡牌：从牌堆翻开、放大，1 秒后自动落到格子上。可以点开大图，有文字版 tooltip。
4. 加速：提供「AI 回合快进 / 跳过动画」，这是 Nomad 版最大的教训。

---

## 2. 可复用素材

> 注意：版图、卡图和角色画的版权归 Games Workshop / Pegasus 等版权方。非商业项目也建议**只做本地或自托管、不公开分发**，或者自绘简化版图（矢量格子 + 名称）。

| 资源 | URL | 规格 / 状态 |
|---|---|---|
| Talisman Island 杂项文件页 | https://www.talismanisland.com/resources/miscellaneous-files/ | 【已验证 200】 |
| 4RE 俯视全版图 playmat（标准版图） | https://www.talismanisland.com/talisman-boards-playmat.zip | 【已验证 200】62,233,746 B（约 59 MB），150dpi 全尺寸 |
| 同上 + Dragon Realm / Dragon's Tower / Cataclysm | `talisman-boards-regular-dragon-playmat.zip` / `talisman-boards-regular-tower-playmat.zip` / `talisman-boards-cataclysm-playmat.zip`（同一域名） | 150dpi |
| 4RE 角色卡背（带出血） | https://www.talismanisland.com/4re_character_back_with_bleed.zip | 【已验证 200】约 367 KB |
| Talisman 矢量 Logo | https://www.talismanisland.com/talisman-vector-logo.zip | 【已验证 200】约 34 KB |
| 数字版替代结局卡 | https://www.talismanisland.com/digital-endings.zip | 【已验证 200】约 2.8 MB |
| 角色卡 / 冒险卡模板 | `char-template-300di-1570x1270.zip`（角色卡 1570×1270 @300dpi）、`adv-templates-300dpi-mpc-555x816.zip`（冒险卡 555×816 @300dpi） | 可用来自制卡面 |
| 属性转盘 | `talisman_attribute_dials.zip` | 可作 UI 图标参考 |
| 4RE 资源页（含 Realm of Souls 幽灵版图 150dpi，18.8 MB） | https://www.talismanisland.com/resources/expansions/revised-4th-edition/ | 【已验证 200】 |
| BGG 图片 "High Resolution Scans of the Map" | https://boardgamegeek.com/image/379771/talisman-revised-4th-edition | 评论指出这是**非 Revised** 的 4 版版图（村庄结果不同）。BGG 对 curl 和 XML API 返回 403/401，需要用浏览器访问 |
| BGG 文件区（地图速查等） | https://boardgamegeek.com/files/thing/27627 | 需登录下载 |
| BGG 条目 | https://boardgamegeek.com/boardgame/27627/talisman-revised-4th-edition | |
| Talisman Wiki（Fandom） | https://talisman.fandom.com/ | curl 返回 403（Cloudflare），浏览器可访问。有每张卡的图和文字，适合整理卡牌数据 |

---

## 3. 中文命名

- **正式中文名：《圣符国度》**（繁体《聖符國度》）。简中第四版由**游人码头**引进（[卡牌屋](https://bghut.com/goods-4567-%E8%81%96%E7%AC%A6%E5%9C%8B%E5%BA%A6+%E7%B0%A1%E9%AB%94%E4%B8%AD%E6%96%87%E7%AC%AC%E5%9B%9B%E7%89%88.html)、[桌游行者](https://bgwalker.com/product/jwrGMeGHvi21pq1z)、[知乎](https://zhuanlan.zhihu.com/p/210302926)）。台湾早年用艾客米的译名《魔符大地》（[blog](https://synn-solis.blogspot.com/2011/06/talisman-ffg.html)）。数字版叫《圣符国度：数字版》，Origins 叫《圣符国度：起源》，另有《圣符国度：数字第5版》。
- 核心术语【来源：游人码头宣传和社区】：谕令王冠（Crown of Command）、谕令术（Command Spell）、圣符（Talisman）、外域 / 中域 / 内域（Outer / Middle / Inner Region）、术士洞穴（Warlock's Cave）、阵营（Alignment）。
- 游人码头简中规则书 PDF 原链接已失效，Wayback 存档在：http://web.archive.org/web/20170424090611/http://gameharbor.com.cn/resource/Talisman_Rules_chs.pdf （可用状态 200，本次下载未成功，需要用浏览器打开）。

### 3.1 14 名基础角色（出自 [Steam 中文指南](https://steamcommunity.com/sharedfiles/filedetails/?id=325503735)，玩家翻译；【已抓取验证】）
| 英文 | 中文（指南用名） | 备选 / 常见译名 |
|---|---|---|
| Assassin | 刺客 | |
| Druid | 德鲁伊 | |
| Dwarf | 矮人 | |
| Elf | 精灵 | |
| Ghoul | 掘墓者 | 食尸鬼（数字第 5 版宣传用名） |
| Minstrel | 吟游诗人 | |
| Monk | 僧侣 | 修士 |
| Priest | 牧师 | 祭司 |
| Prophetess | 先知 | 女先知（贴吧预览帖用「先知」） |
| Sorceress | 邪术师 | 女术士 |
| Thief | 盗贼 | |
| Troll | 巨魔 | |
| Warrior | 战士 | |
| Wizard | 巫师 | |

建议：Ghoul 用「食尸鬼」，Sorceress 用「女术士」，可读性更好；其余沿用上表。

### 3.2 版图格 / 区域（指南原文出现的标「指南」，其余【推测】为建议译名）
- 外域：村庄 Village（指南）、田野 Fields、墓地 Graveyard、树林 Woods（指南）、哨兵 Sentinel、丘陵 Hills（指南）、教堂 Chapel（指南）、山崖 Crags（指南）、平原 Plains、森林 Forest（指南）、废墟 Ruins、酒馆 Tavern、城市 City、市场 / 赶集日（指南，卡牌名）。
- 中域：威能之门 Portal of Power（指南）、术士洞穴 Warlock's Cave、城堡 Castle、沙漠 Desert、绿洲 Oasis、符文 Runes、神殿 Temple、裂谷 Chasm（指南）、黑骑士 Black Knight、诅咒林地 Cursed Glade、隐秘山谷 Hidden Valley、洞穴 Cave（指南）、废墟 Ruins、风暴 Storm。
- 内域：恐惧平原 Plain of Peril、矿井 Mines（指南）、吸血鬼之塔 Vampire's Tower、深坑 Pits、地穴 Crypt、狼人巢穴 Werewolf Den、迷宫 Maze（指南，扩展）、死神 Death、烈焰谷 Valley of Fire、谕令王冠 Crown of Command。
- 属性：力量 Strength、智慧 Craft（指南用「智慧」）、生命 Life、命运 Fate、金币 Gold。牌类：冒险牌 Adventure、法术 Spell、商品牌（Purchase）、随从 Follower、战利品 Trophy。

---

## 4. 常用加速 House Rules 与单人推荐

### 4.1 社区常见加速规则
来源：[BGG 695892](https://boardgamegeek.com/thread/695892/house-rules-for-a-faster-game)、[BGG 1852844](https://boardgamegeek.com/thread/1852844/quicker-and-easier-end)、[FFG 论坛存档](https://ffg-forum-archive.entropicdreams.com/topic/183980-house-rules-to-speed-up-talisman/)、数字版内置选项。
1. **降低战利品兑换门槛**：7 点兑 1 属性改成 5 点甚至 3 点。允许在战斗以外的任何时候兑换，非自己回合也行。
2. **开局加成**：每人自选 3 个属性或金币标记（力量、智慧、生命、命运、金币）。
3. **抽牌必出怪 / 降低内域难度**：比如 Crypt / Mines 检定 +1，Fiend 力量 -1，Werewolf 力量 -2。
4. **谕令王冠加速**：
   - 先到王冠者直接获胜（Race to the Crown）。
   - 王冠上只有自己时，谕令术自动生效，不用掷骰。
   - 按持有物（2 个以上 Talisman、3 个以上任务、16 金以上）给谕令骰加值，高点数让对手各失去 1–3 命。
5. **限时游戏**（数字版 Timed game）：到时间后按综合分（属性 + 战利品等）判胜。
6. **Bloodbath**：PvP 可以直接击杀；淘汰赛更快，AI 也更强。
7. 少命：开局生命 -1，或者死了就淘汰、不能重开新角色，用来缩短时长。【来源说法较散】

### 4.2 单人 vs AI 推荐
- 数字版做法：普通 4RE 规则，加 1–3 个 AI 对手，打开「加速 AI 回合」。
- 纯单人变体：
  - [Easy solo variant（BGG 710696）](https://boardgamegeek.com/thread/710696/easy-talisman-solo-variant)：放一个虚拟对手模型当计时器，起始格决定难度；它第一次掷出 1 时获得一个随机法术。约 45 分钟一局。
  - [BGG 1890145](https://boardgamegeek.com/thread/1890145/new-solo-talisman-variant)：Doom/Valor 轨道。
  - 需要其他玩家才能生效的法术，弃掉重抽。
- **本项目推荐默认配置**：
  1. 1 名玩家对 2–3 个 AI。
  2. 战利品 5 点兑 1。
  3. 开局 +2 自选标记。
  4. 谕令术在王冠上单独时自动成功（或者 Race to the Crown）。
  5. 可选回合上限，比如 60 回合后按分数判胜。
  6. AI 用分阶段目标：属性阈值 → 拿 Talisman → 冲内域。危险格要算 EV。
