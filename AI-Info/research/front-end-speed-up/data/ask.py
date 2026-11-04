import json, sys, re
from datetime import datetime
p = sys.argv[1]
def t(s): return datetime.fromisoformat(s.replace('Z','+00:00'))
uses={}
order=[]
results={}
for line in open(p):
    try: o=json.loads(line)
    except: continue
    if o.get('type') not in ('user','assistant'): continue
    m=o.get('message')
    if not isinstance(m,dict) or not isinstance(m.get('content'),list): continue
    for c in m['content']:
        if c.get('type')=='tool_use' and c.get('name')=='AskUserQuestion':
            uses[c['id']]=(o.get('timestamp'),c['input'])
            order.append(c['id'])
        if c.get('type')=='tool_result' and c.get('tool_use_id') in uses:
            cont=c.get('content')
            if isinstance(cont,list):
                cont=' '.join(x.get('text','') for x in cont if isinstance(x,dict))
            results[c['tool_use_id']]=(o.get('timestamp'),cont,o.get('toolUseResult'), c.get('is_error'))
out=[]
for i,uid in enumerate(order,1):
    ts,inp=uses[uid]
    r=results.get(uid)
    rec={'round':i,'asked':ts,'answered':r[0] if r else None,
         'secs': (t(r[0])-t(ts)).total_seconds() if r else None,
         'is_error': r[3] if r else None,
         'questions':[], 'result_text': r[1] if r else None,
         'tur': r[2] if r else None}
    for q in inp.get('questions',[]):
        rec['questions'].append({'q':q.get('question'),'header':q.get('header'),'multi':q.get('multiSelect'),
            'options':[o.get('label') for o in q.get('options',[])],
            'rec':[o.get('label') for o in q.get('options',[]) if '(Recommended)' in (o.get('label') or '') or 'Recommended' in (o.get('label') or '')]})
    out.append(rec)
json.dump(out, open('ask.json','w'), indent=1, default=str)
for r in out:
    print(f"R{r['round']} {r['asked'][11:19]} -> {(r['answered'] or '')[11:19]} {r['secs']}s err={r['is_error']} nq={len(r['questions'])}")
