/**
 * 本地部署模式：一台电脑跑这个服务，局域网里其他设备用浏览器打开就能玩在线对局，不依赖 Cloudflare，断网也能用。
 * - 托管 vite build 出的静态文件（dist/local），提供与 Worker 相同的 /api 和 /ws 路由
 * - 房间、大厅逻辑与线上共用（src/server），这里只是 Node 版的薄适配
 * - 数据存在 data/talisman.sqlite（node:sqlite）
 *
 * 用法：npm run local（构建 + 启动）；npm run local:dev（开发：vite 中间件 + 热更新）
 * 参数：--port 8787 --host 0.0.0.0 --data ./data --proxy-ms 20000 --ai-delay 700 --dev
 */
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { WebSocketServer, WebSocket } from 'ws';
import { currentUser, fail, handleApi, wsTarget, type Backend } from '../server/api';
import { LobbyCore, type LobbySock } from '../server/lobby';
import { DEFAULT_SETTINGS, RoomCore, type Attach, type RoomSettings, type RoomSock } from '../server/room';
import { recordMatch } from '../server/types';
import { seatLookOf } from '../server/cosmetics';
import { LocalDb } from './store';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const { values: args } = parseArgs({
  options: {
    port: { type: 'string', default: process.env.PORT || '8787' },
    host: { type: 'string', default: process.env.HOST || '0.0.0.0' },
    data: { type: 'string', default: process.env.TALISMAN_DATA || join(ROOT, 'data') },
    dist: { type: 'string', default: join(ROOT, 'dist/local') },
    'proxy-ms': { type: 'string', default: process.env.OFFLINE_PROXY_MS || String(DEFAULT_SETTINGS.offlineProxyMs) },
    'ai-delay': { type: 'string', default: process.env.AI_DELAY_MS || String(DEFAULT_SETTINGS.aiDelayMs) },
    dev: { type: 'boolean', default: false },
  },
});

const PORT = Number(args.port) || 8787;
const DIST = resolve(args.dist!);
const settings: RoomSettings = {
  aiDelayMs: Number(args['ai-delay']) || DEFAULT_SETTINGS.aiDelayMs,
  offlineProxyMs: Number(args['proxy-ms']) || DEFAULT_SETTINGS.offlineProxyMs,
};

// ---------- 存储 ----------

mkdirSync(args.data!, { recursive: true });
const db = new LocalDb(join(args.data!, 'talisman.sqlite'), join(ROOT, 'migrations'));
// 会话密钥：首次启动随机生成并存进库里，重启后登录状态还在
let secret = process.env.SESSION_SECRET || db.getKv('session_secret');
if (!secret) {
  secret = randomBytes(32).toString('base64url');
  db.setKv('session_secret', secret);
}

// ---------- 大厅 ----------

const lobbySocks = new Set<WebSocket>();
let lobbyTimer: ReturnType<typeof setTimeout> | undefined;
const lobby = new LobbyCore({
  sql: db.sql,
  sockets: () => [...lobbySocks],
  ensureWake: (at) => {
    if (lobbyTimer) return;
    lobbyTimer = setTimeout(() => {
      lobbyTimer = undefined;
      void lobby.alarm();
    }, Math.max(0, at - Date.now()));
  },
});

// ---------- 房间 ----------

class NodeSock implements RoomSock {
  lastRx = Date.now();
  constructor(readonly ws: WebSocket, private att: Attach) {}
  send(d: string) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(d);
  }
  getAtt() {
    return this.att;
  }
  setAtt(a: Attach) {
    this.att = a;
  }
}

interface LocalRoom {
  core: RoomCore;
  socks: Set<NodeSock>;
  timer?: ReturnType<typeof setTimeout>;
}

const rooms = new Map<string, LocalRoom>();

