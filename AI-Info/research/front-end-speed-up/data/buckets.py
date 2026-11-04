"""Bucket the main session's wall time by phase and by what was happening.

a_user    : AskUserQuestion pending, or main turn ended and the next input is a human message
b_builder : main turn ended, next input is a background task notification
c_gen     : main model generating (from a tool_result / input to the next assistant block)
d_tool    : a main tool call executing (tool_use -> tool_result), AskUserQuestion excluded
"""
import collections
import datetime as dt
import json
import sys

F = sys.argv[1]
L = [json.loads(x) for x in open(F)]
END_LINE = 1481  # final report of the feature chat (04:48:57); later lines are the retro request


def ts(s):
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00'))


# ---- phase map: line index of the event that ENDS an interval -> phase
RANGES = [
    (0, 124, 'setup'),
    (125, 335, '1a wireframe'),
    (336, 362, '1b boxes'),
    (363, 412, 'detour: too short in height'),
    (413, 580, '1b boxes'),
    (581, 617, '1c states'),
    (618, 636, '1b boxes'),          # idle wait on composer builder + its commit
    (637, 787, '1c states'),
    (788, 799, 'bake'),
    (800, 817, 'design tests'),
    (818, 832, 'bake'),
    (833, 837, 'design tests'),      # writes tests.md + D68 with the bake commit
    (838, 923, 'backend grill'),
    (924, 963, 'design tests'),      # T1/T2 refs, lock, commit
    (964, 1009, 'backend grill'),    # D7 home, D105 scope, wait on 'UI from backend answers'
    (1010, 1055, 'PRD + slices'),
    (1056, 1172, 'detour: create-slices.py fix'),
    (1173, 1353, 'PRD + slices'),
    (1354, 1405, 'finish'),
    (1406, 1419, 'detour: gate vs preview server'),
    (1420, 99999, 'finish'),
]


def phase_of(i):
    for a, b, p in RANGES:
        if a <= i <= b:
            return p
    return '?'


def summarize_block(b):
    if b['type'] == 'text':
        return 'text: ' + b['text'][:90].replace('\n', ' ')
    if b['type'] == 'tool_use':
        inp = b['input']
        if b['name'] == 'AskUserQuestion':
            return f"AskUserQuestion({len(inp['questions'])}q): " + inp['questions'][0]['question'][:70]
        if b['name'] == 'Agent':
            return f"Agent[{inp.get('subagent_type')}]: {inp.get('description')}"
        s = inp.get('description') or inp.get('file_path') or inp.get('command') or inp.get('skill') or ''
        return f"{b['name']}: {str(s)[:90]}".replace('\n', ' ')
    return b['type']


# ---- build the main-thread event list
events = []  # (line, time, kind, payload)
for i, d in enumerate(L[: END_LINE + 1]):
    t = d.get('type')
    if d.get('isSidechain'):
        continue
    if t == 'system' and d.get('subtype') == 'stop_hook_summary':
        events.append((i, ts(d['timestamp']), 'turn_end', None))
    elif t == 'assistant':
        events.append((i, ts(d['timestamp']), 'assistant', d))
    elif t == 'user':
        if d.get('isMeta'):
            continue
        c = d['message']['content']
        kind = (d.get('origin') or {}).get('kind')
        if isinstance(c, str):
            events.append((i, ts(d['timestamp']), 'task_notif' if kind == 'task-notification' else 'human', d))
            continue
        if any(b.get('type') == 'tool_result' for b in c):
            events.append((i, ts(d['timestamp']), 'tool_result', d))
        elif any('[Request interrupted' in b.get('text', '') for b in c):
            events.append((i, ts(d['timestamp']), 'interrupt', d))
        else:
            events.append((i, ts(d['timestamp']), 'human', d))

T0, T1 = events[0][1], events[-1][1]

# ---- walk intervals
pending = {}  # tool_use_id -> (name, start, line, summary)
idle = False
bucket = collections.defaultdict(float)  # (phase, bucket) -> seconds
tool_calls = []  # (sec, name, summary, line)
gaps = []
IV = []
ask_waits = []
tool_count = collections.Counter()
asks = 0
questions = 0

# active background builders, for overlap stats (launch -> notification)
builder_iv = []

