import json,sys,glob,os,collections
base=sys.argv[1]
files=[base+'.jsonl']+sorted(glob.glob(base+'/subagents/*.jsonl'))
tot=collections.defaultdict(lambda: collections.Counter())
for f in files:
    seen={}
    kind='main' if f.endswith(base+'.jsonl') else 'sub'
    agent='main'
    meta=f.replace('.jsonl','.meta.json')
    if os.path.exists(meta):
        try: agent=json.load(open(meta)).get('agentType','sub')
        except: agent='sub'
    for line in open(f):
        try: o=json.loads(line)
        except: continue
        m=o.get('message') or {}
        if o.get('type')!='assistant' or not isinstance(m,dict): continue
        u=m.get("usage"); mid=m.get("id") or o.get("requestId")
        ts=o.get("timestamp","")
        if not ("2026-11-04T00:00:00"<=ts<="2026-11-04T03:06:27"): continue
        if not u or not mid: continue
        seen[mid]=(m.get('model'),u)
    for mid,(model,u) in seen.items():
        c=tot[(agent,model)]
        c['req']+=1
        c['in']+=u.get('input_tokens',0)
        c['out']+=u.get('output_tokens',0)
        c['cr']+=u.get('cache_read_input_tokens',0)
        cc=u.get('cache_creation') or {}
        c['cw5']+=cc.get('ephemeral_5m_input_tokens',0)
        c['cw1h']+=cc.get('ephemeral_1h_input_tokens',0)
        if not cc: c['cw5']+=u.get('cache_creation_input_tokens',0)
        c['speed_'+str(u.get('speed'))]+=1
        c['tier_'+str(u.get('service_tier'))]+=1
for k,v in sorted(tot.items(), key=lambda x: str(x[0])):
    print(k, dict(v))
