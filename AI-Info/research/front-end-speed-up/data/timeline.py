from common import *
import collections
def analyse(aid,lines):
    reqs=[]  # list of dict(ts, blocks=[(ts,kind,tool_id)], msgids)
    tools={} # id -> dict
    results={}
    cur=None
    first=ts(lines[0]['timestamp']); last=first
    usage={}
    model=None
    final_text_ts=None
    for o in lines:
        t=o['type']
        if 'timestamp' in o and t not in ('api-request-blob','api-request-shape'):
            last=max(last,ts(o['timestamp']))
        if t=='api-request':
            cur={'ts':ts(o['timestamp']),'blocks':[]}; reqs.append(cur); model=o['params'].get('model',model)
        elif t=='assistant':
            m=o['message']; usage[m['id']]=m.get('usage',{})
            for c in m['content']:
                k=c['type']
                tid=None
                if k=='tool_use':
                    tid=c['id']; tools[tid]={'name':c['name'],'input':c['input'],'ts':ts(o['timestamp']),'msg':m['id']}
                if cur is None: cur={'ts':first,'blocks':[]}; reqs.append(cur)
                cur['blocks'].append((ts(o['timestamp']),k,tid,m.get('stop_reason')))
        elif t=='user' and isinstance(o['message']['content'],list):
            for c in o['message']['content']:
                if c.get('type')=='tool_result':
                    txt=c.get('content')
                    if isinstance(txt,list): txt=' '.join(x.get('text','') for x in txt if isinstance(x,dict))
                    results[c['tool_use_id']]={'ts':ts(o['timestamp']),'err':bool(c.get('is_error')),'text':txt or '','tur':o.get('toolUseResult')}
    # first write block
    fw=None
    for r in reqs:
        for (bt,k,tid,sr) in r['blocks']:
            if k=='tool_use' and gen_writes(tools[tid]['name'],tools[tid]['input']):
                fw=bt if fw is None else min(fw,bt)
    # intervals
    iv=[] # (start,end,bucket)
    if reqs: iv.append((first,reqs[0]['ts'],'overhead'))
    for i,r in enumerate(reqs):
        nxt=reqs[i+1]['ts'] if i+1<len(reqs) else last
        p=r['ts']
        bl=sorted(r['blocks'])
        for j,(bt,k,tid,sr) in enumerate(bl):
            if k=='thinking': b='think'
            elif k=='text': b='report' if (i==len(reqs)-1) else 'think'
            elif k=='tool_use': b='write' if gen_writes(tools[tid]['name'],tools[tid]['input']) else 'think'
            else: b='think'
            iv.append((p,max(p,bt),b)); p=max(p,bt)
        if not bl:
            iv.append((p,nxt,'retry')); continue
        # tool wait
        pend=sorted([(results[tid]['ts'],tid) for (_,k,tid,_) in bl if k=='tool_use' and tid in results])
        for rt,tid in pend:
            if rt>p:
                iv.append((p,min(rt,nxt),'exec:'+exec_cat(tools[tid]['name'],tools[tid]['input']))); p=min(rt,nxt)
        if nxt>p: iv.append((p,nxt,'overhead'))
    return dict(first=first,last=last,reqs=reqs,tools=tools,results=results,fw=fw,iv=iv,usage=usage,model=model)

def buckets(a):
    B=collections.defaultdict(float)
    fw=a['fw'] or a['last']
    for s,e,b in a['iv']:
        if e<=s: continue
        if e<=fw: B['pre']+=e-s; B['pre:'+b]+=e-s
        elif s>=fw: B[b]+=e-s
        else: B['pre']+=fw-s; B['pre:'+b]+=fw-s; B[b]+=e-fw
    return B
