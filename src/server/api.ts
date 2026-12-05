import type { GameSetup } from '../engine/types';
import type { HistoryEntry } from '../engine/game';
import type { Me, RoomConfig } from '../shared/protocol';
import {
  clearCookie, hashPassword, randomId, readCookie, sessionCookie, signSession, validateCredentials, verifyPassword, verifySession,
} from './auth';
import { sanitizeReport } from '../shared/achievements';
import { achievementRates, applyReport, myAchievements } from './achievements';
import { myCosmetics, saveCosmetics } from './cosmetics';
import { sanitizeConfig } from './room';
import { buyItem, ledgerOf, settledOf, settleOffline, shopState } from './shop';
import { ADMIN_ID, ADMIN_NAME, debugOp } from './debug';
import { leaderboard } from './leaderboard';
import { BOARDS, type BoardId } from '../shared/leaderboard';
import type { AppDb, Identity } from './types';

/**
 * /api 路由，Cloudflare Worker 和本地 Node 服务共用。平台差异都藏在 Backend 里。
 */
export interface Backend {
  secret: string;
  pbkdf2Iterations: number;
  db: AppDb;
  /** 返回 true 表示放行 */
  rateLimit(key: string, max: number): Promise<boolean>;
  /** 大厅登记 + 房间初始化 */
  createRoom(o: { name: string; host: Identity; private: boolean; config: RoomConfig }): Promise<{ id: string; code: string }>;
  lookup(code: string): Promise<{ id: string } | null>;
  replayData(roomId: string): Promise<{ setup: GameSetup; history: HistoryEntry[] } | null>;
  /** 本地部署：开调试账号 admin / admin（随意解锁、清除成就和外观）。线上 Worker 不设 */
  debug?: boolean;
  /** 部署信息（本地模式会带上局域网地址，客户端据此生成邀请链接） */
  info(): Record<string, unknown>;
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });

export const fail = (msg: string, status = 400) => json({ error: msg }, status);

const isAdmin = (b: Backend, u: Identity) => !!b.debug && u.id === ADMIN_ID;
const me = (u: Identity, b?: Backend): Me => ({ id: u.id, name: u.name, guest: u.guest, ...(b && isAdmin(b, u) ? { admin: true } : {}) });

const isHttps = (req: Request) => new URL(req.url).protocol === 'https:';

async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function currentUser(req: Request, secret: string): Promise<Identity | null> {
  const sid = readCookie(req, 'sid');
  return sid ? verifySession(sid, secret) : null;
}

async function login(req: Request, b: Backend, user: Identity): Promise<Response> {
  const token = await signSession(user, b.secret);
  return json(me(user, b), 200, { 'Set-Cookie': sessionCookie(token, isHttps(req)) });
}

