import type { GameOptions } from '../../engine/types';
import { PACKS } from '../../data';
import { REG } from '../../engine/registry';
import '../../engine/packs';

/** 开局选项（单机和建房共用） */
export function OptionsForm({ o, set, disabled }: { o: GameOptions; set: (o: GameOptions) => void; disabled?: boolean }) {
  return (
    <fieldset class="opts" disabled={disabled}>
      <div class="field">
        <label>选角色</label>
        <div class="seg">
          <button type="button" class={o.charPick === 'choose3' ? 'on' : ''} onClick={() => set({ ...o, charPick: 'choose3' })}>三选一</button>
          <button type="button" class={o.charPick === 'random' ? 'on' : ''} onClick={() => set({ ...o, charPick: 'random' })}>随机</button>
        </div>
      </div>
      <div class="field">
        <label>战利品兑换</label>
        <div class="seg">
          {([7, 6, 5, 3] as const).map((n) => (
            <button type="button" class={o.trophy === n ? 'on' : ''} onClick={() => set({ ...o, trophy: n })}>{n} 点{n === 7 ? '（标准）' : ''}</button>
          ))}
        </div>
      </div>
      <label class="check"><input type="checkbox" checked={o.bonusStat} onChange={(e) => set({ ...o, bonusStat: (e.target as HTMLInputElement).checked })} />开局每人额外 1 点力量或技巧</label>
      <label class="check"><input type="checkbox" checked={o.raceToCrown} onChange={(e) => set({ ...o, raceToCrown: (e.target as HTMLInputElement).checked })} />速战：第一个到达谕令王冠者获胜</label>
      <div class="field"><label>扩展</label></div>
      {PACKS.filter((p) => p.id !== 'base').map((p) => (
        <label class="check" title={p.desc}>
          <input type="checkbox" checked={o.packs.includes(p.id)} onChange={(e) => {
            const on = (e.target as HTMLInputElement).checked;
            set({ ...o, packs: on ? [...o.packs, p.id] : o.packs.filter((x) => x !== p.id), variants: on ? o.variants : o.variants.filter((v) => !VARIANT_PACK[v] || VARIANT_PACK[v] !== p.id) });
          }} />
          {p.name}<span class="muted">　{p.desc}</span>
        </label>
      ))}
      {(() => {
        const ends = Object.values(REG.ending).filter((e) => o.packs.includes(e.pack));
        if (!ends.length) return null;
        const v = o.ending === 'random' ? (o.endingHidden ? 'random-hidden' : 'random') : o.ending;
        return (
          <div class="field">
            <label>结局</label>
            <select value={v} onChange={(e) => {
              const x = (e.target as HTMLSelectElement).value;
              set({ ...o, ending: x.startsWith('random') ? 'random' : x, endingHidden: x === 'random-hidden' });
            }}>
              <option value="command">标准：谕令术</option>
              <option value="random">随机（明置）</option>
              <option value="random-hidden">随机（暗置，到王冠才揭晓）</option>
              {ends.map((e) => <option value={e.id} title={e.text}>{e.name}</option>)}
            </select>
          </div>
        );
      })()}
      {VARIANTS.some((v) => o.packs.includes(VARIANT_PACK[v.id])) && (
        <div class="sub-opts">
          {VARIANTS.filter((v) => o.packs.includes(VARIANT_PACK[v.id])).map((v) => (
            <label class="check"><input type="checkbox" checked={o.variants.includes(v.id)} onChange={(e) => set({ ...o, variants: (e.target as HTMLInputElement).checked ? [...o.variants, v.id] : o.variants.filter((x) => x !== v.id) })} />{v.name}<span class="muted">　{v.desc}</span></label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

const VARIANTS = [
  { id: 'reaper', name: '死神', desc: '掷出 1 的玩家回合结束后移动死神，死神找上谁谁就要查死神表' },
  { id: 'quests', name: '术士任务卡', desc: '在术士洞穴从 12 张任务卡里挑选，代替掷骰' },
  { id: 'rewards', name: '任务奖励', desc: '完成术士任务时可以改拿 1 张任务奖励（圣池）' },
  { id: 'dragonTower', name: '龙之塔', desc: '覆盖板用龙之塔一面（螺旋上塔，从龙王牌堆抽牌前进），代替龙之国度' },
  { id: 'dragonNoOverlay', name: '不用覆盖板', desc: '只用龙牌、龙主与龙标记；保留原版内域，结局照常（可用龙的替代结局）' },
];
const VARIANT_PACK: Record<string, string> = { reaper: 'reaper', quests: 'reaper', rewards: 'sacred_pool', dragonTower: 'dragon', dragonNoOverlay: 'dragon' };
