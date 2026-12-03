// 设置 → 画面：棋子样式、版图画风、默认镜头、版图旋转、玩家栏、悬停卡牌放大
import { prefs, setPrefs, toast } from '../store';
import { Row, Sec, Seg, Slider, Toggle } from './controls';
import { HOVER_ZOOM } from './apply';
import { BOARD_STYLES, boardStyleLock, boardStyleOpen, myBoardStyle, pickBoardStyle } from '../cosmetics/store';
import { go } from '../store';
import { closeSettings } from './state';

export function ViewTab() {
  const p = prefs.value;
  const rotated = Object.values(p.rot ?? {}).filter((r) => ((r % 4) + 4) % 4 !== 0).length;
  return (
    <>
      <Sec title="版图">
        <Row label="棋子" hint="版图上的棋子样式">
          <Seg label="棋子" value={p.tokenStyle === 'disc' ? 'disc' : 'standee'} list={[['standee', '立牌'], ['disc', '圆形']]} set={(v) => setPrefs({ tokenStyle: v })} />
        </Row>
        <Row label="版图风格" hint="经典是原版扫描图；晨雾、暖阳、秋色是重绘的整块风景（目前只有林地画好了，其他版图仍显示经典）">
          <BoardStyleSeg />
        </Row>
        {import.meta.env.DEV && myBoardStyle.value !== 'classic' && (
          <Row label="经典占位" hint="开发调试：重绘版图用原版扫描图垫底，只看格线和名牌">
            <Toggle on={!!p.boardPlaceholder} label="经典占位" set={(v) => setPrefs({ boardPlaceholder: v || undefined })} />
          </Row>
        )}
        <Row label="默认镜头" hint="跟随：自动对准正在操作的角色；锁定：停在你调好的位置（滚轮缩放、拖动平移）。对局里版图右上角的按钮也能切换">
          <Seg label="默认镜头" value={p.camMode ?? 'follow'} list={[['follow', '🎯 跟随'], ['lock', '🔒 锁定']]} set={(v) => setPrefs({ camMode: v })} />
        </Row>
        <Row label="版图旋转" hint={rotated ? `有 ${rotated} 块版图转过方向（对局里点版图右上角的 ⟳ 旋转）` : '各块版图都是默认方向（对局里点版图右上角的 ⟳ 旋转）'}>
          <button type="button" class="st-btn" disabled={!rotated} onClick={() => { setPrefs({ rot: {} }); toast('版图已转回默认方向'); }}>重置旋转</button>
        </Row>
      </Sec>
      <Sec title="外观（成就奖励）">
        <Row label="外观" hint="骰子、版图画风、卡背、底座、边框、称号、立绘、特效、头像和名字颜色：在战绩页的“💎 宝库”里装备。登录正式账号后解锁，没登录时全是默认外观">
          <button type="button" class="st-btn" onClick={() => { closeSettings(); go('/vault'); }}>💎 打开宝库</button>
        </Row>
      </Sec>
      <Sec title="界面元素">
        <Row label="玩家栏" hint="左栏用紧凑角色条，还是完整角色卡">
          <Seg label="玩家栏" value={p.compactPlayers === false ? 'full' : 'compact'} list={[['compact', '紧凑'], ['full', '完整']]} set={(v) => setPrefs({ compactPlayers: v === 'compact' })} />
        </Row>
        <Row label="悬停卡牌放大" hint="鼠标停在牌名、手牌、角色上时弹出的卡面大小">
          <Slider label="悬停卡牌放大" value={p.hoverZoom ?? HOVER_ZOOM.def} min={HOVER_ZOOM.min} max={HOVER_ZOOM.max} step={0.05} fmt={(v) => `×${v.toFixed(2)}`} set={(v) => setPrefs({ hoverZoom: v })} />
        </Row>
      </Sec>
    </>
  );
}

export function resetView() {
  setPrefs({ tokenStyle: undefined, boardStyle: undefined, boardPlaceholder: undefined, camMode: undefined, rot: {}, compactPlayers: undefined, hoverZoom: undefined });
}

/** 版图风格：经典 + 三档版图画风；没解锁的灰掉、带锁，悬停看获得条件（点了也只提示条件） */
function BoardStyleSeg() {
  const cur = myBoardStyle.value;
  return (
    <span class="seg board-seg" role="radiogroup" aria-label="版图风格">
      {BOARD_STYLES.map((b) => {
        const open = boardStyleOpen(b.key);
        return (
          <button type="button" role="radio" aria-checked={b.key === cur} aria-disabled={!open} class={`${b.key === cur ? 'on' : ''}${open ? '' : ' locked'}`}
            title={open ? undefined : `🔒 ${boardStyleLock(b.key)}`} onClick={() => void pickBoardStyle(b.key)}>
            <i aria-hidden="true">{open ? b.icon : '🔒'}</i> {b.name}
          </button>
        );
      })}
    </span>
  );
}
