// 基础游戏版图：外域 24 格、中域 16 格、内域 8 格，以及中央的谕令王冠，共 49 格。
// 来源：docs/research-rules.md 6.1–6.6。坐标 gx/gy 取自 7×7 网格（列 A..G → 0..6，行 1..7 → 0..6）。

import { DRAGON_TOWER_SPACE_DEFS } from './dragon';
import { DEEP_REALMS_SPACES } from './deep_realms';
import type { RegionId, SpaceDef } from './types';
import { DUNGEON_SPACES } from './dungeon-board';
import { CITY_SPACES } from './city-board';
import { HIGHLAND_SPACES } from './highland-board';
import { WOODLAND_SPACES } from './woodland-board';

export * from './dungeon-board';
export * from './city-board';
export * from './highland-board';
export * from './woodland-board';

const DRAW1 = '抽 1 张牌。若此格已有牌，则不抽。';

interface Kind {
  name: string;
  en: string;
  text: string;
  draw?: number;
}

const KINDS: Record<string, Kind> = {
  // ---- 外域 ----
  village: {
    name: '村庄', en: 'Village',
    text:
      '拜访铁匠、治疗师或神秘人（三选一）。\n' +
      '铁匠（如有存货，可购买任意件）：头盔（2 金币）、剑（2 金币）、斧头（3 金币）、盾牌（3 金币）、盔甲（4 金币）。\n' +
      '治疗师：每支付 1 金币恢复 1 条生命，至多恢复至你的生命值。\n' +
      '神秘人（掷 1 颗骰）：1）变为邪恶阵营；2–3）不予理睬；4）变为善良阵营；5）获得 1 点技巧；6）获得 1 个法术。',
  },
  fields: { name: '田野', en: 'Fields', text: DRAW1, draw: 1 },
  graveyard: {
    name: '墓地', en: 'Graveyard',
    text:
      '依阵营而定。\n' +
      '善良：失去 1 条生命。\n' +
      '中立：每支付 1 金币补充 1 点命运，至多补满至你的命运值。\n' +
      '邪恶：免费将命运补满至你的命运值，或掷 1 颗骰祈祷：1–4）不予理睬；5）获得 1 点命运；6）获得 1 个法术。',
  },
  woods: { name: '树林', en: 'Woods', text: DRAW1, draw: 1 },
  sentinel: {
    name: '哨兵', en: 'Sentinel', draw: 1,
    text:
      '抽 1 张牌。若此格已有牌，则不抽。\n' +
      '若你要渡河前往中域，则不抽牌，而是必须先击败力量 9 的哨兵。从中域渡河返回时无须与哨兵战斗。',
  },
  hills: { name: '丘陵', en: 'Hills', text: DRAW1, draw: 1 },
  chapel: {
    name: '礼拜堂', en: 'Chapel',
    text:
      '依阵营而定。\n' +
      '邪恶：失去 1 条生命。\n' +
      '中立：每支付 1 金币恢复 1 条生命，至多恢复至你的生命值。\n' +
      '善良：免费将生命恢复至你的生命值，或掷 1 颗骰祈祷：1–4）不予理睬；5）获得 1 条生命；6）获得 1 个法术。',
  },
  crags: {
    name: '峭壁', en: 'Crags',
    text: '掷 1 颗骰。1）遭到技巧 4 的灵体攻击；2–3）迷路，失去下一回合；4–5）安全；6）一名蛮族战士领你走出峭壁，获得 1 点力量。',
  },
  plains: { name: '平原', en: 'Plains', text: DRAW1, draw: 1 },
  city: {
    name: '城市', en: 'City',
    text:
      '拜访医生、炼金术士或女魔法师（三选一）。\n' +
      '医生：每支付 1 金币恢复 1 条生命，至多恢复 2 条。\n' +
      '炼金术士：弃掉你的任意件物品，每件获得 1 金币。\n' +
      '女魔法师（掷 1 颗骰）：1）变成蟾蜍；2）失去 1 点力量；3）失去 1 点技巧；4）获得 1 点技巧；5）获得 1 点力量；6）获得 1 个法术。',
  },
  tavern: {
    name: '酒馆', en: 'Tavern',
    text:
      '掷 1 颗骰。\n' +
      '1）喝得烂醉，倒在角落里，失去一回合。\n' +
      '2）喝得微醺，与力量 3 的农夫打了一架。\n' +
      '3）赌博输掉 1 金币。\n' +
      '4）赌博赢得 1 金币。\n' +
      '5）一位巫师提出将你传送到本区域内任意其他格，作为你的下一次移动。\n' +
      '6）一位船夫提出将你摆渡到神殿，作为你的下一次移动。',
  },
  ruins: { name: '废墟', en: 'Ruins', text: '抽 2 张牌。若此格已有牌，只需补足到 2 张。', draw: 2 },
  forest: {
    name: '森林', en: 'Forest',
    text: '掷 1 颗骰。1）遭到力量 4 的山贼攻击；2–3）迷路，失去下一回合；4–5）安全；6）一名游侠领你走出森林，获得 1 点技巧。',
  },
  // ---- 中域 ----
  portal: {
    name: '威能之门', en: 'Portal of Power', draw: 1,
    text:
      '抽 1 张牌。若此格已有牌，则不抽。\n' +
      '若你要穿越前往危难平原，则不抽牌，而是必须先用技巧撬锁或用力量破门。选择所用的属性并掷 2 颗骰：若总点数小于或等于该属性，移动到危难平原；若大于该属性，留在此格并令该属性 -1。',
  },
  black_knight: { name: '黑骑士', en: 'Black Knight', text: '承受一项惩罚：支付 1 金币（弃掉），或失去 1 条生命。' },
  hidden_valley: { name: '隐秘山谷', en: 'Hidden Valley', text: '抽 3 张牌。若此格已有牌，只需补足到 3 张。', draw: 3 },
  cursed_glade: {
    name: '诅咒林地', en: 'Cursed Glade', draw: 1,
    text: '抽 1 张牌。若此格已有牌，则不抽。\n在此格，来自任何物品和魔法物品的力量与技巧均不计算，你也不能使用魔法物品或施放法术。',
  },
  runes: {
    name: '符文', en: 'Runes', draw: 1,
    text: '抽 1 张牌。若此格已有牌，则不抽。\n你在此格与之战斗的任何生物，攻击骰点数 +2。',
  },
  chasm: {
    name: '深渊', en: 'Chasm',
    text: '为你自己和你的每名随从各掷 1 颗骰。为你掷出 1 或 2，失去 1 条生命；为随从掷出 1 或 2，该随从被杀死。',
  },
  warlock: {
    name: '术士洞穴', en: "Warlock's Cave",
    text:
      '你可以掷 1 颗骰接受一项任务。\n' +
      '1）夺取另一名角色的 1 条生命。\n' +
      '2）杀死 1 个敌人。\n' +
      '3）交付（弃掉）1 名随从。\n' +
      '4）交付（弃掉）1 件魔法物品。\n' +
      '5）交付（弃掉）3 金币。\n' +
      '6）交付（弃掉）2 金币。\n' +
      '完成任务后，术士会立即将你传送回此处，并给你一张护符（若还有剩余）作为奖励。',
  },
  desert: { name: '沙漠', en: 'Desert', text: '失去 1 条生命，然后抽 1 张牌。若此格已有牌，则不抽。', draw: 1 },
  oasis: { name: '绿洲', en: 'Oasis', text: '抽 2 张牌。若此格已有牌，只需补足到 2 张。', draw: 2 },
  temple: {
    name: '神殿', en: 'Temple',
    text:
      '祈祷：掷 2 颗骰。\n' +
      '2）失去 2 条生命；3）失去 1 条生命；4）失去 1 名随从；5）被奴役，留在此格，直到你的移动骰掷出 4、5 或 6；' +
      '6）获得 1 点力量；7）获得 1 点技巧；8–9）获得 1 个法术；10）获得一张护符；11）获得 2 点命运；12）获得 2 条生命。',
  },
  castle: {
    name: '城堡', en: 'Castle',
    text: '御医：每支付 1 金币恢复 1 条生命，至多恢复至你的生命值。若你有王子或公主，可免费恢复至多 2 条生命。',
  },
  // ---- 内域 ----
  plain_of_peril: { name: '危难平原', en: 'Plain of Peril', text: '在此停下。此后每回合只能移动 1 格。' },
  mines: {
    name: '矿坑', en: 'Mines',
    text: '掷 3 颗骰，总点数减去你的技巧，直接移动到：0）矿坑；1）危难平原；2–3）威能之门；4–5）术士洞穴；6 及以上）酒馆。',
  },
  vampire: {
    name: '吸血鬼之塔', en: "Vampire's Tower",
    text:
      '遭受失血。掷 1 颗骰决定吸血鬼吸走几条生命。你可以弃掉任意名随从来避免失去生命，每弃掉 1 名随从抵消 1 条生命的损失。\n' +
      '1–2）失去 1 条生命；3–4）失去 2 条生命；5–6）失去 3 条生命。',
  },
  pits: {
    name: '深坑', en: 'Pits',
    text: '与坑魔战斗：掷 1 颗骰，与相应数量、力量各为 4 的坑魔逐一战斗，直到你被击败或击败所有坑魔。击败所有坑魔后，下一回合你才能继续前进。',
  },
  valley_of_fire: {
    name: '烈焰谷', en: 'Valley of Fire',
    text: '你必须持有护符才能进入。只有持有护符才能进入此格；若没有，必须回头。谕令王冠只能从此格进入。',
  },
  werewolf: {
    name: '狼人巢穴', en: 'Werewolf Den',
    text: '与狼人战斗：掷 2 颗骰决定狼人的力量，然后与它战斗。若你落败，失去 1 条生命，并在下一回合再次与同一只狼人战斗。击败狼人之前你不能继续前进。',
  },
  death: {
    name: '死神', en: 'Death',
    text:
      '与死神掷骰。为你自己掷 2 颗骰，再为死神掷 2 颗骰。\n' +
      '点数相同：下一回合再次与死神掷骰。\n' +
      '你的点数较低：失去 1 条生命，下一回合再次与死神掷骰。\n' +
      '你的点数较高：下一回合你可以继续前进。',
  },
  crypt: {
    name: '地穴', en: 'Crypt',
    text: '掷 3 颗骰，总点数减去你的力量，直接移动到：0）地穴；1）危难平原；2–3）威能之门；4–5）术士洞穴；6 及以上）城市。',
  },
  crown: {
    name: '谕令王冠', en: 'Crown of Command',
    text:
      '到达此格后不再移动，也不能回头。若此格已有其他角色，必须与其遭遇。\n' +
      '独自位于此格时，你在自己的回合必须对其他所有角色施放一次谕令术：掷 1 颗骰，1–3 无效；4–6 其他所有角色各失去 1 条生命。被谕令术杀死的角色出局，且不能再换新角色。',
  },
};

