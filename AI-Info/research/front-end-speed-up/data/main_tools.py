import json,collections
from common import ts
f='/home/app/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/734477d4-7d9d-4ea0-b297-17be48b9e665.jsonl'
uses={}; cnt=collections.Counter(); dur=collections.defaultdict(float)
long=[]
for l in open(f):
    o=json.loads(l)
    if o['type']=='assistant':
        for c in o['message']['content']:
            if c['type']=='tool_use': uses[c['id']]=(c['name'],ts(o['timestamp']),c['input'])
    if o['type']=='user' and isinstance(o['message']['content'],list):
        for c in o['message']['content']:
            if c.get('type')=='tool_result' and c['tool_use_id'] in uses:
                n,t0,i=uses[c['tool_use_id']]; d=ts(o['timestamp'])-t0
                cnt[n]+=1; dur[n]+=d
                if d>60: long.append((o['timestamp'],n,round(d),str(i)[:100]))
for n in cnt: print(n,cnt[n],round(dur[n]/60,1),'min')
for x in long: print(x)
