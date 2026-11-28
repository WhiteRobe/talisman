import type { GameOptions } from '../../engine/types';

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
    </fieldset>
  );
}