/** ip：限流用的客户端地址 */
export async function handleApi(req: Request, b: Backend, path: string, ip: string): Promise<Response> {
  const method = req.method;

  if (path === '/api/health') return json({ ok: true });

  if (path === '/api/info' && method === 'GET') return json(b.info());

  if (path === '/api/me' && method === 'GET') {
    const u = await currentUser(req, b.secret);
    return u ? json(me(u, b)) : fail('未登录', 401);
  }

  if (path === '/api/logout' && method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie(isHttps(req)) });

  if ((path === '/api/register' || path === '/api/login') && method === 'POST') {
    if (!(await b.rateLimit('auth:' + ip, 20))) return fail('操作太频繁，请稍后再试', 429);
    const { username, password } = await readBody(req);
    // 本地部署的调试账号：admin / admin 直接登录（第一次登录时建号）
    if (b.debug && path === '/api/login' && typeof username === 'string' && username.toLowerCase() === ADMIN_NAME && password === 'admin') {
      await b.db.run('INSERT OR IGNORE INTO users (id, username, pass_hash, created_at) VALUES (?, ?, ?, ?)', ADMIN_ID, ADMIN_NAME, await hashPassword('admin', b.pbkdf2Iterations), Date.now());
      return login(req, b, { id: ADMIN_ID, name: ADMIN_NAME, guest: false });
    }
    if (b.debug && path === '/api/register' && typeof username === 'string' && username.toLowerCase() === ADMIN_NAME) return fail('这个名字留给本地调试账号');
    const bad = validateCredentials(username, password);
    if (bad) return fail(bad);
    const name = username as string;
    if (path === '/api/register') {
      const id = randomId('u_');
      const hash = await hashPassword(password as string, b.pbkdf2Iterations);
      try {
        await b.db.run('INSERT INTO users (id, username, pass_hash, created_at) VALUES (?, ?, ?, ?)', id, name, hash, Date.now());
      } catch (e) {
        if (String(e).includes('UNIQUE')) return fail('用户名已被占用');
        throw e;
      }
      return login(req, b, { id, name, guest: false });
    }
    const row = await b.db.first<{ id: string; username: string; pass_hash: string }>('SELECT id, username, pass_hash FROM users WHERE username = ?', name);
    if (!row || !(await verifyPassword(password as string, row.pass_hash))) return fail('用户名或密码错误', 401);
    return login(req, b, { id: row.id, name: row.username, guest: false });
  }

  if (path === '/api/guest' && method === 'POST') {
    if (!(await b.rateLimit('guest:' + ip, 30))) return fail('操作太频繁，请稍后再试', 429);
    const n = crypto.getRandomValues(new Uint16Array(1))[0] % 10000;
    return login(req, b, { id: randomId('g_'), name: `游客${String(n).padStart(4, '0')}`, guest: true });
  }

  // 排行榜：登录正式账号后看（带上自己的名次）
  if (path === '/api/leaderboard' && method === 'GET') {
    const u = await currentUser(req, b.secret);
    if (!u || u.guest) return fail('登录正式账号后才能看排行榜', 401);
    if (!(await b.rateLimit('lb:' + u.id, 120))) return fail('操作太频繁，请稍后再试', 429);
    const board = new URL(req.url).searchParams.get('board') as BoardId;
    if (!BOARDS.some((x) => x.id === board)) return fail('没有这张榜');
    return json(await leaderboard(b.db, board, u.id));
  }

  // 全站成就解锁率（不用登录）
  if (path === '/api/achievements/rates' && method === 'GET') return json(await achievementRates(b.db));

  const user = await currentUser(req, b.secret);
  if (!user) return fail('请先登录', 401);

  // 成就：只记在正式账号上（游客、没登录不记）
  if (path === '/api/achievements') {
    if (user.guest) return fail('游客没有成就，注册或登录正式账号后才会记录', 403);
    if (method === 'GET') return json(await myAchievements(b.db, user.id));
    if (method === 'POST') {
      if (!(await b.rateLimit('ach:' + user.id, 120))) return fail('上报太频繁，请稍后再试', 429);
      const r = sanitizeReport(await readBody(req));
      if (typeof r === 'string') return fail(r);
      return json(await applyReport(b.db, user.id, r));
    }
  }

  // 成就奖励（外观）：装备存在账号上；服务端按已解锁的成就判断能装备哪些
  if (path === '/api/cosmetics') {
    if (user.guest) return fail('游客没有成就奖励，注册或登录正式账号后才能装备', 403);
    if (method === 'GET') return json(await myCosmetics(b.db, user.id));
    if (method === 'PUT') {
      if (!(await b.rateLimit('cos:' + user.id, 120))) return fail('操作太频繁，请稍后再试', 429);
      const r = await saveCosmetics(b.db, user.id, await readBody(req));
      return typeof r === 'string' ? fail(r, r.startsWith('还没解锁') ? 403 : 400) : json(r);
    }
  }

  // 本地调试：随意解锁、清除成就和外观，加金冠币（只有本地部署的 admin 账号）
  const dm = path.match(/^\/api\/debug\/([a-z-]+)$/);
  if (dm && method === 'POST') {
    if (!isAdmin(b, user)) return fail('接口不存在', 404);
    const r = await debugOp(b.db, user.id, dm[1], await readBody(req));
    return r === null ? fail('接口不存在', 404) : r ? fail(r) : json({ ok: true });
  }

  // 金冠币与商店：只有正式账号有（和成就一样）
  if (path.startsWith('/api/shop')) {
    if (user.guest) return fail('游客没有金冠币，注册或登录正式账号后才能结算和购买', 403);
    if (path === '/api/shop' && method === 'GET') return json(await shopState(b.db, user.id));
    if (path === '/api/shop/ledger' && method === 'GET') return json(await ledgerOf(b.db, user.id));
    if (path === '/api/shop/buy' && method === 'POST') {
      if (!(await b.rateLimit('buy:' + user.id, 60))) return fail('操作太频繁，请稍后再试', 429);
      const r = await buyItem(b.db, user.id, await readBody(req));
      return r.ok ? json(r) : json({ error: r.error, ...(r.price !== undefined ? { price: r.price } : {}) }, r.status);
    }
    if (path === '/api/shop/settle') {
      // 在线对局：房间结束时服务端已经结算好，这里只是取结果（还没写进去时 404，客户端稍后再取）
      if (method === 'GET') {
        const room = new URL(req.url).searchParams.get('room') ?? '';
        if (!/^[A-Za-z0-9_-]{4,32}$/.test(room)) return fail('房间不对');
        const r = await settledOf(b.db, user.id, `r:${room}`);
        return r ? json(r) : fail('还没结算', 404);
      }
      // 单机对局：交上开局设置和选择序列，服务端回放后结算
      if (method === 'POST') {
        if (!(await b.rateLimit('settle:' + user.id, 60))) return fail('操作太频繁，请稍后再试', 429);
        if (Number(req.headers.get('content-length') ?? 0) > 3_000_000) return fail('对局数据太大', 413);
        const r = await settleOffline(b.db, user.id, await readBody(req));
        return typeof r === 'string' ? fail(r, 422) : json(r);
      }
    }
  }

  if (path === '/api/rooms' && method === 'POST') {
    if (!(await b.rateLimit('room:' + user.id, 30))) return fail('建房太频繁，请稍后再试', 429);
    const body = await readBody(req);
    const config = sanitizeConfig(body.config as never);
    const name = (typeof body.name === 'string' && body.name.trim() ? body.name.trim() : `${user.name}的房间`).slice(0, 20);
    return json(await b.createRoom({ name, host: user, private: body.private === true, config }));
  }

  if (path === '/api/rooms/join' && method === 'POST') {
    const { code } = await readBody(req);
    if (typeof code !== 'string' || !/^[A-Za-z0-9]{6}$/.test(code)) return fail('房间码是 6 位字母数字');
    const found = await b.lookup(code);
    if (!found) return fail('房间不存在', 404);
    return json({ id: found.id });
  }

  if (path === '/api/matches' && method === 'GET') {
    const rows = await b.db.all(
      'SELECT r.id, r.room_id, r.players, r.winner_user, r.winner_name, r.winner_character, r.reason, r.rounds, r.finished_at FROM match_results r JOIN match_players mp ON mp.match_id = r.id WHERE mp.user_id = ? ORDER BY r.finished_at DESC LIMIT 50',
      user.id,
    );
    return json(rows);
  }

  // 统计页用：带上选项、结局、开局时间和各座位摘要（旧对局没有 match_stats，这几列为空）
  if (path === '/api/matches/stats' && method === 'GET') {
    const rows = await b.db.all(
      'SELECT r.id, r.room_id, r.players, r.winner_user, r.winner_name, r.winner_character, r.reason, r.rounds, r.options, r.finished_at, s.ending, s.started_at, s.seats FROM match_results r JOIN match_players mp ON mp.match_id = r.id LEFT JOIN match_stats s ON s.match_id = r.id WHERE mp.user_id = ? ORDER BY r.finished_at DESC LIMIT 1000',
      user.id,
    );
    return json(rows);
  }

  const rm = path.match(/^\/api\/replay\/([A-Za-z0-9_-]{4,32})$/);
  if (rm && method === 'GET') {
    const data = await b.replayData(rm[1]);
    return data ? json(data) : fail('对局不存在或尚未结束', 404);
  }

  return fail('接口不存在', 404);
}

/** WebSocket 路径解析：大厅或某个房间 */
export function wsTarget(path: string): { kind: 'lobby' } | { kind: 'game'; id: string } | null {
  if (path === '/ws/lobby') return { kind: 'lobby' };
  const m = path.match(/^\/ws\/game\/([A-Za-z0-9_-]{4,32})$/);
  return m ? { kind: 'game', id: m[1] } : null;
}
