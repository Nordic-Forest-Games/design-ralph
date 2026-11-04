from timeline import *
import datetime
W=open('decisions_reads.txt','w')
tot=0
for aid,meta,lines in agents():
    a=analyse(aid,lines)
    for tid,t in sorted(a['tools'].items(),key=lambda x:x[1]['ts']):
        i=t['input']; s=json.dumps(i)
        if 'decisions.md' not in s: continue
        r=a['results'].get(tid,{}); txt=r.get('text') or ''
        k=txt.find('001-feature-chat-screen: decisions')
        if k<0: 
            print(aid[:6],datetime.datetime.utcfromtimestamp(t['ts']).strftime('%H:%M:%S'),t['name'],'(mentions decisions.md, content not in output)',s[:150],file=W); continue
        seg=txt[k:]
        # end of decisions content: next '===' marker or git status lines
        m=re.search(r'\n(=== |\?\? | M |\s*\d+\t)',seg[200:])
        end=len(seg) if not m else 200+m.start()
        size=end
        if t['name']=='Read': size=len(txt)
        # count D-numbers
        ds=re.findall(r'\bD(\d+)\b',seg[:end])
        mx=max(map(int,ds)) if ds else 0
        tot+=size
        print(aid[:6],meta['description'][:30],datetime.datetime.utcfromtimestamp(t['ts']).strftime('%H:%M:%S'),t['name'],'chars~',size,'max D',mx,'lines~',seg[:end].count('\n'),file=W)
print('total chars of decision log read by subagents:',tot,'~tokens',tot//4,file=W)
W.close(); print(open('decisions_reads.txt').read())
