// sacred_pool 扩展的角色（从 sacred_pool.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

export const SPELL_IF = '获得 1 个法术（若技巧允许）';

// ======================= 角色（4） =======================
export const SACRED_POOL_CHARACTERS: CharacterDef[] = [
  {
    id: 'chivalric_knight', pack: 'sacred_pool', name: '侠义骑士', en: 'Chivalric Knight',
    str: 3, craft: 3, life: 4, fate: 2, align: 'good', start: 'm15', spells: 0, items: ['riding_horse_s'],
    abilities: [
      '你开局从马厩牌堆拿 1 匹坐骑。若你失去坐骑，拜访城堡时可以从马厩牌堆免费再拿 1 匹。',
      '每当你所在区域内的另一名角色与敌人战斗时，你可以援助他：移到该角色所在的格子，把你的力量值加到他的攻击点数上。若敌人被杀死，你获得 1 张任务奖励，但必须失去下一回合。',
      '你不能在战斗中攻击力量低于你的其他角色；在谕令王冠上除外，你必须照常攻击他们。',
    ],
  },
  {
    id: 'cleric', pack: 'sacred_pool', name: '牧师', en: 'Cleric',
    str: 3, craft: 4, life: 3, fate: 3, align: 'good', start: 'o6', spells: 0,
    abilities: [
      '每当你即将祈祷时，可以恢复 1 点命运。',
      '你可以选择不经灵能战斗直接消灭任何灵体。以此方式消灭灵体时，你不能把它作为战利品，但可以恢复 1 点命运。',
      '你可以弃掉 1 点命运，防止你失去 1 条生命，或防止你的 1 名随从被杀死。每回合只能这样做一次。',
    ],
  },
  {
    id: 'dread_knight', pack: 'sacred_pool', name: '恐怖骑士', en: 'Dread Knight',
    str: 2, craft: 3, life: 4, fate: 1, align: 'evil', start: 'o2', spells: 0, items: ['warhorse_s'],
    abilities: [
      '你开局从马厩牌堆拿 1 匹战马。若你失去战马，拜访墓地时可以从马厩牌堆免费再拿 1 匹。',
      `每当你杀死敌人，可以${SPELL_IF}。`,
    ],
  },
  {
    id: 'magus', pack: 'sacred_pool', name: '魔导师', en: 'Magus',
    str: 2, craft: 4, life: 4, fate: 1, align: 'evil', start: 'o12', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '若你在回合开始时没有任何法术，可以获得 1 个法术。',
      '每当你获得随从，他们都会受到灌输，在灵能战斗中与你并肩作战。在任何一场灵能战斗中，你可以自选动用全部、部分或不动用随从；每名这样动用的随从使你在该灵能战斗中的技巧 +1。若有角色在灵能战斗中击败你，除通常的奖励外，他还可以杀死 1 名与你并肩作战的随从。',
    ],
  },
];