/** [id, kind, gx, gy] */
type Row = [string, string, number, number];

const OUTER_ROWS: Row[] = [
  ['o0', 'village', 0, 0],
  ['o1', 'fields', 1, 0],
  ['o2', 'graveyard', 2, 0],
  ['o3', 'woods', 3, 0],
  ['o4', 'sentinel', 4, 0],
  ['o5', 'hills', 5, 0],
  ['o6', 'chapel', 6, 0],
  ['o7', 'fields', 6, 1],
  ['o8', 'crags', 6, 2],
  ['o9', 'plains', 6, 3],
  ['o10', 'woods', 6, 4],
  ['o11', 'fields', 6, 5],
  ['o12', 'city', 6, 6],
  ['o13', 'fields', 5, 6],
  ['o14', 'hills', 4, 6],
  ['o15', 'plains', 3, 6],
  ['o16', 'woods', 2, 6],
  ['o17', 'plains', 1, 6],
  ['o18', 'tavern', 0, 6],
  ['o19', 'fields', 0, 5],
  ['o20', 'ruins', 0, 4],
  ['o21', 'plains', 0, 3],
  ['o22', 'forest', 0, 2],
  ['o23', 'fields', 0, 1],
];

const MIDDLE_ROWS: Row[] = [
  ['m0', 'portal', 1, 1],
  ['m1', 'black_knight', 2, 1],
  ['m2', 'hidden_valley', 3, 1],
  ['m3', 'hills', 4, 1],
  ['m4', 'cursed_glade', 5, 1],
  ['m5', 'runes', 5, 2],
  ['m6', 'chasm', 5, 3],
  ['m7', 'runes', 5, 4],
  ['m8', 'warlock', 5, 5],
  ['m9', 'desert', 4, 5],
  ['m10', 'oasis', 3, 5],
  ['m11', 'desert', 2, 5],
  ['m12', 'temple', 1, 5],
  ['m13', 'woods', 1, 4],
  ['m14', 'runes', 1, 3],
  ['m15', 'castle', 1, 2],
];

