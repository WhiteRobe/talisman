// 对局里的声音提示（纯函数，单元测试见 test/audio-cues.test.ts）：
// 现在该放哪首曲子、动态音乐的局势、战斗类型、日志 → 音效 / 短乐句
import { CARD, SPACE, TOWER_TOP } from '../../data';
import type { LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { alive } from '../../engine/stats';
import type { FightKind, Sfx, SfxOpts, Stinger, Track } from '../audio';
import { heraldFor } from './explain';

/**
 * 背景音乐跟着镜头：正在行动的角色在哪个区域就放哪首（他阵亡时跟着你）；血月的夜里外域换成夜曲。
 * 扩展：龙之国度 / 龙之塔覆盖内域时换龙的曲子；站在着火的格子上（火焰之地）换灼沙；冰雪女王结局揭晓后王冠换冰霜；
 * 冰霜之地让中域换成冰原，大灾变让外域换成废墟；深渊国度的鼠后巢穴、亡灵领域各一首
 */
export function trackFor(v: GameView): Track {
  if (v.phase === 'over') return 'menu';
  const act = v.players[v.active];
  const me = v.me !== null ? v.players[v.me] : null;
  const p = act && alive(act) ? act : me && alive(me) ? me : null;
  if (!p) return 'outer';
  const region = SPACE[p.space]?.region;
  const packs = v.options.packs;
  if (p.space === 'crown' || p.space === 'i4' || p.space === TOWER_TOP) return v.ending === 'end_ice_queen' ? 'frost' : 'crown';
  if ((region === 'inner' || region === 'crown') && v.ext.dragonOverlay) return 'dragon';
  if (region === 'inner' || region === 'crown') return 'inner';
  if (region === 'rat_lair') return 'deep';
  if (region === 'wraith_domain') return 'wraith';
  if (region === 'dungeon') return 'dungeon';
  if (region === 'city') return 'city';
  if (region === 'highland') return 'highland';
  if (region === 'woodland') return 'woodland';
  if ((v.ext.fire as Record<string, number> | undefined)?.[p.space]) return 'fire';
  if (v.ext.night) return 'night';
  if (region === 'middle') return packs.includes('frostmarch') ? 'frost' : 'middle';
  return packs.includes('cataclysm') ? 'ruin' : 'outer';
}

/** 动态音乐的局势：有人站上王冠、预兆牌快翻完了（先驱者的末日）→ 紧张；自己只剩 1 条生命 → 心跳 */
export function moodFor(v: GameView): { tension: boolean; low: boolean } {
  if (v.phase === 'over') return { tension: false, low: false };
  const crown = v.players.some((p) => alive(p) && (p.space === 'crown' || p.space === TOWER_TOP));
  const omens = v.ext.omens as unknown[] | undefined;
  const doom = Array.isArray(omens) && !!v.ext.omenSet && omens.length <= 3;
  const me = v.me !== null ? v.players[v.me] : null;
  return { tension: crown || doom, low: !!me && alive(me) && me.lives === 1 };
}

/** 战斗类型（配不同的碰撞声）：灵能 / 用了法术 / 拿着武器 / 徒手与爪牙 */
export function fightKind(e: LogEntry): FightKind {
  const f = e.fight;
  if (!f) return 'blade';
  if (f.psychic) return 'psychic';
  const parts = [...(f.a.parts ?? []), ...(f.a.post ?? [])];
  if (parts.some((x) => x.card && CARD[x.card]?.type === 'spell')) return 'magic';
  if (parts.some((x) => x.card && CARD[x.card]?.sub === 'weapon')) return 'blade';
  return 'brawl';
}

/** 敌人的叫声：龙吼、狼嚎、亡灵哀鸣、元素轰鸣、恶魔低吼，其余低吼 */
function cryOf(card: string | undefined): Sfx {
  const c = card ? CARD[card] : undefined;
  if (!c) return 'growl';
  if (c.sub === 'dragon') return 'roar';
  if (c.sub === 'spirit' || c.sub === 'undead') return 'wail';
  if (c.sub === 'elemental') return 'elemental';
  if (c.sub === 'demon') return 'demon';
  if (/狼/.test(c.name)) return 'howl';
  return 'growl';
}

/**
 * 日志 → 音效（同一批里每种只响一次）。阵亡、变蟾蜍、结局等关键时刻配的是短乐句（stingsFor / 醒目提示亮出时），这里不重复
 */
export function soundsFor(entries: LogEntry[], me: number | null): [Sfx, SfxOpts?][] {
  const out = new Map<Sfx, SfxOpts | undefined>();
  const add = (s: Sfx, o?: SfxOpts) => { if (!out.has(s)) out.set(s, o); };
  for (const e of entries) {
    const t = e.t;
    const c = e.card ? CARD[e.card] : undefined;
    if (e.fight) add('clash', { kind: fightKind(e) });
    else if (t.includes('施放谕令术')) add('thunder');
    else if (e.kind === 'card' && t.includes('施放')) add('spell');
    else if (t.includes('变成了蟾蜍') || t.includes('阵亡') || e.kind === 'end') continue;
    else if (t.includes('穿过威能之门') || t.includes('传送')) add('portal');
    else if (/龙怒|龙袭|龙王|巨龙/.test(t)) add('roar');
    else if (t.includes('狼人') || t.includes('狼化')) add('howl');
    else if (/着火|起火|焚毁|火域|熔岩/.test(t)) add('fire');
    else if (t.includes('预兆')) add('bell');
    else if (/诅咒|受诅咒/.test(t)) add('curse');
    else if (c?.type === 'enemy') add(cryOf(e.card));
    else if (c?.type === 'event' || /回避|躲开|逃离/.test(t)) add('whoosh');
    else if (e.kind === 'loss' && t.includes('生命')) add('hit');
    else if (e.kind === 'loss' && /力量|智力|命运/.test(t)) add('curse');
    else if (e.kind === 'gain' && t.includes('金币')) add('coin', { n: Number(/(\d+)\s*金币/.exec(t)?.[1] ?? 1) });
    else if (e.kind === 'gain' && (t.includes('生命') || t.includes('治疗'))) add('heal');
    // 自己的属性提升配短乐句（stingsFor），别人的只是一声钟片
    else if (e.kind === 'gain' && /力量|智力/.test(t)) { if (me !== null && e.seat !== me) add('chime'); }
    else if (e.kind === 'gain') add('gain');
    else if (e.kind === 'card') add('card');
    else if (e.kind === 'move') add('step');
  }
  return [...out].slice(0, 3);
}

/**
 * 日志 → 短乐句：胜负结局、自己的属性提升；herald 为假（醒目提示关着）时，护符 / 阵亡 / 出局 / 蟾蜍 / 王冠 / 结局揭晓也在这里播
 * （开着时跟着醒目提示亮出，见 nextHerald）
 */
export function stingsFor(entries: LogEntry[], me: number | null, herald: boolean, names: string[]): Stinger | null {
  for (const e of entries) {
    if (e.kind === 'end') return e.seat === me || me === null ? 'victory' : 'defeat';
    if (!herald) {
      const k = heraldFor(e, names)?.kind;
      if (k && k !== 'npc') return k;
    }
  }
  if (entries.some((e) => e.kind === 'gain' && /力量|智力/.test(e.t) && e.seat !== undefined && (e.seat === me || me === null))) return 'levelup';
  return null;
}
