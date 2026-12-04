# python3 scripts/perf/trace.py <agent-browser profiler 存下的 trace.json> [显示前 N 个] [查谁调用了这些函数,逗号分隔] [包含时间前 N 个]
# 汇总主线程事件耗时、CPU profile 的自身时间；可选列出某些函数的调用方、按包含时间排序（看哪个组件重绘最费）
import json, sys, collections
d = json.load(open(sys.argv[1]))
ev = d['traceEvents']
main = {e['tid'] for e in ev if e.get('name') == 'thread_name' and e['args'].get('name') == 'CrRendererMain'}
# 1) 主线程上的事件耗时（X 事件，按名字汇总自身+子；只看常见顶层类别）
agg = collections.Counter()
for e in ev:
    if e.get('tid') in main and e.get('ph') == 'X' and 'dur' in e:
        agg[e['name']] += e['dur']
print('-- main thread event totals (ms)')
for k, v in agg.most_common(18):
    print(f'{v/1000:9.1f}  {k}')
# 2) CPU profile 自身时间
nodes = {}
samples = []
deltas = []
for e in ev:
    if e.get('name') == 'ProfileChunk':
        c = e['args']['data'].get('cpuProfile', {})
        for n in c.get('nodes', []):
            nodes[n['id']] = n
        samples += c.get('samples', [])
        deltas += e['args']['data'].get('timeDeltas', [])
selft = collections.Counter()
for s, dt in zip(samples, deltas):
    n = nodes.get(s)
    if not n: continue
    cf = n['callFrame']
    key = f"{cf.get('functionName') or '(anon)'}  {cf.get('url','').split('/')[-1]}:{cf.get('lineNumber',0)+1}"
    selft[key] += dt
tot = sum(selft.values())
print(f'-- cpu profile self time (total {tot/1000:.0f} ms)')
for k, v in selft.most_common(int(sys.argv[2]) if len(sys.argv) > 2 else 30):
    print(f'{v/1000:8.1f}  {k}')
if len(sys.argv) > 3:
    parent = {}
    for n in nodes.values():
        for c in n.get('children', []):
            parent[c] = n['id']
        if 'parent' in n:
            parent[n['id']] = n['parent']
    want = sys.argv[3].split(',')
    for w in want:
        cnt = collections.Counter()
        for s, dt in zip(samples, deltas):
            n = nodes.get(s)
            if not n or n['callFrame'].get('functionName') != w: continue
            chain = []
            p = parent.get(n['id'])
            while p and len(chain) < 4:
                cf = nodes[p]['callFrame']; chain.append(f"{cf.get('functionName') or '(anon)'}:{cf.get('url','').split('/')[-1]}:{cf.get('lineNumber',0)+1}")
                p = parent.get(p)
            cnt[' <- '.join(chain)] += dt
        print('-- callers of', w)
        for k, v in cnt.most_common(8):
            print(f'{v/1000:8.1f}  {k}')
if len(sys.argv) > 4:
    inc = collections.Counter()
    for s, dt in zip(samples, deltas):
        seen = set(); p = s
        while p:
            n = nodes.get(p)
            if not n: break
            cf = n['callFrame']; k = f"{cf.get('functionName') or '(anon)'} {cf.get('url','').split('/')[-1]}:{cf.get('lineNumber',0)+1}"
            if k not in seen: seen.add(k); inc[k] += dt
            p = parent.get(p)
    print('-- inclusive')
    for k, v in inc.most_common(int(sys.argv[4])):
        if '(root)' in k or '(program)' in k or '(idle)' in k: continue
        print(f'{v/1000:8.1f}  {k}')
