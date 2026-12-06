// 设置 → 界面：日志字号、整体缩放、术语解释、高对比 / 色弱友好配色、快捷键一览（读手册里的那一章）
import { SEAT_COLORS } from '../art';
import { ManualBody } from '../game/Manual';
import { MANUAL } from '../manual';
import { prefs, setPrefs } from '../store';
import { LOG_FONT, SEAT_SHAPES, UI_SCALE } from './apply';
import { Row, Sec, Slider, Toggle } from './controls';
import { TermText } from '../ui/Terms';

export function UiTab() {
  const p = prefs.value;
  const keys = MANUAL.find((m) => m.id === 'keys');
  return (
    <>
      <Sec title="文字与缩放">
        <Row label="日志字号" hint={<span class="st-logdemo" style={{ fontSize: `${p.logFont ?? LOG_FONT.def}px` }}>示例：<span class="le-gain">获得 1 金币</span> · <span class="le-loss">失去 1 条生命</span></span>}>
          <Slider label="日志字号" value={p.logFont ?? LOG_FONT.def} min={LOG_FONT.min} max={LOG_FONT.max} step={0.5} fmt={(v) => `${v}px`} set={(v) => setPrefs({ logFont: v })} />
        </Row>
        <Row label="界面缩放" hint="左右两栏、右下角菜单和各个页面一起放大缩小；版图本身不受影响">
          <Slider label="界面缩放" value={p.uiScale ?? UI_SCALE.def} min={UI_SCALE.min} max={UI_SCALE.max} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`} set={(v) => setPrefs({ uiScale: v })} />
        </Row>
      </Sec>
      <Sec title="提示">
        <Row label="术语解释" hint={<>卡牌文字、日志、托盘问句、格子信息卡和手册里的游戏术语加上细虚线，悬停看一句解释，点一下翻到手册。示例：<span class="st-logdemo"><TermText t="和幽灵灵能战斗，赢了留作战利品" /></span></>}>
          <Toggle label="术语解释" on={p.terms !== false} set={(v) => setPrefs({ terms: v })} />
        </Row>
      </Sec>
      <Sec title="配色">
        <Row label="高对比" hint="文字更亮、边框更清楚、浅色字的底更深">
          <Toggle label="高对比" on={!!p.contrast} set={(v) => setPrefs({ contrast: v })} />
        </Row>
        <Row label="色弱友好" hint={<>座位换成红绿色弱也分得开的颜色，并给阵营、力量 / 智力、增减加上形状提示
          <span class="st-swatches">{SEAT_COLORS.map((c, i) => <i style={{ background: c }}>{p.cbSafe ? SEAT_SHAPES[i] : ''}</i>)}</span></>}>
          <Toggle label="色弱友好" on={!!p.cbSafe} set={(v) => setPrefs({ cbSafe: v })} />
        </Row>
      </Sec>
      {keys && (
        <Sec title="快捷键一览">
          <div class="st-keys"><ManualBody s={keys} /></div>
        </Sec>
      )}
    </>
  );
}

export function resetUi() {
  setPrefs({ logFont: undefined, uiScale: undefined, contrast: undefined, cbSafe: undefined, terms: undefined });
}
