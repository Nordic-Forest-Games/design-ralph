from timeline import *
from fileops import *
import datetime,collections
NONSRC=re.compile(r'(package\.json|pnpm-lock|^/tmp/|scratchpad)')
def first_src_write(a):
    best=None
    for tid,t in a['tools'].items():
        n,i=t['name'],t['input']
        tg=[]
        if n in EDIT_TOOLS: tg=[norm(i.get('file_path',''),UI)]
        elif n=='Bash' and bash_writes(i.get('command','')):
            _,w,mv,_=bash_fileops(i['command']); tg=[x[0] for x in w]+(['(move)'] if mv else [])
        if any(not NONSRC.search(x) for x in tg):
            if best is None or t['ts']<best[0]: best=(t['ts'],tid)
    if not best: return None
    # start of generation of that block = previous point
    tid=best[1]
    for r in a['reqs']:
        p=r['ts']
        for (bt,k,ttid,_) in sorted(r['blocks']):
            if ttid==tid: return p
            p=bt
    return best[0]
def bucket2(a,fw):
    B=collections.defaultdict(float)
    fw=fw or a['last']
    blockkind={}
    for i,r in enumerate(a['reqs']):
        for (bt,k,tid,_) in r['blocks']: pass
    for s,e,b in a['iv2']:
        if e<=s: continue
        segs_=[]
        if e<=fw: segs_=[('pre',s,e)]
        elif s>=fw: segs_=[('post',s,e)]
        else: segs_=[('pre',s,fw),('post',fw,e)]
        for ph,x,y in segs_: B[ph+':'+b]+=y-x
    return B
def intervals2(a):
    iv=[]
    reqs=a['reqs']; tools=a['tools']; results=a['results']
    iv.append((a['first'],reqs[0]['ts'],'overhead'))
    for i,r in enumerate(reqs):
        nxt=reqs[i+1]['ts'] if i+1<len(reqs) else a['last']
        p=r['ts']; bl=sorted(r['blocks'])
        for (bt,k,tid,sr) in bl:
            if k=='thinking': b='thinking'
            elif k=='text': b='report' if i==len(reqs)-1 else 'text'
            elif k=='tool_use':
                t=tools[tid]; b='gen_write' if gen_writes(t['name'],t['input']) else 'gen_call'
            else: b='gen_call'
            iv.append((p,max(p,bt),b)); p=max(p,bt)
        if not bl: iv.append((p,nxt,'retry')); continue
        pend=sorted([(results[tid]['ts'],tid) for (_,k,tid,_) in bl if k=='tool_use' and tid in results])
        for rt,tid in pend:
            if rt>p: iv.append((p,min(rt,nxt),'exec_'+exec_cat(tools[tid]['name'],tools[tid]['input']))); p=min(rt,nxt)
        if nxt>p: iv.append((p,nxt,'overhead'))
    return iv
OUT=open('full_output.txt','w')
def P(*x):
    print(*x,file=OUT)
