import json, sys
p = sys.argv[1]
lim = int(sys.argv[2]) if len(sys.argv)>2 else 300
for line in open(p):
    try: o=json.loads(line)
    except: continue
    if o.get('type')!='user': continue
    m=o.get('message',{})
    c=m.get('content')
    ts=o.get('timestamp')
    if isinstance(c,str):
        print(ts, 'TEXT', repr(c[:lim])); continue
    for x in c:
        if x.get('type')=='text':
            print(ts,'TEXT', o.get('isCompactSummary',''), repr(x['text'][:lim]))
