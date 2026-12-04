// cataclysm 扩展的角色（从 cataclysm.ts 拆出：首页 / 成就 / 外观只要角色，不必带上整包卡牌数据）
import type { CharacterDef } from './types';

const TABLE = (rows: [string, string][]) => rows.map(([r, t]) => `（${r}）${t}`).join('');
const strip = (t: string) => t.replace(/。$/, '');

/** 拾荒者开局放进冒险弃牌堆的遗物张数 */
export const SCAVENGER_REMNANTS = 5;

// ======================= 角色（5） =======================
/** 变异者开局加成（掷 1 颗骰，1–6） */
export const MUTANT_START_BONUS: { str?: number; craft?: number; life?: number; fate?: number; spells?: number }[] = [
  { str: 1, craft: 1, life: 1, fate: 1 },
  { str: 2, life: 2 },
  { craft: 2, fate: 2 },
  { craft: 2, spells: 2 },
  { str: 2, craft: 1 },
  { craft: 2, str: 1 },
];
/** 变异者的变异表（掷 2 颗骰，下标 0 = 点数 2 … 下标 10 = 点数 12） */
export const MUTANT_MUTATION_TABLE: string[] = [
  '失去 1 点力量和 1 点技巧。',
  '失去 1 点力量或 1 点技巧。',
  '失去 1 条生命。',
  '失去 1 点命运。',
  '恢复 1 条生命并恢复 1 点命运。',
  '恢复 1 条生命并恢复 1 点命运。',
  '获得 2 点命运。',
  '获得 2 条生命。',
  '获得 1 点力量。',
  '获得 1 点技巧。',
  '获得 1 点力量和 1 点技巧。',
];
const MUTANT_START_TEXT = ['获得 1 点力量、1 点技巧、1 条生命和 1 点命运', '获得 2 点力量和 2 条生命', '获得 2 点技巧和 2 点命运', '获得 2 点技巧和 2 个法术', '获得 2 点力量和 1 点技巧', '获得 2 点技巧和 1 点力量'];


export const CATACLYSM_CHARACTERS: CharacterDef[] = [
  {
    id: 'arcane_scion', pack: 'cataclysm', name: '奥术后裔', en: 'Arcane Scion',
    str: 2, craft: 4, life: 4, fate: 2, align: 'neutral', start: 'o12', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '当你停在有其他角色的格子时，可以秘密查看他的法术，然后从该角色那里拿走 1 个法术或 1 件魔法物品（由你选择）。',
      '每当任何角色获得技巧，你可以获得 1 个法术（若技巧允许）。',
      '掷出 1 颗或更多骰后，你可以弃掉 1 个法术或 1 件魔法物品，把结果 +1 或 -1（最低为 1）。每次掷骰只能这样做一次。',
    ],
  },
  {
    id: 'barbarian', pack: 'cataclysm', name: '野蛮人', en: 'Barbarian',
    str: 4, craft: 1, life: 5, fate: 2, align: 'neutral', start: 'o8', spells: 0, items: ['p_greatsword'],
    abilities: [
      '你开局从购买牌堆拿 1 把巨剑。',
      '你不能拥有或获得法术。法术对你无效（谕令术除外）。',
      '若你在灵能战斗中落败并刚刚失去 1 条生命，可以掷 1 颗骰：掷出 4、5 或 6，你的魔法抗性保护了你，你不失去这条生命，但仍然输掉这场灵能战斗。',
      '你拜访峭壁时，可以恢复 1 条生命或恢复 1 点命运，代替掷骰。',
    ],
  },
  {
    id: 'black_knight', pack: 'cataclysm', name: '黑骑士', en: 'Black Knight',
    str: 4, craft: 2, life: 4, fate: 2, align: 'evil', start: 'm1', spells: 0, items: ['p_spiked_shield'],
    abilities: [
      '你开局从购买牌堆拿 1 面尖刺盾。',
      '当你停在有其他角色的格子，或其他角色停在你所在的格子时，你可以威吓该角色：他必须付给你 1 金币，或失去 1 条生命。',
      '你拜访城堡时，可以将生命恢复至你的生命值，代替正常遭遇此格。',
    ],
  },
  {
    id: 'mutant', pack: 'cataclysm', name: '变异者', en: 'Mutant',
    str: 2, craft: 2, life: 5, fate: 3, align: 'evil', start: 'o22', spells: 0,
    abilities: [
      `开局时掷 1 颗骰决定你的起始加成：${TABLE(MUTANT_START_TEXT.map((t, i) => [String(i + 1), t]))}。`,
      `在你的回合开始时，若你有 2 条或更多生命，可以失去 1 条生命进行变异：掷 2 颗骰，${TABLE(
        [['2', 0], ['3', 1], ['4', 2], ['5', 3], ['6–7', 4], ['8', 6], ['9', 7], ['10', 8], ['11', 9], ['12', 10]].map(([r, i]) => [r as string, strip(MUTANT_MUTATION_TABLE[i as number])]),
      )}。`,
      '若你要变成蟾蜍，可以取消该效果，改为失去 1 条生命。',
    ],
  },
  {
    id: 'scavenger', pack: 'cataclysm', name: '拾荒者', en: 'Scavenger',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'o20', spells: 0,
    abilities: [
      `开局时，把遗物牌堆顶的 ${SCAVENGER_REMNANTS} 张牌放进冒险弃牌堆。`,
      '你可以携带任意件物品。',
      '你可以把所有物品都视为遭遇编号 1。',
      '在你的回合结束时，你可以把你的 1 件物品藏起来，放到此角色卡上。若你在攻击中落败，胜者不能拿走你藏起的物品；它也不能被任何角色的特殊能力或法术拿走。你同时只能藏 1 件物品。',
      '每当你的移动骰掷出 1，你可以不移动，改为拾荒：拿走冒险弃牌堆最上面的 1 件物品，然后结束你的回合。',
    ],
  },
];
