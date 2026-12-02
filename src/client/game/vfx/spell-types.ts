// 法术 → 施放特效的类型。先看少量手工指定，其余按牌名和卡面文字里的关键词推断；
// 推不出来的给通用魔法光效（arcane）。纯数据，不碰 DOM，测试里会检查全部法术都有归类。
import { CARD } from '../../../data';
import type { CardDef } from '../../../data/types';

/**
 * attack：火球 / 闪电从施法者飞向目标；shield：护盾泡泡；heal：绿光上升；
 * teleport：棋子消散后在目标格聚形；curse：紫黑雾气；arcane：通用魔法光效
 */
export type SpellFxKind = 'attack' | 'shield' | 'heal' | 'teleport' | 'curse' | 'arcane';
export const SPELL_FX_KINDS: SpellFxKind[] = ['attack', 'shield', 'heal', 'teleport', 'curse', 'arcane'];
/** 攻击类再细分：火焰飞弹、闪电、奥术飞弹 */
export type AttackStyle = 'fire' | 'bolt' | 'ice' | 'force';

/** 关键词推断容易误判的几张：直接指定 */
const OVERRIDE: Record<string, SpellFxKind> = {
  // “防止角色失去生命 / 改判平局”类
  preservation: 'shield', restoration: 'shield', divine_intervention: 'shield', simulacrum: 'shield', magic_shell: 'shield',
  // 把牌 / 生物挪走，不是传送角色
  displacement: 'arcane', suleimans_command: 'arcane', terra_shift: 'arcane', metamorph: 'arcane',
  // 摆布别人的移动
  misdirection: 'curse', dark_binding: 'curse', black_ice: 'curse', haunting_poltergeist: 'curse',
  // 毁掉版图 / 牌堆上的东西
  destruction: 'attack', obliterate: 'attack', summon_storm: 'attack', conflagration: 'attack', burning_curiosity: 'attack', crack_the_earth: 'attack',
  // 自我强化
  psionic_blast: 'arcane', bladesharp: 'arcane', energise: 'arcane', brainwave: 'arcane', mutation: 'arcane', bolster: 'arcane',
  // 召唤生物代战
  summon_bear: 'attack', summon_phoenix: 'attack', summon_serpent: 'attack', summon_stormcrow: 'attack',
  drain_life: 'heal', life_tap: 'curse', death_pact: 'curse', restore_the_world: 'heal', extinguish: 'shield',
  // 关键词会撞上别的意思（“风暴河”“失去 1 条生命”“弃掉物品换金币”……）
  hex: 'curse', water_walking: 'arcane', alchemy: 'arcane', immobility: 'curse', nullify: 'curse', random: 'curse', vindication: 'curse',
  temporal_vortex: 'arcane', mini_vortex: 'curse', shatter: 'attack', freeze: 'attack', exorcise: 'attack',
  // 夺走别人的东西、摆布别人
  acquisition: 'curse', mesmerism: 'curse', mind_steal: 'curse', generosity: 'curse', dominate: 'curse', destroy_magic: 'curse',
  feral_hunger: 'curse', reanimate: 'curse', temporary_change: 'curse',
};

/** 关键词规则：按顺序匹配牌名 + 卡面文字 */
const RULES: [SpellFxKind, RegExp][] = [
  ['teleport', /传送|换位|移到该格|决定移动到哪里|漩涡/],
  ['attack', /火球|闪电|击晕|失去 ?\d+ ?条生命|它被杀死|焚毁|火域|风暴/],
  ['heal', /恢复至你的生命值|生命恢复至|获得 ?\d+ ?条生命|生命全部恢复|命运补满|祝福|回春|治疗/],
  ['shield', /防止|回避|护壳|抵消|无效|屏障|防火|反弹|隐身|斗篷|伪装/],
  ['curse', /诅咒|妖咒|蟾蜍|-3|失去全部|厄运|束缚|沉睡|迟缓|定身|虚弱|衰弱|锈蚀|弃掉他所有|结束他的回合|失去 1 个回合|失去 1 点力量|只能移动 1 格|弃掉.*物品|变成木头|吹出|视为掷出 1/],
];

export function inferSpellFx(c: Pick<CardDef, 'id' | 'name' | 'text'>): SpellFxKind {
  if (OVERRIDE[c.id]) return OVERRIDE[c.id];
  const s = `${c.name}\n${c.text}`;
  for (const [k, re] of RULES) if (re.test(s)) return k;
  return 'arcane';
}

/** 全部法术牌（各扩展）的 id */
export const SPELL_IDS: string[] = Object.values(CARD).filter((c) => c.type === 'spell' || c.deck === 'spell').map((c) => c.id);

/** 法术 id → 特效类型（覆盖全部扩展的法术） */
export const SPELL_FX: Record<string, SpellFxKind> = Object.fromEntries(SPELL_IDS.map((id) => [id, inferSpellFx(CARD[id])]));

/** 某张牌施放时的特效类型；法术表外的牌（魔法物品借来施放之类）现推，认不出给通用光效 */
export const spellFxOf = (id: string | undefined): SpellFxKind => (id ? SPELL_FX[id] ?? (CARD[id] ? inferSpellFx(CARD[id]) : 'arcane') : 'arcane');

/** 攻击类法术的弹道样式 */
export function attackStyle(id: string | undefined): AttackStyle {
  const c = id ? CARD[id] : undefined;
  const s = c ? c.name + c.text : '';
  if (/冰冻|冰霜/.test(s)) return 'ice';
  if (/闪电|召唤风暴|风暴鸦|击晕|雷/.test(s)) return 'bolt';
  if (/火|焚|燎|灼|凤凰|裂地/.test(s)) return 'fire';
  return 'force';
}
