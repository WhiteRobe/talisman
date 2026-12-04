// 首页“继续冒险”展开的存档侧栏：列出没打完的存档（继续 / 导出为文件 / 删除），顶部导入存档、导出全部。
// 打完的局不在这里，去“我的 → 战绩”看回放。拖放导入由首页整页接住，结果也显示在这里
import { useEffect, useRef, useState } from 'preact/hooks';
import { CHARACTER } from '../../data/chars';
import { deleteSave, getSave, listSaves, putSave } from '../game/saves';

/** 存档文件的读写要用引擎（校验 / 回放），按需加载，首页不带 */
export const loadSaveIo = () => import('../game/saveio');
import type { OfflineSave } from '../game/session';
import { go } from '../store';
import { fxLevel } from '../fxlevel';
import { SaveAvatars } from './HomeBanner';
import '../achievements/achievements.css';

/** 导入 / 导出的结果提示 */
export interface IoMsg { ok: boolean; title: string; lines: string[] }

/** 导入若干个文件，写进本机存档；返回给人看的结果 */
export async function importTexts(files: { name: string; text: string }[]): Promise<IoMsg> {
  const { parseSaveFile, prepareImport, describeImport } = await loadSaveIo();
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

async function exportOne(s: OfflineSave) {
  const { downloadJson, saveFileName, buildSaveFile } = await loadSaveIo();
  const kind = s.summary.over ? 'replay' : 'save';
  downloadJson(saveFileName(kind, s), buildSaveFile([s], kind));
}

/** 存档上的时间：刚才 / N 分钟前 / N 小时前 / 昨天 / 几月几日 */
export function ago(t: number): string {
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
export const saveNames = (s: OfflineSave) => s.seats.map((x, i) => (s.summary.chars[i] ? CHARACTER[s.summary.chars[i]!]?.name : null) ?? x.name);

/** 导入文件：首页的拖放和侧栏的“导入存档”按钮共用 */
export async function importFiles(files: File[]): Promise<IoMsg | null> {
  if (!files.length) return null;
  const json = files.filter((f) => /\.json$/i.test(f.name) || f.type === 'application/json');
  if (!json.length) return { ok: false, title: '导入失败', lines: ['只能导入 .json 存档文件'] };
  return importTexts(await Promise.all(json.map(async (f) => ({ name: f.name, text: await f.text() }))));
}

export function SavesDrawer({ saves, refresh, io, setIo, onClose }: {
  saves: OfflineSave[];
  /** 存档有增删后重新读一遍 */
  refresh: () => void;
  io: IoMsg | null;
  setIo: (m: IoMsg | null) => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // 正在确认删除哪一份：删除按钮点一下变成“确定删除 / 取消”
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const open = saves.filter((s) => !s.summary.over);
  const overN = saves.length - open.length;
  const anim = fxLevel('paper');

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (confirmId) setConfirmId(null);
      else onClose();
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [confirmId, onClose]);
  // 打开时焦点放到第一份存档的“继续”上（没有就放到关闭按钮）
  useEffect(() => {
    boxRef.current?.querySelector<HTMLElement>('.sd-go, .sd-x')?.focus();
  }, []);

  // 侧栏一打开就预取存档文件模块，点导出 / 导入时不用等
  useEffect(() => { void loadSaveIo(); }, []);
  const exportAll = async () => {
    const all = listSaves();
    if (!all.length) return setIo({ ok: false, title: '没有可以导出的存档', lines: [] });
    const { downloadJson, saveFileName, buildSaveFile } = await loadSaveIo();
    downloadJson(saveFileName('all'), buildSaveFile(all, 'all'));
    setIo({ ok: true, title: `导出了 ${all.length} 份存档`, lines: ['文件在浏览器的下载目录里。到别的设备上点“继续冒险 → 导入存档”，或者把文件拖到首页就行。'] });
  };
  const remove = (s: OfflineSave) => {
    deleteSave(s.id);
    setConfirmId(null);
    refresh();
  };

  return (
    <div class={`sd-mask${anim ? ' anim' : ''}`} style={{ '--intro': String(anim) } as Record<string, string>} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sd-box" ref={boxRef} role="dialog" aria-modal="true" aria-label="继续冒险：存档">
        <header class="sd-head">
          <h2>继续冒险</h2>
          <span class="muted">{open.length ? `${open.length} 局没打完` : '暂时没有打到一半的局'}</span>
          <button type="button" class="btn ghost sd-x" title="关闭（Esc）" onClick={onClose}>✕ 关闭</button>
        </header>
        <div class="sd-tools">
          <button type="button" class="btn small" title="选 .json 文件；也可以直接把文件拖到首页" onClick={() => fileRef.current?.click()}>📥 导入存档…</button>
          <button type="button" class="btn small" disabled={!saves.length} title={saves.length ? `共 ${saves.length} 份，含打完的局` : '还没有存档'} onClick={exportAll}>📤 导出全部存档</button>
          <input ref={fileRef} type="file" accept=".json,application/json" multiple hidden onChange={async (e) => {
            const el = e.target as HTMLInputElement;
            const files = [...(el.files ?? [])];
            el.value = '';
            const m = await importFiles(files);
            if (m) { setIo(m); refresh(); }
          }} />
        </div>
        {io && (
          <div class={`io-msg${io.ok ? '' : ' bad'}`} role="status">
            <button type="button" class="io-x" title="关闭这条提示" onClick={() => setIo(null)}>✕ 关闭</button>
            <b>{io.ok ? '✔ ' : '✘ '}{io.title}</b>
            {!!io.lines.length && <ul>{io.lines.map((l) => <li>{l}</li>)}</ul>}
          </div>
        )}
        <div class="sd-list">
          {!open.length && (
            <div class="sp-empty">
              没有打到一半的存档。<br />开一局单机冒险吧！也可以把存档文件拖到首页导入。
            </div>
          )}
          {open.map((s) => (
            <div class={`sd-item${confirmId === s.id ? ' confirming' : ''}`} key={s.id}>
              <div class="sd-info">
                <SaveAvatars chars={s.summary.chars} names={s.seats.map((x) => x.name)} />
                <span class="s3-text">
                  <span class="s3-who">{saveNames(s).join('、')}</span>
                  <small>第 {s.summary.round} 轮 · {ago(s.updatedAt)}</small>
                </span>
              </div>
              {confirmId === s.id ? (
                <div class="sd-acts sd-confirm" role="alert">
                  <span>删除这个存档？删了就找不回来了。</span>
                  <button type="button" class="btn small sd-del" onClick={() => remove(s)}>确定删除</button>
                  <button type="button" class="btn small" onClick={() => setConfirmId(null)}>取消</button>
                </div>
              ) : (
                <div class="sd-acts">
                  <button type="button" class="btn small primary sd-go" onClick={() => go(`/offline/${s.id}`)}>▶ 继续</button>
                  <button type="button" class="btn small" title="存成 .json，换设备也能接着玩" onClick={() => exportOne(s)}>导出为文件</button>
                  <button type="button" class="btn small ghost sd-rm" onClick={() => setConfirmId(s.id)}>删除</button>
                </div>
              )}
            </div>
          ))}
        </div>
        <footer class="sd-foot">
          <button type="button" class="link-btn" onClick={() => go('/stats')}>{overN ? `打完的 ${overN} 局` : '打完的局'}在“我的 → 战绩”里看回放 →</button>
        </footer>
      </div>
    </div>
  );
}
