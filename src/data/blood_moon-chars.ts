// blood_moon 扩展的角色（从 blood_moon.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

// ======================= 角色（3） =======================
export const BLOOD_MOON_CHARACTERS: CharacterDef[] = [
  {
    id: 'doomsayer', pack: 'blood_moon', name: '末日预言者', en: 'Doomsayer',
    str: 3, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o12', spells: 0,
    abilities: [
      '每当任意角色抽到敌人，你可以恢复 1 点命运。',
      '每当任意角色抽到事件，你可以获得 1 个法术（若技巧允许）。',
      '每当你抽到不是敌人也不是事件的冒险牌，你可以额外抽 1 张牌。每回合只能这样做一次。',
    ],
  },
  {
    id: 'grave_robber', pack: 'blood_moon', name: '盗墓贼', en: 'Grave Robber',
    str: 2, craft: 4, life: 4, fate: 3, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '每当你遭遇写有“抽 1 张或更多冒险牌”的格子，你可以抽冒险弃牌堆顶的 1 张牌，其余的牌照常从冒险牌堆抽。每回合只能这样做一次。',
      '每当你弃掉冒险牌，必须把它放到弃牌堆底。',
      '每当你拜访墓地，你可以抽冒险牌堆顶的 8 张牌，拿走其中 1 件你选择的物品，然后弃掉其余的牌。',
    ],
  },
  {
    id: 'vampire_hunter', pack: 'blood_moon', name: '吸血鬼猎人', en: 'Vampire Hunter',
    str: 3, craft: 3, life: 4, fate: 2, align: 'good', start: 'o6', spells: 0,
    abilities: [
      '你遭遇写有“抽 1 张或更多冒险牌”的格子并抽完要求的张数之后，可以进行调查：弃掉你所在格上 1 张不是敌人的牌，再抽 1 张牌代替，你必须遭遇这张牌。',
      '每当你与敌人战斗或灵能战斗，你的攻击骰 +1。',
      '每当你拜访墓地，可以抽 1 张冒险牌，代替结算该格的指示。',
    ],
  },
];
