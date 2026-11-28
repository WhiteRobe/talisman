# 圣符国度（Talisman 修订第四版）网页复刻

非商业的爱好者复刻，仅供自娱。Talisman 的名称、规则文字与版图美术版权归 Games Workshop 及其授权方所有；本仓库不包含版图扫描图和卡牌插画（它们只在部署时随静态资源上传）。

## 功能
- 完整基础游戏：49 格版图、14 名角色、104 张冒险牌、24 张法术牌、28 张购买牌、护符、蟾蜍、术士任务、谕令王冠。
- 单机 / 同屏热座：2–6 人，任意座位可设为 AI，存档在浏览器本地。
- 在线：建房、房间码、AI 补位、掉线 AI 托管、观战、聊天、战绩。
- 可选规则：三选一选角、战利品兑换点数、开局额外属性、先到王冠者胜。

## 技术
- Vite + Preact 前端；规则引擎是纯 TypeScript 生成器，前后端共用，对局可由种子 + 选择历史重建。
- Cloudflare Workers（静态资源 + API）、Durable Objects（大厅、每局一个对局对象，SQLite 存储）、D1（用户、战绩）、Workers AI（离线生成插画）。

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

## 插画
`scripts/artgen/` 用 Workers AI（flux-2-klein）按 `prompts.json` 生成插画，原图放 `art-src/`，压缩后放 `public/art/`，两者都不进 git。免费额度每天大约能生成 40–140 张。

## 文档
- `docs/PLAN.md` 计划；`docs/research-*.md` 规则与卡牌调研；`docs/rulings.md` 裁定记录。
