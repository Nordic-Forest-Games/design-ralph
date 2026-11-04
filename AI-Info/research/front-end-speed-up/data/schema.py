import json,sys
f=sys.argv[1]
def shape(o,d=0):
    if isinstance(o,dict): return {k:shape(v,d+1) for k,v in o.items()} if d<3 else '{...}'
    if isinstance(o,list): return [shape(o[0],d+1)] if o else []
    if isinstance(o,str): return 'str(%d)'%len(o)
    return type(o).__name__
for i,l in enumerate(open(f)):
    if i>=int(sys.argv[2]): break
    o=json.loads(l)
    print(json.dumps(shape(o))[:1500]); print()