for k, (i, t, kind, d) in enumerate(events):
    # classify the interval [prev, t]
    if k:
        pi, pt, pkind, pd = events[k - 1]
        sec = max(0.0, (t - pt).total_seconds())
        if idle:
            # next driver event decides
            b = 'a_user' if kind in ('human',) else ('b_builder' if kind == 'task_notif' else 'c_gen')
        elif any(v[0] == 'AskUserQuestion' for v in pending.values()):
            b = 'a_user'
        elif pending:
            b = 'd_tool'
        else:
            b = 'c_gen'
        bucket[(phase_of(i), b)] += sec
        IV.append((pt.isoformat(), t.isoformat(), b, phase_of(i)))
        gaps.append((sec, b, pi, pt, pkind, pd, i, t, kind, d))
    # update state
    if kind == 'turn_end' or kind == 'interrupt':
        idle = True
    elif kind in ('human', 'task_notif'):
        idle = False
    elif kind == 'assistant':
        for blk in d['message']['content']:
            if blk['type'] == 'tool_use':
                tool_count[blk['name']] += 1
                if blk['name'] == 'AskUserQuestion':
                    asks += 1
                    questions += len(blk['input']['questions'])
                pending[blk['id']] = (blk['name'], t, i, summarize_block(blk))
    elif kind == 'tool_result':
        for blk in d['message']['content']:
            if blk.get('type') == 'tool_result' and blk['tool_use_id'] in pending:
                name, st, li, summ = pending.pop(blk['tool_use_id'])
                s = (t - st).total_seconds()
                if name == 'AskUserQuestion':
                    ask_waits.append((s, st, summ))
                else:
                    tool_calls.append((s, name, summ, li, st))


def m(s):
    return s / 60

out = []
P = lambda *a: out.append(' '.join(str(x) for x in a))

P(f'Session window: {T0:%H:%M:%S} -> {T1:%H:%M:%S}  = {m((T1-T0).total_seconds()):.1f} min')
P()
order = ['setup', '1a wireframe', '1b boxes', 'detour: too short in height', '1c states', 'bake',
         'design tests', 'backend grill', 'PRD + slices', 'detour: create-slices.py fix', 'finish',
         'detour: gate vs preview server']
B = ['a_user', 'b_builder', 'c_gen', 'd_tool']
P(f"{'phase':32} {'a_user':>7} {'b_bld':>7} {'c_gen':>7} {'d_tool':>7} {'total':>7}")
tot = collections.Counter()
for p in order:
    row = [bucket[(p, b)] for b in B]
    for b, v in zip(B, row):
        tot[b] += v
    P(f"{p:32} " + ' '.join(f'{m(v):7.1f}' for v in row) + f' {m(sum(row)):7.1f}')
P(f"{'TOTAL':32} " + ' '.join(f'{m(tot[b]):7.1f}' for b in B) + f' {m(sum(tot.values())):7.1f}')
P(f"{'share':32} " + ' '.join(f'{100*tot[b]/sum(tot.values()):6.0f}%' for b in B))
unk = [k for k in bucket if k[0] not in order]
if unk:
    P('UNMAPPED', unk)

P()
P(f'AskUserQuestion calls: {asks}, questions inside: {questions}')
P(f'Total time AskUserQuestion pending: {m(sum(x[0] for x in ask_waits)):.1f} min; median {sorted(x[0] for x in ask_waits)[len(ask_waits)//2]:.0f}s')
hum = [e for e in events if e[2] == 'human']
P(f'Human-origin user messages (prompts): {len(hum)} at ' + ', '.join(f'{e[1]:%H:%M:%S}' for e in hum))
q = [x for x in L[:END_LINE] if x.get('type') == 'attachment' and x['attachment'].get('type') == 'queued_command'
     and 'task-notification' not in str(x['attachment'].get('prompt'))]
P(f'Messages typed mid-turn (queued, absorbed): {len(q)} at ' + ', '.join(x['timestamp'][11:19] for x in q))
P(f'Interrupts: {sum(1 for e in events if e[2]=="interrupt")}')
ids = {e[3]['message']['id'] for e in events if e[2] == 'assistant'}
P(f'Assistant API responses (distinct message ids): {len(ids)}; turns ended (stop hook): {sum(1 for e in events if e[2]=="turn_end")}')
P(f'Task notifications that started a turn: {sum(1 for e in events if e[2]=="task_notif")}')
P('Tool calls by name: ' + ', '.join(f'{k} {v}' for k, v in tool_count.most_common()))
P(f'Main tool exec total: {m(sum(x[0] for x in tool_calls)):.1f} min over {len(tool_calls)} calls')

P('\nAskUserQuestion rounds (wait s, asked at, first question):')
for s, st, summ in ask_waits:
    P(f'  {s:6.0f}s  {st:%H:%M:%S}  {summ}')

P('\nMain tool calls >= 5 s:')
for s, name, summ, li, st in sorted(tool_calls, reverse=True):
    if s >= 5:
        P(f'  {s:6.1f}s  {st:%H:%M:%S}  L{li}  {summ}')


