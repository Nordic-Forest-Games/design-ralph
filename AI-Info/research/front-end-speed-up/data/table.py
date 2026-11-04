from timeline import *
import datetime
rows=[]
out=open('per_agent_table.txt','w')
def P(*x):
    print(*x); print(*x,file=out)
for aid,meta,lines in agents():
    a=analyse(aid,lines); B=buckets(a)
    wall=(a['last']-a['first'])/60
    u=a['usage'].values()
    inp=sum(x.get('input_tokens',0)+x.get('cache_creation_input_tokens',0)+x.get('cache_read_input_tokens',0) for x in u)
    outt=sum(x.get('output_tokens',0) for x in u)
    thk=sum((x.get('output_tokens_details') or {}).get('thinking_tokens',0) for x in u)
    cc=collections.Counter()
    for tid,t in a['tools'].items():
        n=t['name']
        if n=='Bash': n='Bash:'+exec_cat(n,t['input'])
        cc[n]+=1
    m=lambda k: B.get(k,0)/60
    post_read=m('exec:read')
    other=m('exec:other')+m('exec:edit')+m('overhead')+m('retry')
    st=datetime.datetime.utcfromtimestamp(a['first']).strftime('%H:%M:%S'); en=datetime.datetime.utcfromtimestamp(a['last']).strftime('%H:%M:%S')
    P(f"{aid[:6]} {meta['agentType']:16s} {meta['description']:40s} {st}-{en} wall={wall:5.1f} model={a['model']} reqs={len(a['usage'])} in={inp} out={outt} think_tok={thk}")
    P(f"    pre-edit={m('pre'):.1f} [model {sum(v for k,v in B.items() if k.startswith('pre:') and not k.startswith('pre:exec') and k!='pre:overhead')/60:.1f}, read-exec {m('pre:exec:read'):.1f}, check-exec {m('pre:exec:check'):.1f}, other {m('pre:exec:other')+m('pre:overhead')+m('pre:exec:edit'):.1f}] | write={m('write'):.1f} | checks={m('exec:check'):.1f} | think={m('think'):.1f} | read-after={post_read:.1f} | report={m('report'):.1f} | other={other:.1f}  sum={sum(v for k,v in B.items() if not k.startswith('pre:'))/60:.1f}")
    P('    tools:',dict(cc.most_common()))
out.close()
