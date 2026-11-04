import json,sys
f=sys.argv[1]; n=int(sys.argv[2])
for i,l in enumerate(open(f)):
    o=json.loads(l); t=o['type']
    if t in('api-request-blob','api-request-shape'): continue
    d=''
    if t=='assistant':
        m=o['message']; d=','.join(c['type']+(':'+c['name'] if c['type']=='tool_use' else '') for c in m['content'])+' id=%s out=%s'%(m['id'][-6:],m['usage'].get('output_tokens'))
    elif t=='user':
        c=o['message']['content']; d='str' if isinstance(c,str) else ','.join(x['type'] for x in c)
    elif t=='attachment': d=o['attachment']['type']
    elif t=='api-request': d=o['params']['model']
    print(o.get('timestamp'),t,d)
    if i>n: break
