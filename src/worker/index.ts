import { currentUser, fail, handleApi, wsTarget, type Backend } from '../server/api';
import { d1Db, gameStub, lobbyStub, type Env } from './env';

export { LobbyDO } from './lobby';
export { GameDO } from './game';

/** Cloudflare 版的 Backend：账号战绩在 D1，大厅和房间在 Durable Object */
function backend(env: Env): Backend {
  return {
    secret: env.SESSION_SECRET,
    pbkdf2Iterations: Number(env.PBKDF2_ITERATIONS) || 20000,
    db: d1Db(env.DB),
    rateLimit: (key, max) => lobbyStub(env).rateLimit(key, max),
    async createRoom(o) {
      const created = await lobbyStub(env).createRoom({ name: o.name, host: o.host.name, private: o.private, seats: o.config.seats });
      await gameStub(env, created.id).init({ ...created, name: o.name, private: o.private, host: o.host, config: o.config });
      return created;
    },
    lookup: (code) => lobbyStub(env).lookup(code),
    replayData: (id) => gameStub(env, id).replayData(),
    info: () => ({ local: false }),
  };
}

async function handleWs(req: Request, env: Env, path: string): Promise<Response> {
  if (req.headers.get('Upgrade') !== 'websocket') return fail('需要 WebSocket', 426);
  const user = await currentUser(req, env.SESSION_SECRET);
  if (!user) return fail('请先登录', 401);
  const headers = new Headers(req.headers);
  headers.set('X-User-Id', user.id);
  headers.set('X-User-Name', encodeURIComponent(user.name));
  headers.set('X-Guest', user.guest ? '1' : '0');
  const fwd = new Request(req.url, { headers });
  const t = wsTarget(path);
  if (t?.kind === 'lobby') return lobbyStub(env).fetch(fwd);
  if (t?.kind === 'game') return gameStub(env, t.id).fetch(fwd);
  return fail('接口不存在', 404);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname;
    try {
      if (path.startsWith('/api/')) return await handleApi(req, backend(env), path, req.headers.get('CF-Connecting-IP') ?? 'local');
      if (path.startsWith('/ws/')) return await handleWs(req, env, path);
    } catch (e) {
      console.error(e);
      return fail('服务器开小差了，请稍后再试', 500);
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
