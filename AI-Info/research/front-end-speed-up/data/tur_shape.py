from common import *
seen={}
for aid,meta,lines in agents():
    names={}
    for o in lines:
        if o['type']=='assistant':
            for c in o['message']['content']:
                if c['type']=='tool_use': names[c['id']]=c['name']
        if o['type']=='user' and 'toolUseResult' in o:
            for c in o['message']['content']:
                if c.get('type')=='tool_result':
                    n=names.get(c['tool_use_id'])
                    tr=o['toolUseResult']
                    key=(n, c.get('is_error',False))
                    if key not in seen:
                        seen[key]=1
                        s=json.dumps(tr) if not isinstance(tr,str) else tr
                        print(key, type(tr).__name__, (list(tr.keys()) if isinstance(tr,dict) else ''), s[:300].replace('\n',' '))
                        print()
