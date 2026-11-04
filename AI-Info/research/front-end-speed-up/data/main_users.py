import json
f='/home/app/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/734477d4-7d9d-4ea0-b297-17be48b9e665.jsonl'
prev=None
for l in open(f):
    o=json.loads(l); t=o['type']
    if t=='user':
        c=o['message']['content']
        if isinstance(c,list) and all(x.get('type')=='tool_result' for x in c): continue
        txt=c if isinstance(c,str) else ' '.join(x.get('text','') for x in c if x.get('type')=='text')
        print('U',o['timestamp'],repr(txt[:110]))
    elif t=='assistant':
        m=o['message']
        if m.get('stop_reason')=='end_turn': print('A-END',o['timestamp'])
    elif t=='queue-operation':
        print('Q',o.get('timestamp'),o.get('operation'),repr(str(o.get('content'))[:80]))
