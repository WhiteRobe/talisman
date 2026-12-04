import { CARD, CHARACTER, DRACONIC_LORDS, SPACE } from '../../data';
import type { GameState } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { alive, spaceAt } from '../../engine/stats';
import { SEAT_COLORS, charArt, hasCharArt, hideOnError } from '../art';
import { MiniCard } from './Hand';
import { FIGURES } from './Panels';
import { termify } from '../ui/Terms';
import { RISK_ZH, landingOn, landingPreview, type Landing } from './landing';

/** 正在选移动目的地、这一格是可去的落点时：算“如果停在这里” */
function landingFor(view: GameView, id: string): Landing | null {
  const d = view.decision;
  if (!d || d.tag !== 'move' || view.me === null || d.seat !== view.me || !landingOn()) return null;
  const opts = d.options.filter((o) => o.v === id || (o.v === 'portal' && id === 'm0'));
  if (!opts.length) return null;
  // 威能之门格既能停下、也能试着开门：没有单纯停下的选项时按开门算
  const o = opts.find((x) => x.v === id) ?? opts[0];
  return landingPreview(view, d.seat, id, { bridge: !!o.hint?.includes('经哨兵桥过河'), portal: o.v === 'portal' });
}

/** “如果停在这里”小节：风险色 + 一句话总结 + 逐条说明 */
function LandingBlock({ l }: { l: Landing }) {
  return (
    <div class={`spk-land risk-${l.risk}`}>
      <div class="spk-land-h"><i class="risk-dot" /><b>如果停在这里</b><span class="risk-tag">{RISK_ZH[l.risk]}</span></div>
      <p class="spk-land-sum">{l.summary}</p>
      {l.items.length > (l.lead !== undefined ? 1 : 0) && (
        <ul>
          {l.items.map((x, i) => (i === l.lead ? null : <li class={x.risk ? `r-${x.risk}` : x.good ? 'r-good' : ''}><i>{x.icon}</i><span>{x.text}</span></li>))}
        </ul>
      )}
    </div>
  );
}

const REGION_ZH: Record<string, string> = {
  outer: '外域', middle: '中域', inner: '内域', crown: '王冠', dungeon: '地下城', city: '城市', highland: '高地', woodland: '林地', rat_lair: '鼠后巢穴', wraith_domain: '亡灵领域',
};
const LORD_NAME: Record<string, string> = Object.fromEntries(DRACONIC_LORDS.map((l) => [l.id, l.name]));

type Mark = { icon: string; name: string; text: string; tone?: 'bad' | 'good' };

/** 格子上的标记：地形牌、火、龙鳞、蛛网、黑冰、遗物、游荡的棋子 */
function marksAt(view: GameView, id: string): Mark[] {
  const ext = view.ext as Record<string, unknown>;
  const out: Mark[] = [];
  const terrain = (ext.terrain as Record<string, string> | undefined)?.[id];
  if (terrain) out.push({ icon: '⛰', name: `地形：${CARD[terrain]?.name ?? terrain}`, text: `地形牌盖住了原来的“${SPACE[id]?.name ?? id}”，这一格按新地形算（上面的名字和文字已经换成新地形的）。` });
  const fire = (ext.fire as Record<string, number> | undefined)?.[id];
  if (fire) out.push({ icon: '🔥', name: `着火${fire > 1 ? ` ×${fire}` : ''}`, text: '回合结束时还站在着火的格子上，要失去生命；不防火的牌可能被焚毁。', tone: 'bad' });
  const scale = (ext.dscales as Record<string, string> | undefined)?.[id];
  if (scale) out.push({ icon: '◆', name: `${LORD_NAME[scale] ?? scale}的龙鳞${ext.dragonKing === scale ? '（龙王）' : ''}`, text: `停在这里可以去碰它${ext.dragonKing === scale ? '（龙王的龙鳞必须碰）' : ''}：抽一张那条龙的牌，打死牌上的敌人就收下龙鳞。` });
  const web = (ext.webs as Record<string, string> | undefined)?.[id];
  if (web === 'web') out.push({ icon: '🕸', name: '蛛网', text: '除了蛛后，进入这一格的角色必须停下；有人停下后翻成爬蛛。', tone: 'bad' });
  if (web === 'crawler') out.push({ icon: '🕷', name: '爬蛛', text: '蛛后可以收回这枚爬蛛，让这一格上角色的掷骰 ±1。', tone: 'bad' });
  const ice = ext.blackIce as { space: string; owner: number } | undefined;
  if (ice?.space === id) out.push({ icon: '❄', name: '黑冰', text: `停在这里的角色会顺着移动方向滑到下一格（到${view.players[ice.owner]?.name ?? '施放者'}的下回合开始为止）。`, tone: 'bad' });
  const rem = (ext.remnants as Record<string, string[]> | undefined)?.[id]?.length ?? 0;
  if (rem) out.push({ icon: '⚱', name: `遗物 ×${rem}`, text: '扣着放，第一个停在这里的人把它翻开。' });
  const hex = view.spaces[id]?.cards.find((c) => c.id === 'hex');
  if (hex) out.push({ icon: '☠', name: `妖咒${hex.n !== undefined ? `（还剩 ${hex.n} 轮）` : ''}`, text: '这一格被施了妖咒。', tone: 'bad' });
  if (view.reaper === id) out.push({ icon: FIGURES.reaper.icon, name: FIGURES.reaper.name, text: FIGURES.reaper.text, tone: 'bad' });
  if (ext.werewolf === id) out.push({ icon: FIGURES.werewolf.icon, name: FIGURES.werewolf.name, text: FIGURES.werewolf.text, tone: 'bad' });
  if (ext.harbinger === id) out.push({ icon: FIGURES.harbinger.icon, name: FIGURES.harbinger.name, text: FIGURES.harbinger.text, tone: 'bad' });
  return out;
}