/** 取房间（对应线上按 id 拿 GameDO）；库里没有且不是新建时返回 null */
function getRoom(id: string, create = false): LocalRoom | null {
  const hit = rooms.get(id);
  if (hit) return hit;
  if (!create && !db.hasRoom(id)) return null;
  const r: LocalRoom = { socks: new Set() } as LocalRoom;
  r.core = new RoomCore({
    store: db.roomStore(id),
    sockets: () => [...r.socks],
    wakeAt: (at) => {
      clearTimeout(r.timer);
      r.timer = setTimeout(() => r.core.alarm(), Math.max(0, at - Date.now()));
    },
    lobby: (s) => lobby.upsert(s),
    record: (m) => void recordMatch(db.app, m).catch((e) => console.error('写战绩失败', e)),
    settings,
  });
  rooms.set(id, r);
  return r;
}

// ---------- /api ----------

function lanUrls(): string[] {
  const out: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) out.push(`http://${a.address}:${PORT}`);
  }
  // 常见的家用网段排前面
  const rank = (u: string) => (u.includes('//192.168.') ? 0 : u.includes('//10.') ? 1 : u.includes('//172.') ? 2 : 3);
  return out.sort((a, b) => rank(a) - rank(b));
}

const backend: Backend = {
  secret,
  pbkdf2Iterations: 20000,
  db: db.app,
  rateLimit: async (key, max) => lobby.rateLimit(key, max),
  async createRoom(o) {
    const created = await lobby.createRoom({ name: o.name, host: o.host.name, private: o.private, seats: o.config.seats });
    getRoom(created.id, true)!.core.init({ ...created, name: o.name, private: o.private, host: o.host, config: o.config });
    return created;
  },
  lookup: async (code) => lobby.lookup(code),
  replayData: async (id) => getRoom(id)?.core.replayData() ?? null,
  // 调试账号 admin / admin：局域网里的人也能登，不想要就用 TALISMAN_DEBUG=0 启动
  debug: process.env.TALISMAN_DEBUG !== '0',
  info: () => ({ local: true, urls: lanUrls() }),
};

function toHeaders(h: IncomingHttpHeaders): Headers {
  const out = new Headers();
  for (const [k, v] of Object.entries(h)) {
    if (v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) out.append(k, x);
  }
  return out;
}

const urlOf = (req: IncomingMessage) => `http://${req.headers.host || 'localhost'}${req.url || '/'}`;

async function readAll(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks);
}

async function sendResponse(res: ServerResponse, r: Response) {
  const headers: Record<string, string | string[]> = {};
  r.headers.forEach((v, k) => {
    if (k !== 'set-cookie') headers[k] = v;
  });
  const cookies = r.headers.getSetCookie();
  if (cookies.length) headers['set-cookie'] = cookies;
  res.writeHead(r.status, headers);
  res.end(Buffer.from(await r.arrayBuffer()));
}

async function api(req: IncomingMessage, res: ServerResponse, path: string) {
  const method = req.method || 'GET';
  const body = method === 'GET' || method === 'HEAD' ? undefined : await readAll(req);
  const request = new Request(urlOf(req), { method, headers: toHeaders(req.headers), body: body ? new Uint8Array(body) : undefined });
  let r: Response;
  try {
    r = await handleApi(request, backend, path, req.socket.remoteAddress || 'local');
  } catch (e) {
    console.error(e);
    r = fail('服务器开小差了，请稍后再试', 500);
  }
  await sendResponse(res, r);
}

