import re,os,shlex
REPO='/Users/ca_ai/Desktop/Projects/41.DesignRalph/Code0'
UI=REPO+'/packages/ui'
HERE_RE=re.compile(r"<<-?\s*['\"]?(\w+)['\"]?[^\n]*\n(.*?)\n\s*\1\s*(?=\n|$)",re.S)
FEXT=r'\.(tsx|ts|css|md|json|mjs|js|toml|yaml|yml|html)$'
def norm(p,cwd):
    p=p.strip('"\'')
    if not p.startswith('/'): p=os.path.join(cwd,p)
    p=os.path.normpath(p)
    if p.startswith(REPO+'/'): p=p[len(REPO)+1:]
    p=p.replace('.claude/skills/','packages/skills/').replace('.claude/agents/','packages/skills/agents/')
    p=p.replace('packages/ui/src/app/(app)/p/[project]/[feature]/','F/')
    return p
def split_heredocs(cmd):
    bodies=[]
    def rep(m):
        bodies.append(m.group(2)); return '<<HEREDOC%d\n'%(len(bodies)-1)
    return HERE_RE.sub(rep,cmd), bodies
def segs(cmd):
    return [s.strip() for s in re.split(r'\s*(?:&&|\|\||;|\||\n)\s*',cmd) if s.strip()]
def toks(s):
    try: return shlex.split(s,posix=True)
    except Exception: return s.split()
def bash_fileops(cmd,cwd0=UI):
    """returns reads[list path], writes[list (path,lines,body)], moves int, cwd"""
    stripped,bodies=split_heredocs(cmd)
    cwd=cwd0 if cwd0 else UI
    reads=[];writes=[];moves=0
    loopvar=None; loopitems=[]
    # writes via heredoc cat
    for m in re.finditer(r"cat\s*(>>?)\s*(\"[^\"]+\"|'[^']+'|[^\s<]+)\s*<<HEREDOC(\d+)",stripped):
        pass
    for s in segs(stripped):
        t=toks(s)
        if not t: continue
        if t[0]=='cd' and len(t)>1:
            cwd=os.path.normpath(os.path.join(cwd,t[1])); continue
        if t[0]=='for' and len(t)>3 and t[2]=='in':
            loopvar=t[1]; loopitems=[x for x in t[3:] if x!='do']; continue
        if t[0]=='done': loopvar=None; continue
        if t[0]=='do': t=t[1:]
        if not t: continue
        def expand(x):
            if loopvar and ('$'+loopvar in x or '${%s}'%loopvar in x):
                return [x.replace('${%s}'%loopvar,i).replace('$'+loopvar,i) for i in loopitems]
            return [x]
        verb=t[0]
        if verb in('cat','head','tail','sed','less','nl') :
            if verb=='sed' and '-i' in t:
                for x in t[1:]:
                    if re.search(FEXT,x): writes.append((norm(x,cwd),1,''))
                continue
            gt=False
            for x in t[1:]:
                if x in('>','>>'): gt=True; continue
                if x.startswith('>'): gt=True; continue
                if x.startswith('<<HEREDOC'):
                    continue
                for y in expand(x):
                    if gt:
                        idx=None
                        writes.append((norm(y,cwd),0,'')); gt=False
                    elif re.search(FEXT,y) or '*' in y:
                        reads.append(norm(y,cwd))
        elif verb in('mv','git') :
            if verb=='mv' or (len(t)>1 and t[1]=='mv'): moves+=1
        elif verb in ('python3','python'):
            pass
    # heredoc bodies: attribute lines
    hd=[]
    for m in re.finditer(r"cat\s*(>>?)\s*(\"[^\"]+\"|'[^']+'|[^\s<]+)\s*<<HEREDOC(\d+)",stripped):
        hd.append((m.group(2),int(m.group(3))))
    # need cwd at that point; approximate using cwd tracking: recompute by scanning preceding cd's
    out=[]
    for path,i in hd:
        pre=stripped[:stripped.find('<<HEREDOC%d'%i)]
        c=cwd0
        for s in segs(pre):
            t=toks(s)
            if t and t[0]=='cd' and len(t)>1: c=os.path.normpath(os.path.join(c,t[1]))
        out.append((norm(path,c),bodies[i].count('\n')+1,bodies[i]))
    # replace placeholder writes (lines 0) with heredoc ones
    writes=[w for w in writes if w[1]!=0]+out
    # python heredoc scripts
    for m in re.finditer(r"python3?\s+-\s*<<HEREDOC(\d+)",stripped):
        b=bodies[int(m.group(1))]
        pre=stripped[:m.start()]; c=cwd0
        for s in segs(pre):
            t=toks(s)
            if t and t[0]=='cd' and len(t)>1: c=os.path.normpath(os.path.join(c,t[1]))
        tg=set(re.findall(r"['\"]([^'\"\n]+%s)['\"]"%FEXT[:-1],b))
        tg=set(x if isinstance(x,str) else x[0] for x in tg)
        paths=set(re.findall(r"['\"]([^'\"\n]+\.(?:tsx|ts|css|md|json|mjs))['\"]",b))
        if 'open(' in b and ('write' in b):
            for p in paths: writes.append((norm(p,c),b.count('\n')+1 if len(paths)==1 else 0,b))
            if len(paths)>1: writes.append(('(multi)',b.count('\n')+1,b))
    if re.search(r'\bgit mv\b|(^|[;&|]\s*)mv\s',stripped,re.M): moves=len(re.findall(r'\bgit mv\b|(?:^|[;&|]\s*)mv\s',stripped,re.M))
    return reads,writes,moves,cwd
COMMENT_RE=re.compile(r'^\s*(//|/\*|\*|\{/\*)')
def comment_lines(body): return sum(1 for l in body.split('\n') if COMMENT_RE.match(l))
