// 结算“为什么”：把引擎记下的战斗明细、掷骰表命中、关键事件翻成给人看的文字。纯函数，不碰状态。
import { figureArt } from '../ui-art';
import { CARD, SPACE } from '../../data';
import type { FightInfo, FightPart, FightSideInfo, LogEntry } from '../../engine/types';
import { kindOf } from '../../engine/stats';
import { REG } from '../../engine/registry';
import { baseEndingOf } from '../../shared/stats';

/**
 * 结算画面上的结局名；标准谕令术、暗置未翻开时为 null。
 * 开着龙扩展覆盖板时结局一律是龙王，带上原本抽到 / 指定的结局：“鹰王 + 龙王覆盖”
 */
export function endingTitle(view: { ending: string; ext: Record<string, unknown> }): string | null {
  if (view.ending === 'command' || view.ending === 'hidden') return null;
  const name = REG.ending[view.ending]?.name;
  if (!name) return null;
  const base = baseEndingOf(view);
  return base ? `${base === 'command' ? '谕令术' : REG.ending[base]?.name ?? base} + ${name}覆盖` : name;
}

const sum = (l?: FightPart[]) => (l ?? []).reduce((a, x) => a + x.n, 0);

/** 实际计入的攻击骰点数（取最大的一颗，扣掉减值，最低 1；没掷骰为 0） */
export function rollUsed(s: FightSideInfo): number {
  if (!s.roll.length || !s.roll[0]) return 0;
  return Math.max(1, Math.max(...s.roll) - sum(s.pen));
}

/** “基础 2 + 力量标记 1 + 长剑 1 − 白天 1” */
export function partsText(parts: FightPart[]): string {
  return parts.map((x, i) => `${i === 0 ? (x.n < 0 ? '−' : '') : x.n < 0 ? ' − ' : ' + '}${x.src} ${Math.abs(x.n)}`).join('');
}

/** 一方的两行说明：基础值怎么来的、总点数怎么来的 */
export function sideLines(s: FightSideInfo, psychic: boolean): string[] {
  const stat = psychic ? '智力' : '力量';
  const out: string[] = [];
  if (s.parts?.length) out.push(`${stat} ${s.base} = ${partsText(s.parts)}`);
  else out.push(`${stat} ${s.base}`);
  const r = rollUsed(s);
  const bits = [`${s.base}`];
  if (s.roll.length && s.roll[0]) {
    const dice = s.roll.length > 1 ? `骰 ${s.roll.join('、')} 取 ${Math.max(...s.roll)}` : `骰 ${s.roll[0]}`;
    const pen = s.pen?.length ? `（${s.pen.map((x) => `${x.src} −${x.n}`).join('、')}）` : '';
    bits.push(`${dice}${pen}${pen || s.roll.length > 1 ? ` = ${r}` : ''}`);
  } else bits.push('不掷骰');
  for (const x of s.post ?? []) bits.push(`${x.src} ${x.n}`);
  const raw = s.base + r + sum(s.post);
  out.push(`攻击 ${s.total} = ${bits.join(' + ')}${raw !== s.total ? `（最低为 ${s.total}）` : ''}`);
  return out;
}

/** 整场战斗的悬停说明 */
export function fightTip(f: FightInfo): string {
  const head = `${f.psychic ? '✦ 灵能战斗' : '⚔ 战斗'}：${f.a.name} ${f.a.total} 对 ${f.b.name} ${f.b.total}`;
  const verdict = f.result === 'win' ? `${f.a.name} 点数高，获胜` : f.result === 'lose' ? `${f.b.name} 点数高，${f.a.name} 落败` : '点数相同，打平';
  return [head, `▸ ${f.a.name}`, ...sideLines(f.a, f.psychic).map((x) => '　' + x), `▸ ${f.b.name}`, ...sideLines(f.b, f.psychic).map((x) => '　' + x), verdict].join('\n');
}

// ---------------------------------------------------------------------------
// 掷骰表：从卡牌 / 格子的文字里找出“1）… 2–3）…”，看掷出的点数落在哪一条
// ---------------------------------------------------------------------------

const CARD_BY_NAME = new Map<string, string>();
for (const [id, c] of Object.entries(CARD)) if (!CARD_BY_NAME.has(c.name)) CARD_BY_NAME.set(c.name, id);
const SPACE_BY_NAME = new Map<string, string>();
for (const [id, sp] of Object.entries(SPACE)) if (!SPACE_BY_NAME.has(sp.name)) SPACE_BY_NAME.set(sp.name, id);
/** 格子文字里的子表（村庄的“神秘人（掷 1 颗骰）：……”） */
const SUB_TABLES = new Map<string, string>();
for (const t of [...Object.values(SPACE).map((x) => x.text), ...Object.values(CARD).map((x) => x.text)]) {
  for (const m of (t ?? '').matchAll(/([^\s：；。（）\n]{2,8})（掷 1 颗骰）：([^。\n]+)/g)) if (!SUB_TABLES.has(m[1])) SUB_TABLES.set(m[1], '掷 1 颗骰：' + m[2]);
}

interface Row { lo: number; hi: number; text: string }

