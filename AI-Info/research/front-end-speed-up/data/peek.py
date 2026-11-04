import json, sys, collections
p = sys.argv[1]
types = collections.Counter()
tools = collections.Counter()
first=last=None
n=0
for line in open(p):
    n+=1
    try: o=json.loads(line)
    except: continue
    types[o.get('type')]+=1
    ts=o.get('timestamp')
    if ts:
        first = first or ts; last=ts
    m=o.get('message')
    if isinstance(m,dict) and isinstance(m.get('content'),list):
        for c in m['content']:
            if c.get('type')=='tool_use': tools[c.get('name')]+=1
print(n, first, last)
print(types)
print(tools.most_common(40))
