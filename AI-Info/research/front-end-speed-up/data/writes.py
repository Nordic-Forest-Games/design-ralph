from timeline import *
from fileops import *
from full import intervals2, first_src_write
import datetime
def cls(p):
    if p=='(multi)': return None
    if 'stubs/' in p and p.endswith('.json'): return 'stub-json'
    if 'ui-gallery' in p: return 'gallery'
    if p.endswith('.md'): return 'docs-md'
    if 'test' in p or 'e2e' in p or 'spec' in p: return 'tests'
    if p.endswith('.css'): return 'css'
    if p.endswith('.tsx'): return 'tsx'
    if p.endswith('.ts'): return 'ts'
    if '/tmp/' in p or 'scratchpad' in p: return 'scratch'
    return 'other'
W=open('writes_output.txt','w')
GT=collections.Counter(); GL=collections.Counter(); GC=collections.Counter()
for aid,meta,lines in agents():
    if meta['agentType']!='frontend-builder': continue
    a=analyse(aid,lines); iv=intervals2(a)
    # gen time per tool block
    gen={}
    for r in a['reqs']:
        p=r['ts']
        for (bt,k,tid,_) in sorted(r['blocks']):
            if tid: gen[tid]=bt-p
            p=max(p,bt)
    T=collections.Counter(); Lc=collections.Counter(); C=collections.Counter(); calls=0; comments=0; loc=0; mvtime=0; jsdoc_blocks=[]
    for tid,t in sorted(a['tools'].items(),key=lambda x:x[1]['ts']):
        n,i=t['name'],t['input']
        if not gen_writes(n,i): continue
        calls+=1
        if n=='Write': items=[(norm(i['file_path'],UI),i['content'].count('\n')+1,i['content'])]; body=i['content']
        elif n=='Edit': items=[(norm(i['file_path'],UI),i['new_string'].count('\n')+1,i['new_string'])]; body=i['new_string']
        else:
            _,wr,mv,_=bash_fileops(i['command']); items=wr
            sb,bodies=split_heredocs(i['command']); body='\n'.join(bodies)
            if mv: mvtime+=gen.get(tid,0)
        cs=[cls(x[0]) for x in items if cls(x[0])] or ['other']
        g=gen.get(tid,0)
        for c in set(cs): T[c]+=g/len(set(cs))
        # lines per class: heredoc bodies per target
        for x in items:
            c=cls(x[0]) or 'multi'
            Lc[c]+=x[1]; C[c]+=comment_lines(x[2]) if x[0]!='(multi)' else 0
        cl=comment_lines(body); comments+=cl; loc+=body.count('\n')+1
        # long jsdoc blocks
        for m in re.finditer(r'/\*\*.*?\*/',body,re.S):
            nl=m.group(0).count('\n')+1
            if nl>=4: jsdoc_blocks.append(nl)
    print('==',aid[:6],meta['description'],file=W)
    print('   write calls',calls,'lines emitted',loc,'comment lines',comments,'(%.0f%%)'%(100*comments/max(loc,1)),'jsdoc>=4 lines:',len(jsdoc_blocks),'blocks',sum(jsdoc_blocks),'lines', 'move-call gen s',round(mvtime),file=W)
    print('   gen secs by target:',{k:round(v) for k,v in T.most_common()},file=W)
    print('   lines by target:',dict(Lc.most_common()),file=W)
    print('   comment lines by target:',dict(C.most_common()),file=W)
    GT.update(T); GL.update(Lc); GC.update(C)
print('TOTAL gen secs by target',{k:round(v) for k,v in GT.most_common()},file=W)
print('TOTAL lines by target',dict(GL.most_common()),file=W)
print('TOTAL comment lines by target',dict(GC.most_common()),file=W)
W.close(); print(open('writes_output.txt').read())
