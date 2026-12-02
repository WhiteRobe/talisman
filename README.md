# 圣符国度（Talisman 修订第四版）网页复刻

非商业的爱好者复刻，仅供自娱。Talisman 的名称、规则文字与版图美术版权归 Games Workshop 及其授权方所有；本仓库不包含版图扫描图和卡牌插画（它们只在部署时随静态资源上传）。

## 功能
- 完整基础游戏：49 格版图、14 名角色、104 张冒险牌、24 张法术牌、28 张购买牌、护符、蟾蜍、术士任务、谕令王冠。
- 单机 / 同屏热座：2–6 人，任意座位可设为 AI，存档在浏览器本地。
- 在线：建房、房间码 / 邀请链接 / 局域网二维码、AI 补位、掉线 20 秒 AI 代打（重连自动交还）、选择限时与倒计时、观战、聊天、战绩。
- 本地部署：一条命令在自己电脑上开服，局域网内的手机、平板、电脑直接用浏览器联机，完全离线可用。
- 可选规则：三选一选角、战利品兑换点数、开局额外属性、先到王冠者胜。

## 技术
- Vite + Preact 前端；规则引擎是纯 TypeScript 生成器，前后端共用，对局可由种子 + 选择历史重建。
- Cloudflare Workers（静态资源 + API）、Durable Objects（大厅、每局一个对局对象，SQLite 存储）、D1（用户、战绩）、Workers AI（离线生成插画）。
- 房间 / 大厅 / API 逻辑在 `src/server/`，与平台无关；`src/worker/`（Cloudflare）和 `src/local/`（Node 本地服务）各自只是一层薄适配。

## 开发
```bash
npm install
cp wrangler.jsonc wrangler.local.jsonc   # 填入自己的 D1 id
echo "SESSION_SECRET=$(openssl rand -base64 32)" > .dev.vars
npm run db:migrate:local
npm run dev
npm test           # 数据、引擎、AI 自对弈
npm run sim 10 4   # AI 自对弈冒烟
npm run deploy
```

## 本地部署（局域网联机，可离线）
需要 Node 22.13+（用到内置的 `node:sqlite`）。
```bash
npm install
npm run local                    # 构建前端并启动，默认监听 0.0.0.0:8787
npm run local -- --port 9000     # 换端口；其他参数：--host、--data、--proxy-ms（掉线多久 AI 代打，默认 20000）、--ai-delay
npm run local:dev                # 开发：vite 热更新 + 服务端改动自动重启，同一个端口
```
启动后终端会打印本机和局域网地址（如 `http://192.168.1.23:8787`），同一 Wi-Fi 下的设备用浏览器打开即可；房间页有邀请链接和二维码，本机用 localhost 打开时会自动换成局域网地址。
- 数据（账号、战绩、房间、回放）存在 `data/talisman.sqlite`，删掉即清空；会话密钥首次启动时自动生成并存在库里。
- 页面、插画（`public/art/`）、音乐（浏览器合成）都从本机加载，不访问外网。插画需要事先放进 `public/art/`，构建时会一起拷进 `dist/local/`。
- macOS 首次启动可能弹出“允许传入连接”，选允许；其他设备打不开时检查防火墙。

## 在线对局规则
- 掉线托管：真人断线超过 20 秒（线上改 `OFFLINE_PROXY_MS`，本地用 `--proxy-ms`），由 AI 临时代打，房间里提示“X 掉线，AI 代打中”；重连后自动交还。房主也可以让 AI 永久接管掉线的座位。
- 限时：房主在房间设置里选。主决策（默认 90 秒，可关）超时由 AI 代选；“是否发动 / 重掷 / 施放”这类可选响应（默认 20 秒，可关）超时按不发动处理。所有人都能看到“等待 X 选择…”和倒计时。房间里只有一位真人时不计时。
- 断线重连：客户端指数退避自动重连，重连后只补发缺的日志，不重放动画。

## 插画
`scripts/artgen/` 用 Workers AI（flux-2-klein）按 `prompts.json` 生成插画，原图放 `art-src/`，压缩后放 `public/art/`，两者都不进 git。免费额度每天大约能生成 40–140 张。
也可以用 Codex 生图（`scripts/artgen/codex-gen.ts`）；界面素材（图标、标记物、卡背、立牌）的清单是 `scripts/artgen/ui-assets.json`，运行方法见 `docs/ART.md`。

## 文档
- `docs/PLAN.md` 计划；`docs/research-*.md` 规则与卡牌调研；`docs/rulings.md` 裁定记录。
