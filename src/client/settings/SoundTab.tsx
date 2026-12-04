// 设置 → 声音：主音量、音乐、音效、环境音；按区域切换音乐、动态音乐、界面音效。调音量时播一个示范音。
// 开发模式下多一个“试听台”：逐个播放全部曲目、分层、短乐句和音效
import { DEFAULT_AUDIO, audioPrefs, previewSound, setAudioPrefs, type AudioPrefs } from '../audio';
import { benchOpen } from '../sound/bench-state';
import { Row, Sec, Slider, Toggle } from './controls';

type Ch = { on?: keyof AudioPrefs; vol: keyof AudioPrefs; label: string; icon: string; hint: string; kind: 'master' | 'music' | 'sfx' | 'ambient' };
const CHANNELS: Ch[] = [
  { vol: 'masterVol', label: '主音量', icon: '🔊', hint: '乘在音乐、音效和环境音上', kind: 'master' },
  { on: 'music', vol: 'musicVol', label: '音乐', icon: '🎵', hint: '中世纪风的背景音乐，每个区域一首，不会一直重复同一段', kind: 'music' },
  { on: 'sfx', vol: 'sfxVol', label: '音效', icon: '🎲', hint: '掷骰、翻牌、战斗、法术，以及拿到护符、阵亡时的短乐句', kind: 'sfx' },
  { on: 'ambient', vol: 'ambientVol', label: '环境音', icon: '🍃', hint: '风声、虫鸣、水滴、城里的人声，跟着正在行动的角色所在区域换', kind: 'ambient' },
];

export function SoundTab() {
  const a = audioPrefs.value;
  return (
    <>
      <Sec title="音量">
        {CHANNELS.map((c) => {
          const on = c.on ? (a[c.on] as boolean) : true;
          return (
            <Row label={`${c.icon} ${c.label}`} hint={c.hint} dim={!on}>
              {c.on && <Toggle label={c.label} on={on} set={(v) => { setAudioPrefs({ [c.on!]: v }); if (v) previewSound(c.kind); }} />}
              <Slider label={`${c.label}音量`} value={a[c.vol] as number} disabled={!on} set={(v) => { setAudioPrefs({ [c.vol]: v }); previewSound(c.kind); }} />
            </Row>
          );
        })}
      </Sec>
      <Sec title="音乐">
        <Row label="🗺️ 按区域切换音乐" hint="外域、中域、内域、王冠、地下城、城市、龙之国度……各有一首；关掉后对局里一直放外域的曲子" dim={!a.music}>
          <Toggle label="按区域切换音乐" on={a.regional} set={(v) => setAudioPrefs({ regional: v })} />
        </Row>
        <Row label="🥁 动态音乐" hint="打起来时加上战鼓，有人登上王冠时变紧张，你只剩 1 条生命时听得到心跳" dim={!a.music}>
          <Toggle label="动态音乐" on={a.dynamic} set={(v) => setAudioPrefs({ dynamic: v })} />
        </Row>
      </Sec>
      <Sec title="界面">
        <Row label="👆 界面音效" hint="点按钮时轻轻“嗒”一声，鼠标划过时更轻的一下" dim={!a.sfx}>
          <Toggle label="界面音效" on={a.ui} set={(v) => setAudioPrefs({ ui: v })} />
        </Row>
      </Sec>
      {import.meta.env.DEV && (
        <Sec title="开发">
          <Row label="🎧 试听台" hint="逐个播放全部曲目、动态分层、短乐句和音效（只在开发模式出现）">
            <button type="button" class="st-btn" onClick={() => (benchOpen.value = true)}>打开试听台</button>
          </Row>
        </Sec>
      )}
    </>
  );
}

export const resetSound = () => setAudioPrefs({ ...DEFAULT_AUDIO });
