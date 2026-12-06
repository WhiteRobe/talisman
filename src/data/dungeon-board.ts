// 地下城（The Dungeon）版图：29 格线性路径，从外域的废墟（o20）进入，终点是宝藏室。
// 顺序按 Talisman Island 的 playmat 扫描逐格读出（与规则书示例和 FFG 论坛的位置一致）。
import type { SpaceDef } from './types';

const DRAW1 = '抽 1 张牌。若此格已有牌，则不抽。';
const DRAW2 = '抽 2 张牌。若此格已有牌，只需补足到 2 张。';
const DRAW3 = '抽 3 张牌。若此格已有牌，只需补足到 3 张。';

const KINDS: Record<string, { name: string; en: string; text: string; draw?: number }> = {
  dungeon_entrance: { name: '地牢入口', en: 'Dungeon Entrance', text: DRAW1 + '\n往回走可以回到废墟。', draw: 1 },
  corridor: { name: '走廊', en: 'Corridor', text: DRAW1, draw: 1 },
  tunnel: { name: '隧道', en: 'Tunnel', text: DRAW1, draw: 1 },
  cavern: { name: '洞窟', en: 'Cavern', text: DRAW2, draw: 2 },
  vault: { name: '宝库', en: 'Vault', text: DRAW3, draw: 3 },
  library: { name: '图书馆', en: 'Library', text: '翻开古籍（掷 1 颗骰）：1–2）读得津津有味；3–4）发现密道，立即再行动一个回合；5–6）获得 1 个法术。' },
  guard_room: { name: '守卫室', en: 'Guard Room', text: '贿赂守卫：付 2 金币，否则遭到力量 5 的守卫攻击。' },
  cell: { name: '牢房', en: 'Cell', text: '失去 1 名随从：你必须把 1 名随从留在牢房。若这里已有随从，你可以带走其中 1 名。' },
  kitchen: { name: '厨房', en: 'Kitchen', text: '你可以掷 1 颗骰吃东西：1）中毒，失去 1 条生命；2–3）真好吃！；4–5）治疗 1 条生命；6）治疗 2 条生命。' },
  torture_chamber: { name: '刑讯室', en: 'Torture Chamber', text: '向刑讯者付钱：付 1 金币，或失去 1 点力量或智力。' },
  hall_of_darkness: { name: '黑暗大厅', en: 'Hall of Darkness', text: '步入黑暗：下一回合不正常移动，改为掷 1 颗骰：1）后退 3 格；2）后退 2 格；3）后退 1 格；4）前进 1 格；5）前进 2 格；6）前进 3 格。' },
  monster_pit: { name: '怪物坑', en: 'Monster Pit', text: '抽牌（掷 1 颗骰决定张数）：1）1 张；2–3）2 张；4–5）3 张；6）1、2 或 3 张任选。若此格已有牌，只需补足到掷出的张数。' },
  summoning_circle: { name: '召唤法阵', en: 'Summoning Circle', text: '召唤敌人：把地下城里离这里最近的敌人移到这一格（距离相同时由你选）。地下城里没有敌人时，改为抽 1 张牌。' },
  treasure_chamber: {
    name: '宝藏室', en: 'Treasure Chamber',
    text: '与黑暗领主战斗：黑暗领主力量 12、智力 12，可选战斗或灵能战斗，不能回避。若你获胜，获得 1 张宝藏牌。不论胜负，用你的攻击点数减去领主的攻击点数，决定你出现在哪里：0 或更少）峭壁；1）森林；2）深渊；3）诅咒林地；4）术士洞穴；5）神殿；6）威能之门；7）危难平原；8+）谕令王冠。',
  },
};

/** 路径顺序：d1 入口 … d29 宝藏室 */
const ORDER = [
  'dungeon_entrance', 'corridor', 'tunnel', 'library', 'cavern', 'corridor', 'guard_room', 'tunnel', 'cavern', 'corridor',
  'cell', 'tunnel', 'vault', 'hall_of_darkness', 'tunnel', 'corridor', 'kitchen', 'cavern', 'corridor', 'tunnel',
  'torture_chamber', 'vault', 'corridor', 'monster_pit', 'tunnel', 'cavern', 'summoning_circle', 'vault', 'treasure_chamber',
];

export const DUNGEON: string[] = ORDER.map((_, i) => `d${i + 1}`);
export const DUNGEON_ENTRANCE = 'd1';
export const TREASURE_CHAMBER = 'd29';
/** 地下城入口连着外域的废墟 */
export const DUNGEON_GATE = 'o20';

export const DUNGEON_SPACES: SpaceDef[] = ORDER.map((kind, i) => ({
  id: DUNGEON[i], pack: 'dungeon', region: 'dungeon', kind, ...KINDS[kind], gx: 0, gy: 0,
}));

/** 宝藏室出口表：攻击点数差 → 出现的格子 */
export const TREASURE_EXIT = ['o8', 'o22', 'm6', 'm4', 'm8', 'm12', 'm0', 'i0', 'crown'];
