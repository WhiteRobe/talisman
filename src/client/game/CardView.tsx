import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CARD, CHARACTER } from '../../data';
import { TYPE_ICON, cardArt, charArt, hasCardArt, hasCharArt, hideOnError } from '../art';
import { myCharArt } from '../cosmetics/store';
import { AlignBadge, EffectLine } from './Glyphs';
import { Icon, TYPE_ICON_NAME } from '../icons';
import { isRare } from './lux/rare';
import { TermTip, termify } from '../ui/Terms';

export const TYPE_ZH: Record<string, string> = {
  event: '事件', enemy: '敌人', stranger: '怪客', object: '物品', magic: '魔法物品', follower: '随从', place: '地点', spell: '法术',
};
export const SUB_ZH: Record<string, string> = { animal: '动物', dragon: '龙', monster: '怪物', spirit: '灵体', cultist: '邪教徒', construct: '构装体', elemental: '元素', law: '执法者', fae: '妖精', norn: '诺伦', demon: '恶魔', undead: '亡灵', outlaw: '亡命徒', weapon: '武器', armour: '护甲' };

export function typeLine(id: string) {
  const d = CARD[id];
  if (!d) return '';
  return TYPE_ZH[d.type] + (d.sub ? ' · ' + SUB_ZH[d.sub] : '');
}

/** 卡面：插画 + 名称 + 类型 + 数值 + 文字 */
/** fixed：图鉴里的等宽等高卡面，文字放不下时淡出并提示点开看全文 */
export function CardView({ id, size = 'md', extra, fixed }: { id: string; size?: 'sm' | 'md' | 'lg'; extra?: string; fixed?: boolean }) {
  const d = CARD[id];
  if (!d) return null;
  const stat = d.str !== undefined ? { k: '力量', v: d.str } : d.craft !== undefined ? { k: '智力', v: d.craft } : null;
  // 卡牌文字里的术语：整张牌只标第一次
  const seen = new Set<string>();
  return (
    <div class={`card card-${size} type-${d.type}${fixed ? ' card-fixed' : ''}${isRare(id) ? ' lux-rare' : ''}`} data-wm={TYPE_ICON[d.type] ?? '✦'}>
      <div class="card-head">
        <span class="card-name">{d.name}</span>
        {stat && (
          <TermTip cls={`card-stat ${d.str !== undefined ? 'st-str' : 'st-craft'}`} term={{ term: `${stat.k} ${stat.v}`, manual: 'stats',
            tip: d.str !== undefined ? '和它战斗时，它掷 1 颗骰子加上这个数，你掷 1 颗加上你的力量，大的赢。' : '它要用灵能战斗来打：它掷 1 颗骰子加上这个数，你掷 1 颗加上你的智力，大的赢。' }}>
            <Icon name={d.str !== undefined ? 'str' : 'craft'} /><b>{stat.v}</b>{size !== 'sm' && <small>{stat.k}</small>}
          </TermTip>
        )}
      </div>
      <div class="card-art">
        {/* 占位：加载中或还没画插画时显示类型图标；插画加载完会盖在上面 */}
        <span class={`art-ph ${hasCardArt(id) ? 'loading' : 'missing'}`} data-ic={TYPE_ICON[d.type] ?? '✦'} />
        {/* 小卡只用缩略图；中卡（图鉴、手册）给缩略 / 原图两档，按屏幕像素密度挑（普通屏用 200px 宽的缩略图就够） */}
        {hasCardArt(id) && <img src={cardArt(id, size === 'sm')} {...(size === 'md' ? { srcset: `${cardArt(id, true)} 200w, ${cardArt(id)} 480w`, sizes: '200px' } : {})} alt="" loading="lazy" decoding="async" onError={hideOnError} />}
      </div>
      <div class="card-type">
        <span class="card-type-ic"><Icon name={TYPE_ICON_NAME[d.type] ?? 'misc'} /></span>
        <span>{typeLine(id)}</span>
        {d.enc !== undefined && (
          <TermTip cls="card-enc" term={{ term: `优先级 ${d.enc}`, manual: 'cards', tip: '同一格有几张牌时，优先级数字小的先处理：1 事件，2–3 敌人，4 怪客，5 物品和随从，6 地点。' }}>
            {size !== 'sm' && <small>优先级</small>}<b>{d.enc}</b>
          </TermTip>
        )}
      </div>
      {size !== 'sm' && (
        <ClampText fixed={fixed}>
          {d.when && <p class="card-when">{termify(d.when, seen)}</p>}
          {d.text.split('\n').map((t, _i, all) => (all.length > 1 ? <EffectLine t={t} seen={seen} /> : <p>{termify(t, seen)}</p>))}
          {extra && <p class="card-extra">{extra}</p>}
        </ClampText>
      )}
      <i class="lux-sheen" aria-hidden="true" />
    </div>
  );
}

/** 卡面文字：固定尺寸时超出部分淡出，并显示“点开看全文” */
function ClampText({ fixed, children }: { fixed?: boolean; children: preact.ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (fixed && el) setOver(el.scrollHeight > el.clientHeight + 2);
  });
  return (
    <div class={`card-text${fixed ? ' clamp' : ''}${over ? ' over' : ''}`} ref={ref}>
      {children}
      {over && <span class="more-hint">点开看全文</span>}
    </div>
  );
}

/** art：指定立绘网址（图鉴里预览替换立绘），缺省用自己选的那套 */
export function CharacterCard({ id, fixed, art }: { id: string; fixed?: boolean; art?: string }) {
  const c = CHARACTER[id];
  return (
    <div class={`card ${fixed ? 'card-md card-fixed' : 'card-lg'} type-character`} data-wm="♛">
      <div class="card-head"><span class="card-name">{c.name}</span></div>
      <div class="card-art tall">
        <span class={`art-ph ${hasCharArt(id) ? 'loading' : 'missing'}`} data-ic={c.name.slice(0, 1)} />
        {/* 本人看到的角色卡用自己选的替换立绘（成就奖励；没画好时是默认立绘） */}
        {hasCharArt(id) && <img key={art} decoding="async" src={art ?? myCharArt(id)} alt="" onError={hideOnError} class={art ? 'art-swap' : undefined} />}
      </div>
      <div class="char-stats">
        <span class="st-str">力量 {c.str}</span>
        <span class="st-craft">智力 {c.craft}</span>
        <span class="st-life">生命 {c.life}</span>
        <span class="st-fate">命运 {c.fate}</span>
        <AlignBadge a={c.align} small />
      </div>
      <ClampText fixed={fixed}>{c.abilities.map((a) => <EffectLine t={a} />)}</ClampText>
      <i class="lux-sheen" aria-hidden="true" />
    </div>
  );
}
