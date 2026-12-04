// highland 扩展的角色（从 highland.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

// ======================= 角色（6） =======================
export const HIGHLAND_CHARACTERS: CharacterDef[] = [
  {
    id: 'alchemist_char', pack: 'highland', name: '炼金师', en: 'Alchemist',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o12', spells: 0, gold: 5,
    abilities: [
      '你开局拥有 5 金币。',
      '在你的回合中，你可以把你的任意件物品炼成金币：弃掉所选物品，每件物品获得 1 金币，每件魔法物品获得 3 金币。',
      '在你的回合中，你可以把你的任意金币炼成药剂：每弃掉 1 金币，可以恢复 1 点命运、恢复 1 条生命，或获得 1 个法术（若技巧允许）。同一回合中你可以既把物品炼成金币，又把金币炼成药剂。',
    ],
  },
  {
    id: 'highlander', pack: 'highland', name: '高地人', en: 'Highlander',
    str: 4, craft: 2, life: 4, fate: 2, align: 'neutral', start: 'o8', spells: 0,
    abilities: [
      '你在峭壁或深渊可以不掷骰，除非你想掷。若你选择掷骰，必须接受结果。',
      '每当你停在丘陵，可以抽 2 张冒险牌而不是 1 张，但两张都必须遭遇。若你停在丘陵时那里已有 1 张牌，你可以再抽 1 张，但两张都必须遭遇。',
      '每当你即将战斗，可以冲锋，使攻击点数 +2。若你冲锋，要失去下一回合来恢复神志。',
    ],
  },
  {
    id: 'rogue', pack: 'highland', name: '无赖', en: 'Rogue',
    str: 3, craft: 3, life: 4, fate: 4, align: 'neutral', start: 'o18', spells: 0,
    abilities: [
      '每当你同时与一个以上的敌人战斗，可以掷 1 颗骰，把点数加到你的攻击点数上。',
      '每当你在战斗或灵能战斗中击败一名角色并选择拿走 1 金币，可以改为拿走他的全部金币。',
      '每当你拜访酒馆、神秘人或女魔法师，可以掷 2 颗骰，从中选择一个结果使用。',
    ],
  },
  {
    id: 'sprite', pack: 'highland', name: '小仙子', en: 'Sprite',
    str: 1, craft: 5, life: 4, fate: 1, align: 'good', start: 'o22', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '游戏中你始终至少有 2 个法术（每当施放法术使你的法术少于 2 个，立即再抽 1 个法术补上）。',
      '你在树林和森林中可以回避生物和角色。',
    ],
  },
  {
    id: 'valkyrie', pack: 'highland', name: '女武神', en: 'Valkyrie',
    str: 3, craft: 4, life: 4, fate: 3, align: 'good', start: 'o20', spells: 0,
    abilities: [
      '战斗中你可以使攻击点数 +1。',
      '你可以像邪恶阵营一样拜访墓地。',
      '每当一名随从被杀死，你可以让它复活并继续作为你的随从，而不是把它置入弃牌堆。每名随从每回合只能复活一次。',
    ],
  },
  {
    id: 'vampiress', pack: 'highland', name: '女吸血鬼', en: 'Vampiress',
    str: 3, craft: 3, life: 5, fate: 3, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '你攻击另一名角色时，可以选择灵能战斗。被其他角色攻击时不能这样做。',
      '每当你拜访墓地，可以将生命恢复至你的生命值。',
      '你可以从你停留格上的角色那里任选 1 名随从拿走。',
      '在你的回合中，你可以吸取你任意名随从的生命力：弃掉所选随从，每名恢复 1 条生命。',
    ],
  },
];
