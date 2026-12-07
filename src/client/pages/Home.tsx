// 首页 = 标题画面：全屏角色立绘做底，左上 Logo，左侧一列主菜单（玩法入口），右下“资料”（图鉴、规则手册），右上账号（点开进“我的”）和设置。
// 不放表单：单机开局在 #/play，在线在 #/online；存档在“继续冒险”展开的侧栏里管理
import { useEffect, useRef, useState } from 'preact/hooks';
import { listSaves } from '../game/saves';
import { go, route } from '../store';
import { setMusicTrack } from '../audio';
import { openSettings, settingsTab } from '../settings/state';
import { fxLevel } from '../fxlevel';
import { SaveAvatars, TitleBackdrop } from './HomeBanner';
import { SavesDrawer, ago, importFiles, saveNames, type IoMsg } from './Saves';
import { Icon } from '../icons';
import { Account } from '../ui/Account';
import { CHAPTER_IDS, doneChapters } from '../tutorial-script/progress';

/** 主菜单的一项 */
interface MainItem {
  id: string;
  label: string;
  /** 下面一行小字 */
  sub: preact.ComponentChildren;
  act: () => void;
  /** 标题旁的小标签（如“新手推荐”） */
  tag?: string;
  /** 这一行右边的附加入口（继续冒险的“全部存档”） */
  side?: preact.ComponentChildren;
}


