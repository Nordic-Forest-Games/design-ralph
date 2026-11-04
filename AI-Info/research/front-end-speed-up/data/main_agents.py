import json,sys,collections
f='/home/app/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/734477d4-7d9d-4ea0-b297-17be48b9e665.jsonl'
types=collections.Counter()
for l in open(f):
    o=json.loads(l); t=o['type']
    types[t]+=1
    if t=='assistant':
        for c in o['message']['content']:
            if c['type']=='tool_use' and c['name'] in('Agent','Task'):
                i=c['input']; print(o['timestamp'], c['id'][-8:], i.get('subagent_type'), '|', i.get('description'), '| bg=',i.get('run_in_background'), '| model=',i.get('model'))
    if t=='user':
        tr=o.get('toolUseResult')
        if isinstance(tr,dict) and ('agentId' in tr):
            print('  RESULT', o['timestamp'], tr.get('agentId'), tr.get('status'), {k:tr[k] for k in tr if k in('totalDurationMs','totalTokens','totalToolUseCount')})
print(types)