/**
 * 格子信息卡：格子名和规则文字、格上的冒险牌（小卡）、站在上面的角色、各种标记的效果。
 * 版图悬停、日志里地点名悬停、点格子弹出的详情都用这一份。
 */
export function SpaceInfo({ id, view, onCard, full }: { id: string; view: GameView; onCard?: (id: string) => void; full?: boolean }) {
  const sp = spaceAt(view as unknown as GameState, id);
  if (!sp) return null;
  const st = view.spaces[id];
  const cards = (st?.cards ?? []).filter((c) => c.id !== 'hex' && CARD[c.id]);
  const here = view.players.filter((p) => alive(p) && p.space === id);
  const marks = marksAt(view, id);
  const region = REGION_ZH[SPACE[id]?.region ?? ''];
  const shown = full ? cards : cards.slice(0, 6);
  const land = landingFor(view, id);
  return (
    <div class={`spk ${full ? 'spk-full' : ''}`}>
      <div class="spk-head">
        <b>{sp.name}</b>
        {region && <small>{region}</small>}
      </div>
      {sp.text && <div class="spk-text">{termify(sp.text)}</div>}
      {marks.length > 0 && (
        <div class="spk-marks">
          {marks.map((m) => <div class={`spk-mark ${m.tone ?? ''}`}><i>{m.icon}</i><span><b>{m.name}</b>{m.text}</span></div>)}
        </div>
      )}
      {here.length > 0 && (
        <div class="spk-here">
          {here.map((p) => {
            const c = p.char ? CHARACTER[p.char] : null;
            return (
              <span class="spk-who" style={{ '--seat': SEAT_COLORS[p.seat] } as Record<string, string>}>
                <span class="spk-ava">{c && hasCharArt(c.id) ? <img decoding="async" src={charArt(c.id, true)} alt="" onError={hideOnError} /> : <i>{c?.name.slice(0, 1) ?? '？'}</i>}</span>
                <span><b>{p.name}</b><small>{c?.name}{p.toad > 0 ? '（蟾蜍）' : ''}</small></span>
              </span>
            );
          })}
        </div>
      )}
      {(cards.length > 0 || (st?.gold ?? 0) > 0) && (
        <div class="spk-cards">
          {shown.map((c) => <MiniCard id={c.id} n={c.n} onClick={onCard ? () => onCard(c.id) : undefined} />)}
          {cards.length > shown.length && <span class="spk-more">+{cards.length - shown.length}</span>}
          {(st?.gold ?? 0) > 0 && <span class="spk-gold" title="格上的金币">●<b>{st.gold}</b></span>}
        </div>
      )}
      {land && <LandingBlock l={land} />}
    </div>
  );
}