declare const __APP_VERSION__: { n: string; hash: string; built: string } | undefined;
const APP_VER = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : { n: 'dev', hash: '', built: '' };
export function Home() {
  setMusicTrack('menu');
  const [saves, setSaves] = useState(listSaves());
  const [drawer, setDrawer] = useState(false);
  const [io, setIo] = useState<IoMsg | null>(null);
  const [dragging, setDragging] = useState(false);
  const [tut] = useState(() => doneChapters().length);
  const menuRef = useRef<HTMLElement>(null);
  // 首页只列没打完的；打完的去战绩里看回放
  const open = saves.filter((s) => !s.summary.over);
  const last = open[0];
  const refresh = () => setSaves(listSaves());
  // 入场动画：菜单项依次淡入，强度跟“面板与弹窗的纸张展开”走；关掉就直接出现
  const [intro] = useState(() => fxLevel('paper'));

  const items: MainItem[] = [];
  if (last) {
    items.push({
      id: 'continue',
      label: '继续冒险',
      sub: <><SaveAvatars chars={last.summary.chars} names={last.seats.map((x) => x.name)} /><span class="mm-sub-text">第 {last.summary.round} 轮 · {ago(last.updatedAt)} · {saveNames(last).join('、')}</span></>,
      act: () => go(`/offline/${last.id}`),
      side: (
        <button type="button" class="mm-side" title="继续、导出、删除存档，导入存档" onClick={() => setDrawer(true)}>
          {open.length > 1 ? <>全部存档<b>{open.length}</b></> : '管理存档'}
        </button>
      ),
    });
  }
  items.push(
    { id: 'play', label: '单机冒险', sub: '自己和 AI 玩，或者几个人轮流用这台设备玩', act: () => go('/play') },
    { id: 'online', label: '在线对局', sub: '开个房间，叫朋友各用各的设备玩', act: () => go('/online') },
    {
      id: 'tutorial',
      label: '教学关',
      sub: tut >= CHAPTER_IDS.length ? `${CHAPTER_IDS.length} 章全部完成 · 重玩` : tut ? `已完成 ${tut} / ${CHAPTER_IDS.length} 章` : `${CHAPTER_IDS.length} 章，每章约 5 分钟：移动、战斗，一路走到谕令王冠`,
      tag: tut ? undefined : '新手推荐',
      act: () => go('/tutorial'),
    },
  );

  // 键盘：↑ ↓ 在主菜单里选，回车确认（按钮本身就能回车）。弹窗、侧栏、规则手册开着时不抢按键
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (drawer || settingsTab.value || route.value.name !== 'home' || document.querySelector('.modal, .menu.open')) return;
      const a = document.activeElement as HTMLElement | null;
      const list = [...(menuRef.current?.querySelectorAll<HTMLElement>('.mm-item') ?? [])];
      if (!list.length) return;
      const i = a ? list.indexOf(a) : -1;
      if (i < 0 && a && a !== document.body && !a.closest('.title')) return;
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length].focus();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [drawer]);

  // 拖放导入：拖进窗口时盖一层提示，松手后打开存档侧栏显示结果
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
    const m = await importFiles([...(e.dataTransfer?.files ?? [])]);
    if (!m) return;
    setIo(m);
    refresh();
    setDrawer(true);
  };

  return (
    <div class={`title${intro ? ' intro' : ''}`} style={{ '--intro': String(intro) } as Record<string, string>}
      onDragOver={dragOver} onDragLeave={(e) => { if (!e.relatedTarget) setDragging(false); }} onDrop={drop}>
      <TitleBackdrop />
      {dragging && <div class="drop-mask"><div>松手导入存档<small>单份存档、全部存档、回放文件（.json）都行</small></div></div>}

      <div class="title-in">
        <div class="t-logo">
          <h1>圣符国度</h1>
          <p>Talisman · 修订第四版</p>
        </div>

        {/* 右上工具区：账号、装扮、设置（静音在设置 → 声音里） */}
        <div class="t-tools">
          <Account />
          <button type="button" class="menu-btn t-set t-look" title="从拥有的外观里挑着换上" onClick={() => go('/look')}>
            <span aria-hidden="true" class="t-gear">♛</span>装扮
          </button>
          <button type="button" class="menu-btn t-set" title="游戏性、动画、特效、画面、声音（含静音）、界面" onClick={() => openSettings()}>
            <span aria-hidden="true" class="t-gear">⚙</span>设置
          </button>
        </div>

        {/* 主菜单：玩法入口 */}
        <nav class="t-menu" ref={menuRef} aria-label="主菜单">
          {items.map((it, i) => (
            <div class={`mm-row mm-${it.id}`} style={{ '--i': String(i) } as Record<string, string>}>
              <button type="button" class="mm-item" onClick={it.act}>
                <span class="mm-label">{it.label}{it.tag && <em class="mm-tag">{it.tag}</em>}</span>
                <span class="mm-sub">{it.sub}</span>
              </button>
              {it.side}
            </div>
          ))}
          {!last && (
            <div class="mm-row mm-plain" style={{ '--i': String(items.length) } as Record<string, string>}>
              <button type="button" class="link-btn mm-saves" title="导入存档文件、导出全部存档" onClick={() => setDrawer(true)}>存档管理 · 导入存档</button>
            </div>
          )}
        </nav>

        {/* 资料：在线离线都能看的图鉴和规则手册（战绩、成就、宝库、商店都在右上角的账号里） */}
        <nav class="t-res" aria-label="资料">
          {([
            ['spell', '图鉴', '所有的牌和角色', '/cards'],
            ['book', '规则手册', '不会玩？从这里看起', '/rules'],
          ] as const).map(([icon, label, hint, path], i) => (
            <button type="button" class="res-card" style={{ '--i': String(items.length + 1 + i) } as Record<string, string>} onClick={() => go(path)}>
              <span class="res-ic" aria-hidden="true"><Icon name={icon} /></span>
              <span class="res-text"><b>{label}</b><small>{hint}</small></span>
            </button>
          ))}
        </nav>

        <footer class="t-foot">非商业爱好者复刻 · Talisman © Games Workshop<span class="t-ver" title={`${APP_VER.hash} · ${APP_VER.built} 构建`}>v{APP_VER.n}</span></footer>
      </div>

      {drawer && <SavesDrawer saves={saves} refresh={refresh} io={io} setIo={setIo} onClose={() => setDrawer(false)} />}
    </div>
  );
}
