// frostmarch 扩展的角色（从 frostmarch.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

export const FULL_SPELLS = '按当前智力将法术补满至上限';

// ======================= 角色（4） =======================
export const FROSTMARCH_CHARACTERS: CharacterDef[] = [
  {
    id: 'leprechaun', pack: 'frostmarch', name: '矮妖', en: 'Leprechaun',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o22', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '在森林中你可以选择不掷骰；若选择掷骰，必须接受结果。',
      '每当你停在树林，可以获得 3 金币。',
      '每当你的移动骰掷出 6，可以不进行正常移动，改为传送到同一区域内任意其他格。',
    ],
  },
  {
    id: 'necromancer', pack: 'frostmarch', name: '死灵法师', en: 'Necromancer',
    str: 2, craft: 4, life: 4, fate: 2, align: 'evil', start: 'o2', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '你攻击其他角色时，可以选择灵能战斗；被其他角色攻击时不能这样做。',
      '灵体类敌人不会攻击你，但你可以选择攻击它们。若你不攻击某个灵体，且你的智力高于它的智力，可以将它奴役：该灵体成为你的随从，在一场灵能战斗中把它的智力加到你的智力上，之后它退入弃牌堆。一场灵能战斗中你可以使用任意个被奴役的灵体。',
    ],
  },
  {
    id: 'ogre_chieftain', pack: 'frostmarch', name: '食人魔酋长', en: 'Ogre Chieftain',
    str: 5, craft: 2, life: 6, fate: 1, align: 'neutral', start: 'o8', spells: 0,
    abilities: [
      '怪物类敌人不会攻击你，但你可以选择攻击它们。',
      '每当你在战斗中杀死一个怪物，可以把它收为随从而不是战利品：它在一场战斗中把它的力量加到你的力量上，之后它退入弃牌堆。一场战斗中你可以使用任意个被你支配的怪物。',
    ],
  },
  {
    id: 'warlock', pack: 'frostmarch', name: '术士', en: 'Warlock',
    str: 2, craft: 5, life: 4, fate: 1, align: 'neutral', start: 'm8', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      `在你的回合开始时，你可以${FULL_SPELLS}。`,
      '每当你完成一个任务，可以从购买牌堆免费拿 1 张你选择的牌，代替获得护符作为奖励。',
    ],
  },
];
