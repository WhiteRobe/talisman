// 设置 → 游戏性：倍速、询问档位与按来源设置、AI 演示、新手引导、唯一选项自动确认、悔棋确认
import { prefs, setPrefs, toast } from '../store';
import { AskSettings } from '../game/respond';
import { Row, Sec, Seg, Toggle } from './controls';
import { SPEEDS, resetTips, setSpeed, speedHint, speedIdx } from './state';

export function PlayTab() {
  const p = prefs.value;
  return (
    <>
      <Sec title="节奏">
        <Row label="倍速" hint="动画和 AI 的节奏。♾️ 超级快进：AI 一路快进到需要你决定为止，你自己的动画按 ×3 播放；“无动画”不播放任何动画">
          <Seg label="倍速" value={speedIdx()} list={SPEEDS.map((x, i) => [i, x.label, speedHint(i)])} set={setSpeed} />
        </Row>
        <Row label="AI 演示它的选择" hint="AI 行动前在托盘上摆出它面前的选项，再亮出它选了哪个。关掉后 AI 仍会等动画放完再走，只是不展示选项">
          <Toggle label="AI 演示它的选择" on={p.aiDemo !== false} set={(v) => setPrefs({ aiDemo: v })} />
        </Row>
      </Sec>
      <Sec title="操作">
        <Row label="只有一个选项时自动确认" hint="例如“与 X 战斗”只剩开打、只能弃这一件……直接替你选上。回合菜单、移动、选角色仍会停下来">
          <Toggle label="只有一个选项时自动确认" on={p.autoSingle !== false} set={(v) => setPrefs({ autoSingle: v })} />
        </Row>
        <Row label="悔棋前二次确认" hint="点“悔一步”后要再点一次才撤回，防止误触">
          <Toggle label="悔棋前二次确认" on={!!p.undoConfirm} set={(v) => setPrefs({ undoConfirm: v })} />
        </Row>
        <Row label="新手引导" hint="对局中按局面弹出提示，也会介绍已开启扩展的新机制。重新打开时，看过的提示会从头再出现">
          <Toggle label="新手引导" on={p.tutorial !== false} set={(v) => { if (v) resetTips(); setPrefs({ tutorial: v }); }} />
          <button type="button" class="st-btn" title="已经看过、点过“知道了”的提示会重新出现" onClick={() => { resetTips(); toast('已重置：看过的提示会重新出现'); }}>重置已看过的提示</button>
        </Row>
      </Sec>
      <Sec title="询问">
        <div class="st-ask"><AskSettings /></div>
      </Sec>
    </>
  );
}

export function resetPlay() {
  setPrefs({ speed: 1, turbo: false, aiDemo: undefined, autoSingle: undefined, undoConfirm: undefined, tutorial: undefined, ask: undefined });
}
