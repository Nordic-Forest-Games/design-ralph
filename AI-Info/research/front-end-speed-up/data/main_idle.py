from common import *
import datetime,collections
f='/home/app/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/734477d4-7d9d-4ea0-b297-17be48b9e665.jsonl'
L=[json.loads(l) for l in open(f)]
busy=[]; ask=[]; uses={}
cur=None; lastblock=None
reqs=[]
for o in L:
    t=o['type']
    if t=='api-request': reqs.append([ts(o['timestamp']),None])
    elif t=='assistant':
        if reqs: reqs[-1][1]=ts(o['timestamp'])
        for c in o['message']['content']:
            if c['type']=='tool_use': uses[c['id']]=(c['name'],ts(o['timestamp']))
    elif t=='user' and isinstance(o['message']['content'],list):
        for c in o['message']['content']:
            if c.get('type')=='tool_result' and c['tool_use_id'] in uses:
                n,t0=uses[c['tool_use_id']]
                if n=='AskUserQuestion': ask.append((t0,ts(o['timestamp'])))
                else: busy.append((t0,ts(o['timestamp'])))
for a,b in reqs:
    if b: busy.append((a,b))
def merge(iv):
    iv=sorted(iv); out=[]
    for a,b in iv:
        if out and a<=out[-1][1]: out[-1][1]=max(out[-1][1],b)
        else: out.append([a,b])
    return out
busy=merge(busy); ask=merge(ask)
def overlap(a,b,ivs): return sum(max(0,min(b,y)-max(a,x)) for x,y in ivs)
W=open('main_idle_output.txt','w')
tot=collections.Counter()
rows=[]
for aid,meta,lines in agents():
    s=ts(lines[0]['timestamp']); e=max(ts(o['timestamp']) for o in lines if 'timestamp' in o and o['type'] not in('api-request-blob','api-request-shape'))
    b=overlap(s,e,busy); q=overlap(s,e,merge([(x,y) for x,y in ask]))
    # remove ask that overlaps busy (unlikely)
    idle=(e-s)-b
    ask_idle=q
    other_idle=idle-ask_idle
    rows.append((aid[:6],meta['description'],round((e-s)/60,2),round(b/60,2),round(ask_idle/60,2),round(other_idle/60,2)))
    tot['wall']+=e-s; tot['busy']+=b; tot['ask']+=ask_idle; tot['idle_other']+=other_idle
print('agent desc wall main_busy main_waiting_on_AskUserQuestion main_idle_no_question',file=W)
for r in rows: print(*r,file=W)
print({k:round(v/60,1) for k,v in tot.items()},file=W)
# overlap among subagents
iv=[]
for aid,meta,lines in agents():
    s=ts(lines[0]['timestamp']); e=ts(lines[-1]['timestamp']) 
    iv.append((s,e))
print('union of subagent intervals (min):',round(sum(b-a for a,b in merge(iv))/60,1),file=W)
sess_s=ts(L[0]['timestamp']) if 'timestamp' in L[0] else None
tss=[ts(o['timestamp']) for o in L if 'timestamp' in o]
print('main session span:',datetime.datetime.utcfromtimestamp(min(tss)),datetime.datetime.utcfromtimestamp(max(tss)),round((max(tss)-min(tss))/60,1),'min',file=W)
# span from first subagent to 04:56 user complaint
print('main busy total (min):',round(sum(b-a for a,b in busy)/60,1),' ask total:',round(sum(b-a for a,b in ask)/60,1),file=W)
W.close()
print(open('main_idle_output.txt').read())
