// 按顺序执行生图队列文件（默认 scripts/artgen/queue-tonight.txt）：每行一条 shell 命令，# 开头和空行跳过。
// 用法：npx tsx scripts/artgen/run-queue.ts [队列文件] [--dry-run] [--status] [--reset]
//   - 每条命令跑完（退出码 0）记进 art-src/queue-progress.json（按命令原文记，不提交）；下次再跑从没完成的那条继续。
//   - 退出码 3 = Codex 额度用尽：立刻停下，打印 os.tmpdir()/codex-artgen-limit.txt 里的重置时间，本脚本也以 3 退出；额度重置后原样重跑即可。
//   - 其他非 0 退出码：这条不记完成，接着跑下一条，最后以 1 退出（下次重跑会补这条）。
//   - --dry-run：给每条没完成的命令追加 --dry-run 执行，只看批次划分，不调 Codex、不记进度。
//   - --status：只列出每条命令的完成情况；--reset：清掉这个队列文件的进度。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const PROGRESS = 'art-src/queue-progress.json';
const LIMIT_FILE = join(tmpdir(), 'codex-artgen-limit.txt');

/** 队列文件里的命令（去掉注释和空行） */
export const parseQueue = (text: string) => text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

/** 从 codex 的原始输出里找额度重置时间（和 codex-artgen 的写法一致） */
export function resetTime(text: string): string | null {
  const at = text.match(/try again at ([^.\n]+)/i)?.[1];
  if (at) return at.trim();
  const ts = text.match(/\\?"resets_at\\?":\s*(\d+)/)?.[1];
  return ts ? new Date(Number(ts) * 1000).toLocaleString() : null;
}

type Progress = Record<string, Record<string, string>>;
const load = (): Progress => (existsSync(PROGRESS) ? (JSON.parse(readFileSync(PROGRESS, 'utf8')) as Progress) : {});
const save = (p: Progress) => {
  mkdirSync('art-src', { recursive: true });
  writeFileSync(PROGRESS, JSON.stringify(p, null, 1) + '\n');
};

function main(argv: string[]): number {
  const dry = argv.includes('--dry-run');
  const file = argv.find((a) => !a.startsWith('--')) ?? 'scripts/artgen/queue-tonight.txt';
  if (!existsSync(file)) { console.error(`没有队列文件 ${file}`); return 1; }
  const cmds = parseQueue(readFileSync(file, 'utf8'));
  const prog = load();
  const done = (prog[file] ??= {});
  if (argv.includes('--reset')) { delete prog[file]; save(prog); console.log(`已清掉 ${file} 的进度`); return 0; }
  if (argv.includes('--status')) {
    cmds.forEach((c, i) => console.log(`${done[c] ? `✔ ${done[c]}` : '· 未完成'}  #${i + 1} ${c}`));
    return 0;
  }
  let failed = 0;
  for (const [i, cmd] of cmds.entries()) {
    if (done[cmd] && !dry) { console.log(`\n[${i + 1}/${cmds.length}] 已完成（${done[cmd]}），跳过：${cmd}`); continue; }
    const run = dry ? `${cmd} --dry-run` : cmd;
    console.log(`\n[${i + 1}/${cmds.length}] ${run}`);
    const r = spawnSync('sh', ['-c', run], { stdio: 'inherit' });
    const code = r.status ?? 1;
    if (dry) continue;
    if (code === 0) {
      done[cmd] = new Date().toISOString();
      save(prog);
    } else if (code === 3) {
      const raw = existsSync(LIMIT_FILE) ? readFileSync(LIMIT_FILE, 'utf8') : '';
      console.log(`\nCodex 额度用尽，停在第 ${i + 1} 条。额度重置时间：${resetTime(raw) ?? '未知'}（原始输出：${LIMIT_FILE}）`);
      console.log(`重置后重跑 npx tsx scripts/artgen/run-queue.ts ${file} 会从这一条继续。`);
      return 3;
    } else {
      failed++;
      console.error(`第 ${i + 1} 条退出码 ${code}，不记完成，继续下一条`);
    }
  }
  if (dry) return 0;
  console.log(failed ? `\n队列跑完，有 ${failed} 条没成功（重跑会补）` : '\n队列全部完成');
  return failed ? 1 : 0;
}

if (process.argv[1]?.endsWith('run-queue.ts')) process.exit(main(process.argv.slice(2)));
