import json, sys, glob, os, datetime as dt
D=sys.argv[1]
def ts(s): return dt.datetime.fromisoformat(s.replace('Z','+00:00'))
rows=[]
for f in sorted(glob.glob(D+'/subagents/*.jsonl')):
    aid=os.path.basename(f)[6:-6]
    meta=json.load(open(f[:-6]+'.meta.json'))
    T=[];ntool=0;model=set();out=0;gen=0
    lines=[json.loads(l) for l in open(f)]
    for d in lines:
        if 'timestamp' in d and d.get('type') in ('user','assistant'): T.append(ts(d['timestamp']))
        if d.get('type')=='assistant':
            model.add(d['message'].get('model'))
            for b in d['message']['content']:
                if b['type']=='tool_use': ntool+=1
            u=d['message'].get('usage') or {}
    # tool time vs gen time inside subagent
    pend={}; tool=0; gens=0; prev=None
    for d in lines:
        if d.get('type') not in ('user','assistant') or 'timestamp' not in d: continue
        t=ts(d['timestamp'])
        if d['type']=='assistant':
            if prev is not None: gens+=(t-prev).total_seconds()
            for b in d['message']['content']:
                if b['type']=='tool_use': pend[b['id']]=t
            prev=t
        else:
            c=d['message']['content']
            if isinstance(c,list):
                for b in c:
                    if b.get('type')=='tool_result' and b['tool_use_id'] in pend:
                        tool+=(t-pend.pop(b['tool_use_id'])).total_seconds()
            prev=t
    rows.append((T[0],T[-1],aid,meta.get('agentType'),meta.get('description'),ntool,model,tool))
rows.sort()
print(f"{'start':8} {'end':8} {'min':>5} {'tools':>5} {'toolmin':>7} type / description / model")
for s,e,aid,ty,de,n,m,tool in rows:
    print(f"{s.strftime('%H:%M:%S')} {e.strftime('%H:%M:%S')} {(e-s).total_seconds()/60:5.1f} {n:5d} {tool/60:7.1f} {ty} / {de} / {','.join(x for x in m if x)} / {aid}")
