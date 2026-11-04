from timeline import *
from full import first_src_write
import datetime
W=open('thinking_output.txt','w')
tt=0; ts_=0
for aid,meta,lines in agents():
    a=analyse(aid,lines); fw=first_src_write(a) if meta['agentType']=='frontend-builder' else None
    # map message id -> request blocks timing
    msgreq={}
    for o in lines:
        pass
    big=[]
    for r in a['reqs']:
        p=r['ts']
        for (bt,k,tid,_) in sorted(r['blocks']):
            if k=='thinking': big.append((bt-p,datetime.datetime.utcfromtimestamp(bt).strftime('%H:%M:%S'),'pre' if (fw and bt<=fw) else 'post'))
            p=max(p,bt)
    big.sort(reverse=True)
    thk=sum((u.get('output_tokens_details') or {}).get('thinking_tokens',0) for u in a['usage'].values())
    tsec=sum(b[0] for b in big)
    # biggest single message thinking tokens
    mx=max(((u.get('output_tokens_details') or {}).get('thinking_tokens',0) for u in a['usage'].values()),default=0)
    over60=[b for b in big if b[0]>=60]
    print(aid[:6],meta['description'][:32],'thinking blocks secs total=%.0f'%tsec,'tokens=%d'%thk,'tok/s=%.0f'%(thk/max(tsec,1)),'max-msg-think-tokens=%d'%mx,'blocks>=60s:',[(round(b[0]),b[1],b[2]) for b in over60],file=W)
    if meta['agentType']=='frontend-builder': tt+=thk; ts_+=tsec
print('builders: thinking tokens',tt,'thinking secs',round(ts_),'min',round(ts_/60,1),file=W)
W.close(); print(open('thinking_output.txt').read())
