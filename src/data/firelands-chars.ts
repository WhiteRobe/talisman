// firelands 扩展的角色（从 firelands.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

export const FIRELANDS_CHARACTERS: CharacterDef[] = [
  {
    id: 'warlord', pack: 'firelands', name: '军阀', en: 'Warlord',
    str: 4, craft: 3, life: 4, fate: 2, align: 'evil', start: 'o20', spells: 0,
    abilities: [
      '每当你遭遇随从，可以立即征召它：把它作为被征召的随从拿走，即使你通常不能拿它。忽略被征召随从上的全部卡面文字，改为视作它写着“战斗中你的力量 +1”。',
      '当你在战斗中击败另一名角色时，除通常的奖励外，你可以拿走他的 1 名随从作为被征召的随从。',
      '当你即将失去 1 条生命时，可以弃掉 1 名被征召的随从，防止失去这条生命。',
    ],
  },
  {
    id: 'dervish', pack: 'firelands', name: '苦行僧', en: 'Dervish',
    str: 3, craft: 2, life: 4, fate: 4, align: 'good', start: 'm10', spells: 0, items: ['p_sword', 'p_water_bottle'],
    abilities: [
      '你开局从购买牌堆拿 1 把剑和 1 个水壶。',
      '你携带的 1 件武器不计入携带上限。',
      '你在战斗中可以同时使用两件武器。',
      '当你在战斗中击败敌人并把它作为战利品时，可以立即移动等同于该敌人力量的格数，然后遭遇你停下的格子。',
    ],
  },
  {
    id: 'jin_blooded', pack: 'firelands', name: '镇尼血裔', en: 'Jin Blooded',
    str: 2, craft: 4, life: 4, fate: 4, align: 'neutral', start: 'o12', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '在你的回合开始时，你可以弃掉你的 1 个法术，获得 1 点命运。',
      '在你的回合结束时，你可以花费 1 点命运抽 1 个法术（若智力允许）。',
      '每当另一名角色对你、你所在的格子或你的某张牌施放法术，你可以选择获得 1 点命运，或花费 2 点命运约束该法术。被约束的法术不生效，你可以立即对新的目标施放它，无视区域和时机限制；若你不使用它，就弃掉它。',
    ],
  },
  {
    id: 'nomad', pack: 'firelands', name: '游牧民', en: 'Nomad',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'o0', spells: 0,
    abilities: [
      '当你遭遇内域以外的格子时，可以忽略该格印着的全部文字，改为视作它写着“抽 1 张牌。若此格已有牌，则不抽”。',
      '当你遭遇地点牌时，可以选择忽略它。',
      '你可以花费 1 点命运，不正常移动，而是留在当前格并遭遇它。若你上一回合用过此能力，本回合不能再用。',
    ],
  },
];
