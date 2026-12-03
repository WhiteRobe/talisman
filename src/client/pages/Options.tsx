import type { GameOptions } from '../../engine/types';
import { PACKS } from '../../data';
import { REG } from '../../engine/registry';
import { RichSelect } from '../RichSelect';
import '../../engine/packs';

/** 扩展分组与一句话简介（完整说明放在悬停提示里） */
const GROUPS: { title: string; hint: string; ids: string[] }[] = [
  { title: '新地图', hint: '多出新的区域可以去', ids: ['dungeon', 'city', 'highland', 'woodland', 'dragon', 'cataclysm', 'deep_realms'] },
  { title: '新牌和新玩法', hint: '多出新的牌、角色和规则', ids: ['reaper', 'frostmarch', 'sacred_pool', 'blood_moon', 'firelands', 'harbinger', 'nether_realm', 'promo'] },
];
const SHORT: Record<string, string> = {
  reaper: '更多牌，可加入游荡的死神',
  dungeon: '一路往下打，最深处有宝藏',
  frostmarch: '更多牌，冰雪女王等新结局',
  city: '逛商店买装备，抓通缉犯',
  highland: '爬上山顶打鹰王拿圣物',
  woodland: '命运分光明黑暗，走到底得天命',
  sacred_pool: '更多牌，有坐骑可骑',
  blood_moon: '分白天黑夜，狼人会咬人',
  firelands: '版图会着火，格子会变样',
  harbinger: '末日倒计时，数到零全员输',
  dragon: '三条龙争霸，最后要屠龙王',
  cataclysm: '整张版图换成末日废土',
  nether_realm: '三个更凶险的新结局',
  deep_realms: '城市和地下城底下的深渊',
  promo: '两张特别的牌和两个新结局',
};
/** 扩展的展示顺序（基础版在前，其余按上面的分组）：卡牌图鉴的扩展标签也按这个排 */
export const PACK_ORDER = ['base', ...GROUPS.flatMap((g) => g.ids)];
/** 依赖：开启前必须先开的扩展 */
const NEEDS: Record<string, string[]> = { deep_realms: ['city', 'dungeon'] };
const RECOMMENDED = ['reaper', 'dungeon', 'city', 'highland', 'woodland'];

const VARIANTS = [
  { id: 'reaper', name: '死神', desc: '谁移动时掷出 1，谁就要移动死神；死神停在谁那里，谁就倒霉' },
  { id: 'quests', name: '术士任务卡', desc: '在术士洞穴自己挑任务，不用掷骰碰运气' },
  { id: 'rewards', name: '任务奖励', desc: '完成术士任务时，可以不要护符改拿别的奖励' },
  { id: 'dragonTower', name: '龙之塔', desc: '中间换成龙之塔，而不是龙之国度' },
  { id: 'dragonNoOverlay', name: '不换内域', desc: '中间保持原样，只加龙的牌和机制' },
  { id: 'dragonChallenge', name: '王冠挑战', desc: '内域照常，走到谕令王冠后还要再爬一座龙之塔才能挑战龙王' },
  { id: 'dragonWrath', name: '龙王之怒', desc: '龙王再次加冕时，放着他龙鳞的格子上的人都要遭殃，格子上的牌全被扫光' },
  { id: 'dragonSpawn', name: '龙之孵化', desc: '开局每人在起点两侧各放 1 枚龙鳞' },
];
const VARIANT_PACK: Record<string, string> = {
  reaper: 'reaper', quests: 'reaper', rewards: 'sacred_pool',
  dragonTower: 'dragon', dragonNoOverlay: 'dragon', dragonChallenge: 'dragon', dragonWrath: 'dragon', dragonSpawn: 'dragon',
};
/** 互斥的可选规则 */
const EXCLUSIVE: Record<string, string[]> = {
  dragonTower: ['dragonNoOverlay', 'dragonChallenge'], dragonNoOverlay: ['dragonTower', 'dragonChallenge'], dragonChallenge: ['dragonTower', 'dragonNoOverlay'],
};

const NAME = Object.fromEntries(PACKS.map((p) => [p.id, p.name]));