// ---------- 静态文件 ----------

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req: IncomingMessage, res: ServerResponse, path: string) {
  let file = resolve(DIST, '.' + decodeURIComponent(path));
  if (file !== DIST && !file.startsWith(DIST + sep)) {
    res.writeHead(403).end();
    return;
  }
  const isFile = (f: string) => existsSync(f) && statSync(f).isFile();
  if (!isFile(file)) {
    // SPA：没有扩展名的路径回退到 index.html
    if (extname(path)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    file = join(DIST, 'index.html');
  }
  const immutable = path.startsWith('/assets/');
  res.writeHead(200, {
    'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': statSync(file).size,
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
}

// ---------- HTTP + WebSocket ----------

const server = createServer();
type Mw = (req: IncomingMessage, res: ServerResponse, next: () => void) => void;
let devMiddleware: Mw | null = null;

server.on('request', (req, res) => {
  const path = new URL(urlOf(req)).pathname;
  if (path.startsWith('/api/')) return void api(req, res, path);
  if (path.startsWith('/ws/')) return void res.writeHead(426).end('需要 WebSocket');
  if (devMiddleware) return devMiddleware(req, res, () => res.writeHead(404).end());
  serveStatic(req, res, path);
});

const wss = new WebSocketServer({ noServer: true });

const reject = (socket: import('node:stream').Duplex, status: string) => {
  socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
};

server.on('upgrade', async (req, socket, head) => {
  const path = new URL(urlOf(req)).pathname;
  if (!path.startsWith('/ws/')) return; // 其他升级请求（开发模式下 vite 热更新）不归这里管
  const target = wsTarget(path);
  const user = await currentUser(new Request(urlOf(req), { headers: toHeaders(req.headers) }), secret!);
  if (!target) return reject(socket, '404 Not Found');
  if (!user) return reject(socket, '401 Unauthorized');
  if (target.kind === 'lobby') {
    wss.handleUpgrade(req, socket, head, (ws) => {
      lobbySocks.add(ws);
      ws.on('message', (d) => {
        const s = d.toString();
        if (s === 'ping') ws.send('pong');
        else lobby.message(ws as LobbySock, s);
      });
      ws.on('close', () => lobbySocks.delete(ws));
      ws.on('error', () => ws.terminate());
      lobby.opened(ws);
    });
    return;
  }
  const room = getRoom(target.id);
  // 座位外观（称号、边框、底座）：每次连上都从账号读一次
  const look = room && !user.guest ? await seatLookOf(db.app, user.id) : undefined;
  const att = room?.core.accept(user, look);
  if (!room || !att) return reject(socket, '404 Not Found');
  wss.handleUpgrade(req, socket, head, (ws) => {
    const sock = new NodeSock(ws, att);
    room.socks.add(sock);
    ws.on('message', (d) => {
      sock.lastRx = Date.now();
      const s = d.toString();
      if (s === 'ping') ws.send('pong');
      else room.core.message(sock, s);
    });
    ws.on('close', () => {
      if (room.socks.delete(sock)) room.core.closed(sock);
    });
    ws.on('error', () => ws.terminate());
    room.core.opened(sock);
  });
});

// 半开连接（手机锁屏、断 Wi-Fi）不会触发 close：客户端每 12 秒发一次 ping，26 秒没动静就断掉，好让掉线托管及时生效
setInterval(() => {
  const dead = Date.now() - 26000;
  for (const r of rooms.values()) for (const s of r.socks) if (s.lastRx < dead) s.ws.terminate();
}, 5000).unref();

if (args.dev) {
  // 开发模式：vite 以中间件方式挂在同一个端口上，热更新走同一个 HTTP 服务
  process.env.TALISMAN_LOCAL = '1';
  const { createServer: createVite } = await import('vite');
  // configLoader: 'runner'：不往 node_modules/.vite-temp 写临时文件，免得 tsx watch 反复重启
  const vite = await createVite({ root: ROOT, configLoader: 'runner', server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
  devMiddleware = vite.middlewares as unknown as Mw;
} else if (!existsSync(join(DIST, 'index.html'))) {
  console.error(`找不到前端构建产物 ${DIST}/index.html，请先运行 npm run local（会自动构建）`);
  process.exit(1);
}

server.listen(PORT, args.host, () => {
  const lines = [`圣符国度 本地服务已启动${args.dev ? '（开发模式）' : ''}`, `  本机：    http://localhost:${PORT}`];
  const lan = lanUrls();
  for (const u of lan) lines.push(`  局域网：  ${u}`);
  if (!lan.length) lines.push('  （没有检测到局域网地址，只能本机访问）');
  lines.push(`  数据目录：${resolve(args.data!)}`, '按 Ctrl+C 停止');
  console.log(lines.join('\n'));
});

const stop = () => {
  server.close();
  for (const w of wss.clients) w.terminate();
  db.db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
