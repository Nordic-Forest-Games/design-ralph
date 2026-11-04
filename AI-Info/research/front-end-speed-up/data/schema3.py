import json,sys
f=sys.argv[1]
seen=set()
for l in open(f):
    o=json.loads(l)
    t=o['type']
    if t in ('api-request','api-request-shape','api-request-blob') and t not in seen:
        seen.add(t)
        s=json.dumps(o); print(t, len(s)); print(s[:1200]); print()
    if t=='assistant' and 'thinking' not in seen:
        for c in o['message']['content']:
            if c['type']=='thinking': seen.add('thinking'); print(json.dumps(c)[:600]); print()
    if t=='user' and 'tur' not in seen and 'toolUseResult' in o:
        seen.add('tur'); print('TUR keys', list(o.keys()))
