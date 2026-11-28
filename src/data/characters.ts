// 基础游戏 14 名角色。来源：docs/research-rules.md 第 5 节。所有角色开局 1 金币。
// 起始格：城市 o12、森林 o22、峭壁 o8、墓地 o2、酒馆 o18、村庄 o0、礼拜堂 o6。

import type { CharacterDef } from './types';

const PSYCHIC = '你攻击其他角色时，可以选择进行灵能战斗；被其他角色攻击时不能这样做。';
const ALWAYS_SPELL = '游戏中你始终至少拥有 1 个法术（每当你施放最后一个法术时，获得 1 个法术）。';
const PRAY = '祈祷掷骰后，你可以将点数 +1。';

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'assassin', pack: 'base', name: '刺客', en: 'Assassin',
    str: 3, craft: 3, life: 4, fate: 3, align: 'evil', start: 'o12', spells: 0,
    abilities: [
      '你攻击角色或生物时可以发动暗杀；被其他角色攻击时不能暗杀。',
      '暗杀时战斗照常进行，但你的目标不能掷骰增加力量。若你获胜，必须令败者失去 1 条生命，不能改为夺取物品或金币。',
      '你在谕令王冠上不能暗杀。',
    ],
  },
  {
    id: 'druid', pack: 'base', name: '德鲁伊', en: 'Druid',
    str: 2, craft: 4, life: 4, fate: 4, align: 'neutral', start: 'o22', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '你可以随意改变阵营，但同一时间只能属于一个阵营。例如：你持有符文剑却想在礼拜堂祈祷，就必须丢弃符文剑。',
      '每当你停在树林，你可以按当前技巧将法术补满至上限。',
    ],
  },
  {
    id: 'dwarf', pack: 'base', name: '矮人', en: 'Dwarf',
    str: 3, craft: 3, life: 5, fate: 5, align: 'neutral', start: 'o8', spells: 0,
    abilities: [
      '在峭壁或深渊中你可以选择不掷骰；若选择掷骰，必须接受结果。',
      '你可以在丘陵中回避生物和角色。',
      '在洞穴中掷骰后，你可以将点数 +1。',
      '用技巧开启威能之门时，你只需掷 1 颗骰。',
      '在矿坑中你只需掷 2 颗骰。',
      '迷宫对你无效。',
    ],
  },
  {
    id: 'elf', pack: 'base', name: '精灵', en: 'Elf',
    str: 3, craft: 4, life: 4, fate: 3, align: 'good', start: 'o22', spells: 0,
    abilities: [
      '在森林中你可以选择不掷骰；若选择掷骰，必须接受结果。',
      '你可以在树林中回避生物和角色。',
      '若你位于树林，可以不掷移动骰，改为移动到同一区域内的任意其他树林。',
    ],
  },
  {
    id: 'ghoul', pack: 'base', name: '食尸鬼', en: 'Ghoul',
    str: 2, craft: 4, life: 4, fate: 4, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      PSYCHIC,
      '每当你在灵能战斗中击败一名角色，若你选择夺取他的 1 条生命，将其加到你自己的生命上。',
      '你在战斗中杀死敌人时，可以令其复生，作为随从而非战利品保留。你可以让一名复生的随从在一场战斗中把它的力量加到你的力量上，之后它化为尘土，置入弃牌堆。每场战斗只能使用一名复生随从。',
    ],
  },
  {
    id: 'minstrel', pack: 'base', name: '吟游诗人', en: 'Minstrel',
    str: 2, craft: 4, life: 4, fate: 5, align: 'good', start: 'o18', spells: 0,
    abilities: [
      '动物和龙不会攻击你，但你可以选择攻击它们。',
      '若你不攻击某只动物，可以尝试魅惑它：掷 1 颗骰，若点数高于该动物的力量，它便成为你的随从，并在战斗中把它的力量加到你的力量上。每场战斗只能使用一只被魅惑的动物。',
      '你可以从你停留格上的角色那里带走少女和公主。',
    ],
  },
  {
    id: 'monk', pack: 'base', name: '武僧', en: 'Monk',
    str: 2, craft: 3, life: 4, fate: 5, align: 'good', start: 'o0', spells: 0,
    abilities: [
      '凭借内心的信念，你在战斗中可以把技巧值加到力量上。',
      PRAY,
      '你在战斗中不能使用任何武器或盔甲。',
    ],
  },
  {
    id: 'priest', pack: 'base', name: '牧师', en: 'Priest',
    str: 2, craft: 4, life: 4, fate: 5, align: 'good', start: 'o6', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      PRAY,
      '你可以选择不经灵能战斗，直接消灭任何灵体。以此方式消灭的灵体不能作为战利品保留，但你可以获得 1 个法术。',
      '你在战斗中不能使用任何武器。',
    ],
  },
  {
    id: 'prophetess', pack: 'base', name: '女先知', en: 'Prophetess',
    str: 2, craft: 4, life: 4, fate: 2, align: 'good', start: 'o6', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      ALWAYS_SPELL,
      '每当你须抽取冒险牌时，可以弃掉其中一张你不想遭遇的牌，再补抽一张替换它，补抽的牌必须遭遇。',
      '游戏中你可以随时查看其他角色持有的法术牌。',
    ],
  },
  {
    id: 'sorceress', pack: 'base', name: '女术士', en: 'Sorceress',
    str: 2, craft: 4, life: 4, fate: 3, align: 'evil', start: 'o2', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      PSYCHIC,
      '你可以尝试蛊惑你停留格上的一名角色，从他那里拿走 1 金币或 1 件你选择的物品。为此掷 1 颗骰：蛊惑善良角色须掷出 6；中立角色须掷出 5 或 6；邪恶角色须掷出 4、5 或 6。',
      '你可以从你停留格上的角色那里带走任意一名随从，但少女、独角兽和公主除外。',
    ],
  },
  {
    id: 'thief', pack: 'base', name: '盗贼', en: 'Thief',
    str: 3, craft: 3, life: 4, fate: 2, align: 'neutral', start: 'o12', spells: 0,
    abilities: [
      '你可以从你停留格上的一名角色那里拿走 1 金币或 1 件你选择的物品。',
      '每当你拜访集市、遇到集市日或拜访村庄时，可以从购买牌堆中免费拿取 1 张你选择的牌。',
    ],
  },
  {
    id: 'troll', pack: 'base', name: '巨魔', en: 'Troll',
    str: 6, craft: 1, life: 6, fate: 1, align: 'neutral', start: 'o8', spells: 0,
    abilities: [
      '在峭壁中你可以选择不掷骰；若选择掷骰，必须接受结果。',
      '每当你的移动骰掷出 6，可以选择再生而不移动：恢复 1 条生命，你的回合立即结束。',
    ],
  },
  {
    id: 'warrior', pack: 'base', name: '战士', en: 'Warrior',
    str: 4, craft: 2, life: 5, fate: 1, align: 'neutral', start: 'o18', spells: 0,
    abilities: [
      '你在战斗中可以掷两颗骰，取较高的点数计算攻击值。',
      '你可以同时使用两件武器。',
    ],
  },
  {
    id: 'wizard', pack: 'base', name: '巫师', en: 'Wizard',
    str: 2, craft: 5, life: 4, fate: 3, align: 'evil', start: 'o2', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      ALWAYS_SPELL,
      PSYCHIC,
    ],
  },
];

export const CHARACTER: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((x) => [x.id, x]));
