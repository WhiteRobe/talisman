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
import { setMusicTrack } from '../audio';
import { openSettings, resetTips } from '../settings/state';
import { HeroBanner, SaveAvatars } from './HomeBanner';
import { Stepper, Toggle } from '../ui/controls';
import { Menu } from '../ui/Menu';
import { Icon } from '../icons';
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

/** 存档卡片上的时间：刚才 / N 分钟前 / N 小时前 / 昨天 / 几月几日 */
function ago(t: number): string {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return '刚才';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  const d = new Date(t);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return '昨天';
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

/** 存档里各座位的显示名：选了角色用角色名，否则用座位名 */
const saveNames = (s: OfflineSave) => s.seats.map((x, i) => (s.summary.chars[i] ? CHARACTER[s.summary.chars[i]!]?.name : null) ?? x.name);

/** 首页右栏最多列几份没打完的存档，其余点“查看全部”展开 */
const SHOW_SAVES = 4;

/** 首页顶部导航：单机（就是首页，滚到新的冒险）、在线对局、图鉴、战绩与成就、规则、设置 */
function HomeNav({ toNew }: { toNew: () => void }) {
  const items: [string, string, string, () => void][] = [
    ['dice', '单机', '自己和 AI 玩，或者几个人轮流用这台设备玩', toNew],
    ['follower', '在线对局', '开个房间，叫朋友各用各的设备玩', () => go('/online')],
    ['spell', '图鉴', '翻看所有的牌和角色', () => go('/cards')],
    ['trophy', '战绩与成就', '打完的局、统计、回放和成就', () => go('/stats')],
    ['book', '规则', '游戏手册：不会玩？从这里看起', () => go('/rules')],
  ];
  return (
    <nav class="home-nav" aria-label="首页导航">
      {items.map(([icon, label, hint, act], i) => (
        <button type="button" class={i === 0 ? 'on' : ''} aria-current={i === 0 ? 'page' : undefined} title={hint} onClick={act}>
          <span aria-hidden="true"><Icon name={icon} /></span>{label}
        </button>
      ))}
      <button type="button" class="hn-set" title="游戏性、动画、特效、画面、声音（含静音）、界面" onClick={() => openSettings()}>
        <span aria-hidden="true" class="hn-gear">⚙</span>设置
      </button>
    </nav>
  );
}

export function Home() {
  setMusicTrack('menu');
  const [n, setN] = useState(4);
  const [humans, setHumans] = useState<boolean[]>([true, false, false, false, false, false]);
  const [names, setNames] = useState<string[]>(['你', '玩家 2', '玩家 3', '玩家 4', '玩家 5', '玩家 6']);
  const [opts, setOpts] = useState<GameOptions>({ ...DEFAULT_OPTIONS });
  const [saves, setSaves] = useState(listSaves());
  const [tutDone] = useState(tutorialDone);
  const [io, setIo] = useState<IoMsg | null>(null);
  const [dragging, setDragging] = useState(false);
  // 没打完的存档多时先列最近几份，其余点“查看全部”再展开
  const [allSaves, setAllSaves] = useState(false);
  const [flash, setFlash] = useState(false);
  // 首页只列没打完的；打完的去战绩里看回放
  const open = saves.filter((s) => !s.summary.over);
  const overN = saves.length - open.length;
  // 最近一局没打完的：横幅的主按钮就是“继续上一局”
  const last = open[0];
  const fileRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLElement>(null);
  const tipsOn = prefs.value.tutorial !== false;
  const doImport = (files: { name: string; text: string }[]) => {
    if (!files.length) return;
    setIo(importTexts(files));
    setSaves(listSaves());
  };
  const exportAll = () => {
    const all = listSaves();
    if (!all.length) return setIo({ ok: false, title: '没有可以导出的存档', lines: [] });
    downloadJson(saveFileName('all'), buildSaveFile(all, 'all'));
    setIo({ ok: true, title: `导出了 ${all.length} 份存档`, lines: ['文件在浏览器的下载目录里。到别的设备上点“⋯ 管理 → 导入存档”，或者把文件拖到首页就行。'] });
  };
  const remove = (s: OfflineSave) => {
    if (!confirm('删除这个存档？删了就找不回来了。')) return;
    deleteSave(s.id);
    setSaves(listSaves());
  };
  // 滚到“新的冒险”，闪一下，焦点放到开始按钮上
  const toNew = () => {
    newRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    newRef.current?.querySelector<HTMLElement>('.start-btn')?.focus({ preventScroll: true });
    setFlash(true);
    setTimeout(() => setFlash(false), 1200);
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
  const setTips = (on: boolean) => {
    // 重新打开引导时，之前看过的提示也重新出现（和设置 → 游戏性里的开关一样）
    if (on) resetTips();
    setPrefs({ tutorial: on });
  };

  return (
    <div class="page home" onDragOver={dragOver} onDragLeave={(e) => { if (!e.relatedTarget) setDragging(false); }} onDrop={drop}>
      {dragging && <div class="drop-mask"><div>松手导入存档<small>单份存档、全部存档、回放文件（.json）都行</small></div></div>}
      <HeroBanner>
        <div class="hero-title">
          <h1>圣符国度</h1>
          <p>Talisman · 修订第四版</p>
          {last ? (
            <button type="button" class="btn primary hero-cta" onClick={() => go(`/offline/${last.id}`)}>
              <b>▶ 继续上一局</b>
              <small>第 {last.summary.round} 轮 · {saveNames(last).join('、')} · {ago(last.updatedAt)}</small>
            </button>
          ) : (
            <button type="button" class="btn primary hero-cta" onClick={toNew}>
              <b>▶ 开始新冒险</b>
              <small>选好人数和扩展就能开打</small>
            </button>
          )}
        </div>
        <HomeNav toNew={toNew} />
      </HeroBanner>

      <div class="home2">
        <section class={`panel newgame${flash ? ' flash' : ''}`} ref={newRef}>
          <div class="ng-head">
            <h2>新的冒险</h2>
            <span class="muted ng-sub">自己和 AI 玩，或者几个人轮流用这台设备玩</span>
            {/* 新手：教学关玩过之后缩成一行小链接，和“对局里显示提示”开关放在一起 */}
            <div class="newbie">
              {tutDone && <button type="button" class="link-btn" title="再走一遍核心玩法：移动、战斗、命运重掷、战利品" onClick={() => go('/tutorial')}>↻ 重玩教学关</button>}
              <span title="对局中按局面弹出提示，也会介绍已开启扩展的新机制。也可以在 ⚙ 设置 → 游戏性 里开关">
                <Toggle on={tipsOn} set={setTips} label="对局里显示提示">对局里显示提示</Toggle>
              </span>
            </div>
          </div>

          {/* 剧本教学关：没玩过时醒目推荐；走完之后缩成上面的“重玩教学关” */}
          {!tutDone && (
            <button type="button" class="tut-entry hot" onClick={() => go('/tutorial')}>
              <b>▶ 教学关（3 章，每章约 5 分钟）</b>
              <small>从移动、战斗学起，到过桥进中域、拿护符，最后登上谕令王冠；可以从任意一章开始</small>
            </button>
          )}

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
            <span class="muted"> · {optionsSummary(opts)}{tipsOn ? '' : ' · 不显示提示'}</span>
          </>} />
        </section>

        <aside class="home-side">
          <section class="panel saves-panel">
            <div class="sp-head">
              <h2>继续冒险</h2>
              {open.length > 0 && <span class="muted">{open.length} 局没打完</span>}
              <Menu label="管理存档" title="导入、导出存档" class="sp-manage" items={[
                { icon: '📥', label: '导入存档…', hint: '选 .json 文件；也可以直接拖到首页', onClick: () => fileRef.current?.click() },
                { icon: '📤', label: '导出全部存档', hint: saves.length ? `共 ${saves.length} 份，含打完的局` : '还没有存档', disabled: !saves.length, onClick: exportAll },
                { icon: '🏆', label: '打完的局', hint: overN ? `${overN} 局，去战绩里看回放` : '去战绩里看回放', onClick: () => go('/stats') },
              ]}>⋯ 管理</Menu>
              <input ref={fileRef} type="file" accept=".json,application/json" multiple hidden onChange={async (e) => {
                const el = e.target as HTMLInputElement;
                const files = [...(el.files ?? [])];
                el.value = '';
                doImport(await readFiles(files));
              }} />
            </div>
            {io && (
              <div class={`io-msg${io.ok ? '' : ' bad'}`} role="status">
                <button type="button" class="io-x" title="关闭这条提示" onClick={() => setIo(null)}>✕ 关闭</button>
                <b>{io.ok ? '✔ ' : '✘ '}{io.title}</b>
                {!!io.lines.length && <ul>{io.lines.map((l) => <li>{l}</li>)}</ul>}
              </div>
            )}
            {!open.length && (
              <div class="sp-empty">
                没有打到一半的存档。<br />开一局吧！也可以把存档文件拖到这里导入。
              </div>
            )}
            <div class="saves3">
              {(allSaves ? open : open.slice(0, SHOW_SAVES)).map((s) => (
                <div class="save3">
                  <button type="button" class="s3-main" title="点击继续" onClick={() => go(`/offline/${s.id}`)}>
                    <SaveAvatars chars={s.summary.chars} names={s.seats.map((x) => x.name)} />
                    <span class="s3-text">
                      <span class="s3-who">{saveNames(s).join('、')}</span>
                      <small>第 {s.summary.round} 轮 · {ago(s.updatedAt)}</small>
                    </span>
                  </button>
                  <Menu label="这份存档的操作" title="继续、导出、删除" class="s3-menu" items={[
                    { icon: '▶', label: '继续', onClick: () => go(`/offline/${s.id}`) },
                    { icon: '📤', label: '导出为文件', hint: '存成 .json，换设备也能接着玩', onClick: () => exportOne(s) },
                    { icon: '🗑', label: '删除存档', danger: true, onClick: () => remove(s) },
                  ]}>⋯</Menu>
                </div>
              ))}
            </div>
            {open.length > SHOW_SAVES && (
              <button type="button" class="link-btn sp-more" onClick={() => setAllSaves(!allSaves)}>{allSaves ? '只看最近几局 ▴' : `查看全部（${open.length}） ▾`}</button>
            )}
            {overN > 0 && <button type="button" class="link-btn sp-more" onClick={() => go('/stats')}>打完的 {overN} 局在“战绩与成就”里 →</button>}
          </section>
        </aside>
      </div>
      <footer class="home-foot">非商业的爱好者复刻，仅供自娱。Talisman 的名称、规则与版图美术版权归 Games Workshop 及其授权方所有。</footer>
    </div>
  );
}
