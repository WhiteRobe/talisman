import { useState } from 'preact/hooks';
import type { GameOptions } from '../../engine/types';
import { PACKS } from '../../data';
import { PackEmblem } from '../pack-look';
import { REG } from '../../engine/registry';
import { RichSelect } from '../RichSelect';
import { Chip, Seg } from '../ui/controls';
import '../../engine/packs';

/** 扩展分组与一句话简介（完整说明放在悬停提示里） */
export const GROUPS: { title: string; hint: string; ids: string[] }[] = [
  { title: '新地图', hint: '多出新的区域可以去', ids: ['dungeon', 'city', 'highland', 'woodland', 'dragon', 'cataclysm', 'deep_realms'] },
  { title: '新牌和新玩法', hint: '多出新的牌、角色和规则', ids: ['reaper', 'frostmarch', 'sacred_pool', 'blood_moon', 'firelands', 'harbinger', 'nether_realm', 'promo'] },
];
export const SHORT: Record<string, string> = {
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

/** 规则书建议王冠挑战配合的两条加速规则：起始奖励（开局 +1 力量或智力）、力量与智力（战利品 5 点换 1 点；已经更快就不动） */
const CHALLENGE_SPEEDUP = (o: GameOptions): Pick<GameOptions, 'bonusStat' | 'trophy'> => ({ bonusStat: true, trophy: o.trophy > 5 ? 5 : o.trophy });

type Preset = 'base' | 'rec' | 'all' | 'custom';

/** 结局下拉的显示值：随机结局分明置 / 暗置两种 */
const endingValueOf = (o: GameOptions) => (o.ending === 'random' ? (o.endingHidden ? 'random-hidden' : 'random') : o.ending);
const endingName = (o: GameOptions) => (o.ending === 'command' ? '谕令术' : o.ending === 'random' ? (o.endingHidden ? '随机暗置结局' : '随机结局') : REG.ending[o.ending]?.name ?? o.ending);

/** “更多规则”折叠时标题旁的一句话 */
function rulesBrief(o: GameOptions): string {
  const speed = [o.bonusStat && '开局送属性', o.raceToCrown && '快速局'].filter(Boolean).join('、');
  return `选角色${o.charPick === 'random' ? '随机' : '三选一'} · 战利品 ${o.trophy} 点换属性 · 结局：${endingName(o)} · ${speed || '不加速'}`;
}

/** 开局选项（单机和建房共用）。
 *  默认只露出扩展的预设；选“自定义”或点“调整扩展”才展开扩展胶囊、可选规则；选角色、战利品、结局、加速收在“更多规则”里。
 *  disabled（房间里不是房主）：只能看不能改，展开 / 收起照样能点 */
export function OptionsForm({ o, set, disabled }: { o: GameOptions; set: (o: GameOptions) => void; disabled?: boolean }) {
  const [packsOpen, setPacksOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  // 鼠标移到 / 键盘聚焦到哪个扩展：即时显示它的说明浮层（不用等悬停）；right = 贴右边展开，免得出界
  const [hot, setHot] = useState<{ id: string; right: boolean } | null>(null);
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
    // 王冠挑战会让对局明显变长：按规则书建议顺手打开“起始奖励”“力量与智力”两条加速规则（更多规则里可以再改回去）
    if (v === 'dragonChallenge' && !on) set({ ...o, variants, ...CHALLENGE_SPEEDUP(o) });
    else set({ ...o, variants });
  };
  const challengeOn = has('dragon') && o.variants.includes('dragonChallenge');
  const all = PACKS.filter((p) => p.id !== 'base').map((p) => p.id);
  const on = PACK_ORDER.filter((p) => p !== 'base' && has(p));
  const n = on.length;
  // 展开着扩展胶囊就算“自定义”；选了某个预设就收起来
  const preset: Preset = packsOpen ? 'custom' : n === 0 ? 'base' : n === RECOMMENDED.length && RECOMMENDED.every(has) ? 'rec' : n === all.length ? 'all' : 'custom';
  const pickPreset = (p: Preset) => {
    setPacksOpen(p === 'custom');
    if (p !== 'custom') setPacks(p === 'base' ? [] : p === 'rec' ? RECOMMENDED : all);
  };
  const ends = Object.values(REG.ending).filter((e) => has(e.pack) && (e.requires ?? []).every((x) => has(x)));
  const varsOn = VARIANTS.filter((v) => o.variants.includes(v.id) && has(VARIANT_PACK[v.id]));
  const varPacks = on.filter((id) => VARIANTS.some((v) => VARIANT_PACK[v.id] === id));
  const enter = (id: string) => (e: Event) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setHot({ id, right: r.left + 300 > innerWidth - 12 });
  };
  const leave = () => setHot(null);

  return (
    <div class="opts2">
      <div class="opt-sec">
        <div class="opt-head">
          <h3>扩展 <span class="muted">已选 {n} / {all.length}</span></h3>
          <Seg label="扩展预设" value={preset} disabled={disabled} set={pickPreset} list={[
            ['base', '只玩基础版', '只用基础游戏的牌和版图'],
            ['rec', '推荐组合', RECOMMENDED.map((x) => NAME[x]).join('、')],
            ['all', '全部', `全部 ${all.length} 个扩展`],
            ['custom', '自定义', '自己挑要开哪些扩展'],
          ]} />
        </div>
        <div class="pack-sum">
          <span class="pack-sum-text">
            {n ? <>已开：{on.map((x) => NAME[x]).join('、')}</> : '只用基础游戏的牌和版图'}
            {varsOn.length > 0 && <span class="muted"> · 可选规则：{varsOn.map((v) => v.name).join('、')}</span>}
          </span>
          <button type="button" class="link-btn" aria-expanded={packsOpen} onClick={() => setPacksOpen(!packsOpen)}>{packsOpen ? '收起 ▴' : disabled ? '查看扩展 ▾' : '调整扩展 ▾'}</button>
        </div>

        {packsOpen && (
          <fieldset class="opt-fs pack-panel" disabled={disabled}>
            <div class="pack-cols">
              {GROUPS.map((gr) => (
                <div class="pack-group">
                  <div class="pack-group-title">{gr.title}<span class="muted"> · {gr.hint}</span></div>
                  <div class="pack-pills">
                    {gr.ids.map((id) => {
                      const p = PACKS.find((x) => x.id === id);
                      if (!p) return null;
                      const sel = has(id);
                      const needs = NEEDS[id];
                      const vars = VARIANTS.filter((v) => VARIANT_PACK[v.id] === id);
                      return (
                        <span class="pp-wrap" onPointerEnter={enter(id)} onPointerLeave={leave}>
                          <button type="button" class={`pack-pill${sel ? ' on' : ''}`} aria-pressed={sel} aria-describedby={hot?.id === id ? `pp-${id}` : undefined}
                            onClick={() => toggle(id)} onFocus={enter(id)} onBlur={leave}>
                            <i class="pp-tick" aria-hidden="true">{sel ? '✓' : ''}</i>
                            <span class="pp-emb"><PackEmblem id={id} /></span>
                            {p.name}
                            {needs && <small class="pp-need">需{needs.map((x) => NAME[x]).join('、')}</small>}
                          </button>
                          {hot?.id === id && (
                            <span class={`pp-pop${hot.right ? ' right' : ''}`} id={`pp-${id}`} role="tooltip">
                              <b>{p.name}</b>
                              <span class="pp-short">{SHORT[id] ?? p.desc}</span>
                              <span class="pp-desc">{p.desc}</span>
                              {needs && <span class="pp-warn">要先开：{needs.map((x) => NAME[x]).join('、')}（勾选时会一起打开）</span>}
                              {vars.length > 0 && <span class="pp-vars">可选规则：{vars.map((v) => v.name).join('、')}（开启后在下方选）</span>}
                              <span class="pp-hint">{sel ? '点击关掉' : '点击开启'}</span>
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div class="pack-vars2">
              <div class="pack-group-title">可选规则</div>
              {!varPacks.length && <p class="muted">开启收割者、圣池或龙之后，这里可以选它们的可选规则。</p>}
              {varPacks.map((id) => (
                <div class="pv-row">
                  <span class="pv-name">{NAME[id]}</span>
                  <div class="chips">
                    {VARIANTS.filter((v) => VARIANT_PACK[v.id] === id).map((v) => (
                      <Chip small on={o.variants.includes(v.id)} title={v.desc} onClick={() => toggleVariant(v.id)}>{v.name}</Chip>
                    ))}
                  </div>
                </div>
              ))}
              {challengeOn && (
                <div class="opt-note">
                  🐉 王冠挑战要多爬一座龙之塔，对局会明显变长。规则书建议同时用“开局送 1 点力量或智力”和“战利品 5 点换属性”{o.bonusStat && o.trophy <= 5 ? '，已经替你打开了（在“更多规则”里可以改）' : ''}。
                  {!(o.bonusStat && o.trophy <= 5) && <Chip small onClick={() => set({ ...o, ...CHALLENGE_SPEEDUP(o) })}>按建议打开</Chip>}
                </div>
              )}
            </div>
          </fieldset>
        )}
      </div>

      <div class="opt-sec">
        <button type="button" class="disclose" aria-expanded={rulesOpen} onClick={() => setRulesOpen(!rulesOpen)}>
          <h3>更多规则</h3>
          {!rulesOpen && <span class="muted">{rulesBrief(o)}</span>}
          <i class="disclose-caret" aria-hidden="true">{rulesOpen ? '收起 ▴' : '展开 ▾'}</i>
        </button>
        {rulesOpen && (
          <fieldset class="opt-fs rule-grid" disabled={disabled}>
            <label>选角色</label>
            <Seg label="选角色" value={o.charPick} list={[['choose3', '三选一'], ['random', '随机']]} set={(v) => set({ ...o, charPick: v })} />
            <label title="杀敌攒的战利品，几点换 1 点力量或智力">战利品换属性</label>
            <Seg label="战利品换属性" value={o.trophy} list={([7, 6, 5, 3] as const).map((k) => [k, `${k} 点${k === 7 ? '（标准）' : ''}`])} set={(v) => set({ ...o, trophy: v })} />
            <label>结局</label>
            <RichSelect value={endingValueOf(o)} disabled={disabled} onChange={(x) => set({ ...o, ending: x.startsWith('random') ? 'random' : x, endingHidden: x === 'random-hidden' })} options={[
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
              <Chip on={o.bonusStat} onClick={() => set({ ...o, bonusStat: !o.bonusStat })}>开局送 1 点力量或智力</Chip>
              <Chip on={o.raceToCrown} onClick={() => set({ ...o, raceToCrown: !o.raceToCrown })}>快速局：谁先到王冠谁赢</Chip>
            </div>
          </fieldset>
        )}
      </div>
    </div>
  );
}

/** 选项的一句话概括（开始按钮旁边显示）：扩展、结局，以及和标准规则不一样的设置 */
export function optionsSummary(o: GameOptions): string {
  const packs = o.packs.filter((p) => p !== 'base');
  const vars = o.variants.filter((v) => !VARIANT_PACK[v] || packs.includes(VARIANT_PACK[v]));
  const extra = [
    vars.length && `${vars.length} 条可选规则`,
    o.charPick === 'random' && '随机角色',
    o.trophy !== 7 && `战利品 ${o.trophy} 点换属性`,
    o.bonusStat && '开局送属性',
    o.raceToCrown && '快速局',
  ].filter(Boolean);
  return `${packs.length ? `${packs.length} 个扩展` : '基础版'} · 结局：${endingName(o)}${extra.length ? ` · ${extra.join(' · ')}` : ''}`;
}
