from timeline import *
from fileops import split_heredocs, segs, toks
import datetime
def seg_checks(cmd):
    s,_=split_heredocs(cmd); ks=[]
    for sg in segs(s):
        t=sg.lstrip('( ').split()
        if not t: continue
        if t[0]=='timeout': t=t[2:] if len(t)>2 else t
        w=' '.join(t)
        if t[0]=='curl': ks.append('curl'); continue
        if t[0] in('pnpm','npx','npm','node_modules/.bin/tsc','tsc'):
            if re.search(r'\btest:e2e\b|playwright test',w): ks.append('e2e')
            elif re.search(r'\bbiome\b',w): ks.append('biome')
            elif re.search(r'\blint\b',w): ks.append('lint')
            elif re.search(r'\btypecheck\b|\btsc\b',w): ks.append('typecheck')
            elif re.search(r'\bgate\b',w): ks.append('gate')
            elif re.search(r'\btest\b|\bvitest\b',w): ks.append('vitest')
    return ks
FAIL=re.compile(r'(error TS\d+|Found \d+ errors?|\b\d+ failed\b|✖|\bFAIL\b|Failed to compile|^500$|ELIFECYCLE|Command failed)',re.M)
OUT=open('checks_detail.txt','w')
summ=[]
for aid,meta,lines in agents():
    if meta['agentType']!='frontend-builder': continue
    a=analyse(aid,lines)
    kinds=collections.Counter(); ex=0; fails=[]
    seq=sorted(a['tools'].items(),key=lambda x:x[1]['ts'])
    for idx,(tid,t) in enumerate(seq):
        if t['name']!='Bash': continue
        ks=seg_checks(t['input'].get('command',''))
        if not ks: continue
        r=a['results'].get(tid,{}); d=r.get('ts',t['ts'])-t['ts']; ex+=d
        for k in ks: kinds[k]+=1
        out=r.get('text') or ''
        m=FAIL.findall(out)
        tag='FAIL' if m or r.get('err') else 'ok'
        if tag=='FAIL': fails.append((t['ts'],ks,m[:3]))
        print('%s %s %-28s %5.1fs %s %s'%(aid[:6],datetime.datetime.utcfromtimestamp(t['ts']).strftime('%H:%M:%S'),','.join(ks),d,tag,m[:3]),file=OUT)
        if tag=='FAIL': print('      OUT-TAIL:',out[-600:].replace('\n',' / '),file=OUT)
    summ.append((aid[:6],meta['description'],dict(kinds),round(ex,1),len(fails)))
print('\n'.join(map(str,summ)),file=OUT)
OUT.close()
