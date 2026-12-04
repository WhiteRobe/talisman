// 城门通缉榜：城市扩展里城门上公开的通缉令。做成版图右上角（镜头按钮下面）的一块小告示板，不压在版图格子上。
// 每张通缉令一张羊皮纸条：类别图标 + 短名；悬停（触屏点一下）弹出说明——抓什么、怎么领赏；点击（触屏再点一下）看大图。
// 规则对应 src/engine/packs/city.ts：城门可以 1 金币买下通缉令，或直接领榜上敌人类通缉令的赏金；
// 买下的敌人类通缉令可以在回合开始时领赏；角色类通缉令要带在身上，击败对应阵营的角色后掷 1 颗骰领赏。
import { useEffect, useState } from 'preact/hooks';
import { CARD } from '../../data';
import type { GameView } from '../../engine/view';
import { Icon } from '../icons';
import { SUB_ZH } from './CardView';

const MIN_KEY = 'tl.wanted.min';

/** 敌人类通缉令要的敌人种类（和引擎的 POSTER_SUB 一致） */
const POSTER_SUB: Record<string, string> = {
  wanted_animal: 'animal', wanted_construct: 'construct', wanted_cultist: 'cultist', wanted_dragon: 'dragon',
  wanted_elemental: 'elemental', wanted_monster: 'monster', wanted_spirit: 'spirit',
};
/** 角色类通缉令要的阵营 */
const POSTER_ALIGN: Record<string, 'good' | 'neutral' | 'evil'> = { wanted_good: 'good', wanted_neutral: 'neutral', wanted_evil: 'evil' };
const ALIGN_ZH = { good: '善良', neutral: '中立', evil: '邪恶' };
const SUB_ICON: Record<string, string> = { animal: 'werewolf', construct: 'str', cultist: 'hex', dragon: 'dragon', elemental: 'fire', monster: 'enemy', spirit: 'psychic' };

const shortName = (id: string) => CARD[id]?.name.replace(/^通缉[:：]\s*/, '') ?? id;
const iconOf = (id: string) => (POSTER_ALIGN[id] ?? SUB_ICON[POSTER_SUB[id]] ?? 'quest');

/** 说人话的规则摘要：抓什么、怎么领赏 */
function posterHelp(id: string): { want: string; claim: string[] } {
  const sub = POSTER_SUB[id];
  if (sub) {
    const k = SUB_ZH[sub] ?? shortName(id);
    return {
      want: `${k}类敌人：杀死后留作战利品就算数。`,
      claim: [
        `走到城门，交出你所有${k}战利品，按它们的力量 / 技巧点数之和拿金币。`,
        '也可以在城门花 1 金币买下带走，之后在自己的回合开始时领赏。',
      ],
    };
  }
  const a = POSTER_ALIGN[id];
  const k = a ? ALIGN_ZH[a] : shortName(id);
  return {
    want: `${k}阵营的角色。`,
    claim: [
      '先在城门花 1 金币买下，带在身上。',
      `之后在战斗或灵能战斗中击败${k}角色，可以马上领赏：掷 1 颗骰，拿等量金币。`,
    ],
  };
}

export function WantedBoard({ view, onCard }: { view: GameView; onCard: (id: string) => void }) {
  const list = (view.ext.posters as string[] | undefined) ?? [];
  const [min, setMin] = useState(() => localStorage.getItem(MIN_KEY) === '1');
  // 正在看说明的那一张（序号：榜上可能有两张同名的）
  const [tip, setTip] = useState<number | null>(null);
  const [touch, setTouch] = useState(false);
  // 触屏点开的说明：点别处收起
  useEffect(() => {
    if (tip === null || !touch) return;
    const off = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.wb-item')) setTip(null); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [tip, touch]);
  if (!list.length) return null;
  const toggle = () => {
    localStorage.setItem(MIN_KEY, min ? '0' : '1');
    setMin(!min);
    setTip(null);
  };
  if (min) {
    return (
      <button type="button" class="wb-pill" title="城门通缉榜：展开" aria-label={`展开城门通缉榜（${list.length} 张）`} onClick={toggle}>
        <Icon name="quest" /><span>通缉</span><b>{list.length}</b>
      </button>
    );
  }
  return (
    <div class="wanted-board" role="group" aria-label="城门通缉榜">
      <button type="button" class="wb-head" title="收起通缉榜" aria-label="收起城门通缉榜" onClick={toggle}>
        <Icon name="quest" /><span>通缉榜</span><em aria-hidden="true">▴</em>
      </button>
      {list.map((id, i) => {
        const h = posterHelp(id);
        const open = tip === i;
        return (
          <div key={id + i} class={`wb-item ${open ? 'open' : ''}`} style={{ '--tilt': `${[-1.6, 1.2, -0.8, 1.6][i % 4]}deg` } as Record<string, string>}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setTouch(false); setTip(i); } }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setTip((t) => (t === i ? null : t)); }}>
            <button type="button" class={`wb-slip ${POSTER_ALIGN[id] ? 'wb-char' : 'wb-enemy'}`} aria-label={`${CARD[id]?.name ?? id}：查看说明`} aria-expanded={open}
              onPointerDown={(e) => setTouch(e.pointerType !== 'mouse')}
              onClick={() => (touch && !open ? setTip(i) : onCard(id))}>
              <i class="wb-pin" aria-hidden="true" />
              <Icon name={iconOf(id)} />
              <span>{shortName(id)}</span>
            </button>
            {open && (
              <div class="wb-tip" role="tooltip">
                <b class="wb-tip-t"><Icon name={iconOf(id)} />{CARD[id]?.name ?? id}</b>
                <p><Icon name="target" /><span>{h.want}</span></p>
                {h.claim.map((t, k) => <p key={k}><Icon name={(POSTER_ALIGN[id] ? ['buy', 'dice'] : ['gold', 'buy'])[k]} /><span>{t}</span></p>)}
                <button type="button" class="wb-zoom" onClick={() => { setTip(null); onCard(id); }}><Icon name="book" />看牌面</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