const INNER_ROWS: Row[] = [
  ['i0', 'plain_of_peril', 2, 2],
  ['i1', 'mines', 3, 2],
  ['i2', 'vampire', 4, 2],
  ['i3', 'pits', 4, 3],
  ['i4', 'valley_of_fire', 4, 4],
  ['i5', 'werewolf', 3, 4],
  ['i6', 'death', 2, 4],
  ['i7', 'crypt', 2, 3],
];

function build(rows: Row[], region: RegionId): SpaceDef[] {
  return rows.map(([id, kind, gx, gy]) => {
    const k = KINDS[kind];
    if (!k) throw new Error(`unknown space kind: ${kind}`);
    const s: SpaceDef = { id, pack: 'base', region, kind, name: k.name, en: k.en, text: k.text, gx, gy };
    if (k.draw !== undefined) s.draw = k.draw;
    return s;
  });
}

export const SPACES: SpaceDef[] = [
  ...build(OUTER_ROWS, 'outer'),
  ...build(MIDDLE_ROWS, 'middle'),
  ...build(INNER_ROWS, 'inner'),
  ...build([['crown', 'crown', 3, 3]], 'crown'),
  // 扩展版图
  ...DUNGEON_SPACES,
  ...CITY_SPACES,
  ...HIGHLAND_SPACES,
  ...WOODLAND_SPACES,
  ...DRAGON_TOWER_SPACE_DEFS,
  ...DEEP_REALMS_SPACES,
];