allreads=collections.defaultdict(list)  # path -> [(aid, pre/post)]
rows=[]
for aid,meta,lines in agents():
    a=analyse(aid,lines); a['iv2']=intervals2(a)
    fw=first_src_write(a) if meta['agentType']=='frontend-builder' else None
    B=bucket2(a,fw)
    g=lambda k: B.get(k,0)/60
    wall=(a['last']-a['first'])/60
    u=list(a['usage'].values())
    inp=sum(x.get('input_tokens',0)+x.get('cache_creation_input_tokens',0)+x.get('cache_read_input_tokens',0) for x in u)
    outt=sum(x.get('output_tokens',0) for x in u); thk=sum((x.get('output_tokens_details') or {}).get('thinking_tokens',0) for x in u)
    ctx_end=(u[-1].get('cache_creation_input_tokens',0)+u[-1].get('cache_read_input_tokens',0)+u[-1].get('input_tokens',0)) if u else 0
    cc=collections.Counter()
    reads_pre=[];reads_post=[];writes=[];moves=0;readchars_pre=0;readchars_post=0
    readcalls_pre=0
    for tid,t in sorted(a['tools'].items(),key=lambda x:x[1]['ts']):
        n,i=t['name'],t['input']
        pre = fw is None or t['ts']<fw
        r=a['results'].get(tid,{}); rlen=len(r.get('text') or '') if isinstance(r.get('text'),str) else 0
        if n=='Bash':
            cat=exec_cat(n,i); cc['Bash:'+cat]+=1
            rd,wr,mv,_=bash_fileops(i.get('command',''))
            writes+= [(x[0],x[1],x[2],n) for x in wr]; moves+=mv
            if rd:
                (reads_pre if pre else reads_post).extend(rd)
            if cat in('read','other') or rd:
                if pre: readchars_pre+=rlen; readcalls_pre+=1
                else: readchars_post+=rlen
        else:
            cc[n]+=1
            if n=='Read':
                p=norm(i.get('file_path',''),UI); (reads_pre if pre else reads_post).append(p)
                if pre: readchars_pre+=rlen; readcalls_pre+=1
                else: readchars_post+=rlen
            elif n in('Grep','Glob'):
                if pre: readchars_pre+=rlen; readcalls_pre+=1
                else: readchars_post+=rlen
            elif n=='Write':
                writes.append((norm(i['file_path'],UI),i.get('content','').count('\n')+1,i.get('content',''),n))
            elif n=='Edit':
                writes.append((norm(i['file_path'],UI),i.get('new_string','').count('\n')+1,i.get('new_string',''),n))
    for p in reads_pre: allreads[p].append((aid,'pre'))
    for p in reads_post: allreads[p].append((aid,'post'))
    # final report
    rep=''
    for o in reversed(lines):
        if o['type']=='assistant':
            txt=[c.get('text','') for c in o['message']['content'] if c['type']=='text']
            if txt: rep=txt[-1]; break
    prompt=lines[0]['message']['content'] if isinstance(lines[0]['message']['content'],str) else ''
    loc=sum(w[1] for w in writes); com=sum(comment_lines(w[2]) for w in writes)
    wfiles=set(w[0] for w in writes if w[0]!='(multi)' and not NONSRC.search(w[0]))
    uifiles=set(x for x in wfiles if x.startswith('F/') or x.startswith('packages/ui/src/') and (x.endswith('.tsx') or x.endswith('.css')))
    uifiles=set(x for x in uifiles if x.endswith('.tsx') or x.endswith('.css'))
    stubfiles=set(x for x in wfiles if 'stubs/' in x); mdfiles=set(x for x in wfiles if x.endswith('.md')); libfiles=set(x for x in wfiles if '/lib/' in x)
    testfiles=set(x for x in wfiles if 'test' in x or 'e2e' in x)
    row=dict(aid=aid,type=meta['agentType'],desc=meta['description'],start=a['first'],end=a['last'],wall=wall,model=a['model'],inp=inp,out=outt,thk=thk,ctx_end=ctx_end,reqs=len(u),
             tools=dict(cc.most_common()),pre=sum(v for k,v in B.items() if k.startswith('pre:'))/60,
             pre_think=g('pre:thinking'),pre_call=g('pre:gen_call')+g('pre:text'),pre_exec=sum(v for k,v in B.items() if k.startswith('pre:exec'))/60,
             write=g('post:gen_write')+g('post:exec_edit'),checks=g('post:exec_check')+g('pre:exec_check'),think=g('post:thinking'),
             calls=g('post:gen_call')+g('post:text'),report=g('post:report')+g('pre:report'),
             other=g('post:exec_read')+g('post:exec_other')+g('post:overhead')+g('post:retry')+g('pre:overhead')*0,
             readcalls_pre=readcalls_pre,nreads_pre=len(reads_pre),nreads_post=len(reads_post),uniq_pre=len(set(reads_pre)),readchars_pre=readchars_pre,readchars_post=readchars_post,
             loc=loc,comments=com,wfiles=len(wfiles),uifiles=len(uifiles),stub=len(stubfiles),md=sorted(mdfiles),lib=len(libfiles),tests=len(testfiles),moves=moves,
             report_chars=len(rep),report_words=len(rep.split()),prompt_chars=len(prompt),thinking_total=(g('pre:thinking')+g('post:thinking')),
             fw=fw)
    rows.append(row)
    P('==',aid[:6],row['type'],row['desc'])
    for k,v in row.items():
        if k in('aid','type','desc'): continue
        if k in('start','end','fw') and v: v=datetime.datetime.utcfromtimestamp(v).strftime('%H:%M:%S')
        if isinstance(v,float): v=round(v,2)
        P('   ',k,'=',v)
    P('    buckets(s):',{k:round(v) for k,v in sorted(B.items()) if v>=1})
json.dump(rows,open('rows.json','w'),indent=1,default=str)
# repeated reads
builders=[r['aid'] for r in rows if r['type']=='frontend-builder']
P('\n== FILES READ BY BUILDERS (count of builders reading, total read events)')
rr=[]
for p,ev in allreads.items():
    bs=set(x[0] for x in ev if x[0] in builders)
    if not bs: continue
    rr.append((len(bs),len([x for x in ev if x[0] in builders]),p))
rr.sort(reverse=True)
def fsize(p):
    cand=[p,'packages/ui/src/app/(app)/p/[project]/[feature]/'+p[2:] if p.startswith('F/') else p]
    for c in cand:
        fp=os.path.join(REPO,c)
        if os.path.isfile(fp): return os.path.getsize(fp), sum(1 for _ in open(fp,errors='ignore'))
    return None,None
tot_rep_bytes=0
for nb,ne,p in rr:
    sz,ln=fsize(p)
    if nb>=3: 
        P('%2d builders %3d reads  %s  size=%s lines=%s'%(nb,ne,p,sz,ln))
        if sz: tot_rep_bytes+=sz*(ne-1)
P('repeat bytes (files read by >=3 builders, reads beyond the first, current size):',tot_rep_bytes,'~tokens',tot_rep_bytes//4)
OUT.close()
