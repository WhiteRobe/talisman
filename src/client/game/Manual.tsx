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

/** 对局中随时可查的手册：左边目录（本局启用的扩展排在前面），右边正文 */
export function ManualModal({ packs, start, onClose }: { packs: string[]; start?: string; onClose: () => void }) {
  const [cur, setCur] = useState(start ?? 'goal');
  const [all, setAll] = useState(false);
  const base = MANUAL.filter((m) => m.pack === 'base');
  const on = MANUAL.filter((m) => m.pack !== 'base' && packs.includes(m.pack));
  const off = MANUAL.filter((m) => m.pack !== 'base' && !packs.includes(m.pack));
  const sec = MANUAL.find((m) => m.id === cur) ?? base[0];
  const item = (m: ManualSection) => <button class={`man-item ${m.id === cur ? 'on' : ''}`} onClick={() => setCur(m.id)}>{m.title}</button>;
  return (
    <div class="modal" onClick={onClose}>
      <div class="manual" onClick={(e) => e.stopPropagation()}>
        <nav class="man-nav">
          <div class="man-h">📖 游戏手册</div>
          <div class="man-g">基础规则</div>
          {base.map(item)}
          {on.length > 0 && <div class="man-g">本局的扩展</div>}
          {on.map(item)}
          {off.length > 0 && <button class="man-more" onClick={() => setAll(!all)}>{all ? '▾' : '▸'} 其他扩展（{off.length}）</button>}
          {all && off.map(item)}
        </nav>
        <article class="man-body">
          <div class="man-title">
            <h2>{sec.title}</h2>
            {sec.pack !== 'base' && <span class="flag">{PACKS.find((p) => p.id === sec.pack)?.name}</span>}
            <button class="btn ghost man-x" onClick={onClose}>✕</button>
          </div>
          <p class="man-brief">{sec.brief}</p>
          <ManualBody s={sec} />
        </article>
      </div>
    </div>
  );
}
