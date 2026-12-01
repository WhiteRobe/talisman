import type { GameOptions } from '../../engine/types';
import { PACKS } from '../../data';
import { REG } from '../../engine/registry';
import '../../engine/packs';

/** 扩展分组与一句话简介（完整说明放在悬停提示里） */
const GROUPS: { title: string; hint: string; ids: string[] }[] = [
  { title: '新版图', hint: '加入新的区域或改动版图', ids: ['dungeon', 'city', 'highland', 'woodland', 'dragon', 'cataclysm', 'deep_realms'] },
  { title: '新牌与新机制', hint: '加入新的冒险牌、角色和小规则', ids: ['reaper', 'frostmarch', 'sacred_pool', 'blood_moon', 'firelands', 'harbinger', 'nether_realm', 'promo'] },
];
const SHORT: Record<string, string> = {
  reaper: '死神棋子 · 术士任务卡',
  dungeon: '左下角的地牢，深处有宝藏',
  frostmarch: '冰雪女王等 3 张结局',
  city: '商店、通缉令与监狱',
  highland: '鹰王之巢与圣物',
  woodland: '光明 / 黑暗命运与路途',
  sacred_pool: '任务奖励与马厩',
  blood_moon: '昼夜交替、狼人与狼化',
  firelands: '火域、焚毁与地形牌',
  harbinger: '预兆倒计时，末日将至',
  dragon: '三龙争霸，龙鳞与龙王',
  cataclysm: '整块换成废土版图',
  nether_realm: '三张冥界结局',
  deep_realms: '城市与地下城之间的深渊',
  promo: '教官、二重身与 2 张结局',
};
/** 依赖：开启前必须先开的扩展 */
const NEEDS: Record<string, string[]> = { deep_realms: ['city', 'dungeon'] };
const RECOMMENDED = ['reaper', 'dungeon', 'city', 'highland', 'woodland'];

const VARIANTS = [
  { id: 'reaper', name: '死神', desc: '掷出 1 的玩家回合结束后移动死神，死神找上谁谁就要查死神表' },
  { id: 'quests', name: '术士任务卡', desc: '在术士洞穴从任务卡里挑选，代替掷骰' },
  { id: 'rewards', name: '任务奖励', desc: '完成术士任务时可以改拿 1 张任务奖励' },
  { id: 'dragonTower', name: '龙之塔', desc: '覆盖板用龙之塔一面，代替龙之国度' },
  { id: 'dragonNoOverlay', name: '不用覆盖板', desc: '保留原版内域，结局照常（可用龙的替代结局）' },
];
const VARIANT_PACK: Record<string, string> = { reaper: 'reaper', quests: 'reaper', rewards: 'sacred_pool', dragonTower: 'dragon', dragonNoOverlay: 'dragon' };
/** 互斥的可选规则 */
const EXCLUSIVE: Record<string, string> = { dragonTower: 'dragonNoOverlay', dragonNoOverlay: 'dragonTower' };

const NAME = Object.fromEntries(PACKS.map((p) => [p.id, p.name]));