/** 解析一段文字里的掷骰表；认不出来返回 null */
export function parseTable(text: string): Row[] | null {
  const rows: Row[] = [];
  const clean = (x: string) => x.trim().replace(/[。；，]+$/, '');
  if (/（\d+(?:[–-]\d+)?）/.test(text)) {
    for (const m of text.matchAll(/（(\d+)(?:[–-](\d+))?）([^（。；\n]*)/g)) rows.push({ lo: +m[1], hi: +(m[2] ?? m[1]), text: clean(m[3]) });
  } else {
    for (const m of text.matchAll(/(?:^|[；。：\n\s])(\d+)(?:\s*[–-]\s*(\d+))?(\s*及以上)?）([^；\n]*)/g)) rows.push({ lo: +m[1], hi: m[3] ? Infinity : +(m[2] ?? m[1]), text: clean(m[4]) });
  }
  if (rows.length < 3) return null;
  // 要连成一张表：一条接一条
  for (let i = 1; i < rows.length; i++) if (rows[i].lo !== rows[i - 1].hi + 1) return null;
  return rows;
}

/** 从掷骰日志的“掷骰（原因）：”里取出原因 */
export function rollWhy(t: string): string | null {
  const m = t.match(/掷骰（(.*)）：/);
  return m ? m[1] : null;
}

/**
 * 掷骰结果命中表里哪一条。why 是掷骰原因（牌名 / 格子名 / 子表名），dice 是最终点数。
 * 带修正（+1、减 2、无赖任选）的掷骰点数和表对不上，干脆不显示。
 */
export function tableHit(why: string, dice: number[]): string | null {
  if (/（.*[+−\-\d].*）|无赖|任选/.test(why)) return null;
  const key = why.replace(/^【|】$/g, '');
  const cid = CARD_BY_NAME.get(key);
  const sid = SPACE_BY_NAME.get(key);
  const text = SUB_TABLES.get(key) ?? (cid ? CARD[cid].text : sid ? SPACE[sid].text : null);
  if (!text) return null;
  // 点数要算加减的表（威能之门、地穴、宝库……）不猜
  if (/减去|加上|总点数减|总点数加|每有/.test(text)) return null;
  const n = Number(text.match(/掷\s*(\d+)\s*颗骰/)?.[1] ?? 1);
  if (n !== dice.length) return null;
  const v = dice.reduce((a, b) => a + b, 0);
  const rows = parseTable(text);
  const row = rows?.find((r) => v >= r.lo && v <= r.hi);
  if (!row) return null;
  return `${row.lo === row.hi ? row.lo : row.hi === Infinity ? `${row.lo}+` : `${row.lo}–${row.hi}`}）${row.text}`;
}

// ---------------------------------------------------------------------------
// 关键事件：获得护符、阵亡、变蟾蜍、登上王冠、结局揭晓……（界面上的醒目提示）
// ---------------------------------------------------------------------------

export interface Herald {
  icon: string;
  title: string;
  sub?: string;
  tone: 'gold' | 'dark' | 'green' | 'red';
  seat?: number;
  /** 哪一种关键事件（亮出时配的短乐句） */
  kind?: 'talisman' | 'death' | 'out' | 'toad' | 'reveal' | 'crown' | 'npc';
  /** 人物登场：圆章里画这个人物（形象 id，见 figureArt） */
  npc?: string;
}

export function heraldFor(e: LogEntry, names: string[]): Herald | null {
  const who = e.seat !== undefined ? names[e.seat] : '';
  const t = e.t;
  if (e.kind === 'gain' && e.card && (kindOf(e.card) === 'talisman' || CARD[e.card]?.deck === 'talisman') && e.card !== 'false_talisman') {
    return { icon: '✦', title: `${who} 获得了护符`, sub: `【${CARD[e.card]?.name ?? '护符'}】可以穿过烈焰谷，前往谕令王冠`, tone: 'gold', seat: e.seat, kind: 'talisman' };
  }
  if (e.kind === 'warn' && t.includes('阵亡了')) {
    const m = t.match(/阵亡了（(.+)）$/);
    return { icon: '☠', title: t.replace(/（.+）$/, ''), sub: m ? `死因：${m[1]}` : undefined, tone: 'red', seat: e.seat, kind: 'death' };
  }
  if (e.kind === 'warn' && /出局$/.test(t)) return { icon: '⚰', title: t, sub: '有人登上了王冠，阵亡就不能再换角色', tone: 'dark', seat: e.seat, kind: 'out' };
  if (e.kind === 'warn' && t.includes('变成了蟾蜍')) return { icon: '🐸', title: t.replace(/（.+）$/, ''), sub: '力量、智力都变成 1，不能用物品和法术', tone: 'green', seat: e.seat, kind: 'toad' };
  if (e.kind === 'warn' && t.startsWith('结局揭晓')) {
    const m = t.match(/【(.+?)】——?(.*)$/);
    return { icon: '📜', title: `结局揭晓：${m?.[1] ?? ''}`, sub: m?.[2]?.slice(0, 60), tone: 'gold', kind: 'reveal' };
  }
  // 格子人物登场（带路的蛮族战士、酒馆里的巫师……）：亮一条带头像的缎带，不停住
  if (e.npc && figureArt(e.npc)) return { icon: '', npc: e.npc, title: e.t, tone: 'gold', seat: e.seat, kind: 'npc' };
  if (e.kind === 'move' && e.space === 'crown') return { icon: '♛', title: `${who} 登上了谕令王冠`, sub: '从现在起，任何人阵亡都直接出局', tone: 'gold', seat: e.seat, kind: 'crown' };
  return null;
}

/** 区域中文名（对局总结用） */
export const REGION_ZH: Record<string, string> = {
  outer: '外域', middle: '中域', inner: '内域', crown: '谕令王冠', dungeon: '地下城', city: '城市', highland: '高地', woodland: '林地', rat_lair: '鼠后巢穴', wraith_domain: '亡灵领域',
};
