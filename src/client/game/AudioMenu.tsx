import { useState } from 'preact/hooks';
import { audioPrefs, setAudioPrefs } from '../audio';

/** 音乐 / 音效开关与音量（首页的下拉和对局里的齿轮菜单共用） */
export function AudioControls() {
  const a = audioPrefs.value;
  return (
    <>
      <label class="check"><input type="checkbox" checked={a.music} onChange={(e) => setAudioPrefs({ music: (e.target as HTMLInputElement).checked })} />背景音乐</label>
      <input type="range" min="0" max="1" step="0.05" value={a.musicVol} onInput={(e) => setAudioPrefs({ musicVol: Number((e.target as HTMLInputElement).value) })} />
      <label class="check"><input type="checkbox" checked={a.sfx} onChange={(e) => setAudioPrefs({ sfx: (e.target as HTMLInputElement).checked })} />音效</label>
      <input type="range" min="0" max="1" step="0.05" value={a.sfxVol} onInput={(e) => setAudioPrefs({ sfxVol: Number((e.target as HTMLInputElement).value) })} />
    </>
  );
}

export function AudioMenu() {
  const [open, setOpen] = useState(false);
  const a = audioPrefs.value;
  return (
    <span class="audio-menu">
      <button class="btn ghost" title="声音设置" onClick={() => setOpen(!open)}>{a.music || a.sfx ? '🔊' : '🔇'}</button>
      {open && <div class="audio-pop" onMouseLeave={() => setOpen(false)}><AudioControls /></div>}
    </span>
  );
}
