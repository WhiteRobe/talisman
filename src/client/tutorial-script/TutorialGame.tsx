// 教学关页面（#/tutorial）：剧本开局的单机会话 + 普通的对局界面 + 盖在上面的引导层。
// 会话不写存档、不计成就和战绩；随时可以退出
import { useEffect, useRef, useState } from 'preact/hooks';
import { Board, type Leave } from '../game/Board';
import { offlineSession } from '../game/offline';
import type { GameSession, OfflineSave } from '../game/session';
import { toast } from '../store';
import { Coach } from './Coach';
import { TUTORIAL_SETUP } from './script';
import './tutorial-script.css';

const LEAVE: Leave = { to: '/', label: '退出教学', note: '随时可以从首页重新开始', hint: '退出教学关（随时可以从首页重新开始）' };

/** 教学关的“存档”：只在内存里，offlineSession 看到 tutorial 就不写存档、不计成就 */
function tutorialSave(): OfflineSave {
  const now = Date.now();
  const { seed, options, seats, v, script } = structuredClone(TUTORIAL_SETUP);
  return {
    id: 'tutorial', seed, options, seats: seats.map((s) => ({ name: s.name, ai: !!s.ai })), v, script, tutorial: true,
    history: [], createdAt: now, updatedAt: now, summary: { round: 1, over: false, chars: [] },
  };
}

export function TutorialGame() {
  // 重玩：换个 key，整局重新开
  const [round, setRound] = useState(0);
  // 没走完就离开：提示一句以后还能再来
  const finished = useRef(false);
  useEffect(() => () => {
    if (!finished.current) toast('退出了教学关，随时可以从首页重新开始');
  }, []);
  return <TutorialRun key={round} onFinish={() => (finished.current = true)} onRestart={() => setRound(round + 1)} />;
}

function TutorialRun({ onFinish, onRestart }: { onFinish: () => void; onRestart: () => void }) {
  const [session, setSession] = useState<GameSession | null>(null);
  useEffect(() => {
    const s = offlineSession(tutorialSave());
    setSession(s);
    return () => s.close();
  }, []);
  if (!session) return <div class="page"><div class="empty-hint">加载中……</div></div>;
  return (
    <>
      <Board session={session} tutorial leave={LEAVE} />
      <Coach session={session} onFinish={onFinish} onRestart={onRestart} />
    </>
  );
}
