// dragon 扩展的角色（从 dragon.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

// ======================= 角色（6） =======================
export const DRAGON_CHARACTERS: CharacterDef[] = [
  {
    id: 'dragon_hunter', pack: 'dragon', name: '猎龙人', en: 'Dragon Hunter',
    str: 3, craft: 3, life: 4, fate: 2, align: 'neutral', start: 'o20', spells: 0, items: ['p_axe'],
    abilities: [
      '你开局时从购买牌堆拿 1 把斧头。',
      '你可以不掷骰移动，改为移动到你所在区域中另一格上离你最近的龙那里。若有两条或更多龙距离相同，由你选择移到哪一条。',
      '每当你与敌人战斗，可以使出致命一击：掷 2 颗骰，以两者之和作为你的攻击骰点数。若你使出致命一击且掷出对子，无论攻击点数多少，你都自动落败。',
    ],
  },
  {
    id: 'fire_wizard', pack: 'dragon', name: '火焰巫师', en: 'Fire Wizard',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o4', spells: 0,
    abilities: [
      '在你的回合开始时，你可以获得 1 个法术（若智力允许）。',
      '每当你即将与角色或生物战斗，可以掷出炎爆：掷 1 颗骰，加上你的智力。若点数高于该角色的力量，他失去 1 条生命；若高于该生物的力量，它被杀死，被这样杀死的敌人不能作为战利品。若点数等于或低于该角色或生物的力量，炎爆无效，战斗照常结算，但你不能掷攻击骰。',
      '你不受龙的喷吐影响。',
    ],
  },
  {
    id: 'dragon_rider', pack: 'dragon', name: '驭龙者', en: 'Dragon Rider',
    str: 3, craft: 4, life: 4, fate: 3, align: 'good', start: 'o22', spells: 0,
    abilities: [
      '每当你与龙战斗或灵能战斗，你的攻击骰 +3。',
      '若你击败一条龙，可以俘获它，把它当作随从而不是战利品。你同时只能有 1 条被俘获的龙。拥有被俘获的龙时，你获得以下好处：掷移动骰后，可以把点数加至多 3；战斗和灵能战斗中可以掷 2 颗骰，取较高者作为攻击骰点数。',
    ],
  },
  {
    id: 'conjurer', pack: 'dragon', name: '戏法师', en: 'Conjurer',
    str: 2, craft: 4, life: 4, fate: 1, align: 'good', start: 'o12', spells: 1,
    abilities: [
      '你开局时有 1 个法术。',
      '游戏中你始终至少有 1 个法术（每当你施放最后一个法术，获得 1 个法术）。',
      '每当你遭遇指示抽一张或多张冒险牌的格子，可以施展戏法：若该格还没有冒险牌，你可以把同一区域内一张正面朝上的冒险牌移到你所在的格子。每轮只能这样做一次。',
    ],
  },
  {
    id: 'dragon_priestess', pack: 'dragon', name: '龙之女祭司', en: 'Dragon Priestess',
    str: 2, craft: 4, life: 4, fate: 5, align: 'evil', start: 'm12', spells: 2,
    abilities: [
      '你开局时有 2 个法术。',
      '每当你遭遇邪教徒，可以把它收为随从，而不是攻击它。',
      '祈祷掷骰后，你可以用全部、部分或不用你的随从举行仪式：每名参加仪式的随从使点数 +1。',
      '每当你遭遇龙，可以献祭而不是攻击它：弃掉你的 1 名随从、1 件物品或 1 个法术，然后掷 2 颗骰祈祷，结果同神殿。若结果是被奴役，改为失去下一回合。',
      '你不受龙怒影响。',
    ],
  },
  {
    id: 'minotaur', pack: 'dragon', name: '牛头人', en: 'Minotaur',
    str: 4, craft: 2, life: 5, fate: 2, align: 'evil', start: 'o8', spells: 0,
    abilities: [
      '每当你在自己的回合中即将进行战斗，可以冲撞：把你的移动骰点数加到你的力量上，直到战斗结束。',
      '你不能使用任何盔甲。',
    ],
  },
];