/** 开局选项（单机和建房共用） */
export function OptionsForm({ o, set, disabled }: { o: GameOptions; set: (o: GameOptions) => void; disabled?: boolean }) {
  const has = (id: string) => o.packs.includes(id);
  const setPacks = (packs: string[]) => {
    // 依赖没满足的扩展自动关掉，对应的可选规则也一起关掉
    const ok = packs.filter((p) => (NEEDS[p] ?? []).every((x) => packs.includes(x)));
    set({ ...o, packs: ['base', ...ok.filter((p) => p !== 'base')], variants: o.variants.filter((v) => !VARIANT_PACK[v] || ok.includes(VARIANT_PACK[v])) });
  };
  const toggle = (id: string) => {
    if (has(id)) setPacks(o.packs.filter((x) => x !== id));
    else setPacks([...o.packs, ...(NEEDS[id] ?? []).filter((x) => !has(x)), id]);
  };
  const toggleVariant = (v: string) => {
    const on = o.variants.includes(v);
    set({ ...o, variants: on ? o.variants.filter((x) => x !== v) : [...o.variants.filter((x) => x !== EXCLUSIVE[v]), v] });
  };
  const all = PACKS.filter((p) => p.id !== 'base').map((p) => p.id);
  const n = o.packs.filter((p) => p !== 'base').length;
  const ends = Object.values(REG.ending).filter((e) => has(e.pack) && (e.requires ?? []).every((x) => has(x)));
  const endingValue = o.ending === 'random' ? (o.endingHidden ? 'random-hidden' : 'random') : o.ending;

  return (
    <fieldset class="opts2" disabled={disabled}>
      <div class="opt-sec">
        <div class="opt-head">
          <h3>扩展 <span class="muted">已选 {n} / {all.length}</span></h3>
          <div class="chips">
            <button type="button" class={`chip ${n === 0 ? 'on' : ''}`} onClick={() => setPacks([])}>只玩基础版</button>
            <button type="button" class="chip" onClick={() => setPacks(RECOMMENDED)}>推荐组合</button>
            <button type="button" class={`chip ${n === all.length ? 'on' : ''}`} onClick={() => setPacks(all)}>全部扩展</button>
          </div>
        </div>
        {GROUPS.map((gr) => (
          <div class="pack-group">
            <div class="pack-group-title">{gr.title}<span class="muted"> · {gr.hint}</span></div>
            <div class="pack-grid">
              {gr.ids.map((id) => {
                const p = PACKS.find((x) => x.id === id);
                if (!p) return null;
                const on = has(id);
                const vars = VARIANTS.filter((v) => VARIANT_PACK[v.id] === id);
                const needs = NEEDS[id];
                return (
                  <div class={`pack-tile ${on ? 'on' : ''}`} title={p.desc}>
                    <button type="button" class="pack-main" onClick={() => toggle(id)} aria-pressed={on}>
                      <span class="pack-tick">{on ? '✓' : ''}</span>
                      <span class="pack-name">{p.name}</span>
                      <span class="pack-short">{SHORT[id] ?? p.desc}</span>
                      {needs && <span class="pack-need">需要{needs.map((x) => NAME[x]).join('、')}</span>}
                    </button>
                    {on && vars.length > 0 && (
                      <div class="pack-vars">
                        {vars.map((v) => (
                          <button type="button" class={`chip small ${o.variants.includes(v.id) ? 'on' : ''}`} title={v.desc} onClick={() => toggleVariant(v.id)}>{v.name}</button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div class="opt-sec">
        <div class="opt-head"><h3>规则</h3></div>
        <div class="rule-grid">
          <label>选角色</label>
          <div class="seg">
            <button type="button" class={o.charPick === 'choose3' ? 'on' : ''} onClick={() => set({ ...o, charPick: 'choose3' })}>三选一</button>
            <button type="button" class={o.charPick === 'random' ? 'on' : ''} onClick={() => set({ ...o, charPick: 'random' })}>随机</button>
          </div>
          <label title="几点战利品换 1 点力量或技巧">战利品兑换</label>
          <div class="seg">
            {([7, 6, 5, 3] as const).map((k) => (
              <button type="button" class={o.trophy === k ? 'on' : ''} onClick={() => set({ ...o, trophy: k })}>{k} 点{k === 7 ? '（标准）' : ''}</button>
            ))}
          </div>
          <label>结局</label>
          <select class="input" value={endingValue} onChange={(e) => {
            const x = (e.target as HTMLSelectElement).value;
            set({ ...o, ending: x.startsWith('random') ? 'random' : x, endingHidden: x === 'random-hidden' });
          }}>
            <option value="command">标准：谕令术</option>
            {ends.length > 0 && <option value="random">随机替代结局（明置）</option>}
            {ends.length > 0 && <option value="random-hidden">随机替代结局（暗置，到王冠才揭晓）</option>}
            {ends.map((e) => <option value={e.id} title={e.text}>{NAME[e.pack] ?? ''}：{e.name}</option>)}
          </select>
          <label>加速</label>
          <div class="chips">
            <button type="button" class={`chip ${o.bonusStat ? 'on' : ''}`} onClick={() => set({ ...o, bonusStat: !o.bonusStat })}>开局 +1 力量或技巧</button>
            <button type="button" class={`chip ${o.raceToCrown ? 'on' : ''}`} onClick={() => set({ ...o, raceToCrown: !o.raceToCrown })}>速战：先到王冠者胜</button>
          </div>
        </div>
      </div>
    </fieldset>
  );
}

/** 选项的一句话概括（开始按钮旁边显示） */
export function optionsSummary(o: GameOptions): string {
  const packs = o.packs.filter((p) => p !== 'base');
  const end = o.ending === 'command' ? '谕令术' : o.ending === 'random' ? (o.endingHidden ? '随机暗置结局' : '随机结局') : REG.ending[o.ending]?.name ?? o.ending;
  return `${packs.length ? `${packs.length} 个扩展` : '基础版'} · 结局：${end}`;
}