/** 规则书建议王冠挑战配合的两条加速规则：起始奖励（开局 +1 力量或技巧）、力量与技巧（战利品 5 点换 1 点；已经更快就不动） */
const CHALLENGE_SPEEDUP = (o: GameOptions): Pick<GameOptions, 'bonusStat' | 'trophy'> => ({ bonusStat: true, trophy: o.trophy > 5 ? 5 : o.trophy });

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
    const variants = on ? o.variants.filter((x) => x !== v) : [...o.variants.filter((x) => !(EXCLUSIVE[v] ?? []).includes(x)), v];
    // 王冠挑战会让对局明显变长：按规则书建议顺手打开“起始奖励”“力量与技巧”两条加速规则（下方可以再改回去）
    if (v === 'dragonChallenge' && !on) set({ ...o, variants, ...CHALLENGE_SPEEDUP(o) });
    else set({ ...o, variants });
  };
  const challengeOn = has('dragon') && o.variants.includes('dragonChallenge');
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
            <button type="button" class={`chip ${n === RECOMMENDED.length && RECOMMENDED.every(has) ? 'on' : ''}`} title={`${RECOMMENDED.map((x) => NAME[x]).join('、')}`} onClick={() => setPacks(RECOMMENDED)}>推荐组合</button>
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
          <label title="杀敌攒的战利品，几点换 1 点力量或技巧">战利品换属性</label>
          <div class="seg">
            {([7, 6, 5, 3] as const).map((k) => (
              <button type="button" class={o.trophy === k ? 'on' : ''} onClick={() => set({ ...o, trophy: k })}>{k} 点{k === 7 ? '（标准）' : ''}</button>
            ))}
          </div>
          <label>结局</label>
          <RichSelect value={endingValue} onChange={(x) => set({ ...o, ending: x.startsWith('random') ? 'random' : x, endingHidden: x === 'random-hidden' })} options={[
            { value: 'command', group: '标准', label: '谕令术：站上王冠，把其他人耗死', icon: '👑',
              desc: '基础规则的结局。走到谕令王冠后，每回合可以掷骰施放谕令术，让其他角色失去生命。有人登上王冠之后，阵亡的角色直接出局；最后留下来的人获胜。' },
            ...(ends.length ? [
              { value: 'random', group: '随机', label: '随机一个新结局（开局就告诉你）', icon: '🎲',
                desc: `从已开启扩展的 ${ends.length} 个结局里随机抽一个，开局就翻开给所有人看，大家可以提前按它规划路线。` },
              { value: 'random-hidden', group: '随机', label: '随机一个新结局（到王冠才揭晓）', icon: '❔',
                desc: `从已开启扩展的 ${ends.length} 个结局里随机抽一个，面朝下放着，第一个登上谕令王冠的角色才把它翻开。更刺激，但没法提前准备。` },
            ] : []),
            ...ends.map((e) => ({ value: e.id, group: NAME[e.pack] ?? '扩展', label: e.name, sub: `${NAME[e.pack] ?? ''}扩展的结局`, desc: e.text })),
          ]} />
          <label>加速</label>
          <div class="chips">
            <button type="button" class={`chip ${o.bonusStat ? 'on' : ''}`} onClick={() => set({ ...o, bonusStat: !o.bonusStat })}>开局送 1 点力量或技巧</button>
            <button type="button" class={`chip ${o.raceToCrown ? 'on' : ''}`} onClick={() => set({ ...o, raceToCrown: !o.raceToCrown })}>快速局：谁先到王冠谁赢</button>
          </div>
          {challengeOn && (
            <>
              <label />
              <div class="opt-note">
                🐉 王冠挑战要多爬一座龙之塔，对局会明显变长。规则书建议同时用“开局送 1 点力量或技巧”和“战利品 5 点换属性”{o.bonusStat && o.trophy <= 5 ? '，已经替你打开了' : ''}。
                {!(o.bonusStat && o.trophy <= 5) && <button type="button" class="chip small" onClick={() => set({ ...o, ...CHALLENGE_SPEEDUP(o) })}>按建议打开</button>}
              </div>
            </>
          )}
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
