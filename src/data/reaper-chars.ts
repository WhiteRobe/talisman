// reaper 扩展的角色（从 reaper.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

// ======================= 角色（4） =======================
export const REAPER_CHARACTERS: CharacterDef[] = [
  {
    id: 'dark_cultist', pack: 'reaper', name: '黑暗教徒', en: 'Dark Cultist',
    str: 3, craft: 3, life: 4, fate: 1, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '你攻击其他角色时，可以选择灵能战斗；被其他角色攻击时不能这样做。',
      '每当你杀死敌人，或击败另一名角色并让他失去 1 条生命时，掷 1 颗骰获得黑暗力量的馈赠（若击败的是善良角色，可将点数 +1）：（1）获得 1 点命运（2）获得 1 金币（3）获得 1 条生命（4）获得 1 点力量（5）获得 1 点技巧（6 及以上）获得 1 个法术。',
      '你始终是邪恶阵营，无视任何改变你阵营的效果。',
    ],
  },
  {
    id: 'knight', pack: 'reaper', name: '骑士', en: 'Knight',
    str: 4, craft: 3, life: 4, fate: 1, align: 'good', start: 'o6', spells: 0,
    items: ['p_sword', 'p_armour'],
    abilities: [
      '你开局从购买牌堆获得一把剑和一副盔甲。',
      '祈祷掷骰后，你可以将点数至多 +2。',
      '你始终是善良阵营，无视任何改变你阵营的效果。',
      '遭遇其他善良角色时你不能攻击他们，但在谕令王冠上除外，在那里你必须照常攻击。',
    ],
  },
  {
    id: 'merchant', pack: 'reaper', name: '商人', en: 'Merchant',
    str: 2, craft: 4, life: 4, fate: 4, align: 'neutral', start: 'o12', spells: 0, gold: 5,
    abilities: [
      '你开局拥有 5 金币。',
      '你可以支付（弃掉）1 金币，回避龙类和怪物类敌人。',
      '你可以与你停留格上的角色交易：用你的任意一件物品换取他的一件物品（包括魔法物品）。',
    ],
  },
  {
    id: 'sage', pack: 'reaper', name: '贤者', en: 'Sage',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o0', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '若你在回合开始时没有任何法术，可以获得 1 个法术。',
      '你始终知道冒险牌堆和法术牌堆顶的牌是什么，可以随时查看。',
      '掷移动骰时，你可以无视第一次的结果重掷一次，但必须接受第二次的结果。',
    ],
  },
];
