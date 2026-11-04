"""Builder concurrency, critical path, serial-queue cost, time-to-visible."""
import datetime as dt
import glob
import json
import os
import sys

D = sys.argv[1]          # session dir (with subagents/)
IV = json.load(open(sys.argv[2]))  # intervals from buckets.py


def ts(s):
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00'))


# builders: first/last line of each frontend-builder transcript
B = []
for f in glob.glob(D + '/subagents/*.jsonl'):
    meta = json.load(open(f[:-6] + '.meta.json'))
    if meta.get('agentType') != 'frontend-builder':
        continue
    T = []
    out = 0
    steps = 0
    tool = 0.0
    pend = {}
    seen = {}
    for line in open(f):
        d = json.loads(line)
        if d.get('type') not in ('user', 'assistant') or 'timestamp' not in d:
            continue
        t = ts(d['timestamp'])
        T.append(t)
        if d['type'] == 'assistant':
            u = d['message'].get('usage') or {}
            seen[d['message']['id']] = u.get('output_tokens', 0)
            for b in d['message']['content']:
                if b['type'] == 'tool_use':
                    pend[b['id']] = t
                    steps += 1
        elif isinstance(d['message']['content'], list):
            for b in d['message']['content']:
                if b.get('type') == 'tool_result' and b['tool_use_id'] in pend:
                    tool += (t - pend.pop(b['tool_use_id'])).total_seconds()
    out = sum(seen.values())
    B.append((T[0], T[-1], meta['description'], steps, out, tool))
B.sort()

P = print
P('Frontend builders (serial chain):')
P(f"{'launch':8} {'report':8} {'min':>5} {'gap_prev':>8} {'tools':>5} {'tool_s':>6} {'out_tok':>7}  description")
prev = None
for s, e, desc, n, out, tool in B:
    gap = (s - prev).total_seconds() / 60 if prev else 0
    P(f"{s:%H:%M:%S} {e:%H:%M:%S} {(e-s).total_seconds()/60:5.1f} {gap:8.1f} {n:5d} {tool:6.0f} {out:7d}  {desc}")
    prev = e
tot = sum((e - s).total_seconds() for s, e, *_ in B)
P(f'Builder run time total {tot/60:.1f} min; tool exec inside builders {sum(x[5] for x in B)/60:.1f} min')
# concurrency
evs = sorted([(s, 1) for s, e, *_ in B] + [(e, -1) for s, e, *_ in B])
c = mx = 0
for _, dlt in evs:
    c += dlt
    mx = max(mx, c)
P(f'Max builders running at once: {mx}')


def running(t):
    return any(s <= t < e for s, e, *_ in B)


# critical path, second by second
acc = {}
for a, b, bucket, phase in IV:
    a, b = ts(a), ts(b)
    t = a
    while t < b:
        step = min(dt.timedelta(seconds=1), b - t)
        r = running(t)
        if bucket in ('c_gen', 'd_tool'):
            k = 'main working' + (' (builder also running)' if r else '')
        elif bucket == 'a_user':
            k = 'user deciding/reviewing' + (' (builder also running)' if r else ' (nothing else running)')
        else:
            k = 'builder only (main idle, nothing asked)'
        acc[k] = acc.get(k, 0) + step.total_seconds()
        t += step
P('\nCritical-path view (min):')
for k, v in sorted(acc.items(), key=lambda x: -x[1]):
    P(f'  {v/60:5.1f}  {k}')

# UI stage window
ui0, ui1 = ts('2026-11-04T03:14:38Z'), ts('2026-11-04T04:07:58Z')
P(f'\nUI stage (1b+1c, structure set -> "UI is set"): {(ui1-ui0).total_seconds()/60:.1f} min; '
  f'builders ran {sum((min(e,ui1)-max(s,ui0)).total_seconds() for s,e,*_ in B if e>ui0 and s<ui1)/60:.1f} min of it')

# serial-queue cost: decisions locked -> builder launched
Q = [
    ('pane', '03:15:51', '03:17:42', '03:23:46', '03:14:58'),
    ('transcript', '03:18:12', '03:24:19', '03:31:14', '03:17:52'),
    ('composer', '03:18:52', '03:35:02', '03:45:55', '03:18:25'),
    ('states: pane+mobile', '03:47:32', '03:47:47', '03:54:59', '03:35:09'),
    ('states: transcript', '03:55:50', '03:56:02', '04:02:34', '03:46:30'),
    ('states: composer', '03:47:32', '04:02:58', '04:07:32', '03:46:30'),
]
f = lambda x: ts('2026-11-04T' + x + 'Z')
P('\nBox: first question -> decisions locked -> builder launched -> report')
P(f"{'box':22} {'Q->report':>9} {'lock->launch(queue)':>19} {'run':>5}")
for name, lock, launch, rep, q in Q:
    P(f"{name:22} {(f(rep)-f(q)).total_seconds()/60:9.1f} {(f(launch)-f(lock)).total_seconds()/60:19.1f} {(f(rep)-f(launch)).total_seconds()/60:5.1f}")
P('  (composer first round locked 03:18:52; two more composer rounds 03:31:41-03:34:42 came from the transcript builder report)')
P('  (states: composer decisions D66-D67 locked 03:47:32; it waited for the two states builders before it)')

# counterfactual: parallel builders
box_par_end = f('03:18:52') + dt.timedelta(minutes=max(6.1, 6.9, 10.9))
P(f'\nParallel counterfactual, boxes: all three launched 03:18:52 -> done {box_par_end:%H:%M:%S} vs actual 03:45:55 '
  f'= {(f("03:45:55")-box_par_end).total_seconds()/60:.1f} min sooner')
st_par_end = f('03:47:47') + dt.timedelta(minutes=max(7.2, 6.5, 4.6))
P(f'Parallel counterfactual, states: all three launched 03:47:47 -> done {st_par_end:%H:%M:%S} vs actual 04:07:32 '
  f'= {(f("04:07:32")-st_par_end).total_seconds()/60:.1f} min sooner')

P('\nTime to first visible change:')
P(f"  first message 03:06:27 -> preview up (template shell) 03:07:19 = {(f('03:07:19')-f('03:06:27')).total_seconds()/60:.1f} min")
P(f"  first message 03:06:27 -> wireframe routes 200 03:10:43 = {(f('03:10:43')-f('03:06:27')).total_seconds()/60:.1f} min; user pointed at it 03:11:17 = {(f('03:11:17')-f('03:06:27')).total_seconds()/60:.1f} min")
P(f"  restructured wireframe (one assumed feature) 200 at 03:13:48 = {(f('03:13:48')-f('03:06:27')).total_seconds()/60:.1f} min")
P(f"  first real box (pane) visible 03:23:46 = {(f('03:23:46')-f('03:06:27')).total_seconds()/60:.1f} min after first message")
