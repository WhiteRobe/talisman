// “随时”类效果的打断窗口：卡面写着“随时”的法术、物品、随从（祝福、致富、圣约瑟芬、三种药剂、毁灭之杖、德鲁伊法杖、
// 灭火术、寒冬之油、暂时转变、小漩涡、占星师的牌……），在固定的检查点给持有者一次可选的询问。
//   自己的菜单：回合开始菜单、移动后菜单、战斗前菜单（含被别人攻击的一方）——选项直接并进菜单；
//   单独询问：别人回合开始时、自己即将失去最后 1 条生命时、自己的牌即将被焚毁 / 即将因火域标记失去生命时、自己的回合结束时。
// 单独询问是响应询问（默认“不用”），可以自动跳过、“这类不再问”。规则 9 的他人回合施法窗口（定身、无效化……）照旧在 spells.ts。
import { type Game, type Gen, canCastNow, castSpell, cardName } from './game';
import { alive } from './stats';
import type { Decision, Option, Player } from './types';
import { REG, type AnyAt } from './registry';
import { banned } from './combat';

/** 选项的来源：`any:<来源 id>:<其余>`（来源是卡牌 id，按它设置“这类不再问”） */
export const anySrc = (v: string) => v.split(':')[1] ?? '';

/** 这个时点由法术自己的菜单列出（回合开始 / 移动后菜单里已经有 when 对应的法术），不再重复 */
const listedBySpellMenu = (a: AnyAt, when: string[]) => (a.at === 'start' || a.at === 'afterMove') && when.includes(a.at);

/** “随时”法术在这个时点的选项：手里的、牌上载着的都算 */
function anySpells(g: Game, p: Player, a: AnyAt): Option[] {
  if (!canCastNow(g, p)) return [];
  const out: Option[] = [];
  const seen = new Set<string>();
  for (const c of g.castables(p)) {
    const def = REG.spell[c.id];
    if (!def?.any || !def.cast || seen.has(c.id) || listedBySpellMenu(a, def.when)) continue;
    if (def.usable && !def.usable(g, p)) continue;
    const rate = def.any(g, p, a);
    if (rate === null) continue;
    seen.add(c.id);
    out.push({ v: `any:${c.id}:cast:${c.uid}`, label: `施放【${cardName(c.id)}】`, rate, uses: 'spell' });
  }
  return out;
}

/** 某名角色此刻在这个时点能用的“随时”效果 */
export function anyTimeMenu(g: Game, p: Player, a: AnyAt): Option[] {
  if (!alive(p)) return [];
  const out = anySpells(g, p, a);
  for (const h of REG.hooks) if (h.anyTime) out.push(...h.anyTime(g, p, a));
  // 战斗落败失去生命时，对手禁止使用的东西（克雷尔：物品；布卡：随从；波尔杜：法术）也不能用来保命
  return a.at === 'lethal' && a.rule ? out.filter((o) => !banned(a.rule, o.uses)) : out;
}

/** 处理打断窗口里的选项。'land' / 'end' 只在回合开始菜单里有意义（施法者被移走 / 回合结束） */
export function* anyTimeDo(g: Game, p: Player, v: string, a: AnyAt): Gen<boolean | 'land' | 'end'> {
  if (!v.startsWith('any:')) return false;
  const parts = v.split(':');
  if (parts[2] === 'cast') {
    const c = g.castables(p).find((x) => String(x.uid) === parts[3]);
    const def = c && REG.spell[c.id];
    if (!c || !def?.cast) return true;
    if (!(yield* castSpell(g, p, c))) return true;
    return (yield* def.cast(g, p, c)) ?? true;
  }
  for (const h of REG.hooks) if (h.anyTimeAction && (yield* h.anyTimeAction(g, p, v, a))) return true;
  return true;
}

function promptOf(g: Game, q: Player, a: AnyAt): string {
  switch (a.at) {
    case 'other': return `${a.active.name} 的回合开始了：要不要用随时可用的牌？`;
    case 'lethal': return '就要失去最后 1 条生命了：要不要先用随时可用的牌？';
    case 'fire': return a.what === 'life' ? '火域之火要烧到你了：要不要用随时可用的牌？' : '你的牌要被焚毁了：要不要先用随时可用的牌？';
    case 'endTurn': return '回合结束：要不要用随时可用的牌？';
    default: return `${q.name}：要不要用随时可用的牌？`;
  }
}

/**
 * 单独询问的打断窗口：同时问 who 里每个此刻有选项的人；用了的人可以接着再用（直到都选“不用”）。
 * 只有一种来源时按那张牌标记来源（可以“这类不再问”），否则记为“随时可用的牌”
 */
export function* anyTimeWindow(g: Game, who: Player[], a: AnyAt): Gen {
  let ask = who.filter(alive);
  for (let round = 0; ask.length && round < 10; round++) {
    const menus = ask.map((q) => ({ q, opts: anyTimeMenu(g, q, a) })).filter((x) => x.opts.length);
    if (!menus.length) return;
    const decs: Decision[] = menus.map(({ q, opts }) => {
      const srcs = [...new Set(opts.map((o) => anySrc(o.v)))];
      return {
        seat: q.seat,
        tag: 'spell',
        prompt: promptOf(g, q, a),
        options: [{ v: 'no', label: '不用', rate: 0 }, ...opts],
        resp: { def: 'no', src: srcs.length === 1 ? srcs[0] : 'rule:any_time', ...(srcs.length === 1 ? {} : { name: '随时可用的牌' }), ...(a.at === 'lethal' ? { stakes: 'high' as const } : {}) },
      };
    });
    const ans = yield* g.askAll(decs);
    const acted: Player[] = [];
    for (let i = 0; i < menus.length; i++) {
      if (ans[i] === 'no') continue;
      const q = menus[i].q;
      if (!alive(q)) continue;
      yield* anyTimeDo(g, q, ans[i], a);
      acted.push(q);
    }
    ask = acted;
  }
}
