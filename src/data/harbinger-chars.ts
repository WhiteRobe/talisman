// harbinger 扩展的角色（从 harbinger.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

/** 飞升神祇开局的神赐张数（面朝下的法术，不算法术、不占法术上限） */
export const ASCENDANT_DIVINE_GIFTS = 4;

// ======================= 角色（3） =======================
export const HARBINGER_CHARACTERS: CharacterDef[] = [
  {
    id: 'ascendant_divine', pack: 'harbinger', name: '飞升神祇', en: 'Ascendant Divine',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'm12', spells: 0,
    abilities: [
      `你开局时有 ${ASCENDANT_DIVINE_GIFTS} 张面朝下放在角色卡上的法术，它们是你的神赐。神赐在其他效果中不算作法术，也不计入你的法术上限。`,
      '每当你获得力量或技巧，且角色卡上的神赐不超过 4 张，拿法术牌堆顶的 1 张牌加入角色卡上的神赐。',
      '每轮一次，你可以把 1 张神赐当作法术施放；它在其他效果中不算作法术，也不计入你每回合可施放法术的上限。',
      '在你的回合开始时，你可以弃掉 1 张神赐来抽 1 个法术。',
    ],
  },
  {
    // 技巧印“*”：等于当前命运（数据记开局值 4）
    id: 'celestial', pack: 'harbinger', name: '天界使者', en: 'Celestial',
    str: 4, craft: 4, life: 4, fate: 4, align: 'good', start: 'o6', spells: 0,
    abilities: [
      '你始终是善良阵营。若有效果会把你的阵营变为中立，忽略它；若有效果会把你的阵营变为邪恶，忽略它并失去 1 条生命。',
      '你的技巧值等于你当前的命运。',
      '你祈祷掷骰后，可以无视结果，改为恢复 1 点命运。',
      '每当你获得 1 条或更多生命，你可以获得 1 点命运。每当你恢复 1 条或更多生命，你可以恢复 1 点命运。',
      '你攻击邪恶或中立阵营的角色时，可以选择进行灵能战斗；被其他角色攻击时不能这样做。若你获胜，你必须从落败者处拿走 1 点命运，代替通常的奖励。',
    ],
  },
  {
    // 力量印“*”：等于当前生命（数据记开局值 5）
    id: 'possessed', pack: 'harbinger', name: '附身者', en: 'Possessed',
    str: 5, craft: 2, life: 5, fate: 2, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '你始终是邪恶阵营。若有效果会把你的阵营变为中立，忽略它；若有效果会把你的阵营变为善良，忽略它并失去 1 条生命。',
      '你的力量值等于你当前的生命。',
      '每当你在战斗中击败敌人，你可以恢复 1 条生命。',
      // 按规则单卡图；talismanwiki 写作“可以弃掉……若这样做，可以恢复 1 条生命”
      '在你的回合开始时，你可以蹂躏你所在格的 1 张陌生人或地点：弃掉那张牌，并恢复 1 条生命。',
    ],
  },
];
