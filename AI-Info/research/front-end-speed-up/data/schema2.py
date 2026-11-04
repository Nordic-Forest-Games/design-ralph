import json,sys,collections
f=sys.argv[1]
types=collections.Counter(); ex={}
for l in open(f):
    o=json.loads(l)
    t=o['type']
    key=t
    if t=='attachment': key='att:'+o['attachment']['type']
    if t in('assistant','user'):
        c=o['message'].get('content')
        if isinstance(c,list): key=t+':'+','.join(sorted(set(x.get('type') for x in c)))
        else: key=t+':str'
    types[key]+=1
    if key not in ex: ex[key]=o
for k,v in types.items(): print(k,v)
a=ex.get('assistant:tool_use') or ex.get('assistant:text')
m=a['message']; print({k:(v if k!='content' else '...') for k,v in m.items()})
for k,o in ex.items():
    if k.startswith('user:tool_result'):
        print(json.dumps({kk:vv for kk,vv in o.items() if kk not in('message',)})[:1500])
        print(json.dumps(o['message'])[:800])
