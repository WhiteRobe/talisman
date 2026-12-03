import { useEffect, useMemo, useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { SEAT_COLORS, charArt, hasCharArt, hideOnError } from '../art';

const FEATURED = ['wizard', 'warrior', 'elf', 'troll', 'prophetess'];

/** 首页横幅：一长条角色立绘缓慢平移，中间一张大立绘交叉淡入轮换 */
export function HeroBanner({ children }: { children?: preact.ComponentChildren }) {
  const all = useMemo(() => {
    const ids = Object.keys(CHARACTER).filter(hasCharArt);
    // 固定的几位放前面，其余打乱
    const rest = ids.filter((x) => !FEATURED.includes(x)).sort(() => Math.random() - 0.5);
    return [...FEATURED.filter((x) => ids.includes(x)), ...rest].slice(0, 18);
  }, []);
  const [k, setK] = useState(0);
  useEffect(() => {
    if (all.length < 2) return;
    const t = setInterval(() => setK((x) => (x + 1) % all.length), 6000);
    return () => clearInterval(t);
  }, [all.length]);
  const strip = all.length ? [...all, ...all] : FEATURED;
  const hero = all[k];
  const prev = all[(k + all.length - 1) % Math.max(1, all.length)];
  return (
    <section class="hero-banner hb2">
      <div class="hb-strip" style={{ animationDuration: `${Math.max(60, all.length * 9)}s` }}>
        {strip.map((id) => <img src={charArt(id, true)} alt="" loading="lazy" onError={hideOnError} />)}
      </div>
      <div class="hb-shade" />
      {hero && (
        <div class="hb-feature">
          {prev && prev !== hero && <img key={'p' + prev} class="hb-out" src={charArt(prev)} alt="" onError={hideOnError} />}
          <img key={hero} class="hb-in" src={charArt(hero)} alt="" onError={hideOnError} />
          <span key={'n' + hero} class="hb-name">{CHARACTER[hero]?.name}</span>
        </div>
      )}
      {children}
    </section>
  );
}

/** 存档里参与角色的小头像；胜者戴王冠。还没选角色的座位显示座位颜色的“？”（和对局左栏一样） */
export function SaveAvatars({ chars, names, winner }: { chars: (string | null)[]; names: string[]; winner?: string | null }) {
  return (
    <span class="sv-avas">
      {names.map((n, i) => {
        const c = chars[i] ? CHARACTER[chars[i]!] : null;
        const win = !!winner && winner === n;
        return (
          <span class={`sv-ava ${win ? 'win' : ''}${c ? '' : ' none'}`} style={{ '--seat': SEAT_COLORS[i] } as Record<string, string>} title={`${n}${c ? '：' + c.name : '：还没选角色'}${win ? '（胜者）' : ''}`}>
            {c && hasCharArt(c.id) ? <img src={charArt(c.id, true)} alt="" onError={hideOnError} /> : <i>{c ? c.name.slice(0, 1) : '？'}</i>}
            {win && <b class="sv-crown">♛</b>}
          </span>
        );
      })}
    </span>
  );
}
