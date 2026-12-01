import { useState } from 'preact/hooks';
import { PACKS } from '../../data';
import { MANUAL, type ManualSection } from '../manual';

/** 手册正文：每行一段，“- ”开头是列表项，**粗体** */
export function ManualBody({ s }: { s: ManualSection }) {
  const out: preact.JSX.Element[] = [];
  let list: string[] = [];
  const rich = (t: string) => t.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b>{x}</b> : x));
  const flush = () => {
    if (list.length) out.push(<ul>{list.map((x) => <li>{rich(x)}</li>)}</ul>);
    list = [];
  };
  for (const line of s.body) {
    if (line.startsWith('- ')) list.push(line.slice(2));
    else {
      flush();
      out.push(<p>{rich(line)}</p>);
    }
  }
  flush();
  return <>{out}</>;
}

/** 对局中随时可查的手册：摊开的一本书，左页目录（本局启用的扩展排在前面），右页正文，翻页有动画 */
export function ManualModal({ packs, start, onClose }: { packs: string[]; start?: string; onClose: () => void }) {
  const [cur, setCur] = useState(start ?? 'goal');
  const [dir, setDir] = useState<1 | -1>(1);
  const [all, setAll] = useState(false);
  const base = MANUAL.filter((m) => m.pack === 'base');
  const on = MANUAL.filter((m) => m.pack !== 'base' && packs.includes(m.pack));
  const off = MANUAL.filter((m) => m.pack !== 'base' && !packs.includes(m.pack));
  const order = [...base, ...on, ...(all ? off : [])];
  const sec = MANUAL.find((m) => m.id === cur) ?? base[0];
  const idx = order.findIndex((m) => m.id === sec.id);
  const go = (id: string) => {
    const j = order.findIndex((m) => m.id === id);
    setDir(j >= idx ? 1 : -1);
    setCur(id);
  };
  const no = (m: ManualSection) => order.findIndex((x) => x.id === m.id) + 1;
  const item = (m: ManualSection) => (
    <button class={`toc-item ${m.id === cur ? 'on' : ''}`} onClick={() => go(m.id)}>
      <span class="toc-no">{no(m) || '·'}</span><span class="toc-title">{m.title}</span><span class="toc-dots" />
    </button>
  );
  return (
    <div class="modal book-modal" onClick={onClose}>
      <div class="book" onClick={(e) => e.stopPropagation()}>
        <button class="book-ribbon" title="合上手册（Esc）" onClick={onClose}>✕</button>
        <div class="bpage page-l">
          <div class="book-h">游戏手册</div>
          <div class="book-sub">❦ 目录 ❦</div>
          <div class="toc">
            <div class="toc-g">基础规则</div>
            {base.map(item)}
            {on.length > 0 && <div class="toc-g">本局的扩展</div>}
            {on.map(item)}
            {off.length > 0 && <button class="toc-more" onClick={() => setAll(!all)}>{all ? '▾ 收起其他扩展' : `▸ 其他扩展（${off.length}）`}</button>}
            {all && off.map(item)}
          </div>
        </div>
        <div class="spine" />
        <article class={`bpage page-r flip-${dir}`} key={sec.id}>
          <div class="chap-no">第 {idx + 1 || '—'} 章{sec.pack !== 'base' && <span> · 扩展：{PACKS.find((p) => p.id === sec.pack)?.name}</span>}</div>
          <h2 class="chap-title">{sec.title}</h2>
          <div class="chap-orn">❧ ✦ ☙</div>
          <p class="chap-brief">{sec.brief}</p>
          <div class="chap-body"><ManualBody s={sec} /></div>
          <div class="page-foot">
            <button disabled={idx <= 0} onClick={() => idx > 0 && go(order[idx - 1].id)}>‹ 上一章</button>
            <span>— {idx + 1} —</span>
            <button disabled={idx < 0 || idx >= order.length - 1} onClick={() => idx < order.length - 1 && go(order[idx + 1].id)}>下一章 ›</button>
          </div>
        </article>
      </div>
    </div>
  );
}
