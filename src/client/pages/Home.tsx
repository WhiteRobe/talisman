import { useRef, useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { DEFAULT_OPTIONS, type GameOptions } from '../../engine/types';
import { SEAT_COLORS } from '../art';
import { deleteSave, getSave, listSaves, newSave, putSave } from '../game/offline';
import { buildSaveFile, describeImport, downloadJson, parseSaveFile, prepareImport, readFiles, saveFileName } from '../game/saveio';
import type { OfflineSave } from '../game/session';
import '../achievements/achievements.css';
import { go, prefs, setPrefs } from '../store';
import { OptionsForm, optionsSummary } from './Options';
import { audioPrefs, setAudioPrefs, setMusicTrack } from '../audio';
import { openSettings, resetTips } from '../settings/state';
import { HeroBanner, SaveAvatars } from './HomeBanner';
import { Chip, Stepper } from '../ui/controls';
import { StartBar } from '../ui/StartBar';
import { tutorialDone } from '../tutorial-script/progress';
import '../tutorial-script/tutorial-script.css';

const AI_NAMES = ['阿尔德', '贝琳', '卡斯帕', '黛芙妮', '埃德蒙', '菲奥娜'];

/** 导入 / 导出的结果提示 */
interface IoMsg { ok: boolean; title: string; lines: string[] }

/** 导入若干个文件，写进本机存档；返回给人看的结果 */
function importTexts(files: { name: string; text: string }[]): IoMsg {
  const lines: string[] = [];
  let n = 0;
  let fails = 0;
  let unfinished = false;
  const taken = new Set(listSaves().map((x) => x.id));
  for (const f of files) {
    const p = parseSaveFile(f.text);
    if (typeof p === 'string') {
      fails++;
      lines.push(`${f.name}：${p}`);
      continue;
    }
    const { items, bad } = prepareImport(p, taken);
    const ok = items.filter((it) => {
      putSave(it.save);
      if (getSave(it.save.id)) return true;
      fails++;
      lines.push(`${f.name}：浏览器存储空间不够，没存进去。删掉几个旧存档再试`);
      return false;
    });
    n += ok.length;
    if (ok.some((it) => !it.save.summary.over)) unfinished = true;
    lines.push(...describeImport(ok, p.engine));
    for (const b of bad) {
      fails++;
      lines.push(`${f.name} 第 ${b.index} 份：${b.why}，跳过了`);
    }
  }
  if (unfinished) lines.push('导入的存档接着玩，不计成就。');
  if (!n) return { ok: false, title: '导入失败', lines };
  return { ok: true, title: `导入了 ${n} 份存档${fails ? `，${fails} 份失败` : ''}`, lines };
}

function exportOne(s: OfflineSave) {
  const kind = s.summary.over ? 'replay' : 'save';
  downloadJson(saveFileName(kind, s), buildSaveFile([s], kind));
}

export function Home() {
  setMusicTrack('menu');
  const snd = audioPrefs.value.music || audioPrefs.value.sfx;
  const [n, setN] = useState(4);
  const [humans, setHumans] = useState<boolean[]>([true, false, false, false, false, false]);
  const [names, setNames] = useState<string[]>(['你', '玩家 2', '玩家 3', '玩家 4', '玩家 5', '玩家 6']);
  const [opts, setOpts] = useState<GameOptions>({ ...DEFAULT_OPTIONS });
  const [saves, setSaves] = useState(listSaves());
  const [tutDone] = useState(tutorialDone);
  const [io, setIo] = useState<IoMsg | null>(null);
  const [dragging, setDragging] = useState(false);
  // 存档多时先列最近的 12 份，其余点“显示全部”再展开
  const [allSaves, setAllSaves] = useState(false);
  // 最近一局没打完的：横幅上放一个“继续上一局”，不用往下翻
  const last = saves.find((s) => !s.summary.over);
  const fileRef = useRef<HTMLInputElement>(null);
  const doImport = (files: { name: string; text: string }[]) => {
    if (!files.length) return;
    setIo(importTexts(files));
    setSaves(listSaves());
  };
  const exportAll = () => {
    const all = listSaves();
    if (!all.length) return setIo({ ok: false, title: '没有可以导出的存档', lines: [] });
    downloadJson(saveFileName('all'), buildSaveFile(all, 'all'));
    setIo({ ok: true, title: `导出了 ${all.length} 份存档`, lines: ['文件在浏览器的下载目录里。到别的设备上点“导入存档”，或者把文件拖到首页就行。'] });
  };
  // 拖放导入：拖进窗口时盖一层提示
  const dragOver = (e: DragEvent) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragging(true);
  };
  const drop = async (e: DragEvent) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    setDragging(false);
    const files = [...(e.dataTransfer?.files ?? [])];
    const json = files.filter((f) => /\.json$/i.test(f.name) || f.type === 'application/json');
    if (!json.length) return setIo({ ok: false, title: '导入失败', lines: ['只能导入 .json 存档文件'] });
    doImport(await readFiles(json));
  };

  const start = () => {
    const seats = Array.from({ length: n }, (_, i) => (humans[i] ? { name: names[i] || `玩家 ${i + 1}`, ai: false } : { name: `AI·${AI_NAMES[i]}`, ai: true }));
    if (!seats.some((s) => !s.ai)) seats[0] = { name: names[0] || '你', ai: false };
    const save = newSave(seats, opts);
    go(`/offline/${save.id}`);
  };

  return (
    <div class="page home" onDragOver={dragOver} onDragLeave={(e) => { if (!e.relatedTarget) setDragging(false); }} onDrop={drop}>
      {dragging && <div class="drop-mask"><div>松手导入存档<small>单份存档、全部存档、回放文件（.json）都行</small></div></div>}
      <HeroBanner>
        <div class="hero-title">
          <h1>圣符国度</h1>
          <p>Talisman · 修订第四版</p>
          {last && (
            <button type="button" class="btn primary hero-continue" onClick={() => go(`/offline/${last.id}`)}>
              ▶ 继续上一局
              <small>第 {last.summary.round} 轮 · {last.summary.chars.map((c, i) => (c ? CHARACTER[c]?.name : null) ?? last.seats[i]?.name).join('、')}</small>
            </button>
          )}
        </div>
        <div class="hero-audio">
          <button type="button" class="btn ghost" title={snd ? '静音（音量在“设置 → 声音”里调）' : '打开声音'} aria-label={snd ? '静音' : '打开声音'} aria-pressed={!snd} onClick={() => setAudioPrefs({ music: !snd, sfx: !snd, ambient: !snd })}>{snd ? '🔊' : '🔇'}</button>
          <button type="button" class="btn ghost home-gear" title="设置：游戏性、动画、特效、画面、声音、界面" onClick={() => openSettings()}>⚙ 设置</button>
        </div>
      </HeroBanner>

      <div class="home2">
        <section class="panel newgame">
          <div class="ng-head">
            <h2>新的冒险</h2>
            <span class="muted">自己和 AI 玩，或者几个人轮流用这台设备玩</span>
          </div>

          {/* 剧本教学关：第一次来、还没有任何存档时高亮推荐；走完之后改成“重玩” */}
          <button type="button" class={`tut-entry ${!tutDone && !saves.length ? 'hot' : ''}`} onClick={() => go('/tutorial')}>
            <b>{tutDone ? '↻ 重玩教学关' : '▶ 教学关（5 分钟上手）'}</b>
            <small>{tutDone ? '再走一遍核心玩法：移动、战斗、命运重掷、战利品' : '跟着引导打一小局，学会移动、战斗和命运重掷'}</small>
          </button>

          <div class="opt-sec">
            <div class="opt-head">
              <h3>玩家 <span class="muted">{n} 人</span></h3>
              <Stepper label="玩家人数" value={n} min={2} max={6} set={setN} />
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

          <StartBar label="开始冒险" onStart={start} summary={<>
            <b>{n} 人</b>（{humans.slice(0, n).filter(Boolean).length || 1} 名真人）
            <span class="muted"> · {optionsSummary(opts)}</span>
          </>}>
            <Chip class="tut-chip" on={prefs.value.tutorial !== false} title="对局中按局面弹出提示，也会介绍已开启扩展的新机制。也可以在 ⚙ 设置 → 游戏性 里开关" onClick={() => {
              const on = prefs.value.tutorial === false;
              // 重新打开引导时，之前看过的提示也重新出现（和设置 → 游戏性里的开关一样）
              if (on) resetTips();
              setPrefs({ tutorial: on });
            }}>💡 新手引导{prefs.value.tutorial !== false ? '：开' : '：关'}</Chip>
          </StartBar>
        </section>

        <aside class="home-side">
          <section class="panel">
            <div class="nav-tiles">
              <button type="button" class="nav-tile primary" onClick={() => go('/online')}><b>在线对局</b><small>开个房间，叫朋友各用各的设备玩</small></button>
              <button type="button" class="nav-tile" onClick={() => go('/cards')}><b>卡牌图鉴</b><small>翻看所有的牌和角色</small></button>
              <button type="button" class="nav-tile" onClick={() => go('/stats')}><b>战绩与复盘</b><small>看打完的局，一步步回放</small></button>
              <button type="button" class="nav-tile" onClick={() => go('/rules')}><b>规则说明</b><small>不会玩？从这里看起</small></button>
              <button type="button" class="nav-tile" style={{ gridColumn: '1 / -1' }} onClick={() => go('/achievements')}><b>🏆 成就</b><small>看看解锁了哪些，还差多少</small></button>
            </div>
          </section>
          <section class="panel">
            <h2>继续冒险</h2>
            <div class="save-tools">
              <button type="button" class="btn small" title="选一个或几个 .json 文件；也可以直接拖到首页" onClick={() => fileRef.current?.click()}>导入存档</button>
              <input ref={fileRef} type="file" accept=".json,application/json" multiple hidden onChange={async (e) => {
                const el = e.target as HTMLInputElement;
                const files = [...(el.files ?? [])];
                el.value = '';
                doImport(await readFiles(files));
              }} />
              <button type="button" class="btn small" disabled={!saves.length} onClick={exportAll}>导出全部存档</button>
            </div>
            {io && (
              <div class={`io-msg${io.ok ? '' : ' bad'}`} role="status">
                <button type="button" class="io-x" title="关闭" onClick={() => setIo(null)}>✕</button>
                <b>{io.ok ? '✔ ' : '✘ '}{io.title}</b>
                {!!io.lines.length && <ul>{io.lines.map((l) => <li>{l}</li>)}</ul>}
              </div>
            )}
            {!saves.length && <div class="empty-hint">还没有存档。开一局吧！</div>}
            <div class="saves">
              {(allSaves ? saves : saves.slice(0, 12)).map((s) => (
                <div class="save2">
                  <button type="button" class="save-main" onClick={() => go(s.summary.over ? `/replay/local:${s.id}` : `/offline/${s.id}`)}>
                    <span class="sv-top">
                      <SaveAvatars chars={s.summary.chars} names={s.seats.map((x) => x.name)} winner={s.summary.over ? s.summary.winner : null} />
                      {s.summary.over
                        ? <span class="sv-badge over">{s.summary.winner ? `♛ ${s.summary.winner} 获胜` : '已结束'}</span>
                        : <span class="sv-badge">第 {s.summary.round} 轮</span>}
                    </span>
                    <span class="save-who">
                      {s.seats.map((x, i) => (
                        <span class="save-p" style={{ color: SEAT_COLORS[i] }}>{s.summary.chars[i] ? CHARACTER[s.summary.chars[i]!]?.name : x.name}</span>
                      ))}
                    </span>
                    <small>{s.summary.over ? '点开看回放' : '点击继续'} · {new Date(s.updatedAt).toLocaleString()}</small>
                  </button>
                  <button type="button" class="save-exp" title={s.summary.over ? '导出回放文件' : '导出存档文件'} onClick={() => exportOne(s)}>⤓</button>
                  <button type="button" class="save-del" title="删除存档" onClick={() => { if (confirm('删除这个存档？删了就找不回来了。')) { deleteSave(s.id); setSaves(listSaves()); } }}>✕</button>
                </div>
              ))}
            </div>
            {saves.length > 12 && (
              <button type="button" class="btn small ghost saves-more" onClick={() => setAllSaves(!allSaves)}>{allSaves ? '只看最近 12 份' : `显示全部 ${saves.length} 份存档`}</button>
            )}
          </section>
          <p class="note">非商业的爱好者复刻，仅供自娱。Talisman 的名称、规则与版图美术版权归 Games Workshop 及其授权方所有。</p>
        </aside>
      </div>
    </div>
  );
}
