import json, sys, re, collections
main=sys.argv[1]
vers=collections.defaultdict(list)
for line in open(main):
    o=json.loads(line)
    if o.get('type')!='assistant': continue
    for x in o['message'].get('content',[]):
        if x.get('type')!='tool_use' or x['name']!='Bash': continue
        cmd=x['input']['command']
        if 'decisions.md' not in cmd: continue
        ts=o['timestamp'][11:19]
        for m in re.finditer(r'\*\*D(\d+)\.\*\*(.*?)(?=\n\s*\n|\n\*\*D\d+\.|\nEOF|\nPY|\'\'\'|""")',cmd,re.S):
            vers[int(m.group(1))].append((ts,m.group(2).strip()))
        # also rep(n, '...') forms
        for m in re.finditer(r'rep\((\d+),\s*([rRuU]?)("""|\'\'\'|"|\')(.*?)\3\)',cmd,re.S):
            vers[int(m.group(1))].append((ts,'REP '+m.group(4).strip()))
for n in sorted(vers):
    v=vers[n]
    uniq=[]
    for ts,t in v:
        if not uniq or uniq[-1][1]!=t: uniq.append((ts,t))
    if len(uniq)>1:
        print(f'=== D{n}')
        for ts,t in uniq: print('  ',ts, t[:330].replace('\n',' '))
