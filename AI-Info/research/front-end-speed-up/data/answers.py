import json, sys
F=sys.argv[1]
lines=[json.loads(l) for l in open(F)]
asks={}
for i,d in enumerate(lines):
    t=d.get('type')
    if t=='assistant':
        for b in d['message']['content']:
            if b['type']=='tool_use' and b['name']=='AskUserQuestion':
                asks[b['id']]=(i,d['timestamp'],[q['question'] for q in b['input']['questions']])
    if t=='user':
        c=d['message']['content']
        if isinstance(c,str):
            if d.get('origin',{}) and d['origin'].get('kind')=='human': print(f'\n## HUMAN {i} {d["timestamp"][11:19]}: {c[:400]}')
            continue
        for b in c:
            if b['type']=='tool_result' and b['tool_use_id'] in asks:
                cc=b['content']; cc=cc if isinstance(cc,str) else ' '.join(x.get('text','') for x in cc)
                ai,ats,qs=asks[b['tool_use_id']]
                print(f'\n## ASK {ai} {ats[11:19]} -> {d["timestamp"][11:19]} ({len(qs)}q)\n{cc[:900]}')
    if t=='attachment' and d['attachment'].get('type')=='queued_command':
        p=str(d['attachment'].get('prompt'))
        if 'task-notification' not in p: print(f'\n## QUEUED {i} {d["timestamp"][11:19]}: {p[:300]}')
