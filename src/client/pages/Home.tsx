import { useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { DEFAULT_OPTIONS, type GameOptions } from '../../engine/types';
import { SEAT_COLORS, charArt, hideOnError } from '../art';
import { deleteSave, listSaves, newSave } from '../game/offline';
import { go, prefs, setPrefs } from '../store';
import { OptionsForm, optionsSummary } from './Options';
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

      <div class="home2">
        <section class="panel newgame">
          <div class="ng-head">
            <h2>新的冒险</h2>
            <span class="muted">单机 / 同屏热座：多名真人轮流在这台设备上操作</span>
          </div>

          <div class="opt-sec">
            <div class="opt-head">
              <h3>玩家 <span class="muted">{n} 人</span></h3>
              <div class="stepper">
                <button type="button" class="btn small" disabled={n <= 2} onClick={() => setN(n - 1)}>－</button>
                <span>{n}</span>
                <button type="button" class="btn small" disabled={n >= 6} onClick={() => setN(n + 1)}>＋</button>
              </div>
            </div>
            <div class="seat-grid">
              {Array.from({ length: n }, (_, i) => (
                <div class={`seat-card ${humans[i] ? 'human' : 'ai'}`} style={{ '--seat': SEAT_COLORS[i] } as Record<string, string>}>
                  <span class="seat-dot">{i + 1}</span>
                  {humans[i] ? (
                    <input class="input seat-name" value={names[i]} maxLength={8} aria-label={`座位 ${i + 1} 名字`} onInput={(e) => setNames(names.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)))} />
                  ) : <span class="seat-name ai-name">AI·{AI_NAMES[i]}</span>}
                  <button type="button" class="seat-toggle" title="切换真人 / AI" onClick={() => setHumans(humans.map((h, j) => (j === i ? !h : h)))}>{humans[i] ? '真人' : 'AI'}</button>
                </div>
              ))}
            </div>
          </div>

          <OptionsForm o={opts} set={setOpts} />

          <div class="start-bar">
            <div class="start-sum">
              <b>{n} 人</b>（{humans.slice(0, n).filter(Boolean).length || 1} 名真人）
              <span class="muted"> · {optionsSummary(opts)}</span>
            </div>
            <button type="button" class={`chip tut-chip ${prefs.value.tutorial !== false ? 'on' : ''}`} title="对局中按局面弹出提示，也会介绍已开启扩展的新机制" onClick={() => {
              const on = prefs.value.tutorial === false;
              // 重新打开引导时，之前看过的提示也重新出现
              if (on) localStorage.removeItem('tl.tips.v1');
              setPrefs({ tutorial: on });
            }}>💡 新手引导{prefs.value.tutorial !== false ? '：开' : '：关'}</button>
            <button type="button" class="btn primary start-btn" onClick={start}>开始冒险</button>
          </div>
        </section>

        <aside class="home-side">
          <section class="panel">
            <div class="nav-tiles">
              <button type="button" class="nav-tile primary" onClick={() => go('/online')}><b>在线对局</b><small>开房间，和朋友一起玩</small></button>
              <button type="button" class="nav-tile" onClick={() => go('/cards')}><b>卡牌图鉴</b><small>所有扩展的牌与角色</small></button>
              <button type="button" class="nav-tile" onClick={() => go('/stats')}><b>战绩与复盘</b><small>回看已结束的对局</small></button>
              <button type="button" class="nav-tile" onClick={() => go('/rules')}><b>规则速查</b><small>回合流程与常见问题</small></button>
            </div>
          </section>
          <section class="panel">
            <h2>继续冒险</h2>
            {!saves.length && <div class="empty-hint">还没有存档。开一局吧！</div>}
            <div class="saves">
              {saves.slice(0, 12).map((s) => (
                <div class="save2">
                  <button type="button" class="save-main" onClick={() => go(s.summary.over ? `/replay/local:${s.id}` : `/offline/${s.id}`)}>
                    <span class="save-who">
                      {s.seats.map((x, i) => (
                        <span class="save-p" style={{ color: SEAT_COLORS[i] }}>{s.summary.chars[i] ? CHARACTER[s.summary.chars[i]!]?.name : x.name}</span>
                      ))}
                    </span>
                    <small>{s.summary.over ? `已结束 · ${s.summary.winner ?? ''}获胜 · 点击复盘` : `进行到第 ${s.summary.round} 轮`} · {new Date(s.updatedAt).toLocaleString()}</small>
                  </button>
                  <button type="button" class="save-del" title="删除存档" onClick={() => { if (confirm('删除这个存档？')) { deleteSave(s.id); setSaves(listSaves()); } }}>✕</button>
                </div>
              ))}
            </div>
          </section>
          <p class="note">非商业的爱好者复刻，仅供自娱。Talisman 的名称、规则与版图美术版权归 Games Workshop 及其授权方所有。</p>
        </aside>
      </div>
    </div>
  );
}
