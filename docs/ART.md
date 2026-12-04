# 美术素材与生图

插画和界面素材都不进 git：原图放 `art-src/`，网页用的 webp 放 `public/art/`。前端按 `src/client/art-manifest.ts`（由 `scripts/art-manifest.ts` 扫描生成）判断某张位图在不在，不在就用占位或手绘 SVG。

## 卡牌插画、角色立绘

- 清单：`scripts/artgen/prompts.json`（画风写在每条提示词开头）。
- Codex：`npx tsx scripts/artgen/codex-gen.ts [--jobs=4 --batch=6 --limit=10]`，输出 `public/art/{cards,characters}/<id>.webp` 和 `.t.webp` 缩略图。
- `--replace`：用 Codex 重画 `provenance.json` 里登记为 Workers AI 的图。

## 版图重绘素材

清单 `scripts/artgen/board-assets.json`（由 `scripts/artgen/board-manifest.ts` 生成），用法和渲染见 `docs/BOARD-REDRAW.md` 第 7 节：
`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json`，输出 `public/art/board-redraw/<版图>/<id>.webp`，原图 `art-src/board-redraw/`，参考图 `art-src/board-ref/`。

## 界面素材（图标、标记物、卡背、立牌）

清单：`scripts/artgen/ui-assets.json`，共 167 项：

| 类别 | 数量 | 画幅 → 输出 | 透明底 | 代码里的兜底 SVG |
|---|---|---|---|---|
| `icons` | 63 | 1:1 → 128px | 是 | `src/client/icons.tsx` 的 `ICON_DEFS`（`<Icon name>`、`<SvgIcon>`、CSS `var(--tli-<name>)`） |
| `tokens` | 14 | 1:1 → 160px | 是 | 同上的 `TOKEN_DEFS`：骰子面 `die1`–`die6`、命运标记、三色龙鳞、火焰、蛛网 |
| `backs` | 18 | 3:4 → 裁成 5:7，360px + 120px 缩略图 | 否 | `src/client/game/CardBack.tsx` 的 `BACKS`（少见牌堆借用相近卡背） |
| `standees` | 72 | 3:4 → 320px，底边对齐 | 是 | `src/client/game/Standee.tsx`：没有全身立牌图时用角色插画做竖牌；`fig_reaper` / `fig_werewolf` / `fig_harbinger` 是版图上的人偶（死神、狼人、先驱者），没图时用卡牌插画裁成拱顶竖牌（`FigureStandee`） |

输出到 `public/art/ui/<类别>/<id>.webp`。各类别的画风、画幅、宽度、是否抠底写在清单的 `kinds` 里，条目 id 和代码里的名字一一对应（`test/ui-assets.test.ts` 会检查）。

### 运行

```bash
# 先看分批计划（不调用 Codex）
npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/ui-assets.json --dry-run

# 全部画（已有 webp 的跳过；后台跑，日志看 /tmp/artgen-ui.log）
nohup npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/ui-assets.json > /tmp/artgen-ui.log 2>&1 &

# 只画一类 / 指定几张 / 先试两张 / 强制重画
npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/ui-assets.json --only icons --limit 2 --jobs 1
npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/ui-assets.json --only backs --ids adventure,spell --force

# 只重做后处理（调了抠图 / 裁切参数后，用 art-src/ui 里已有的原图重新出 webp）
npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/ui-assets.json --post-only --force
```

流程（`scripts/artgen/ui-gen.ts`）：

1. 按类别依次调用 `.agents/skills/codex-artgen`，每类一份临时清单（画风拼进提示词），原图 PNG 暂存 `art-src/ui/<类别>/<id>.png`。
2. 后处理（python3 + Pillow）：透明底的类别从四边泛洪去掉白底、按内容裁边；图标 / 标记补成正方形，立牌补成 132:190 的竖画布并让脚落在底边，卡背裁成 5:7；缩放后存 webp。
3. 登记来源（`provenance.json` 记为 `ui/<类别>/<id>`：codex），刷新 `art-manifest.ts` 的 `ART_UI`。

Codex 额度用尽时退出码为 3，已画好的照常后处理；额度重置后用同一条命令重跑，会从没画的接着画。

