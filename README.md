<div align="center">

# 圣符国度

**Talisman 修订第四版 · 网页复刻**

在浏览器里玩完整的《圣符国度》：16 个扩展、69 名角色、1600 多张牌，
和 AI 打、和朋友轮流用一台设备打、或者开房间联机，也能在家里的局域网一条命令开服。

![TypeScript](https://img.shields.io/badge/TypeScript-全栈-3178c6?logo=typescript&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-+signals-673ab8?logo=preact&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20·%20DO%20·%20D1-f38020?logo=cloudflare&logoColor=white)
![Node](https://img.shields.io/badge/本地模式-Node%2022.13+-5fa04e?logo=node.js&logoColor=white)
![Tests](https://img.shields.io/badge/测试-900+-2ea043)
![License](https://img.shields.io/badge/License-MIT-lightgrey)

<img src="docs/screenshots/panorama.webp" alt="全景：主版图和四块扩展版图摆在桌上" width="900">

<sub>全景模式：主版图 + 地下城、城市、高地、林地四块扩展版图（重绘画风「晨雾」）</sub>

</div>

> 非商业的爱好者复刻，仅供自娱。Talisman 的名称、规则与原版美术版权归 Games Workshop 及其授权方所有。
> 仓库里有代码和游戏运行要用的全部图片（`public/art/`，约 100 MB），拉下来就能跑；生成用的原图不在仓库里，详见文末「美术资源」。

---

## 目录

- [一、产品展示](#一产品展示)
  - [能玩什么](#能玩什么)
  - [看一眼](#看一眼)
  - [重绘版图](#重绘版图)
  - [好玩的细节](#好玩的细节)
- [二、技术方案](#二技术方案)
  - [整体架构](#整体架构)
  - [规则引擎](#规则引擎)
  - [AI](#ai)
  - [前端](#前端)
  - [服务端与联机](#服务端与联机)
  - [美术流水线](#美术流水线)
  - [性能](#性能)
- [三、部署与开发](#三部署与开发)
  - [本地部署（局域网联机，最简单）](#本地部署局域网联机最简单)
  - [部署到 Cloudflare](#部署到-cloudflare)
  - [开发](#开发)
  - [美术资源](#美术资源)
- [文档索引](#文档索引)

---

## 一、产品展示

### 能玩什么

| | |
|---|---|
| 🗺️ **完整规则** | 基础游戏 + 15 个扩展：收割者、地下城、冰霜之地、城市、高地、林地、圣池、血月、火焰之地、先驱者、龙、大灾变、冥界、深渊国度、促销卡；35 种结局 |
| 🧙 **69 名角色 · 1663 张牌** | 每张牌、每个角色都有专属插画，规则文字逐张核对过中文翻译 |
| 🤖 **AI 对手** | 新手 / 冒险者两档；按真实胜率决定打不打、要不要花命运重掷；对优化前的版本胜率约 69% |
| 👥 **三种玩法** | 单机（和 AI）· 同屏轮流（一台设备几个人）· 在线房间（邀请链接 / 二维码，AI 补位，掉线 AI 代打） |
| 🏠 **局域网开服** | 一条命令在自己电脑上开服，同一 Wi-Fi 的手机、平板直接用浏览器加入，完全离线 |
| 🎓 **新手友好** | 3 章剧本教学、图文规则手册、术语悬停解释、战斗胜率提示、推荐选项、落点风险预览 |
| 🏆 **成就与外观** | 登录后记录成就和战绩，解锁骰子皮肤、卡背、版图画风、头像框、称号、击杀特效…… |
| 🪙 **金冠币、每日任务、排行榜** | 打完对局按胜负和表现拿金冠币，每天三个任务额外奖励；商店买商店专属外观和替换立绘；胜场、击败、成就点数、金冠币四张排行榜 |
| 💾 **存档、悔棋与回放** | 本地存档导入导出；单机随时悔一步（Ctrl / ⌘ + Z）；每局都能按「种子 + 选择」完整回放 |

### 看一眼

<table>
<tr>
<td width="50%"><img src="docs/screenshots/home.webp" alt="首页"><br><sub><b>首页</b>：单机、在线、教学关；右下图鉴和规则手册，右上角头像进「我的」</sub></td>
<td width="50%"><img src="docs/screenshots/pick-character.webp" alt="选角色"><br><sub><b>选角色</b>：三选一，属性、出发地、阵营、能力都在卡上</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/board-closeup.webp" alt="对局"><br><sub><b>对局</b>：重绘版图 + 细金格线与中文名牌，左边角色状态、右边日志、下方行动托盘</sub></td>
<td><img src="docs/screenshots/compendium.webp" alt="图鉴"><br><sub><b>图鉴</b>：按扩展和种类浏览全部牌和角色</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/manual.webp" alt="规则手册"><br><sub><b>规则手册</b>：会翻页的书，配插画和例子</sub></td>
<td><img src="docs/screenshots/settings.webp" alt="设置"><br><sub><b>设置</b>：动画、特效逐项调强度，一键性能 / 标准 / 华丽预设</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/vault.webp" alt="宝库"><br><sub><b>宝库</b>：所有外观奖励，拿到的写明什么时候、从哪来，没拿到的写怎么拿</sub></td>
<td><img src="docs/screenshots/achievements.webp" alt="成就"><br><sub><b>成就</b>：手绘奖章、分类、稀有度、进度和奖励预览</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/shop.webp" alt="商店"><br><sub><b>商店</b>：打完对局拿金冠币，每日任务和今日精选，买骰子、卡背、特效、替换立绘</sub></td>
<td><img src="docs/screenshots/leaderboard.webp" alt="排行榜"><br><sub><b>排行榜</b>：胜场、击败、成就点数、金冠币四张榜，前三名上领奖台</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/look.webp" alt="装扮"><br><sub><b>装扮</b>：设置里从拥有的外观中挑着换上，带当场示范</sub></td>
<td></td>
</tr>
</table>

### 重绘版图

所有版图都用 AI 按原版布局整块重绘过一遍，默认就用重绘版；三种光线季节作为成就奖励解锁（「经典」原版扫描图要在设置 → 装扮里手动选）：

<div align="center">
<img src="docs/screenshots/board-styles.webp" alt="主版图三档画风：晨雾、暖阳、秋色" width="900">
<br><sub>主版图的三档画风：🌫️ 晨雾（默认）· ☀️ 暖阳 · 🍂 秋色</sub>
<br><br>
<img src="docs/screenshots/expansion-boards.webp" alt="林地、城市、地下城、高地、龙之塔" width="900">
<br><sub>林地 · 城市 · 地下城 · 高地 · 龙之塔</sub>
</div>

经典版图每格插画的「地面」都朝版图外缘，重绘时也保持这一点：把 L 形 / 环形版图展开成长横条让 AI 按正常重力画，再用网格变形弯回去，于是竖臂的地面朝外、拐角斜着向外放射。龙之国度、大灾变这类覆盖规则，也在重绘版图上局部重画了被换掉的地点。做法见 [`docs/BOARD-REDRAW.md`](docs/BOARD-REDRAW.md)。

### 好玩的细节

- **动画都能调**：3D 掷骰、卡牌飞入、战斗过场、昼夜光影、天气、版图视差……设置里逐项调强度；卡顿时自动降一档。
- **配乐是实时合成的**：中世纪风格的鲁特琴、竖笛、风笛和合唱，全部用 Web Audio 现场合成、没有音频文件；按区域换曲，战斗时加鼓点、有人登上王冠时转紧张、只剩 1 条命时有心跳。
- **AI 回合一步步播**：AI 想的时候有「思考中」气泡，每个动作都看得清；也可以一档「无动画」直接跳过。
- **跟你有关的结果要点一下才消失**：战斗结算、抽到的牌不会一闪而过（选项里可改成自动消失）。
- **看得懂局势**：悬停任何格子看规则和落点风险，战斗前给出胜率，推荐选项会亮起来。

---

## 二、技术方案

### 整体架构

```text
               ┌──────────────────────── 浏览器 ────────────────────────┐
               │  Preact + signals UI   ←  视图（GameView，按座位脱敏）   │
               │        │ 本地对局：直接跑引擎     在线对局：WebSocket ↓  │
               └────────┼──────────────────────────────────────┼─────────┘
                        ▼                                      ▼
   src/engine  规则引擎（纯 TypeScript，生成器 + Decision）   src/server  房间 / 大厅 / API（与平台无关）
   src/ai      启发式 AI（同一套估值给「推荐选项」用）          ├─ src/worker  Cloudflare：Workers + Durable Objects + D1
   src/data    牌、角色、版图数据                              └─ src/local   Node：http + ws + node:sqlite（局域网开服）
```

- **一份引擎，到处运行**：引擎是纯函数式的 TypeScript，浏览器、Cloudflare Worker、Node 本地服务、测试、AI 自对弈脚本用的都是同一份代码。
- **服务端权威**：在线对局里引擎只在服务端跑，客户端拿到的是按座位脱敏的视图（看不到别人的牌堆顺序、暗置的牌）。
- **平台无关**：房间、大厅、账号、战绩逻辑都在 `src/server/`，通过一个很薄的存储接口接到 Cloudflare（Durable Objects + D1）或 Node（SQLite）。

### 规则引擎

`src/engine/`

- **生成器驱动**：每段规则写成 generator，需要玩家拍板时 `yield` 一个 `Decision`（选项、提示、是否可选响应）；外部给出选择后继续往下跑。复杂的连锁结算（遭遇 → 战斗 → 重掷 → 法术打断 → 战利品）写起来就像顺序代码。
- **种子随机 + 回放**：所有随机都来自带种子的 RNG，一局完全由「种子 + 选择序列」决定。存档、断线重连、回放、悔棋都基于重放实现；`ENGINE_VERSION` 标记引擎行为版本，旧回放会提示版本不符。
- **扩展插件化**：`REG` 注册表提供几十个钩子（遭遇前后、掷骰后、命运重掷后、抽牌前、结局判定……），每个扩展是 `src/engine/packs/` 下的一个文件，只往钩子里挂自己的规则。
- **纯函数工具**：战斗胜率 `odds.ts` 与引擎结算逐项穷举对拍；`view.ts` 生成脱敏视图。

### AI

`src/ai/` · 详见 [`docs/AI.md`](docs/AI.md)

- 启发式估值 + 一步前瞻：移动看落点的期望价值（敌人按真实胜率、抽牌按各区牌堆构成、离长期目标的距离）；战斗、灵能战斗、PvP、命运重掷都用 `fightOdds` 算期望收益。
- 长期目标：拿护符 → 够强就过哨兵桥 → 闯内域 → 登王冠；有对手抢先时调整节奏，避免原地回血拖死整局。
- **用数据调参**：`scripts/ai-bench.ts` 让新 AI 和基线对打（座位轮换、种子固定可复现），统计胜率置信区间、轮数、僵局率和一组「犯傻指标」（明知打不过还打、1 条命进危险格、来回绕圈……）。当前版本对优化前基线：基础版 2000 局胜率 68.7%，各扩展组合 61–75%。

### 前端

`src/client/`

- **Preact + @preact/signals**，没有其他运行时依赖；版图是 SVG + 若干 Canvas 特效层（粒子、天气、光晕），镜头支持跟随 / 锁定 / 全景，触摸板捏合以指针为中心、每帧只提交一次。
- **动画时序**：所有对局动画排进一条队列（`fx/timing.ts`），倍速统一缩放；轮到自己需要决定时自动暂停 AI 动画。
- **设置**：动画 / 特效每项 0–1 强度 × 大类总强度（`fxlevel.ts`），三档预设；版图画风、配乐、界面缩放、结果停留方式等都可调。
- **音频**：`src/client/sound/` 程序合成（Karplus-Strong 拨弦、多声部失谐合唱、程序生成冲激响应的卷积混响），分段作曲 + 动态分层，首屏不加载。
- **离线**：Service Worker 缓存静态资源与插画（插画先用缓存、后台按 ETag 更新）。

### 服务端与联机

`src/server/` · `src/worker/` · `src/local/`

- **Cloudflare**：Workers 托管静态资源和 API；`LobbyDO` 一个大厅对象、`GameDO` 每局一个对象（自带 SQLite 存选择历史）；D1 存账号、成就、战绩、外观。
- **房间**：房间码 / 邀请链接 / 局域网二维码；AI 补位；可设决策限时（超时 AI 代选）；真人掉线超过 20 秒由 AI 代打，回来自动交还；观战、聊天。
- **账号**：PBKDF2 存密码、HMAC 签名会话；游客能玩但不记成就。成就在对局的关键节点上报、服务端校验。

### 美术流水线

`scripts/artgen/` · 详见 [`docs/ART.md`](docs/ART.md)、[`docs/BOARD-REDRAW.md`](docs/BOARD-REDRAW.md)

- 卡牌插画、角色立绘、立牌、图标、卡背、徽章、纹理、版图重绘都由脚本批量生成：清单（`prompts.json` / `ui-assets.json` / `board-assets.json`）→ Codex 生图（也支持 Workers AI）→ 后处理（抠图、裁切、压缩成 webp、缩略图、低清预览图）→ 自动生成 `art-manifest.ts`。
- 每张图登记来源（`provenance.json`）；有全量自查记录（`docs/ART-AUDIT.md`）。
- 版图重绘：去掉原版文字框的参考图 + 地形布局示意图 → 展开横条分段生成（后一段带前一段末尾续画）→ 拼接 → 网格变形弯回原版图坐标，格线和名牌由代码画，所以点击区永远对齐。

### 性能

详见 [`docs/PERF.md`](docs/PERF.md)

- 按页面拆包：首页首屏 JS 约 190 KB（拆包前 1.76 MB）；对局、图鉴、手册、宝库等按需加载，首页空闲时预取对局模块。
- 版图大图先显示约 20 KB 的低清图再换高清；开局后按本局扩展预取会用到的图。
- 特效层离屏 / 页面隐藏时停止；帧时间持续超标时自动降低特效强度（不改玩家设置，可关）。

---

## 三、部署与开发

> 需要 **Node 22.13+**（本地模式用到内置的 `node:sqlite`）。

### 本地部署（局域网联机，最简单）

不需要任何云账号，在自己电脑上开服，同一 Wi-Fi 下的设备用浏览器打开就能玩：

```bash
git clone <本仓库>
cd talisman
npm install
npm run local                     # 构建前端并启动，默认监听 0.0.0.0:8787
```

启动后终端会打印本机和局域网地址（例如 `http://192.168.1.23:8787`）。房间页有邀请链接和二维码，本机用 localhost 打开时会自动换成局域网地址。

本地部署自带调试账号：用户名 `admin`、密码 `admin` 登录后，「我的」页右上角有 🛠 调试开关，可以一键或逐件解锁 / 清除成就和外观、加金冠币、清空账号。局域网里的人也能登这个账号，不想要就用 `TALISMAN_DEBUG=0 npm run local` 启动；线上 Cloudflare 部署没有这个账号。

| 参数 | 作用 |
|---|---|
| `--port 9000` | 换端口 |
| `--host` | 监听地址 |
| `--data <目录>` | 数据目录（默认 `data/`） |
| `--proxy-ms 20000` | 掉线多久由 AI 代打 |
| `--ai-delay 700` | AI 每步的间隔 |

- 数据（账号、战绩、房间、回放）存在 `data/talisman.sqlite`，删掉即清空；会话密钥首次启动时自动生成。
- 页面、插画、音乐都从本机加载，不访问外网。插画需要事先放进 `public/art/`（见下文「美术资源」）。
- macOS 第一次启动可能弹出「允许传入连接」，选允许；其他设备打不开时检查防火墙。

### 部署到 Cloudflare

需要一个 Cloudflare 账号（Workers 免费额度够用；Durable Objects 用的是 SQLite 后端）。

```bash
npm install
npx wrangler login

# 1. 建 D1 数据库，把输出里的 database_id 填进本地配置
npx wrangler d1 create talisman-db
cp wrangler.jsonc wrangler.local.jsonc        # 编辑 wrangler.local.jsonc，填入 database_id（这个文件不进 git）

# 2. 会话密钥（线上用 secret，本地开发用 .dev.vars）
npx wrangler secret put SESSION_SECRET -c wrangler.local.jsonc
echo "SESSION_SECRET=$(openssl rand -base64 32)" > .dev.vars

# 3. 建表（只追加式迁移）
npm run db:migrate

# 4. 构建并发布（会先根据 public/art 生成插画清单、检查包体）
npm run deploy
```

可调的环境变量在 `wrangler.jsonc` 的 `vars` 里：`AI_DELAY_MS`（AI 每步间隔）、`OFFLINE_PROXY_MS`（掉线多久 AI 代打）、`PBKDF2_ITERATIONS`。

### 开发

```bash
npm run dev                        # Vite + Cloudflare 本地模拟（需要先 npm run db:migrate:local）
npm run local:dev                  # 或者：本地模式开发，前后端热更新，同一个端口
npm test                           # 规则、引擎、AI、音频等 900+ 个测试
npm run build                      # 类型检查 + 构建 + 包体检查（首屏 JS ≤ 300 KB）
npm run sim 10 4 -- --city         # AI 自对弈冒烟（局数、人数、扩展开关）
npx tsx scripts/ai-bench.ts        # 新 AI 对基线的胜率评测
```

目录速览：

```text
src/
  engine/      规则引擎（packs/ 下每个扩展一个文件）
  ai/          AI 与评估函数
  data/        牌、角色、版图数据
  client/      前端（game/ 对局、pages/ 页面、settings/ 设置、sound/ 音频、cosmetics/ 外观……）
  server/      房间、大厅、账号、战绩（平台无关）
  worker/      Cloudflare 适配
  local/       Node 本地服务适配
  shared/      前后端共用（成就、奖励定义）
scripts/       生图、清单、自对弈、评测、性能测量
migrations/    D1 迁移
test/          vitest 测试
docs/          设计文档、调研、裁定记录
```

### 美术资源

- **游戏运行用的图都在仓库里**：`public/art/`（约 100 MB、3700 张 webp，带低清预览和缩略图），拉下代码后 `npm run local` 或 `npm run deploy` 就是完整的样子。
- **原图不在仓库里**：`art-src/`（约 11 GB 的 png 原图）只在重新加工时用，放在作者本机和备份里。
- **版图默认是重绘的风景**（晨雾 / 暖阳 / 秋色）。「经典」是原版版图扫描图，版权归 Games Workshop，只在设置 → 装扮里手动选择时才用。
- **自己重画**：有 Codex 账号的话，可以用 `scripts/artgen/` 按清单重新生成插画、图标、立牌等，命令见 [`docs/ART.md`](docs/ART.md)。生成后放进 `public/art/`，`npm run deploy` / `npm run local` 会自动更新插画清单。

---

## 文档索引

| 文档 | 内容 |
|---|---|
| [`docs/PLAN.md`](docs/PLAN.md) | 开发计划与进度 |
| [`docs/GLOSSARY.md`](docs/GLOSSARY.md) | 中文术语表（文案统一用词） |
| [`docs/rulings.md`](docs/rulings.md) | 规则裁定记录 |
| [`docs/expansions.md`](docs/expansions.md) | 各扩展实现说明 |
| [`docs/AI.md`](docs/AI.md) | AI 评测方法、改动与结果 |
| [`docs/PERF.md`](docs/PERF.md) | 性能基线、优化与测量方法 |
| [`docs/ART.md`](docs/ART.md) | 美术流水线 |
| [`docs/BOARD-REDRAW.md`](docs/BOARD-REDRAW.md) | 版图重绘方案 |
| [`docs/ART-AUDIT.md`](docs/ART-AUDIT.md) | 插画自查记录 |
| `docs/research-*.md` | 规则、卡牌、扩展调研 |

<div align="center"><sub>MIT License · 代码以 MIT 协议开源；游戏名称、规则与原版美术的权利归各自所有者</sub></div>
