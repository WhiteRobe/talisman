// 教学关页面（#/tutorial）：先是章节页（三章任选），选好后是剧本开局的单机会话 + 普通的对局界面 + 盖在上面的引导层。
// 会话不写存档、不计成就和战绩；随时可以退出
import { useEffect, useRef, useState } from 'preact/hooks';
import { Board, type Leave } from '../game/Board';
import { offlineSession } from '../game/offline';
import type { GameSession, OfflineSave } from '../game/session';
import { go, toast } from '../store';
import { Coach } from './Coach';
import { chapterDone } from './progress';
import { CHAPTERS, type Chapter } from './script';
import './tutorial-script.css';

const LEAVE: Leave = { to: '/', label: '退出教学', note: '随时可以从首页重新开始', hint: '退出教学关（随时可以从首页重新开始）' };

/** 教学关的“存档”：只在内存里，offlineSession 看到 tutorial 就不写存档、不计成就 */
function tutorialSave(ch: Chapter): OfflineSave {
  const now = Date.now();
  const { seed, options, seats, v, script } = structuredClone(ch.setup);
  return {
    id: 'tutorial', seed, options, seats: seats.map((s) => ({ name: s.name, ai: !!s.ai })), v, script, tutorial: true,
    history: [], createdAt: now, updatedAt: now, summary: { round: 1, over: false, chars: [] },
  };
}

export function TutorialGame() {
  // 正在玩第几章（null：章节页）；重玩同一章：换个 key，整局重新开
  const [ch, setCh] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  // 打开过某一章、没走完就离开：提示一句以后还能再来
  const finished = useRef(true);
  useEffect(() => () => {
    if (!finished.current) toast('退出了教学关，随时可以从首页重新开始');
  }, []);
  const open = (i: number | null) => {
    finished.current = i === null;
    setCh(i);
    setRound(round + 1);
  };
  if (ch === null) return <ChapterPick onPick={open} />;
  const chapter = CHAPTERS[ch];
  const hasNext = ch + 1 < CHAPTERS.length;
  return (
    <TutorialRun key={`${ch}-${round}`} chapter={chapter} onFinish={() => (finished.current = true)}
      onRestart={() => open(ch)} onNext={hasNext ? () => open(ch + 1) : undefined} onMenu={() => open(null)} />
  );
}

/** 章节页：三张章节卡，可以从任意一章开始 */
function ChapterPick({ onPick }: { onPick: (i: number) => void }) {
  const [done] = useState(() => CHAPTERS.map((c) => chapterDone(c.id)));
  // 推荐从第一个没走完的章节开始
  const next = done.indexOf(false);
  return (
    <div class="page tt-chapters">
      <div class="tt-ch-head">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 回首页</button>
        <h2>📜 教学关</h2>
        <span class="muted">三章，每章几分钟。跟着亮起来的地方点就行，从哪一章开始都可以。</span>
      </div>
      <div class="tt-ch-list">
        {CHAPTERS.map((c, i) => (
          <button type="button" class={`tt-ch ${done[i] ? 'done' : ''} ${i === next ? 'next' : ''}`} data-ch={c.id} onClick={() => onPick(i)}>
            <div class="tt-ch-top">
              <span class="tt-ch-no">{c.no}</span>
              <small>{c.mins}</small>
              {done[i] && <span class="tt-ch-done" title="已完成">✓ 已完成</span>}
            </div>
            <h3>{c.title}</h3>
            <ul>{c.learn.map((x) => <li>{x}</li>)}</ul>
            <span class="tt-ch-go">{done[i] ? '再玩一遍' : i === next ? '开始 ▶' : '从这章开始'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function TutorialRun({ chapter, onFinish, onRestart, onNext, onMenu }: { chapter: Chapter; onFinish: () => void; onRestart: () => void; onNext?: () => void; onMenu: () => void }) {
  const [session, setSession] = useState<GameSession | null>(null);
  useEffect(() => {
    const s = offlineSession(tutorialSave(chapter));
    setSession(s);
    return () => s.close();
  }, []);
  if (!session) return <div class="page"><div class="empty-hint">加载中……</div></div>;
  return (
    <>
      <Board session={session} tutorial leave={LEAVE} />
      <Coach session={session} chapter={chapter} onFinish={onFinish} onRestart={onRestart} onNext={onNext} onMenu={onMenu} />
    </>
  );
}
