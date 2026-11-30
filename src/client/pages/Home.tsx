import { useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { DEFAULT_OPTIONS, type GameOptions } from '../../engine/types';
import { charArt, hideOnError } from '../art';
import { deleteSave, listSaves, newSave } from '../game/offline';
import { go } from '../store';
import { OptionsForm } from './Options';
import { AudioMenu } from '../game/AudioMenu';
import { setMusicTrack } from '../audio';

const HERO = ['wizard', 'warrior', 'elf', 'troll', 'prophetess'];
const AI_NAMES = ['阿尔德', '贝琳', '卡斯帕', '黛芙妮', '埃德蒙', '菲奥娜'];

export function Home() {
  setMusicTrack('menu');
  const [n, setN] = useState(4);
  const [humans, setHumans] = useState<boolean[]>([true, false, false, false, false, false]);
  const [names, setNames] = useState<string[]>(['你', '玩家2', '玩家3', '玩家4', '玩家5', '玩家6']);
  const [opts, setOpts] = useState<GameOptions>({ ...DEFAULT_OPTIONS });
  const [saves, setSaves] = useState(listSaves());

  const start = () => {
    const seats = Array.from({ length: n }, (_, i) => (humans[i] ? { name: names[i] || `玩家${i + 1}`, ai: false } : { name: `AI·${AI_NAMES[i]}`, ai: true }));
    if (!seats.some((s) => !s.ai)) seats[0] = { name: names[0] || '你', ai: false };
    const save = newSave(seats, opts);
    go(`/offline/${save.id}`);
  };

  return (
    <div class="page home">
      <section class="hero-banner">
        <div class="hero-arts">{HERO.map((id) => <img src={charArt(id)} alt="" onError={hideOnError} />)}</div>
        <div class="hero-title">
          <h1>圣符国度</h1>
          <p>Talisman · 修订第四版 网页复刻</p>
        </div>
        <div class="hero-audio"><AudioMenu /></div>
      </section>

      <div class="home-grid">
        <section class="panel">
          <h2>单机 / 同屏对局</h2>
          <div class="field">
            <label>人数</label>
            <div class="seg">
              {[2, 3, 4, 5, 6].map((k) => <button type="button" class={n === k ? 'on' : ''} onClick={() => setN(k)}>{k} 人</button>)}
            </div>
          </div>
          <div class="seats">
            {Array.from({ length: n }, (_, i) => (
              <div class="seat-row">
                <span class="seat-no">座位 {i + 1}</span>
                <div class="seg small">
                  <button type="button" class={humans[i] ? 'on' : ''} onClick={() => setHumans(humans.map((h, j) => (j === i ? true : h)))}>真人</button>
                  <button type="button" class={!humans[i] ? 'on' : ''} onClick={() => setHumans(humans.map((h, j) => (j === i ? false : h)))}>AI</button>
                </div>
                {humans[i] ? (
                  <input class="input" value={names[i]} maxLength={8} onInput={(e) => setNames(names.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)))} />
                ) : <span class="muted">AI·{AI_NAMES[i]}</span>}
              </div>
            ))}
          </div>
          <p class="note">多名真人时轮流在同一台设备上操作（热座）。</p>
          <OptionsForm o={opts} set={setOpts} />
          <button type="button" class="btn primary big" onClick={start}>开始冒险</button>
        </section>

        <section class="panel">
          <h2>继续冒险</h2>
          {!saves.length && <div class="empty-hint">还没有存档</div>}
          <div class="saves">
            {saves.slice(0, 12).map((s) => (
              <div class="save">
                <button type="button" class="save-main" onClick={() => go(s.summary.over ? `/replay/local:${s.id}` : `/offline/${s.id}`)}>
                  <span>{s.seats.map((x, i) => `${x.name}${s.summary.chars[i] ? '·' + CHARACTER[s.summary.chars[i]!]?.name : ''}`).join('　')}</span>
                  <small>{s.summary.over ? `已结束 · ${s.summary.winner ?? ''}获胜` : `第 ${s.summary.round} 轮`} · {new Date(s.updatedAt).toLocaleString()}</small>
                </button>
                <button type="button" class="btn small ghost" onClick={() => { deleteSave(s.id); setSaves(listSaves()); }}>删除</button>
              </div>
            ))}
          </div>
          <h2>更多</h2>
          <div class="row left">
            <button type="button" class="btn primary" onClick={() => go('/online')}>在线对局</button>
            <button type="button" class="btn" onClick={() => go('/cards')}>卡牌图鉴</button>
            <button type="button" class="btn" onClick={() => go('/stats')}>战绩与复盘</button>
            <button type="button" class="btn" onClick={() => go('/rules')}>规则速查</button>
          </div>
          <p class="note">非商业的爱好者复刻，仅供自娱。Talisman 的名称、规则与版图美术版权归 Games Workshop 及其授权方所有。</p>
        </section>
      </div>
    </div>
  );
}