export const SPACE: Record<string, SpaceDef> = Object.fromEntries(SPACES.map((s) => [s.id, s]));

/** 各区域格子 id，顺时针顺序 */
export const OUTER: string[] = OUTER_ROWS.map((r) => r[0]);
export const MIDDLE: string[] = MIDDLE_ROWS.map((r) => r[0]);
export const INNER: string[] = INNER_ROWS.map((r) => r[0]);

/** 哨兵桥：外域哨兵 ↔ 中域丘陵 */
export const BRIDGE = { outer: 'o4', middle: 'm3' } as const;
export const PORTAL = 'm0';
export const PLAIN = 'i0';
export const VALLEY = 'i4';

/** 外域格 → 正对面的中域格（research-rules.md 6.5，按网格相邻关系推断；外域角格对应中域角格） */
const OUTER_TO_MIDDLE: Record<string, string> = {
  o0: 'm0', o1: 'm0', o2: 'm1', o3: 'm2', o4: 'm3', o5: 'm4',
  o6: 'm4', o7: 'm4', o8: 'm5', o9: 'm6', o10: 'm7', o11: 'm8',
  o12: 'm8', o13: 'm8', o14: 'm9', o15: 'm10', o16: 'm11', o17: 'm12',
  o18: 'm12', o19: 'm12', o20: 'm13', o21: 'm14', o22: 'm15', o23: 'm0',
};

/** 木筏渡河“正对面”的格子（双向）。中域角格对应多个外域格，任选其一。 */
export const RAFT_OPPOSITE: Record<string, string[]> = (() => {
  const m: Record<string, string[]> = {};
  for (const o of OUTER) {
    const mid = OUTER_TO_MIDDLE[o];
    m[o] = [mid];
    (m[mid] ??= []).push(o);
  }
  return m;
})();

/** 内域两条通往烈焰谷的路线（危难平原 → … → 烈焰谷） */
export const INNER_PATHS: string[][] = [
  ['i0', 'i1', 'i2', 'i3', 'i4'],
  ['i0', 'i7', 'i6', 'i5', 'i4'],
];