### 立牌要和卡面是同一个人物

- 类别可以配 `ref`（参考图路径模板，`{id}` 换成条目 id，取第一个存在的文件）、`refNote`（参考图说明）、`batch`（每批张数）；条目可以带 `ref`（覆盖类别的）和 `traits`（关键特征，拼在提示词后面）。
- `standees` 自动附同一角色的卡面原图（`art-src/characters/<id>.trim.png` 优先），要求“画同一个人物，只改成全身站姿、纯白底”；人偶立牌在条目 `ref` 里指定 `FIGURE_LOOK.art` 那张卡牌插画。替换立绘（`prompts.json` 的 `<id>_<变体>`）以原角色卡面为参考。
- 卡面重画了，立牌要跟着重画：`--force --force-before <ISO 时间> --ids a,b`，只重画原图早于这个时间的，中断后重跑不重复画。
- 排查记录和今晚的队列见 `docs/ART-AUDIT.md`；队列文件 `scripts/artgen/queue-tonight.txt`，`npx tsx scripts/artgen/run-queue.ts [--dry-run|--status|--reset]` 按顺序执行，额度用尽就停下并打印重置时间，下次从没完成的那条继续（进度在 `art-src/queue-progress.json`）。

### 前端接入

- `src/client/ui-art.ts`：`hasUi(kind, id)` / `uiArt(kind, id)`。
- 图标：`<Icon name="str" />`；版图 SVG 里 `<SvgIcon name="fire_token" x y size />`；CSS 里 `var(--tli-enemy)`。有位图自动用位图。
- 卡背：`<CardBack deck="adventure" />`、`backUrl(deck)`。
- 牌堆架：`game/DeckRail.tsx` 挂在版图左上角，每摞带 `data-deck`（`adventure`、`spell`、`talisman`、`purchase`、`quest`、`dungeon`、`city`、`highland`、`woodland`、`harbinger`、`nether`、`dragon`、`denizen`）、`data-decks`（实际牌堆 id）、`data-count`。飞牌动画可用 `deckAnchor(cardId 或牌堆 id)` 取起点元素，`pileOf()` 把牌映射到牌堆架上的那一摞。架子收起时元素仍在（不可见）。
- 立牌棋子：默认立牌；右下角齿轮里的“棋子：立牌 / 圆形”切换（`prefs.tokenStyle`）。同格摆放见 `game/pieces.ts` 的 `tokenSlot`。

## 后续绘制计划：所有角色多套立绘（2026-12-04 排期）

用户要求：69 个角色每个都要有多套替换立绘，包括 13 个扩展（DLC）的 55 个角色（目前只有基础版 12 个角色共 20 套：成就解锁 12 套 + 商店 8 套，扩展角色一套都没有）。

- **顺序**：扩展角色优先（现在完全没有），再补基础版没凑够两套的。宝库「立绘」页已按扩展列出全部 69 人，没画好的位置显示「🎨 绘制中」。

- **目标**：每个角色至少 2 套变体（夜战 / 黄金 / 伤痕 / 雪原 / 王庭里挑和角色气质相符的两种，必要时新增变体主题），共约 118 张。
- **解锁方式**：一套挂「用这个角色赢 3 局」（charwins），一套进商店（传说档）；基础版 14 人另可加点数档位款。
- **做法**：沿用 `src/shared/rewards.ts` 的变体定义（`VARIANT_ZH`、成就款 / 商店款两个构造函数），提示词照现有变体写法、以原卡面 `art-src/characters/<id>.trim.png` 为参考图；`codex-gen.ts --ids <角色>_<变体>,... --batch 4`。商店款没画好时显示「🎨 绘制中」不能买，成就款没画好时用默认立绘，所以可以分批上线。
- **额度**：约 4 张 / 6 分钟，一晚额度大约够 40–60 张，分 2–3 晚画完；每批画完按 `docs/ART-AUDIT.md` 的方法核对「是同一个人」。
- **进度（2026-12-05）**：第二批 118 张一次画完（72 分钟，2 路 × 每批 4 张），已逐张核对是同一个人并上线。现在 69 个角色每人至少两套。
