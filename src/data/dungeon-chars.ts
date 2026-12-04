// dungeon 扩展的角色（从 dungeon.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

// ======================= 角色（5） =======================
export const DUNGEON_CHARACTERS: CharacterDef[] = [
  {
    id: 'amazon', pack: 'dungeon', name: '亚马逊', en: 'Amazon',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'o0', spells: 0,
    abilities: [
      '移动时你可以掷 2 颗骰，选择其中一个点数作为移动步数。',
      '若你在战斗中落败或打成平局，可以无视结果，立即再战一次。第一次战斗中使用或施放的效果、特殊能力、物品和法术在第二次战斗中仍然有效。你必须接受第二次战斗的结果。',
    ],
  },
  {
    id: 'gladiator', pack: 'dungeon', name: '角斗士', en: 'Gladiator',
    str: 4, craft: 2, life: 5, fate: 1, align: 'evil', start: 'o18', spells: 0,
    items: ['p_helmet'],
    abilities: [
      '你开局从购买牌堆获得一顶头盔。',
      '每当你使用盔甲掷骰防止失去生命时，可以将点数 +1。',
      '你获得的随从都会受训与你并肩作战。任何一场战斗中，你可以选择让全部、部分或不让随从参战，每名参战的随从使你在战斗中的力量 +1。',
      '若有角色在战斗中击败你，除通常的奖励外，他还可以杀死一名与你并肩作战的随从。',
    ],
  },
  {
    id: 'gypsy', pack: 'dungeon', name: '吉普赛人', en: 'Gypsy',
    str: 2, craft: 4, life: 4, fate: 4, align: 'good', start: 'o22', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '每当有事件牌被抽出，你可以运用预知之力，选择不受该事件影响，其他角色照常受影响。',
      '每当其他角色把法术置入弃牌堆，你可以拿走它，加入你自己的法术（若技巧允许）。',
    ],
  },
  {
    id: 'philosopher', pack: 'dungeon', name: '哲学家', en: 'Philosopher',
    str: 2, craft: 4, life: 4, fate: 2, align: 'neutral', start: 'o12', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '每当你停在有正面朝上冒险牌的格子，可以弃掉其中一张你不想遭遇的牌，再补抽一张替换它，补抽的牌必须遭遇。',
      '每当你抽到不想保留的法术时，可以弃掉它并补抽一张替换，补抽的法术必须保留。',
    ],
  },
  {
    id: 'swashbuckler', pack: 'dungeon', name: '剑客', en: 'Swashbuckler',
    str: 3, craft: 3, life: 4, fate: 2, align: 'good', start: 'o18', spells: 0,
    abilities: [
      '你在自己的回合中赢得战斗时，可以额外行动一个回合；每轮只能这样做一次。',
      '每当你停在田野，可以抽 2 张冒险牌而不是 1 张，但两张都必须遭遇。若你到达时田野上已有 1 张牌，你可以再抽第 2 张，但两张都必须遭遇。',
      '在酒馆掷骰后，你可以将点数 +1。',
    ],
  },
];