def desc(kind, d):
    if kind == 'assistant':
        return ' | '.join(summarize_block(b) for b in d['message']['content'] if b['type'] != 'thinking') or \
            f"thinking ({d.get('thinkingDurationMs')} ms)"
    if kind == 'tool_result':
        c = [b for b in d['message']['content'] if b.get('type') == 'tool_result'][0]['content']
        c = c if isinstance(c, str) else ' '.join(x.get('text', '') for x in c if isinstance(x, dict))
        return 'result: ' + c[:80].replace('\n', ' ')
    if kind in ('human', 'task_notif'):
        c = d['message']['content']
        c = c if isinstance(c, str) else ' '.join(x.get('text', '') for x in c)
        if kind == 'task_notif':
            import re
            mm = re.search(r'<summary>(.*?)</summary>', c, re.S)
            return 'TASK NOTIF: ' + (mm.group(1)[:80] if mm else c[:80])
        return 'USER: ' + c[:80].replace('\n', ' ')
    return kind


P('\nLongest 15 gaps between consecutive main-thread events:')
for g in sorted(gaps, key=lambda x: -x[0])[:15]:
    sec, b, pi, pt, pkind, pd, i, t, kind, d = g
    P(f'  {m(sec):5.1f} min [{b}] {pt:%H:%M:%S}->{t:%H:%M:%S} ({phase_of(i)})')
    P(f'      before: {desc(pkind, pd)[:150]}')
    P(f'      after : {desc(kind, d)[:150]}')

# ---- generation steps per API response
P('\nSlowest 10 main generation steps (input event -> last block of that API response):')
steps = []
k = 0
while k < len(events):
    i, t, kind, d = events[k]
    if kind == 'assistant':
        mid = d['message']['id']
        j = k
        while j + 1 < len(events) and events[j + 1][2] == 'assistant' and events[j + 1][3]['message']['id'] == mid:
            j += 1
        start = events[k - 1][1]
        end = events[j][1]
        blocks = [b for e in events[k:j + 1] for b in e[3]['message']['content']]
        outtok = max((e[3]['message'].get('usage') or {}).get('output_tokens', 0) for e in events[k:j + 1])
        think = sum((e[3].get('thinkingDurationMs') or 0) for e in events[k:j + 1]) / 1000
        what = ' | '.join(summarize_block(b) for b in blocks if b['type'] != 'thinking')
        steps.append(((end - start).total_seconds(), start, outtok, think, what, i, phase_of(i), [e[0] for e in events[k:j + 1]]))
        k = j + 1
    else:
        k += 1
for s, st, ot, th, what, i, ph, _ in sorted(steps, reverse=True)[:10]:
    P(f'  {s:5.0f}s  {st:%H:%M:%S}  out_tok={ot:5d} think={th:4.0f}s  [{ph}]  {what[:140]}')
P(f'Generation steps: {len(steps)}; total {m(sum(x[0] for x in steps)):.1f} min; median {sorted(x[0] for x in steps)[len(steps)//2]:.1f}s; '
  f'steps>20s: {sum(1 for x in steps if x[0]>20)} totalling {m(sum(x[0] for x in steps if x[0]>20)):.1f} min')

# generation by what the step produced (raw tool input inspected)
cat = collections.defaultdict(float)
catn = collections.Counter()
raw_by_line = {}
for e in events:
    if e[2] == 'assistant':
        raw_by_line[e[0]] = json.dumps([b.get('input') for b in e[3]['message']['content'] if b['type'] == 'tool_use'])
def classify(i, what):
    raw = ' '.join(raw_by_line[li] for li in i)
    if 'AskUserQuestion' in what:
        return 'compose AskUserQuestion'
    if 'Agent[' in what:
        return 'write subagent brief'
    if 'Write:' in what:
        return 'Write prd.md / slices.toml'
    if 'decisions.md' in raw and ('cat >>' in raw or 're.subn' in raw):
        return 'log / edit decisions.md'
    if 'git commit' in raw:
        return 'git commit (after builder report)'
    if what.startswith('text') and '|' not in what:
        return 'end-of-turn text'
    if any(x in raw for x in ('mkdir', 'cat >', "python3 - <<", 'sed -i', 'git mv', 'git rm')):
        return 'edit code / other files directly'
    return 'read / inspect / verify'
for s_, st, ot, th, what, i, ph, lines_ in steps:
    k_ = classify(lines_, what)
    cat[k_] += s_
    catn[k_] += 1
P('\nGeneration time by what the step produced:')
for kk, v in sorted(cat.items(), key=lambda x: -x[1]):
    P(f'  {m(v):5.1f} min  {catn[kk]:3d} steps  {kk}')
P(f"Thinking time (sum of thinkingDurationMs): {m(sum(x[3] for x in steps)):.1f} min; output tokens: {sum(x[2] for x in steps)}")
json.dump(IV, open(sys.argv[2], 'w'))

print('\n'.join(out))
