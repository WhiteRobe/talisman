// 本机对局（#/offline/<id>）：读存档、在本机跑引擎。和对局界面一起按需加载
import { useEffect, useState } from 'preact/hooks';
import { go } from '../store';
import { Board } from './Board';
import { getSave, offlineSession } from './offline';
import type { GameSession } from './session';

export function OfflineGame({ id }: { id: string }) {
  const [session, setSession] = useState<GameSession | null>(null);
  useEffect(() => {
    const save = getSave(id);
    if (!save) {
      go('/');
      return;
    }
    const s = offlineSession(save);
    setSession(s);
    return () => s.close();
  }, [id]);
  if (!session) return <div class="page"><div class="empty-hint">加载中……</div></div>;
  return <Board session={session} />;
}
